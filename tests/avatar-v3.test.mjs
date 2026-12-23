import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AnimationMixer, Box3 } from "three";
import { registry, clean, resolveKey } from "../src/avatars.js";
import { cues, clipFor } from "../src/cast.js";

async function load(url) {
  const data = readFileSync("public/" + url);
  return new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, "");
}
test("Explicit Orion and safe defaults", () => {
  assert.equal(resolveKey("book"), "book");
  assert.equal(resolveKey("Orion"), "book");
  assert.equal(resolveKey("Raven"), "eraser");
  assert.equal(resolveKey(null), "globe");
  assert.deepEqual(
    clean("book", { eye: "bad", fur: "#abcdef", gear: "Beret" }),
    { fur: "#abcdef" },
  );
  assert.equal(Object.keys(registry).length, 6);
});
for (const [key, r] of Object.entries(registry))
  test(r.name, async () => {
    const gear = Object.values(r.accessories);
    assert.equal(gear.length, 7);
    const items = await Promise.all(gear.map((g) => load(g.url)));
    for (const path of [r.body, r.portrait]) {
      const { scene, animations } = await load(path);
      const names = new Set(animations.map((c) => c.name));
      assert.deepEqual(names, new Set(r.animations));
      for (const cue of cues) assert.ok(names.has(clipFor(key, cue)));
      const materials = new Set();
      scene.traverse((n) => {
        if (n.material) materials.add(n.material.name);
      });
      for (const id of Object.values(r.materials).flat())
        assert.ok(materials.has(id), id);
      const mixer = new AnimationMixer(scene);
      for (const clip of animations) {
        assert.ok(clip.validate() && clip.duration > 0);
        mixer.clipAction(clip).play();
        mixer.setTime(clip.duration * 0.48);
        scene.updateMatrixWorld(true);
        assert.ok(Number.isFinite(new Box3().setFromObject(scene, true).max.y));
        mixer.stopAllAction();
      }
      for (const [index, item] of items.entries()) {
        const socket = scene.getObjectByName(gear[index].socket);
        assert.ok(socket);
        socket.add(item.scene);
        scene.updateMatrixWorld(true);
        const box = new Box3().setFromObject(item.scene);
        assert.ok(
          !box.isEmpty() && box.min.y > 1 && box.max.y < 4,
          gear[index].url,
        );
        item.scene.removeFromParent();
      }
    }
  });
