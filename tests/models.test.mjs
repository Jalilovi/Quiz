import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { validateBytes } from "gltf-validator";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AnimationMixer, Box3, Vector3 } from "three";
import manifest from "./models.json" with { type: "json" };

for (const [name, spec] of Object.entries(manifest))
  test(name, async () => {
    const bytes = fs.readFileSync("public/models/" + name + ".glb");
    assert.equal(createHash("sha256").update(bytes).digest("hex"), spec.sha256);
    const { issues } = await validateBytes(new Uint8Array(bytes));
    console.log(
      name,
      issues.numErrors,
      "errors",
      issues.numWarnings,
      "warnings",
    );
    assert.equal(issues.numErrors, 0);
    const { scene, animations } = await new GLTFLoader().parseAsync(
      Uint8Array.from(bytes).buffer,
      "",
    );
    assert.deepEqual(
      animations.map((c) => c.name),
      spec.clips,
    );
    for (const node of ["Orion_Book", "Kairo_Screen", "Orion_Hat"])
      scene.getObjectByName(node)?.removeFromParent();
    const mixer = new AnimationMixer(scene),
      bounds = new Box3(),
      idle = new Box3();
    for (const clip of animations) {
      assert.ok(clip.validate() && clip.duration > 0);
      const action = mixer.clipAction(clip).play();
      const samples = new Set();
      for (let i = 0; i <= 8; i++) {
        mixer.setTime((i * clip.duration) / 8);
        scene.updateMatrixWorld(true);
        const b = new Box3().setFromObject(scene, true);
        assert.ok([...b.min, ...b.max].every(Number.isFinite));
        const pose = [];
        scene.traverse((n) => {
          if (n.isBone) pose.push(...n.matrixWorld.elements);
        });
        assert.ok(pose.length > 0 && pose.every(Number.isFinite));
        samples.add(JSON.stringify(pose));
        if (clip.name === "Idle") idle.union(b);
        if (!["Sit", "Stand", "Read", "Present", "Walk"].includes(clip.name))
          bounds.union(b);
      }
      assert.ok(samples.size > 1, clip.name);
      action.stop();
    }
    console.log(
      name,
      "idle",
      ...[idle.min, idle.max, bounds.min, bounds.max].map((v) =>
        v.toArray().map((x) => +x.toFixed(3)),
      ),
    );
  });
