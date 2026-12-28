import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {avatarLayout} from '../src/lobby-3d.js';
const keys=['kairo','velis','raven','lynx','orion','zyne'];
async function load(f){const b=await fs.readFile(new URL('../public/lounge3d/'+f+'.glb',import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')}
test('50 real actors fit distinct physical slots, actual cap and equal height',()=>{
 const slots=avatarLayout(75);assert.equal(slots.length,50);
 assert.equal(slots.filter(x=>x.seated).length,3);
 assert.equal(new Set(slots.map(s=>[s.x,s.y,s.z].join(','))).size,50);
 assert.ok(slots.every(s=>s.height===1.54&&Number.isFinite(s.x)&&Number.isFinite(s.z)));
});
test('six real Blender skinned walk and seated idle assets have physical bounds, distinct clips and palette masks',async()=>{
 const signatures=new Set();
 for(const key of keys){
  const stand=await load(key),seat=await load(key+'-sit');
  const a=new THREE.Box3().setFromObject(stand.scene,true),b=new THREE.Box3().setFromObject(seat.scene,true);
  assert.ok(a.max.y-a.min.y>1.50&&a.max.y-a.min.y<1.58);
  assert.ok(b.max.y<1.58&&b.min.y>-.02,'baked seated pose must not be re-scaled');
  const walk=await load(key+'-walk'),idle=await load(key+'-sit-idle');
  const wc=walk.animations.find(x=>x.name==='LobbyWalk'),ic=idle.animations.find(x=>x.name==='LobbySitIdle');assert.ok(wc&&ic);
  assert.ok(wc.tracks.some(t=>/LegL.*quaternion/.test(t.name))&&wc.tracks.some(t=>/ShinR.*quaternion/.test(t.name)));
  assert.ok(ic.tracks.some(t=>/Chest.*scale/.test(t.name)));assert.ok(ic.tracks.some(t=>/EyeL.*scale/.test(t.name)));
  signatures.add(wc.tracks.filter(t=>/LegL|ShinR|Chest/.test(t.name)).map(t=>Array.from(t.values).slice(0,20).join(',')).join('|'));
  const mix=new THREE.AnimationMixer(walk.scene);mix.clipAction(wc).play();mix.update(wc.duration*.32);walk.scene.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(walk.scene,true);assert.ok(box.min.y>-.04&&box.min.y<.04);
  assert.ok(box.max.y-box.min.y>1.42&&box.max.y-box.min.y<1.68);
  let mask=0;for(const model of [stand,seat,walk,idle])model.scene.traverse(o=>{if(o.isMesh&&o.geometry.getAttribute('color_1'))mask++});
  assert.equal(mask,4,'both real vertex palette masks kept in every pose/motion variant');
 }
 assert.equal(signatures.size,6);
});

