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
import { modelFor, clipFor } from "./cast.js";

// One context. A single actor uses it directly. Only podiums composite into 2D canvases.
const live = new Map(),
  cache = new Map(),
  loader = new GLTFLoader();
const mobile = matchMedia("(max-width: 720px), (pointer: coarse)").matches;
let renderer,
  failed = false,
  frame = 0,
  previous = 0,
  cleanup,
  quality = mobile ? 1.25 : Math.min(2, devicePixelRatio * 1.45);
const camera = new OrthographicCamera(-2.08, 2.08, 4.03, -0.13, 0.1, 30);
camera.position.set(0, 0.55, 10);
camera.lookAt(0, 0, 0);
const scene = new Scene();
scene.add(new HemisphereLight(0xfffaff, 0xe1ccff, 1.8));
for (const [pos, color, power] of [
  [[-4, 7, 5], 0xfff3e4, 2.15],
  [[4, 3, 4], 0xb4d7ff, 1.25],
  [[2, 5, -4], 0xf2ddff, 3.2],
]) {
  const light = new DirectionalLight(color, power);
  light.position.set(...pos);
  scene.add(light);
}
function context() {
  if (renderer) return renderer;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: !mobile,
    powerPreference: "low-power",
  });
  if (!gl) throw Error("WebGL2 unavailable");
  renderer = new WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: !mobile,
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0, 0);
  canvas.addEventListener("webglcontextlost", fallback);
  return renderer;
}
function fallback() {
  failed = true;
  keep([]);
}
function release(entry) {
  entry.scene.traverse((n) => {
    n.geometry?.dispose();
    n.skeleton?.dispose();
    for (const m of [n.material].flat()) m?.dispose();
  });
}
function trim(limit) {
  for (const [key, entry] of cache) {
    if (cache.size <= limit) break;
    if (!entry.model || [...live.values()].some((actor) => actor.key === key))
      continue;
    cache.delete(key);
    release(entry.model);
  }
}
function load(key) {
  let entry = cache.get(key);
  if (!entry) {
    entry = {};
    entry.promise = loader
      .loadAsync("./models/" + modelFor(key) + ".glb")
      .then((model) => {
        entry.model = model;
        for (const group of ["Orion_Book", "Orion_Hat", "Kairo_Screen"]) {
          const part = model.scene.getObjectByName(group);
          if (part) part.visible = false;
        }
        // Bounding spheres from the bind pose do not cover the moving fingers/ears.
        model.scene.traverse((n) => {
          if (n.isSkinnedMesh) n.frustumCulled = false;
        });
        trim(live.size ? (mobile ? 2 : 3) : 0);
        return model;
      })
      .catch((err) => {
        cache.delete(key);
        throw err;
      });
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.promise;
}
function react(actor) {
  if (!actor.mixer) return;
  const { slot, key, mixer, model } = actor;
  const cue = slot.dataset.cue || "select";
  const name = clipFor(key, cue);
  const next = mixer.clipAction(model.animations.find((a) => a.name === name));
  if (actor.action && actor.action !== next) actor.action.fadeOut(0.19);
  next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
  if (name !== "Idle") {
    next.setLoop(LoopOnce, 1);
    next.clampWhenFinished = true;
  }
  if (actor.action && actor.action !== next) next.fadeIn(0.19);
  actor.action = next.play();
  slot.dataset.clip = name;
}
function draw(actor, dt) {
  const { slot, canvas, mixer, root, action } = actor;
  if (
    action.getClip().name !== "Idle" &&
    action.time >= action.getClip().duration - 0.21
  ) {
    action.fadeOut(0.21);
    actor.action = mixer
      .clipAction(actor.model.animations.find((a) => a.name === "Idle"))
      .reset()
      .fadeIn(0.21)
      .play();
    slot.dataset.clip = "Idle";
  }
  mixer.update(dt);
  const target = actor.yaw ?? (slot.closest(".lead-actor") ? -0.19 : 0);
  root.rotation.y += (target - root.rotation.y) * Math.min(1, dt * 8);
  const size = Math.min(
    mobile ? 400 : 640,
    Math.max(64, Math.round(slot.clientWidth * quality)),
  );
  if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
  scene.add(root);
  try {
    renderer.render(scene, camera);
    if (canvas !== renderer.domElement) {
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(renderer.domElement, 0, 0);
    }
  } finally {
    scene.remove(root);
  }
  if (!slot.hasAttribute("data-ready")) slot.setAttribute("data-ready", "");
}
function schedule() {
  if (
    !frame &&
    !document.hidden &&
    [...live.values()].some((a) => a.visible && a.mixer)
  )
    frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  if (document.hidden) return;
  const fps = [...live.values()].every((a) => a.slot.dataset.clip === "Idle")
    ? 16
    : live.size > 1 || mobile
      ? 24
      : 30;
  if (now - previous >= 1000 / fps - 1) {
    const delta = Math.min(0.075, (now - previous) / 1000);
    previous = now;
    const start = performance.now();
    try {
      for (const a of live.values())
        if (a.visible && a.mixer && a.slot.isConnected) draw(a, delta);
    } catch {
      fallback();
      return;
    }
    if ((performance.now() - start > 45 || delta > 0.065) && quality > 1)
      quality = Math.max(1, quality - 0.125);
  }
  schedule();
}
async function prepare(actor) {
  if (actor.started || failed) return;
  actor.started = true;
  const { slot, key } = actor;
  try {
    const gl = context();
    const model = await load(key);
    if (live.get(slot) !== actor) return;
    const root = clone(model.scene);
    const canvas = actor.group
      ? document.createElement("canvas")
      : gl.domElement;
    Object.assign(actor, {
      model,
      root,
      mixer: new AnimationMixer(root),
      canvas,
    });
    canvas.setAttribute("aria-hidden", "true");
    slot.append(canvas);
    react(actor);
    schedule();
  } catch {
    if (!renderer) fallback();
    else if (live.get(slot) === actor) detach(actor);
  }
}
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const actor = live.get(entry.target);
    if (!actor) continue;
    actor.visible = entry.isIntersecting;
    if (actor.visible) {
      prepare(actor);
      schedule();
    }
  }
});
function detach(a) {
  live.delete(a.slot);
  observer.unobserve(a.slot);
  a.abort.abort();
  a.canvas?.remove();
  a.slot.removeAttribute("data-ready");
  delete a.slot.dataset.clip;
  a.mixer?.stopAllAction();
  if (a.root) {
    a.mixer.uncacheRoot(a.root);
    a.root.traverse((n) => n.skeleton?.dispose());
  }
}
export function keep(slots) {
  for (const actor of live.values())
    if (!slots.includes(actor.slot)) detach(actor);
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
  if (failed || !slots.length) return;
  clearTimeout(cleanup);
  for (const slot of slots) {
    if (live.has(slot)) {
      react(live.get(slot));
      continue;
    }
    const actor = {
      slot,
      key: slot.dataset.character,
      abort: new AbortController(),
      group: slots.length > 1,
    };
    live.set(slot, actor);
    const parent = slot.closest(
      ".lead-actor,.avatar-card,.waiting-lobby,.result-character",
    );
    if (parent) {
      const options = { signal: actor.abort.signal };
      parent.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType === "touch") return;
          const rect = parent.getBoundingClientRect();
          actor.yaw = ((e.clientX - rect.left) / rect.width - 0.5) * 0.97;
        },
        options,
      );
      parent.addEventListener(
        "pointerleave",
        () => (actor.yaw = null),
        options,
      );
      if (!parent.matches(".avatar-card"))
        parent.addEventListener("click", () => react(actor), options);
    }
    observer.observe(slot);
  }
}
document.addEventListener("visibilitychange", () => {
  previous = 0;
  schedule();
});
window.addEventListener("pagehide", (e) => {
  if (e.persisted) return;
  keep([]);
  trim(0);
  renderer?.dispose();
});
