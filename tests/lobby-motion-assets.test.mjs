import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {avatarLayout,safeDrift,roomClearance,walkOffset,chooseWalkActors,WALK_RADIUS,SEAT_RADIUS,createLobbyMotionRig,seatArrivalPlan,seatArrivalPose,seatGaitTime,cacheSeatMotionBones,restoreSeatArrivalStyle,applySeatArrivalStyle} from '../src/lobby-3d.js';
const keys=['kairo','velis','raven','lynx','orion','zyne'];
async function load(f){const b=await fs.readFile(new URL('../public/lounge3d/'+f+'.glb',import.meta.url));return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')}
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


test('all 50 true-sized actors have stable nonintersecting room slots and deterministic gait turns',()=>{
 for(const portrait of [false,true]){
  const full=avatarLayout(50,portrait);assert.equal(full.length,50);
  for(const count of [1,3,4,12,13,40,50,75]){
   const slots=avatarLayout(count,portrait);assert.deepEqual(slots,full.slice(0,Math.min(count,50)),'join/leave threshold keeps anchors');
   const actors=slots.map((o,i)=>({...o,i,id:'peer-'+((i*73)%97),key:keys[(i*5)%keys.length]}));
   actors.forEach(o=>o.drift=safeDrift(o,actors));
   for(const o of actors.filter(a=>!a.seated))assert.ok(roomClearance(o.x,o.z)+1e-7>=WALK_RADIUS+o.drift*1.22+.03,'furniture/wall keepout for '+o.i);
   for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){const a=actors[i],b=actors[j],required=(a.seated?SEAT_RADIUS:WALK_RADIUS)+(b.seated?SEAT_RADIUS:WALK_RADIUS)+1.22*(a.drift+b.drift)+(a.seated&&b.seated?0:.03);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)+1e-7>=required,'nonintersect envelope '+portrait+' '+i+'/'+j);}
   for(const cap of [3,6,12]){const candidates=actors.filter(a=>!a.seated),seen=new Set(),epochs=Math.ceil(candidates.length/cap)+1;
    for(let epoch=0;epoch<epochs;epoch++){const chosen=chooseWalkActors(candidates,epoch,cap),active=new Set(chosen.map(a=>a.id));chosen.forEach(a=>seen.add(a.id));assert.ok(chosen.length<=cap);
     for(let i=0;i<=16;i++){const phase=i/16,fade=Math.min(1,phase/.10,(1-phase)/.12),envelope=fade*fade*(3-2*fade),t=(epoch+phase)*8500;
      const positions=actors.map(a=>{const {dx,dz}=walkOffset(t,a.i,a.drift,active.has(a.id)?envelope:0);if(i===0||i===16)assert.ok(Math.hypot(dx,dz)<1e-7);return {...a,x:a.x+dx,z:a.z+dz}});
      for(const a of positions.filter(a=>!a.seated))assert.ok(roomClearance(a.x,a.z)>=WALK_RADIUS-.00001);
      for(let a=0;a<positions.length;a++)for(let b=a+1;b<positions.length;b++){let q=positions[a],u=positions[b];assert.ok(Math.hypot(q.x-u.x,q.z-u.z)+1e-7>=(q.seated?SEAT_RADIUS:WALK_RADIUS)+(u.seated?SEAT_RADIUS:WALK_RADIUS));}
     }
    }
    assert.equal(seen.size,candidates.length,'every real participant receives a walking turn');
   }
  }
 }
});

test('deterministic production motion rig selection advances all six distinct walking and seated clips independently of GPU',async()=>{
 for(const key of keys){for(const seated of [false,true]){
  const asset=await load(key+(seated?'-sit-idle':'-walk'));
  const a=createLobbyMotionRig(asset,seated,0),b=createLobbyMotionRig(asset,seated,2);
  assert.ok(a&&b);assert.equal(a.action.getClip().name,seated?'LobbySitIdle':'LobbyWalk');
  const root=a.model.getObjectByName(seated?'Chest':'LegL');assert.ok(root,key);
  const other=b.model.getObjectByName(seated?'Chest':'LegL');assert.notEqual(root,other);
  a.mixer.update(0);b.mixer.update(0);const before=root.quaternion.clone(),scale=root.scale.clone(),otherBefore=other.quaternion.clone();
  a.mixer.update(a.action.getClip().duration*.29);
  assert.ok(before.angleTo(root.quaternion)>1e-4||scale.distanceTo(root.scale)>1e-4,key+' actual pose changes');
  assert.deepEqual(otherBefore.toArray(),other.quaternion.toArray(),'independent cloned skeleton');
  a.mixer.stopAllAction();b.mixer.stopAllAction();a.mixer.uncacheRoot(a.model);b.mixer.uncacheRoot(b.model);
 }}
});

test('all six distinct seat approaches are continuous, collision checked and end at exact seats',()=>{
 for(const key of keys){
  const plans=[0,1,2].map(slot=>seatArrivalPlan(slot,key));
  for(const plan of plans){
   const target=avatarLayout(3)[plan.slot],end=seatArrivalPose(plan,plan.duration,target.y);
   assert.equal(end.phase,'done');assert.ok(Math.abs(end.x-target.x)<1e-6&&Math.abs(end.z-target.z)<1e-6);assert.equal(end.y,target.y);assert.equal(end.blend,1);
   const steps=Math.ceil(plan.duration*120);
   let before=seatArrivalPose(plan,0,target.y);const beats=new Set();
   for(let n=1;n<=steps;n++){const pose=seatArrivalPose(plan,plan.duration*n/steps,target.y);
    assert.ok(Math.hypot(pose.x-before.x,pose.z-before.z,pose.y-before.y)<.04,key+' no teleport');before=pose;
    if(pose.motionStage)beats.add(pose.motionStage);
    if(pose.phase==='walk'||pose.phase==='turn')assert.ok(roomClearance(pose.x,pose.z)>=WALK_RADIUS+.03-1e-6,key+' walk only clear floor');
    for(const prior of plans.slice(0,plan.slot)){const seated=seatArrivalPose(prior,prior.duration);assert.ok(Math.hypot(pose.x-seated.x,pose.z-seated.z)+1e-6>=pose.radius+SEAT_RADIUS,key+' occupied seat separation');}
    for(const pending of plans.slice(plan.slot+1)){const stand=seatArrivalPose(pending,0);assert.ok(Math.hypot(pose.x-stand.x,pose.z-stand.z)+1e-6>=pose.radius+WALK_RADIUS,key+' waiting occupant separation');}
   }
   assert.deepEqual([...beats],['prepare','flight','settle']);
  }
 }
});
test('actual six rig arrivals have distinct articulated poses, bounded support/seat clearance and no accumulated pose error',async()=>{
 const manifest=JSON.parse(await fs.readFile(new URL('../public/lounge3d/motion-manifest.json',import.meta.url)));
 const styles=new Set(),signatures=new Set(),point=new THREE.Vector3();
 for(const key of keys){
  const walk=await load(key+'-walk'),seat=await load(key+'-sit-idle'),meta=manifest.find(m=>m.key===key);
  const rig=createLobbyMotionRig(walk,false,0),group=new THREE.Group();group.add(rig.model);
  const sit=rig.mixer.clipAction(seat.animations.find(a=>a.name==='LobbySitIdle'));sit.play();sit.paused=true;sit.time=0;rig.action.paused=true;
  const walker={...rig,group},plan=seatArrivalPlan(1,key),duration=rig.action.getClip().duration;
  const sample=(t)=>{
   const pose=seatArrivalPose(plan,t,meta.seatOffset);group.position.set(pose.x,pose.y,pose.z);group.rotation.y=pose.yaw;
   restoreSeatArrivalStyle(walker);rig.action.time=seatGaitTime(plan,pose,duration);rig.action.setEffectiveWeight(1-pose.blend);sit.setEffectiveWeight(pose.blend);rig.mixer.update(0);
   applySeatArrivalStyle(walker,plan,pose);group.updateMatrixWorld(true);return pose;
  };
  const signature=[];styles.add(plan.profile.style);
  for(const p of [.12,.40,.62,.9]){sample(plan.duration-plan.sit+plan.sit*p);signature.push(...['Chest','Head','LegL','LegR','ArmL','WingL','Tail','Silk'].flatMap(n=>rig.model.getObjectByName(n)?.quaternion.toArray().map(x=>Math.round(x*10000))??[]))}
  signatures.add(signature.join(','));
  const sameTime=plan.duration-plan.sit+plan.sit*plan.profile.prep*.86;
  sample(sameTime);const before=Object.values(cacheSeatMotionBones(rig.model)).map(b=>b.quaternion.toArray());
  for(let i=0;i<20;i++)sample(sameTime);
  assert.deepEqual(Object.values(cacheSeatMotionBones(rig.model)).map(b=>b.quaternion.toArray()),before,key+' repeated samples do not accumulate rotations');
  const steps=Math.ceil(plan.duration*30);let bottom=null;
  for(let n=0;n<=steps;n++){
   const p=sample(plan.duration*n/steps),box=new THREE.Box3().setFromObject(group,true);
   if(p.phase==='walk'||p.phase==='turn'||p.motionStage==='prepare')assert.ok(box.min.y>=-.025,key+' support does not penetrate floor');
   if(bottom!==null)assert.ok(Math.abs(box.min.y-bottom)<.14,key+' smooth skinned height');bottom=box.min.y;
   let radius=0;group.traverse(o=>{if(o.isMesh)for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);radius=Math.max(radius,Math.hypot(point.x-p.x,point.z-p.z))}});
   assert.ok(radius<=p.radius+.001,key+' actual vertices stay in reserved scene radius');
  }
  const target=createLobbyMotionRig(seat,true,0);target.mixer.update(0);
  for(const name of ['LegL','LegR','ShinL','ShinR','Chest','Head']){
   const a=rig.model.getObjectByName(name),b=target.model.getObjectByName(name);
   assert.ok(a.quaternion.clone().normalize().angleTo(b.quaternion.clone().normalize())<.003,key+' seamless exact seated idle '+name);
  }
  rig.mixer.stopAllAction();target.mixer.stopAllAction();
 }
 assert.equal(styles.size,6);assert.equal(signatures.size,6);
});
test('all six actual walk rigs accept the matching seated pose clip with no skeleton swap at final blend',async()=>{
 for(const key of keys){const walk=await load(key+'-walk'),seat=await load(key+'-sit-idle');
  const moving=createLobbyMotionRig(walk,false,0),seated=createLobbyMotionRig(seat,true,0);
  const sit=moving.mixer.clipAction(seated.action.getClip());sit.play();sit.paused=true;sit.time=0;sit.setEffectiveWeight(1);moving.action.setEffectiveWeight(0);moving.mixer.update(0);seated.mixer.update(0);
  for(const name of ['LegL','LegR','ShinL','ShinR','Chest','Head']){const a=moving.model.getObjectByName(name),b=seated.model.getObjectByName(name);assert.ok(a&&b);const qa=a.quaternion.clone().normalize(),qb=b.quaternion.clone().normalize();assert.ok(qa.angleTo(qb)<.003,key+' '+name+' matching final seated pose');}
  moving.mixer.stopAllAction();seated.mixer.stopAllAction();
 }
});
