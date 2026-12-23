import { registry, clean } from "./avatars.js";
import { clipFor } from "./cast.js";
import {
  WebGLRenderer,
  OrthographicCamera,
  Scene,
  HemisphereLight,
  DirectionalLight,
  AnimationMixer,
  LoopOnce,
  SRGBColorSpace,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const mobile = matchMedia("(max-width: 720px), (pointer: coarse)").matches;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const loader = new GLTFLoader(),
  cache = new Map(),
  live = new Map(),
  images = new Map();
let renderer,
  frame = 0,
  previous = 0,
  due = 0,
  cleanup,
  quality = mobile ? 1.35 : Math.min(2, devicePixelRatio * 1.5);
const camera = new OrthographicCamera(-1.88, 1.88, 3.61, -0.15, 0.1, 30);
const head = new OrthographicCamera(-1.03, 1.03, 3.35, 1.29, 0.1, 30);
for (const cam of [head, camera]) cam.position.z = 10;
const scene = new Scene();
scene.add(new HemisphereLight(0xfffaff, 0xe1ccff, 1.8));
for (const [x, y, z, color, power] of [
  [-4, 7, 5, 0xfff3e4, 2.15],
  [4, 3, 4, 0xb4d7ff, 1.25],
  [2, 5, -4, 0xf2ddff, 3.2],
]) {
  const light = new DirectionalLight(color, power);
  light.position.set(x, y, z);
  scene.add(light);
}
let gpuUnavailable = false;
function context() {
  if (gpuUnavailable) throw Error("WebGL2 unavailable");
  if (!renderer) {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) {
      gpuUnavailable = true;
      throw Error("WebGL2 unavailable");
    }
    renderer = new WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: true,
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.addEventListener("webglcontextlost", () => {
      for (const a of live.values()) a.slot.removeAttribute("data-ready");
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      for (const a of live.values()) a.dirty = true;
      schedule();
    });
  }
  return renderer;
}
// Retain shared geometry until every live actor and pending snapshot has released it.
function trim(limit = mobile ? 5 : 9) {
  for (const [url, item] of cache) {
    if (cache.size <= limit) break;
    if (item.users || !item.model) continue;
    cache.delete(url);
    item.model.scene.traverse((n) => {
      n.geometry?.dispose();
      n.skeleton?.dispose();
      n.material?.dispose();
    });
  }
}
function acquire(url, a) {
  let item = cache.get(url);
  if (!item) {
    item = { users: 0 };
    item.ready = loader
      .loadAsync(url)
      .then((model) => (item.model = model))
      .catch((err) => {
        cache.delete(url);
        throw err;
      });
  }
  cache.delete(url);
  cache.set(url, item);
  item.users++;
  a.refs.push(item);
  return item.ready;
}
function release(a) {
  a.cancelled = true;
  a.mixer?.stopAllAction();
  if (a.root) a.mixer.uncacheRoot(a.root);
  a.root?.traverse((n) => n.skeleton?.dispose());
  for (const m of a.owned) m.dispose();
  for (const item of a.refs) item.users--;
  a.refs = [];
  a.owned = [];
  trim();
}
async function dress(a, portrait) {
  context();
  const info = registry[a.key],
    gear = info.accessories[a.look.gear];
  const [model, item] = await Promise.all([
    acquire(portrait ? info.portrait : info.body, a),
    gear && acquire(gear.url, a),
  ]);
  if (a.cancelled) {
    trim();
    return;
  }
  a.root = clone(model.scene);
  a.model = model;
  const replacements = new Map();
  a.root.traverse((n) => {
    if (n.isSkinnedMesh) n.frustumCulled = false;
    if (!n.material) return;
    for (const [channel, names] of Object.entries(info.materials)) {
      if (!a.look[channel] || !names.includes(n.material.name)) continue;
      if (!replacements.has(n.material)) {
        const copy = n.material.clone();
        copy.color.set(a.look[channel]);
        replacements.set(n.material, copy);
        a.owned.push(copy);
      }
      n.material = replacements.get(n.material);
    }
  });
  if (item) a.root.getObjectByName(gear.socket).add(item.scene.clone());
  a.mixer = new AnimationMixer(a.root);
}
function render(a, size, portrait = false) {
  const gl = context(),
    canvas = gl.domElement;
  if (canvas.width !== size) gl.setSize(size, size, false);
  scene.add(a.root);
  try {
    gl.render(scene, portrait ? head : camera);
  } finally {
    scene.remove(a.root);
  }
  return canvas;
}
export async function snapshot(key, look, portrait = true, size = 160) {
  const a = { key, look, refs: [], owned: [] };
  try {
    await dress(a, portrait);
    a.mixer
      .clipAction(a.model.animations.find((c) => c.name === "Idle"))
      .play();
    a.mixer.update(0);
    return render(a, size, portrait).toDataURL("image/webp", 0.92);
  } finally {
    release(a);
    for (const actor of live.values()) actor.dirty = true;
    schedule();
  }
}
let queue = Promise.resolve();
const visibleImage = new IntersectionObserver((entries) => {
  for (const { target: slot, isIntersecting } of entries) {
    if (!slot.isConnected) {
      visibleImage.unobserve(slot);
      continue;
    }
    if (!isIntersecting) continue;
    visibleImage.unobserve(slot);
    queue = queue
      .then(async () => {
        if (!slot.isConnected || live.has(slot)) return;
        const { character: key, look } = slot.dataset;
        const cue = slot.hasAttribute("data-full");
        const id = key + look + !!cue;
        if (!images.has(id)) {
          images.set(
            id,
            await snapshot(key, JSON.parse(look), !cue, cue ? 400 : 160),
          );
          if (images.size > 48) images.delete(images.keys().next().value);
        }
        const img = slot.querySelector("img");
        if (img && slot.isConnected) {
          img.src = images.get(id);
          slot.dataset.painted = "1";
        }
      })
      .catch(() => {});
  }
});
export function portraits(slots) {
  visibleImage.disconnect();
  for (const el of slots) visibleImage.observe(el);
}
function play(a, cue) {
  const name = clipFor(a.key, cue);
  const next = a.mixer.clipAction(
    a.model.animations.find((c) => c.name === name),
  );
  if (a.action && a.action !== next) {
    a.action.fadeOut(0.15);
    next.reset().fadeIn(0.15);
  } else next.reset();
  if (name !== "Idle") {
    next.setLoop(LoopOnce, 1);
    next.clampWhenFinished = true;
  }
  a.action = next.play();
  a.slot.dataset.clip = name;
  a.dirty = true;
  schedule();
}
function draw(a, dt) {
  if (
    a.slot.dataset.clip !== "Idle" &&
    a.action.time >= a.action.getClip().duration - 0.16
  )
    play(a, "idle");
  if (!reduced.matches || a.slot.dataset.clip !== "Idle") a.mixer.update(dt);
  a.root.rotation.y = a.yaw;
  const size = Math.min(
    mobile ? 520 : 800,
    Math.max(80, Math.round(a.slot.clientWidth * quality)),
  );
  const canvas = render(a, size);
  if (a.canvas !== canvas) {
    if (a.canvas.width !== size) a.canvas.width = a.canvas.height = size;
    const ctx = a.canvas.getContext("2d");
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(canvas, 0, 0);
  }
  a.slot.setAttribute("data-ready", "");
  a.dirty = false;
}
function active(a) {
  return (
    a.visible &&
    a.action &&
    a.slot.isConnected &&
    (a.dirty || !reduced.matches || a.slot.dataset.clip !== "Idle")
  );
}
function schedule() {
  if (!frame && !document.hidden && [...live.values()].some(active))
    frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  if (document.hidden) return;
  const actors = [...live.values()].filter(active);
  if (!actors.length) return;
  const fps = actors.some((a) => a.studio || a.dirty)
    ? 60
    : actors.some((a) => a.slot.dataset.clip !== "Idle")
      ? 30
      : 18;
  // Advance by the requested interval, not the next display refresh.
  // Otherwise e.g. 144 Hz rounds a 60 Hz target down to 48 Hz.
  const interval = 1000 / fps;
  if (now >= due - 0.5 || actors.some((a) => a.dirty)) {
    due = Math.max(due, now - interval * 0.95) + interval;
    if (due > now + interval) due = now + interval;
    const elapsed = now - previous;
    previous = now;
    for (const a of actors) {
      try {
        draw(a, Math.min(0.065, elapsed / 1000));
      } catch {
        detach(a);
      }
    }
    if (fps === 60 && elapsed > 30 && elapsed < 150)
      quality = Math.max(1, quality - 0.045);
  }
  schedule();
}
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const a = live.get(entry.target);
    if (!a) continue;
    a.visible = entry.isIntersecting;
    if (!a.visible) continue;
    if (!a.started) {
      a.started = true;
      dress(a, false)
        .then(() => {
          if (a.cancelled) return;
          a.canvas = a.group
            ? document.createElement("canvas")
            : context().domElement;
          a.canvas.setAttribute("aria-hidden", "true");
          a.slot.append(a.canvas);
          play(a, a.slot.dataset.cue);
        })
        .catch(() => {
          if (!a.cancelled) {
            a.slot.dataset.failed = "1";
            detach(a);
          }
        });
    }
    schedule();
  }
});
function detach(a) {
  observer.unobserve(a.slot);
  live.delete(a.slot);
  a.abort.abort();
  a.canvas?.remove();
  a.slot.removeAttribute("data-ready");
  release(a);
}
export function keep(slots) {
  for (const a of live.values())
    if (!slots.includes(a.slot) || a.group !== slots.length > 1) detach(a);
  if (!live.size) {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(cleanup);
    cleanup = setTimeout(() => {
      trim(0);
      renderer?.renderLists.dispose();
      renderer?.setSize(1, 1, false);
    }, 20000);
  }
}
export function present(slots) {
  if (slots.length) clearTimeout(cleanup);
  for (const slot of slots) {
    const current = live.get(slot);
    if (current) {
      if (current.action) play(current, slot.dataset.cue);
      continue;
    }
    const key = slot.dataset.character;
    const a = {
      slot,
      key,
      studio: !!slot.closest(".v3-stage"),
      look: clean(key, JSON.parse(slot.dataset.look || "{}")),
      group: slots.length > 1,
      yaw: Number(slot.dataset.yaw || 0),
      refs: [],
      owned: [],
      abort: new AbortController(),
    };
    live.set(slot, a);
    const opts = { signal: a.abort.signal };
    if (a.studio) {
      const resize = new ResizeObserver(() => {
        a.dirty = true;
        schedule();
      });
      resize.observe(slot);
      a.abort.signal.addEventListener("abort", () => resize.disconnect(), {
        once: true,
      });
    }
    slot.addEventListener(
      "rotate",
      () => {
        a.yaw = Number(slot.dataset.yaw);
        a.dirty = true;
        schedule();
      },
      opts,
    );
    const host = slot.closest(".lead-actor,.waiting-lobby,.result-character");
    if (host) {
      host.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType === "touch") return;
          const rect = host.getBoundingClientRect();
          a.yaw = ((e.clientX - rect.left) / rect.width - 0.5) * 0.97;
        },
        opts,
      );
      host.addEventListener("pointerleave", () => (a.yaw = 0), opts);
      host.addEventListener(
        "click",
        () => {
          if (a.action) play(a, slot.dataset.cue);
        },
        opts,
      );
    }
    observer.observe(slot);
  }
}
document.addEventListener("visibilitychange", () => {
  previous = due = 0;
  schedule();
});
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    keep([]);
    trim(0);
    renderer?.dispose();
  }
});
