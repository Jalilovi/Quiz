import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';

import {createReactionIcon,hasReactionIcon} from './lobby-reaction-icons.js';
import {activateLiteLobby,warmLiteLobby} from './lobby-lite.js';
import {SEAT_MOTION_PROFILES,smooth,stepProgress,floorHeight,seatGestureWeights} from './lobby-arrival-motion.js';
const MODEL_KEYS=['kairo','velis','raven','lynx','orion','zyne'];
const WALK_SPEED={kairo:.49,velis:.80,raven:.50,lynx:.63,orion:.17,zyne:.53};
const HEIGHT=1.54, CAP=50;
const stationary=[
  [0,.5,1.48,Math.PI],[-1.30,.5,1.48,Math.PI],[1.30,.5,1.48,Math.PI]
];
// Conservative actual GLB envelopes: sampled walk + every allowed accessory
// reach <= .747m; seated idle <= .627m. Rounded to .80/.65m including margin.
export const WALK_RADIUS=.80,SEAT_RADIUS=.65;
export const ROOM_KEEPOUTS=Object.freeze([
 [-2.44,2.44,1.43,2.81],    // couch
 [-1.225,1.225,-1.57,-.75], // coffee table
 [-2.355,2.355,-4.51,-3.61],// media console
 [-6.9,-5.9,-2.445,-1.155],[5.9,6.9,-2.445,-1.155], // side cabinets
 [-6.74,-6.06,-3.64,-2.96],[6.06,6.74,-3.64,-2.96]  // floor lamps
]);
export function roomClearance(x,z){return Math.min(7.4-Math.abs(x),z+4.81,15.19-z,...ROOM_KEEPOUTS.map(([l,r,t,b])=>Math.hypot(Math.max(l-x,0,x-r),Math.max(t-z,0,z-b))))}
const slot=(x,z)=>[x,.08,z,x>0?-1.08:1.08];
const sparse=[slot(-4.5,1.85),slot(4.5,1.85),slot(-2.7,.05),slot(2.7,.05),slot(-4.5,-1.75),slot(4.5,-1.75),slot(-4.5,.05),slot(4.5,.05),slot(-.9,5.45)];
const dense=[];
for(const z of [-3.55,-1.75,.05,1.85,3.65,5.45,7.25,9.05])for(const x of [-6.3,-4.5,-2.7,-.9,.9,2.7,4.5,6.3])if(roomClearance(x,z)>=.84)dense.push(slot(x,z));
dense.push(slot(0,-2.58));
const portraitDense=[];
for(const z of [-2,-.2,1.6])for(const x of [-5.4,-3.6,3.6,5.4])if(roomClearance(x,z)>=.84)portraitDense.push(slot(x,z));
for(const x of [-3.6,3.6])portraitDense.push(slot(x,-3.8));
for(const z of [3.4,5.2])for(const x of [-5.4,5.4])portraitDense.push(slot(x,z));
for(const z of [3.75,5.55,7.35,9.15,10.95,12.75])for(const x of [-3.6,-1.8,0,1.8,3.6])portraitDense.push([x,.08,z,(Math.round((x+6)*3+z*2)%3===0?Math.PI:0)+(x>0?.4:-.4)]);
portraitDense.push(slot(0,-2.58));
// Make sparse positions the prefix of each dense grid: join/leave doesn't
// relocate existing players when crossing 12. Rotate device intentionally relayouts.
const portraitSparse=[slot(-3.6,1.6),slot(3.6,1.6),slot(-3.6,-.2),slot(3.6,-.2),slot(-3.6,-2),slot(3.6,-2),slot(-5.4,-.2),slot(5.4,-.2),slot(0,5.55)];
function priorFirst(prior,all){const pick=new Set(prior.map(a=>a[0]+','+a[2]));return [...prior,...all.filter(a=>!pick.has(a[0]+','+a[2]))]}
const desktopSlots=priorFirst(sparse,dense),portraitSlots=priorFirst(portraitSparse,portraitDense);
// Clear front aisle: the center goes first, then outer occupants approach
// from their own side without crossing the occupied center seat.
export function seatArrivalPlan(slot,key='kairo'){
 if(!Number.isInteger(slot)||slot<0||slot>2)return null;
 key=MODEL_KEYS.includes(key)?key:'kairo';const profile=SEAT_MOTION_PROFILES[key];
 const x=stationary[slot][0],side=Math.sign(x),startX=side*3.8,approachX=x+side*.16,startZ=slot===0?.12:.25;
 const sideDistance=Math.abs(approachX-startX),backDistance=.55-startZ;
 const walkSide=sideDistance/profile.speed,walkBack=backDistance/Math.min(profile.speed,.65),turn=profile.turn,sit=profile.sit;
 // Exact integral distance drives the in-place authored cycle; turn completes
 // a separate neutral-to-neutral step without carrying a raised leg into sit.
 return {slot,key,profile,x,side,startX,approachX,startZ,sideDistance,backDistance,walkSide,walkBack,turn,sit,duration:walkSide+walkBack+turn+sit};
}
export function seatArrivalPose(plan,elapsed,seatY=.5){
 const t=Math.max(0,Math.min(plan.duration,elapsed)),{profile,startX,startZ,approachX,x,side,sideDistance,backDistance,walkSide,walkBack,turn,sit}=plan;
 if(t<walkSide){const p=t/walkSide,u=stepProgress(p),px=THREE.MathUtils.lerp(startX,approachX,u);return {x:px,y:floorHeight(px,startZ),z:startZ,yaw:-side*Math.PI/2*(1-smooth((p-.77)/.23)),phase:'walk',style:profile.style,walkDistance:sideDistance*u,turnProgress:0,seatProgress:0,blend:0,radius:WALK_RADIUS}}
 if(t<walkSide+walkBack){const p=(t-walkSide)/walkBack,u=stepProgress(p),z=THREE.MathUtils.lerp(startZ,.55,u);return {x:approachX,y:floorHeight(approachX,z),z,yaw:0,phase:'walk',style:profile.style,walkDistance:sideDistance+backDistance*u,turnProgress:0,seatProgress:0,blend:0,radius:WALK_RADIUS}}
 if(t<walkSide+walkBack+turn){const p=(t-walkSide-walkBack)/turn;return {x:approachX,y:floorHeight(approachX,.55),z:.55,yaw:Math.PI*smooth(p),phase:'turn',style:profile.style,walkDistance:sideDistance+backDistance,turnProgress:p,seatProgress:0,blend:0,radius:WALK_RADIUS}}
 const p=t>=plan.duration-1e-9?1:THREE.MathUtils.clamp((t-walkSide-walkBack-turn)/sit,0,1),u=THREE.MathUtils.clamp((p-profile.prep)/(profile.land-profile.prep),0,1),ground=floorHeight(approachX,.55);
 // A short anticipation on the floor, rising before shifting back; land
 // exactly on the existing per-species seat anchor, then settle in place.
 const rear=smooth((u-.10)/.90),e=smooth(u),blend=smooth((u-.03)/.82);
 const z=THREE.MathUtils.lerp(.55,1.48,rear),y=u>=1?seatY:THREE.MathUtils.lerp(ground,seatY,e)+profile.arc*Math.sin(Math.PI*u)**2;
 return {x:THREE.MathUtils.lerp(approachX,x,smooth((u-.79)/.21)),y,z,yaw:Math.PI,phase:p>=1?'done':'sit',style:profile.style,motionStage:p<profile.prep?'prepare':p<profile.land?'flight':'settle',walkDistance:sideDistance+backDistance,turnProgress:1,seatProgress:p,blend,radius:THREE.MathUtils.lerp(WALK_RADIUS,SEAT_RADIUS,smooth(u/.80))};
}

// Sample the real gait from physical distance rather than frame delta; finish
// each approach at a repeatable flat-foot cycle boundary. All six authored
// gait clips retain their existing stride silhouettes and distinct durations.
export function seatGaitTime(plan,pose,duration){
 const distance=plan.sideDistance+plan.backDistance,n=Math.max(1,Math.round(distance/(WALK_SPEED[plan.key]*duration)));
 if(pose.phase==='walk')return (pose.walkDistance/distance*n%1)*duration;
 if(pose.phase==='turn')return (smooth(pose.turnProgress)%1)*duration;
 return 0;
}
const motionEuler=new THREE.Euler(),motionQuat=new THREE.Quaternion(),motionPoint=new THREE.Vector3();
export function cacheSeatMotionBones(model){
 const bones={};model.traverse(o=>{if(o.isBone)bones[o.name]=o});return bones;
}
export function restoreSeatArrivalStyle(walker){
 for(const name of walker.arrivalApplied??[]){const bone=walker.arrivalBones[name],saved=walker.arrivalBase[name];bone.quaternion.copy(saved);}
 if(walker.arrivalApplied)walker.arrivalApplied.clear();
}
export function applySeatArrivalStyle(walker,plan,pose){
 const bones=walker.arrivalBones??(walker.arrivalBones=cacheSeatMotionBones(walker.model)),profile=plan.profile;
 const applied=walker.arrivalApplied??(walker.arrivalApplied=new Set()),base=walker.arrivalBase??(walker.arrivalBase={});
 const rotate=(name,x,y,z,w)=>{const bone=bones[name];if(bone&&w){
  // AnimationMixer caches equal samples; restore the previous additive pose
  // before the next sample or a frozen crouch would accumulate rotations.
  if(!applied.has(name)){(base[name]??(base[name]=new THREE.Quaternion())).copy(bone.quaternion);applied.add(name)}
  motionEuler.set(x*w,y*w,z*w,'XYZ');motionQuat.setFromEuler(motionEuler);bone.quaternion.multiply(motionQuat)
 }};
 if(pose.phase==='turn'){
  const w=Math.sin(Math.PI*pose.turnProgress);rotate('Head',-.04,profile.look,profile.look*.2,w);
  return 0;
 }
 if(pose.phase!=='sit')return 0;
 const weights=seatGestureWeights(profile,pose.seatProgress);
 const footMin=()=>{
  walker.group.updateMatrixWorld(true);
  return Math.min(...['L','R'].map(side=>{const f=bones['Foot'+side],s=bones['Shin'+side];return f?f.getWorldPosition(motionPoint).y:s?s.localToWorld(motionPoint.set(0,-.13,.02)).y:walker.group.position.y}));
 };
 // During the grounded anticipation preserve the existing support-foot
 // height while bending knees. One active rig only; two bone queries,
 // no per-frame mesh bounds or vertex scans.
 const ground=pose.motionStage==='prepare',before=ground?footMin():0;
 for(const [stage,weight] of [['anticipate',weights.prepare],['airborne',weights.flight],['settle',weights.settle]])for(const [name,angles] of Object.entries(profile[stage]))rotate(name,...angles,weight);
 if(ground){const dy=before-footMin();if(Number.isFinite(dy)){walker.group.position.y+=dy;return dy}}
 return 0;
}

export function roomFrameInterval(mobile,low,steady){
 if(steady<24)return mobile&&low?42:32;
 return mobile&&low?32:16;
}

// Gradually lower room rendering cost before dropping animations entirely.
// Three consecutive severe stalls try a lower pixel ratio first unless we
// are already on the low tier. A slow low-tier device still fails closed.
export function lobbyFrameBudget(lowQuality,severeGaps,frameSamples,gap){
 const severe=gap>150?severeGaps+1:0,samples=[...frameSamples,Math.min(gap,3000)];
 const decision=(tier,cause,measure)=>({tier,cause,measure,severeGaps:0,samples:[]});
 if(severe>=3)return decision(lowQuality?'static':'low','three-slow-frames',gap);
 if(samples.length>=6){
  const sorted=[...samples].sort((a,b)=>a-b),p95=sorted[Math.ceil(sorted.length*.95)-1],median=sorted[Math.floor(sorted.length/2)];
  if(!lowQuality&&p95>60&&median>45)return decision('low','slow-window',median);
  if(lowQuality&&(median>90||sorted.filter(n=>n>100).length>=4))return decision('static','sustained-slow-window',median);
  samples.shift();
 }
 return {tier:null,cause:null,measure:gap,severeGaps:severe,samples};
}

// Respect a short shader/asset startup burst, but never keep monopolizing the
// UI on a renderer that cannot complete two consecutive frames in 700 ms.
export const catastrophicLobbyGap=(previous,gap)=>gap>700?previous+1:0;
export const useStaticLobbyCountdown=(mode,count,still)=>mode==='room'&&count!==null&&still;
// Keep the crowd's real depth ordering; only the lightweight labels may shift.
// Sparse mobile scenes can use nearby lateral lanes with short leader strokes.
// Dense scenes retain the original conservative vertical suppression policy.
export function placeLobbyLabels(labels,heads,width,height,mobile){
 const occupied=[],placed=[],sparse=mobile&&labels.length<=12;
 const overlaps=(k,x,y,w,h)=>Math.abs(k.x-x)<(k.w+w)/2&&Math.abs(k.y-y)<(k.h+h)/2;
 for(const l of [...labels].sort((a,b)=>b.priority-a.priority||a.depth-b.depth||a.x-b.x)){
  const shift=Math.min(36,Math.max(13,l.w*.58));
  const offsets=[[0,0],[0,-l.h*.85],[0,-l.h*1.7]];
  if(sparse)for(const dy of [0,-l.h*.85,-l.h*1.7,-l.h*2.5])for(const dx of [-shift,shift,-shift*1.45,shift*1.45])offsets.push([dx,dy]);
  let result=null;
  for(const [dx,dy] of offsets){
   const x=l.x+dx,y=l.y+dy,center=y-l.h/2;
   if(y<l.h+110||y>height-112||x-l.w/2<2||x+l.w/2>width-2)continue;
   if(occupied.some(k=>overlaps(k,x,center,l.w,l.h)))continue;
   if(!l.priority&&heads.some(k=>k.id!==l.id&&overlaps(k,x,center,l.w,l.h)))continue;
   result={...l,x,y,anchorX:l.x,anchorY:l.y+4};occupied.push({x,y:center,w:l.w,h:l.h});break;
  }
  placed.push({label:l,result});
 }
 return {placed,occupied};
}
export function chooseWalkActors(actors,epoch,cap){
 if(!actors.length||cap<=0)return [];
 const ordered=[...actors].sort((a,b)=>a.i-b.i),offset=(epoch*cap)%ordered.length;
 return [...ordered.slice(offset),...ordered.slice(0,offset)].slice(0,cap);
}

// Every path remains inside its reserved circle, including elliptical z excursion.
export function safeDrift(actor,actors){
 if(actor.seated)return 0;
 let budget=roomClearance(actor.x,actor.z)-WALK_RADIUS-.03;
 for(const other of actors){if(other===actor||other.id&&actor.id===other.id)continue;
  const required=WALK_RADIUS+(other.seated?SEAT_RADIUS:WALK_RADIUS)+.03;
  const gap=Math.hypot(actor.x-other.x,actor.z-other.z)-required;
  budget=Math.min(budget,gap/(other.seated?1:2));
 }
 return Math.max(0,Math.min(.12,budget/1.22));
}
export function walkOffset(t,i,drift,envelope){const p=t*.0013+i*1.71;return {p,dx:Math.sin(p)*drift*envelope,dz:Math.cos(p)*drift*1.22*envelope};}
// Anchor each fade to one continuous branch of the ellipse tangent.
// Blending a wrapped angle crosses +/-pi mid-fade and snaps a walker around.
export function walkHeading(p,rest,phase,weight){
 const tangent=x=>Math.atan2(Math.cos(x),-1.22*Math.sin(x));
 if(weight>=1)return tangent(p);
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const anchor=tangent(p-(phase<.5?phase:phase-1)*8.5*1.3);
 return rest+weight*(wrap(anchor-rest)+wrap(tangent(p)-anchor));
}
export function avatarLayout(count,portrait=false){
  const n=Math.max(0,Math.min(CAP,Math.trunc(count)||0));
  return Array.from({length:n},(_,i)=>{
    const [x,y,z,yaw]=i<3?stationary[i]:(portrait?portraitSlots:desktopSlots)[i-3];
    return {x,y:i<3?y:(Math.abs(x)<3.02&&z>-2.30&&z<2.81?.065:.012),z,yaw,seated:i<3,height:HEIGHT};
  });
}

function release(object){
  if(!object)return;
  const geometry=new Set(),material=new Set(),textures=new Set();
  object.traverse(o=>{
    if(o.geometry)geometry.add(o.geometry);if(o.isInstancedMesh)o.dispose();
    for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){
      material.add(m);
      for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    }
  });
  geometry.forEach(g=>g.dispose());material.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}

const assetUrl=name=>new URL('lounge3d/'+name,document.baseURI).href;
const palette=new THREE.Color();
function fillLook(target,look,key){
 const value=look?.[key];
 if(typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)){palette.set(value);target.set(palette.r,palette.g,palette.b,1)}
 else target.set(0,0,0,0);
}
function safeLook(text){
 try{const p=JSON.parse(text||'{}');return {fur:typeof p.fur==='string'&&/^#[0-9a-f]{6}$/i.test(p.fur)?p.fur:'',eye:typeof p.eye==='string'&&/^#[0-9a-f]{6}$/i.test(p.eye)?p.eye:'',gear:['Headphones','Glasses','Sunglasses','Cap','Beanie','Beret','Crown','Tiara'].includes(p.gear)?p.gear:''}}catch{return {}}
}
function paletteMaterial(material,instanced){
 const m=material.clone();m.vertexColors=true;
 const fur=new THREE.Vector4(),eye=new THREE.Vector4();
 m.userData.lobbyFur=fur;m.userData.lobbyEye=eye;
 m.onBeforeCompile=shader=>{
   const prefix=instanced?'attribute vec4 lobbyFur; attribute vec4 lobbyEye;':'uniform vec4 lobbyFur; uniform vec4 lobbyEye;';
   if(!instanced){shader.uniforms.lobbyFur={value:fur};shader.uniforms.lobbyEye={value:eye}}
   shader.vertexShader='attribute vec4 lobbyMask; '+prefix+'\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',
     '#include <color_vertex>\n#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\n if(lobbyMask.r>.5 && lobbyFur.a>.5) vColor.rgb=lobbyFur.rgb; else if(lobbyMask.g>.5 && lobbyEye.a>.5) vColor.rgb=lobbyEye.rgb; else vColor.rgb=mix(vColor.rgb,vec3(dot(vColor.rgb,vec3(.2126,.7152,.0722))),.06);\n#endif');
 };
 m.customProgramCacheKey=()=>instanced?'lobby-r3-instanced':'lobby-r3-skinned';
 return m;
}
function setMask(geometry){
 const mask=geometry.getAttribute('color_1');
 if(!mask||mask.itemSize<3)throw Error('Missing real avatar palette mask');
 geometry.setAttribute('lobbyMask',mask);return geometry;
}
function meshFrom(root){
 let result;root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh&&!result)result=o});
 if(!result)throw Error('Invalid lobby character');
 const geo=setMask(result.geometry.clone().applyMatrix4(result.matrixWorld));
 geo.computeBoundingBox();const b=geo.boundingBox;
 if(!Number.isFinite(b.max.y)||b.max.y<1.25||b.max.y>1.8)throw Error('Unexpected normalized avatar dimensions');
 const material=paletteMaterial(result.material,true);
 geo.setAttribute('lobbyFur',new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4));
 geo.setAttribute('lobbyEye',new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4));
 return {geometry:geo,material};
}

// Shared CPU-side rig contract; deterministic on any GPU, and used by actual scene.
export function createLobbyMotionRig(asset,seated=false,slot=0){
  const clip=asset?.animations?.find(a=>a.name===(seated?'LobbySitIdle':'LobbyWalk'));
  if(!clip||!asset?.scene)return null;
  const model=cloneSkeleton(asset.scene),mixer=new THREE.AnimationMixer(model),action=mixer.clipAction(clip);
  action.play();action.time=(slot*.13)%clip.duration;
  return {model,mixer,action};
}

function readState(root,host){
  const actors=host?[]:[...root.querySelectorAll('[data-lobby-actor]')].slice(0,CAP)
    .map(node=>({id:node.dataset.lobbyActor,key:MODEL_KEYS.includes(node.dataset.model)?node.dataset.model:'zyne',name:node.dataset.nickname||'',self:node.dataset.self==='true',look:safeLook(node.dataset.look),reaction:hasReactionIcon(node.dataset.reactionCode)&&Number.isFinite(Number(node.dataset.reactionExpiry))&&Number(node.dataset.reactionDeadline)>performance.now()?{code:node.dataset.reactionCode,eventExpiry:Number(node.dataset.reactionExpiry),deadline:Number(node.dataset.reactionDeadline)}:null}));
  const count=Number(root.querySelector('.lobby-tv-count span')?.textContent);
  return {actors,count:[1,2,3].includes(count)?count:null,deadline:host?0:Number(root.dataset.lobbyDeadline)||0,scoreboard:host&&root.dataset.hostTv==='scoreboard'};
}

class LoungeView{
  constructor(mode,key,target,state){
    this.mode=mode;this.key=key;this.state=state;this.closed=false;this.failed=false;this.ready=false;
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)');
    this.savedata=navigator.connection?.saveData===true;
    this.lowQuality=Number.isFinite(navigator.deviceMemory)&&navigator.deviceMemory<=4;this.frameSamples=[];this.stillMode=false;this.manualStill=false;this.severeGaps=0;this.catastrophicGaps=0;
    this.viewport=document.createElement('div');this.viewport.className='lobby-gl-view';
    this.viewport.setAttribute('aria-hidden','true');this.viewport.dataset.scene3d=mode;
    this.labelLayer=document.createElement('div');this.labelLayer.className='lobby-world-names';this.labelLeaders=document.createElementNS('http://www.w3.org/2000/svg','svg');this.labelLeaders.classList.add('lobby-world-leaders');this.labelLeaderPath=document.createElementNS('http://www.w3.org/2000/svg','path');this.labelLeaders.append(this.labelLeaderPath);this.labelLayer.append(this.labelLeaders);this.labels=new Map();this.viewport.append(this.labelLayer);this.reactionLayer=document.createElement('div');this.reactionLayer.className='lobby-world-reactions';this.reactionBubbles=new Map();this.viewport.append(this.reactionLayer);
    this.viewport.addEventListener('lobby-focus',e=>{this.focusId=e.detail;this.labelsDirty=true;this.invalidate()});
    this.viewport.addEventListener('lobby-quality',()=>{if(this.manualStill||this.stillMode){this.manualStill=false;this.stillMode=false;this.frameSamples=[];this.severeGaps=0;this.catastrophicGaps=0;this.lastDraw=0;this.deferMotion();}else this.manualStill=true;this.resize();this.updateQualityButton();this.invalidate()});
    this.scene=new THREE.Scene();
    this.scene.background=mode==='room'?new THREE.Color(0x3e3549):null;
    this.arrivals=new Map();this.arrivalWalkAssets=new Map();this.arrivalLoads=new Map();this.arrivalCompleted=0;this.arrivalFallback=0;this.seenSeats=new Set();try{for(const id of JSON.parse(sessionStorage.getItem("quiz-seat-arrivals:"+key)||"[]"))this.seenSeats.add(id)}catch{}
    this.motionAssets=new Map();this.seatMotionAssets=new Map();this.seatLoads=new Map();this.walkers=new Map();this.gearCache=new Map();this.actorGear=new Map();this.slots=new Map();
    // Keep the purple room readable, not flat: lower the broad fill and use
    // an overhead warm key, cool bounce and motivated local lamp pools.
    // The host TV uses its established neutral independent exposure.
    this.scene.add(new THREE.HemisphereLight(mode==='room'?0xf0e8ff:0xf6efff,mode==='room'?0x9b87b2:0xab9db5,mode==='room'?.98:2.15));
    if(mode==='room')for(const x of [-6.4,6.4]){const l=new THREE.PointLight(0xffc68e,10.5,6.1,2);l.position.set(x,2.58,-3.3);this.scene.add(l)}
    for(const [color,intensity,x,y,z] of (mode==='room'?[[0xffdbb9,2.05,-2.7,8.2,3.5],[0xcbd6ff,.92,5,4.9,-3],[0xdfc4ff,.67,0,5,-1.3]]:[[0xffe2c7,2.25,-5,5.1,3],[0xe6e2ff,1.5,5,5.1,-3],[0xdfc9ff,1.1,0,5,1]])){
      const light=new THREE.DirectionalLight(color,intensity);light.position.set(x,y,z);this.scene.add(light);
      if(mode==='room'&&x===-2.7){
        light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-8;light.shadow.camera.right=8;light.shadow.camera.top=7;light.shadow.camera.bottom=-7;light.shadow.bias=-.0006;light.shadow.normalBias=.025;light.shadow.radius=3;
        this.staticShadow=light;
      }
    }
    this.camera=mode==='room'?new THREE.PerspectiveCamera(70,1,.05,80):new THREE.OrthographicCamera(-2.3,2.3,1.3,-1.3,.1,50);
    if(mode==='room'){this.camera.position.set(0,4.30,24);this.camera.lookAt(0,4.03,-4.30)}
    else{this.camera.position.set(0,0,9);this.camera.lookAt(0,0,0)}
    this.attach(target,state);
    if(this.failed)return;
    try{
      this.renderer=new THREE.WebGLRenderer({alpha:mode==='host',antialias:true,powerPreference:'low-power'});
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.toneMapping=THREE.AgXToneMapping??THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=mode==='room'?1.08:1.17;
      if(this.mode==='room'){this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
      this.renderer.domElement.setAttribute('aria-hidden','true');
      this.renderer.domElement.addEventListener('webglcontextlost',this.onLoss=e=>{e.preventDefault();this.fail()});
      this.viewport.prepend(this.renderer.domElement);
      this.resizeObserver=new ResizeObserver(()=>this.resize());
      this.resizeObserver.observe(this.viewport);
      this.visibility=()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0;this.lastDraw=0;this.severeGaps=0;this.catastrophicGaps=0;}else this.invalidate()};
      document.addEventListener('visibilitychange',this.visibility);
      this.motion=()=>{if(!this.reduce.matches){
        // Intentional reduced-motion idle time is not a slow GPU frame.
        this.lastDraw=0;this.severeGaps=0;this.catastrophicGaps=0;this.frameSamples=[];this.deferMotion();
      }this.updateQualityButton();this.invalidate()};
      this.reduce.addEventListener('change',this.motion);
      this.resize();this.load();
    }catch(e){this.fail()}
  }

  attach(target,state){
    this.target=target;this.state=state;
    this.staticCountdown=useStaticLobbyCountdown(this.mode,state.count,this.stillMode||this.reduce.matches||this.savedata||this.manualStill);
    this.countObserver?.disconnect();
    if(this.mode==='room'&&state.count!==null&&!this.staticCountdown){const counter=target.closest('[data-lobby-room]')?.querySelector('.lobby-tv-count span');if(counter){this.countObserver=new MutationObserver(()=>this.invalidate());this.countObserver.observe(counter,{childList:true,characterData:true,subtree:true});}}
    if(!this.failed&&this.viewport.parentNode!==target)target.append(this.viewport);
    target.dataset.sceneStatus=this.failed?'unavailable':this.ready?'ready':'loading';
    if(this.fallbackReason)target.dataset.sceneFallback=this.fallbackReason;
    if(this.failed)activateLiteLobby(target);
    // Keep an existing still 3D frame behind the authoritative DOM countdown.
    // Do not start/refresh WebGL just to paint three numbers in static modes.
    if(this.staticCountdown&&!this.failed){
      if(!this.ready){this.fail('countdown-static');return}
      this.freezeCountdown();return;
    }
    this.updateQualityButton();
    if(this.ready&&!this.failed){this.updateActors();this.updateScreen();this.resize();this.invalidate()}
  }

  freezeCountdown(){
    // Only describe a still camera when an actual WebGL frame was rendered.
    // If countdown arrives before first paint, render the existing CSS room
    // instead of presenting a blank canvas as a frozen frame.
    if(this.viewport.dataset.rendered!=='true'){this.fail('countdown-static');return;}
    this.staticCountdown=true;this.target.dataset.staticCountdown='true';
    this.countObserver?.disconnect();cancelAnimationFrame(this.frame);this.frame=0;
    this.viewport.dataset.cinematic='still'; // retain the last real camera/progress values
    this.updateQualityButton();
  }

  async load(){
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

    // GitHub Pages serves this app below /Quiz/; use the document's own directory, not origin root.
    const url=assetUrl;
    const files=this.mode==='room'?['lounge-room','lounge-tv']:['lounge-tv'];
    const manifest=this.mode==='room'?fetch(assetUrl('motion-manifest.json')).then(r=>{if(!r.ok)throw Error('Room manifest missing');return r.json()}).catch(()=>null):null;
    const loaded=await Promise.allSettled(files.map(name=>loader.loadAsync(url(name+'.glb'))));
    if(this.closed||this.failed||loaded.some(v=>v.status==='rejected')){
      for(const v of loaded)if(v.status==='fulfilled')release(v.value.scene);
      if(!this.closed)this.fail();return;
    }
    try{
      let tv;
      if(this.mode==='room'){
        const metadata=await manifest;if(!Array.isArray(metadata))throw Error('Room manifest missing');this.meta=Object.fromEntries(metadata.map(a=>[a.key,a]));
        if(this.closed||this.failed){for(const v of loaded)if(v.status==='fulfilled')release(v.value.scene);return;}
        loaded[0].value.scene.traverse(o=>{if(o.isMesh){const wall=/Endless.*wall.*gradient/i.test(o.name),thin=/Oak.*inlay|Rug.*stitch/i.test(o.name),panel=/Mulberry.*acoustic/i.test(o.name);// Wall-mounted acoustic panels are not free-standing floor shadow casters.
          o.castShadow=!wall&&!thin&&!panel&&!/Ceiling|cove/i.test(o.name);o.receiveShadow=!wall&&!thin&&!panel;}});
        this.scene.add(loaded[0].value.scene);
        tv=loaded[1].value.scene;tv.traverse(o=>{if(o.isMesh&&o.name!=='TV_DISPLAY_DYNAMIC'){o.castShadow=true;o.receiveShadow=true}});this.scene.add(tv);
        this.firstRoomPaint=false;this.groups=new Map();this.groupLoads=new Map();this.failedGroups=new Set();this.motionLoads=new Map();
        const geo=new THREE.PlaneGeometry(.92,.92);geo.rotateX(-Math.PI/2);
        const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
        const ctx=canvas.getContext('2d');const gradient=ctx.createRadialGradient(32,32,4,32,32,31);
        gradient.addColorStop(0,'rgba(18,12,30,.83)');gradient.addColorStop(.46,'rgba(18,12,30,.55)');gradient.addColorStop(1,'rgba(18,12,30,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
        const shadowTexture=new THREE.CanvasTexture(canvas);
        const mat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.82,depthWrite:false});
        this.batchFur=new THREE.Vector4();this.batchEye=new THREE.Vector4();
        this.shadows=new THREE.InstancedMesh(geo,mat,CAP);this.shadows.count=0;this.shadows.frustumCulled=false;
        this.scene.add(this.shadows);
      }else{
        tv=loaded[0].value.scene;
        const center=new THREE.Box3().setFromObject(tv).getCenter(new THREE.Vector3());
        tv.position.sub(center);this.tvPivot=new THREE.Group();this.tvPivot.add(tv);this.scene.add(this.tvPivot);
      }
      this.screen=tv.getObjectByName('TV_DISPLAY_DYNAMIC');
      if(!this.screen?.isMesh)throw Error('TV asset has no dynamic display');
      this.screenBaseY=this.screen.scale.y;this.screenStatic=this.screen.material;this.screenMaterial=this.screen.material.clone();
      this.screen.material=this.screenMaterial;
      this.displayCanvas=document.createElement('canvas');this.displayCanvas.width=1536;this.displayCanvas.height=864;
      this.displayTexture=new THREE.CanvasTexture(this.displayCanvas);this.displayTexture.colorSpace=THREE.SRGBColorSpace;this.displayTexture.flipY=false;this.countMaterial=new THREE.MeshBasicMaterial({map:this.displayTexture,toneMapped:false});
      if(this.staticShadow){if(this.mobile)this.staticShadow.shadow.mapSize.set(512,512);this.renderer.shadowMap.needsUpdate=true}
      this.powerAt=performance.now();this.ready=true;this.target.dataset.sceneStatus='ready';this.updateQualityButton();
      this.updateActors();this.updateScreen();this.resize();this.invalidate();
      if(this.mode==='room'&&!this.reduce.matches&&!this.savedata)this.deferMotion();
    }catch(e){for(const v of loaded)if(v.status==='fulfilled')release(v.value.scene);this.fail()}
  }

  updateQualityButton(){
    const button=this.target?.closest('.living-lobby')?.querySelector('[data-lobby-quality]');
    if(button){button.setAttribute('aria-pressed',String(this.manualStill||this.stillMode||this.reduce.matches||this.savedata));button.disabled=this.failed||!this.ready||this.reduce.matches||this.savedata;}
  }

  resize(){
    if(!this.renderer||this.closed||this.failed||this.staticCountdown)return;
    const w=Math.max(1,this.viewport.clientWidth),h=Math.max(1,this.viewport.clientHeight);
    this.mobile=w<=520;
    const pixelRatio=Math.min(devicePixelRatio||1,this.stillMode||this.manualStill?.65:this.mobile?(this.lowQuality?.8:1.25):(this.lowQuality?(this.mode==='room'?.8:1):1.5));if(this.renderer.getPixelRatio()!==pixelRatio)this.renderer.setPixelRatio(pixelRatio);
    if(w!==this.width||h!==this.height){this.renderer.setSize(w,h,false);this.width=w;this.height=h;}
    const aspect=w/h;
    if(this.mode==='room'){
      this.camera.aspect=aspect;
      const sparse=this.state.actors.length<=12&&(this.elements??[]).every(o=>o.i<12);
      const portrait=aspect<.70,shift=portrait?(sparse?.02:.06):Math.min(.23,.135*aspect),verticalOffset=2*shift;
      if(this.portrait!==portrait){this.portrait=portrait;if(this.groups)this.updateActors();}
      const topMargin=Math.min(.34,110/h),bottomMargin=Math.min(.34,112/h);
      this.camera.position.set(0,portrait?(sparse?7.2:9.5):4.30,portrait?(sparse?16:22):(sparse?18.5:24));
      this.camera.lookAt(0,portrait?.8:4.03,portrait?(sparse?.2:6):-4.30);this.camera.updateMatrixWorld(true);
      // Long-lens desktop perspective keeps peripheral actors proportionate; portrait
      // Portrait rooms center the visible actors; dense rooms retain their
      // high-angle composition without wasting the lower half on empty floor.
      // Every actor still participates in the fit. No anisotropic scaling.
      let slope=(portrait?(sparse?.34:.43):(sparse?.43:.49))/aspect;
      for(const o of this.elements??[]){
        const r=o.seated?.67:.82;
        for(const x of [o.x-r,o.x+r])for(const z of [o.z-r,o.z+r])for(const y of [o.y,o.y+1.64]){
          const v=new THREE.Vector3(x,y,z).applyMatrix4(this.camera.matrixWorldInverse),depth=Math.max(.3,-v.z);
          slope=Math.max(slope,Math.abs(v.x)/(depth*aspect*.94),Math.abs(v.y)/(depth*(v.y<0?.94-2*bottomMargin+verticalOffset:Math.max(.1,.94-2*topMargin-verticalOffset))));
        }
      }
      this.camera.fov=Math.min(130,THREE.MathUtils.radToDeg(2*Math.atan(slope)));
      this.camera.setViewOffset(w,h,0,h*shift,w,h);
      this.roomCamera={position:this.camera.position.clone(),quaternion:this.camera.quaternion.clone(),fov:this.camera.fov,shift};
    }else{
      const halfW=2.025,halfH=Math.max(1.16,halfW/aspect);
      this.camera.left=-halfH*aspect;this.camera.right=halfH*aspect;this.camera.top=halfH;this.camera.bottom=-halfH;
      // Project the true 3D display plane into DOM coordinates.
      const screenW=3.78,screenH=2.04;
      const left=(1-screenW/(halfH*aspect*2))/2*100,top=(1-screenH/(halfH*2))/2*100;
      this.viewport.parentElement?.style.setProperty('--tv-screen-x',left+'%');
      this.viewport.parentElement?.style.setProperty('--tv-screen-y',top+'%');
    }
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);this.labelsDirty=true;this.invalidate();
  }

  updateAvatarLoadStatus(){
    if(!this.failedGroups||!this.elements)return;
    const partial=this.elements.some(o=>this.failedGroups.has(o.key+(o.seated?'-sit':'')));
    if(partial)this.target.dataset.avatarLoad='partial';else delete this.target.dataset.avatarLoad;
  }

  ensureGroup(key,retry=false){
    if(this.closed||this.failed||this.groups.has(key)||this.groupLoads.has(key))return;
    const promise=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(key+'.glb'));
    this.groupLoads.set(key,promise);
    promise.then(asset=>{
      if(this.closed||this.failed){release(asset.scene);return;}
      const m=meshFrom(asset.scene),batch=new THREE.InstancedMesh(m.geometry,m.material,CAP);
      batch.count=0;batch.name=key+'_instances';batch.frustumCulled=false;batch.receiveShadow=true;this.scene.add(batch);this.groups.set(key,batch);
      release(asset.scene);this.failedGroups.delete(key);this.updateAvatarLoadStatus();this.labelsDirty=true;this.invalidate();this.deferMotion();
    }).catch(()=>{
      if(this.closed||this.failed)return;
      // One bounded retry for a transient transfer error, not one per poll.
      if(!retry){setTimeout(()=>{if(this.closed||this.failed)return;this.groupLoads.delete(key);this.ensureGroup(key,true)},650);return}
      this.failedGroups.add(key);this.updateAvatarLoadStatus();this.invalidate();
    });
  }
  deferMotion(){
    if(this.motionDeferred||this.closed||this.failed||this.reduce.matches||this.savedata||this.stillMode||this.manualStill)return;
    this.motionDeferred=true;setTimeout(()=>{this.motionDeferred=false;if(!this.closed&&!this.failed)this.loadMotion()},350);
  }
  loadMotion(){
    if(this.mode!=='room'||!this.firstRoomPaint||!this.motionLoads||this.closed||this.failed||this.reduce.matches||this.savedata||this.stillMode||this.manualStill)return;
    for(const o of this.elements??[]){
      if(!this.groups.has(o.key+(o.seated?'-sit':'')))continue;
      if(o.seated){if(!this.arrivals.has(o.id))this.ensureSeatMotion(o.key);continue;}
      const key=o.key;if(this.motionLoads.has(key)||this.motionAssets.has(key))continue;
      const promise=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(key+'-walk.glb'));this.motionLoads.set(key,promise);
      promise.then(asset=>{if(this.closed||this.failed){release(asset.scene);return}if(asset.animations.some(a=>a.name==='LobbyWalk')){this.motionAssets.set(key,asset);this.viewport.dataset.motionClips=String(this.motionAssets.size);this.viewport.dataset.motionSpecies=[...this.motionAssets.keys()].sort().join(',');this.invalidate()}else release(asset.scene)}).catch(()=>{});
    }
  }
  ensureSeatMotion(key){
    if(this.closed||this.failed||this.reduce.matches||this.savedata||this.stillMode||this.manualStill||this.seatMotionAssets.has(key)||this.seatLoads.has(key))return;
    const promise=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(key+'-sit-idle.glb'));
    this.seatLoads.set(key,promise);
    promise.then(asset=>{
      if(this.closed||this.failed){release(asset.scene);return}
      if(asset.animations.some(c=>c.name==='LobbySitIdle')){this.seatMotionAssets.set(key,asset);this.invalidate()}else release(asset.scene);
    }).catch(()=>{});
  }

  finishArrival(id,completed=false){
    const a=this.arrivals.get(id);if(!a)return;
    if(a.walker)this.removeWalker(a.walker);this.arrivals.delete(id);if(completed)this.arrivalCompleted++;else this.arrivalFallback++;this.labelsDirty=true;this.deferMotion();
  }
  updateSeatArrivals(){
    // Three actual seated occupants only. Crowded or weak devices keep the existing safe seated idle.
    const safe=this.elements.length<=3&&this.state.count===null&&!this.reduce.matches&&!this.savedata&&!this.stillMode&&!this.manualStill;
    const ids=new Set(this.elements.map(a=>a.id));
    for(const [id,a] of this.arrivals)if(!safe||!ids.has(id)||this.elements.find(o=>o.id===id)?.key!==a.key)this.finishArrival(id);
    for(const o of this.elements.filter(a=>a.seated)){
      if(this.seenSeats.has(o.id))continue;this.seenSeats.add(o.id);
      if(!safe)continue;
      const plan=seatArrivalPlan(o.i,o.key);if(!plan)continue;
      this.arrivals.set(o.id,{plan,key:o.key,queuedAt:null,startAt:null,walker:null});
      if(this.firstRoomPaint)this.ensureGroup(o.key);
    }
    try{sessionStorage.setItem("quiz-seat-arrivals:"+this.key,JSON.stringify([...this.seenSeats].slice(-50)))}catch{}
  }
  advanceSeatArrivals(t,allowed){
    if(!allowed||this.elements.length>3||this.state.count!==null){for(const id of [...this.arrivals.keys()])this.finishArrival(id);this.viewport.dataset.arrivalActive='';this.viewport.dataset.arrivalPhase='done';this.viewport.dataset.arrivalStyle='';this.viewport.dataset.arrivalBeat='';this.viewport.dataset.arrivalQueued='0';this.viewport.dataset.arrivalCompleted=String(this.arrivalCompleted);this.viewport.dataset.arrivalFallback=String(this.arrivalFallback);return}
    let active=[...this.arrivals.entries()].find(([,a])=>a.startAt!==null);
    if(active){
      const [id,a]=active,o=this.elements.find(o=>o.id===id);
      if(!o||t-a.startAt>=a.plan.duration*1000){this.finishArrival(id,!!o);active=null;}
    }
    if(!active){
      const first=[...this.arrivals.entries()].sort((a,b)=>a[1].plan.slot-b[1].plan.slot)[0];
      if(first){
        const [id,a]=first,o=this.elements.find(o=>o.id===id);
        // Keep the first room frame light; only the head of the arrival queue needs an animated rig.
        if(this.firstRoomPaint&&a.queuedAt===null){
          a.queuedAt=performance.now();this.ensureGroup(a.key);this.ensureSeatMotion(a.key);
          if(!this.arrivalLoads.has(a.key)){
            const pending=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(a.key+'-walk.glb'));this.arrivalLoads.set(a.key,pending);
            pending.then(asset=>{if(this.closed||this.failed){release(asset.scene);return}if(asset.animations.some(c=>c.name==='LobbyWalk')){this.arrivalWalkAssets.set(a.key,asset);this.invalidate()}else release(asset.scene)}).catch(()=>{});
          }
        }
        const walk=this.arrivalWalkAssets.get(a.key),seat=this.seatMotionAssets.get(a.key);
        if(walk&&seat&&this.groups.has(a.key)&&o){
          a.walker=this.makeWalker({...o,seated:false},walk);
          const clip=seat.animations.find(c=>c.name==='LobbySitIdle');
          if(a.walker&&clip){a.sitAction=a.walker.mixer.clipAction(clip);a.sitAction.play();a.sitAction.paused=true;a.sitAction.time=(o.i*.13)%clip.duration;a.sitAction.setEffectiveWeight(0);a.walker.action.paused=true;a.startAt=t;active=first}else this.finishArrival(id);
        }else if(a.queuedAt!==null&&performance.now()-a.queuedAt>3500)this.finishArrival(id);
      }
    }
    const a=active?.[1],pose=a?seatArrivalPose(a.plan,(t-a.startAt)/1000):null;this.viewport.dataset.arrivalActive=a?.key??'';this.viewport.dataset.arrivalPhase=pose?.phase??(this.arrivals.size?'queued':'done');this.viewport.dataset.arrivalStyle=pose?.style??'';this.viewport.dataset.arrivalBeat=pose?.motionStage??'';
    this.viewport.dataset.arrivalQueued=String(this.arrivals.size);this.viewport.dataset.arrivalCompleted=String(this.arrivalCompleted);this.viewport.dataset.arrivalFallback=String(this.arrivalFallback);
  }

  updateActors(){
    if(!this.groups)return;
    const actors=this.state.actors,limit=50;
    const layout=avatarLayout(limit,this.portrait),used=new Set(),next=new Map();
    // The viewer always sits in the center. Other seats and walking slots survive polling/reorder.
    if(actors.length){next.set(actors[0].id,0);used.add(0)}
    for(const a of actors.slice(1)){const slot=this.slots.get(a.id);if(slot>0&&slot<limit&&!used.has(slot)){next.set(a.id,slot);used.add(slot)}}
    for(let seat=1;seat<=Math.min(2,actors.length-1);seat++){if(!used.has(seat)){const a=actors.slice(1).find(a=>!next.has(a.id)||next.get(a.id)>2);if(a){const old=next.get(a.id);if(old!==undefined)used.delete(old);next.set(a.id,seat);used.add(seat)}}}
    for(const a of actors.slice(1)){
      if(next.has(a.id))continue;let i=1;while(used.has(i))i++;if(i<limit){next.set(a.id,i);used.add(i)}
    }
    this.slots=next;
    this.elements=actors.map(actor=>{
      const i=next.get(actor.id),pos=layout[i];return {...pos,key:actor.key,i,id:actor.id,name:actor.name,self:actor.self,look:actor.look,reaction:actor.reaction,y:pos.seated?(this.meta[actor.key]?.seatOffset??.5):pos.y}
    });
    this.updateAvatarLoadStatus();
    for(const o of this.elements){o.drift=safeDrift(o,this.elements);if(this.firstRoomPaint||o.self)this.ensureGroup(o.key+(o.seated?'-sit':''))}this.updateSeatArrivals();this.deferMotion();
    const all=new Set(actors.map(o=>o.id));
    for(const [id,walker] of this.walkers)if(!all.has(id)){this.removeWalker(walker);this.walkers.delete(id)}
    for(const [id,gear] of this.actorGear)if(!all.has(id)){gear.group.removeFromParent();this.actorGear.delete(id)}
    const current=new Set(actors.filter(o=>o.name).map(o=>o.id));
    for(const [id,tag] of this.labels){if(!current.has(id)){tag.remove();this.labels.delete(id)}}
    for(const o of actors){if(!o.name)continue;
      let tag=this.labels.get(o.id);
      if(!tag){tag=document.createElement('span');tag.className='lobby-world-name';tag.style.visibility='hidden';this.labels.set(o.id,tag);this.labelLayer.append(tag)}
      tag.toggleAttribute('data-self',o.self===true);
      if(tag.dataset.fullName!==o.name){tag.dataset.fullName=o.name;tag.title=o.name;tag.textContent=Array.from(o.name).slice(0,12).join('')+(Array.from(o.name).length>12?'…':'')}
    }
    this.labelsDirty=true;
    for(const tag of this.labels.values()){tag.__w=tag.offsetWidth;tag.__h=tag.offsetHeight}
    this.refreshReactions();
    this.viewport.dataset.nicknameCount=String(current.size);
    this.viewport.dataset.actorCount=String(actors.length);
    this.viewport.dataset.avatarHeight=String(HEIGHT);
  }

  refreshReactions(){
    clearTimeout(this.reactionTimer);
    const now=performance.now(),active=new Map((this.state.count===null?this.elements:[]).filter(o=>o.reaction?.deadline>now).map(o=>[o.id,o]));
    for(const [id,bubble] of this.reactionBubbles)if(!active.has(id)){bubble.remove();this.reactionBubbles.delete(id)}
    for(const [id,o] of active){
      let bubble=this.reactionBubbles.get(id);
      // The server expiry is the event identity, not the icon or locally
      // projected performance deadline. A delayed timer (background/mobile)
      // may leave the previous bubble mounted when a new valid event arrives.
      // Remount only that new event so its micro-motion and fade replay.
      if(bubble&&(bubble.dataset.code!==o.reaction.code||Number(bubble.dataset.eventExpiry)!==o.reaction.eventExpiry)){
        bubble.remove();this.reactionBubbles.delete(id);bubble=null;
      }
      if(!bubble){
        bubble=document.createElement('span');bubble.className='lobby-reaction-bubble';bubble.setAttribute('aria-hidden','true');bubble.style.visibility='hidden';
        // Fade finishes before the known authoritative deadline; never extend
        // expiry and never restart on a repeated server snapshot.
        const life=Math.max(0,o.reaction.deadline-now),fadeIn=Math.min(160,life*.4),fadeOut=Math.min(220,life*.4);
        bubble.style.setProperty('--reaction-in',fadeIn+'ms');
        bubble.style.setProperty('--reaction-out',fadeOut+'ms');
        bubble.style.setProperty('--reaction-exit-delay',Math.max(0,life-fadeOut)+'ms');
        bubble.style.setProperty('--reaction-micro',Math.min(880,life*.7)+'ms');
        this.reactionLayer.append(bubble);this.reactionBubbles.set(id,bubble)
      }
      if(bubble.dataset.code!==o.reaction.code){
        bubble.replaceChildren(createReactionIcon(o.reaction.code));bubble.dataset.code=o.reaction.code;bubble.dataset.eventExpiry=String(o.reaction.eventExpiry);
      }
      bubble.toggleAttribute('data-self',o.self===true);
    }
    const nearest=Math.min(...[...active.values()].map(o=>o.reaction.deadline));
    if(Number.isFinite(nearest))this.reactionTimer=setTimeout(()=>{if(!this.closed&&!this.failed){this.refreshReactions();this.labelsDirty=true;this.invalidate()}},Math.max(5,nearest-now+10));
    this.viewport.dataset.reactionCount=String(active.size);
  }
  projectReactions(heads,nameRects=[]){
    const now=performance.now(),items=heads.filter(h=>this.reactionBubbles.has(h.id)).sort((a,b)=>Number(this.elements.find(o=>o.id===b.id)?.self)-Number(this.elements.find(o=>o.id===a.id)?.self)),used=[];
    for(const bubble of this.reactionBubbles.values())bubble.style.visibility='hidden';
    if(!items.length){this.viewport.dataset.visibleReactions='0';return}
    const root=this.target.closest('.living-lobby'),viewRect=this.viewport.getBoundingClientRect();
    const hud=[...root?.querySelectorAll('.lobby-scene-head>*,.lobby-scene-foot,.lobby-tools,.lobby-reactions>summary')??[],document.querySelector('#app>header')].filter(Boolean).map(el=>{const r=el.getBoundingClientRect();return {left:r.left-viewRect.left,right:r.right-viewRect.left,top:r.top-viewRect.top,bottom:r.bottom-viewRect.top}});
    for(const h of items){
      const o=this.elements.find(o=>o.id===h.id),bubble=this.reactionBubbles.get(h.id);if(!o?.reaction||o.reaction.deadline<=now||used.length>=8)continue;
      const radius=this.mobile?16:19,base=h.y-(this.mobile?35:46),away=Math.sign(h.x-(used[0]?.x??this.width/2))||1;
      // Keep the bubble close to its real head, with a pointer back to the
      // exact anchor. Try short vertical/horizontal offsets before suppressing.
      const dx=[0,away*7,away*12,-away*7],dy=[0,-16,-27,-39,5];let place=null;
      for(const yy of dy){for(const xx of dx){const x=h.x+xx,y=base+yy;
        if(x-radius<2||x+radius>this.width-2||y-radius<4||y+radius>this.height-4||y+radius>h.y-12)continue;
        if(hud.some(r=>x+radius>r.left&&x-radius<r.right&&y+radius>r.top&&y-radius<r.bottom))continue;
        if(nameRects.some(p=>Math.abs(p.x-x)<p.w/2+radius+1&&Math.abs(p.y-y)<p.h/2+radius+1))continue;
        if(used.some(p=>Math.hypot(p.x-x,p.y-y)<radius*2+1))continue;
        place={x,y,dx:xx};break;
      }if(place)break;}
      if(!place)continue;
      bubble.style.left=place.x+'px';bubble.style.top=place.y+'px';bubble.style.setProperty('--reaction-tail-x',(-place.dx)+'px');bubble.style.visibility='visible';used.push(place);
    }
    this.viewport.dataset.visibleReactions=String(used.length);
  }

  makeWalker(o,override){
    const asset=override??(o.seated?this.seatMotionAssets:this.motionAssets).get(o.key);if(!asset)return null;
    const rig=createLobbyMotionRig(asset,o.seated,o.i);if(!rig)return null;const {model,mixer,action}=rig,owned=[];
    model.traverse(x=>{if(x.isMesh){x.frustumCulled=false;x.receiveShadow=true;setMask(x.geometry);x.material=paletteMaterial(x.material,false);owned.push(x.material)}});
    const group=new THREE.Group();group.add(model);this.scene.add(group);
    return {group,model,mixer,action,owned,key:o.key,seated:o.seated};
  }

  removeWalker(w){w.mixer.stopAllAction();w.mixer.uncacheRoot(w.model);w.group.removeFromParent();const skeletons=new Set();w.model.traverse(o=>{if(o.isSkinnedMesh)skeletons.add(o.skeleton)});for(const sk of skeletons)sk.dispose();for(const m of w.owned)m.dispose()}

  gearFor(o,actorMatrix,walker){
    const gear=o.look?.gear;
    const gearKey=gear?o.key+'/'+gear:'';
    const current=this.actorGear.get(o.id);
    if(current&&current.key!==gearKey){current.group.removeFromParent();this.actorGear.delete(o.id)}
    if(!gearKey)return;
    let source=this.gearCache.get(gearKey);
    if(!source){
      source={};this.gearCache.set(gearKey,source);
      new GLTFLoader().loadAsync(new URL('v3/'+o.key+'/'+gear+'.glb',document.baseURI).href).then(asset=>{
        if(this.closed||this.failed){release(asset.scene);return}source.scene=asset.scene;this.invalidate();
      }).catch(()=>{source.failed=true});
    }
    if(!source.scene)return;
    let item=this.actorGear.get(o.id);
    if(!item){const group=new THREE.Group();group.matrixAutoUpdate=false;group.add(source.scene.clone(true));this.scene.add(group);item={key:gearKey,group};this.actorGear.set(o.id,item)}
    const socket=gear==='Headphones'?'Socket_Audio':['Glasses','Sunglasses'].includes(gear)?'Socket_Eyes':'Socket_Top';
    if(walker){
      walker.group.updateMatrixWorld(true);const point=walker.model.getObjectByName(socket);
      if(!point){item.group.visible=false;return}
      item.group.matrix.copy(point.matrixWorld);
    }else{
      const data=this.meta[o.key]?.sockets?.[o.seated?'sit':'stand']?.[socket];
      if(!data){item.group.visible=false;return}
      item.group.matrix.copy(actorMatrix).multiply(new THREE.Matrix4().fromArray(data));
    }
    item.group.matrixWorldNeedsUpdate=true;item.group.visible=true;
  }

  updateScreen(){
    if(!this.screen)return;
    const {scoreboard}=this.state;const count=this.state.deadline>0?Math.max(1,Math.min(3,Math.ceil((this.state.deadline-performance.now())/1000))):this.state.count,key=scoreboard?'score':count??'snow';
    if(this.screenKey===key)return;
    this.screenKey=key;
    const mat=this.screenMaterial;this.screen.material=count!==null?this.countMaterial:mat;
    if(scoreboard||count!==null){
      const ctx=this.displayCanvas.getContext('2d');ctx.setTransform(3,0,0,3,0,0);
      ctx.fillStyle='#30234e';ctx.fillRect(0,0,512,288);
      if(count!==null){
        const g=ctx.createRadialGradient(256,144,10,256,144,270);
        g.addColorStop(0,'#7948de');g.addColorStop(1,'#4920a6');ctx.fillStyle=g;ctx.fillRect(0,0,512,288);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 170px Arial';ctx.fillStyle='#ffffff';ctx.fillText(String(count),256,147);
      }
      this.displayTexture.needsUpdate=true;
      mat.map=this.displayTexture;mat.emissiveMap=this.displayTexture;mat.emissive.set(0xffffff);mat.emissiveIntensity=1.05;
    }else{
      mat.map=this.screenStatic.map;mat.emissiveMap=this.screenStatic.emissiveMap;
      mat.emissiveMap=this.screenStatic.map;mat.emissive.set(0xffffff);mat.emissiveIntensity=.68;
    }
    mat.needsUpdate=true;
  }

  updateCinematic(animated,now){
    if(this.mode!=='room'||!this.roomCamera||!this.screen)return 0;
    const base=this.roomCamera,active=this.state.deadline>0,remaining=active?this.state.deadline-now:0;
    const raw=active?THREE.MathUtils.clamp(1-remaining/3000,0,1):0;
    const progress=active?(animated?Math.max(this.cinematicProgress??0,raw):this.cinematicProgress??0):0;
    this.cinematicProgress=progress;
    this.camera.position.copy(base.position);this.camera.quaternion.copy(base.quaternion);this.camera.fov=base.fov;
    this.camera.setViewOffset(this.width,this.height,0,this.height*base.shift,this.width,this.height);
    if(progress>0){
      this.screen.updateWorldMatrix(true,false);
      const bounds=new THREE.Box3().setFromObject(this.screen),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
      const ease=progress*progress*(3-2*progress),push=1-Math.pow(1-ease,2);
      const fov=THREE.MathUtils.lerp(base.fov,44,ease);
      const endDistance=Math.max(.85,size.y/(2*Math.tan(THREE.MathUtils.degToRad(44)/2))*.92);
      // Approach along the center aisle above the sofa, then descend to the actual display.
      this.camera.position.z=THREE.MathUtils.lerp(base.position.z,center.z+endDistance,push);
      this.camera.position.y=THREE.MathUtils.lerp(base.position.y,center.y,Math.pow(push,2.8));
      this.camera.quaternion.copy(base.quaternion);
      const desired=new THREE.PerspectiveCamera();desired.position.copy(this.camera.position);desired.lookAt(center);
      this.camera.quaternion.slerp(desired.quaternion,ease);
      this.camera.fov=fov;this.camera.setViewOffset(this.width,this.height,0,this.height*base.shift*(1-ease),this.width,this.height);
    }
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);
    this.viewport.dataset.cinematicProgress=progress.toFixed(3);
    this.viewport.dataset.cameraZ=this.camera.position.z.toFixed(3);
    this.viewport.dataset.cinematic=active?(animated?'push':'still'):'waiting';
    this.viewport.dataset.tvCount=active?String(Math.max(1,Math.min(3,Math.ceil(remaining/1000)))):'';
    this.labelLayer.style.opacity=active&&progress>.12?'0':'';
    this.viewport.toggleAttribute('data-cinematic-immersive',active&&progress>.12);
    return active&&remaining>0?progress:-1;
  }

  invalidate(){
    if(this.closed||this.failed||this.staticCountdown||!this.renderer||document.hidden||this.frame)return;
    this.frame=requestAnimationFrame(t=>this.draw(t));
  }

  draw(t){
    this.frame=0;
    if(this.closed||this.failed||this.staticCountdown||!this.ready||document.hidden)return;
    let animated=!this.reduce.matches&&!this.savedata&&!this.stillMode&&!this.manualStill;
    if(!animated&&this.mode==='room'&&this.state.count!==null){this.freezeCountdown();return;}
    if(!this.lastDraw||!animated)this.steadyFrames=0;
    const interval=this.mode==="room"?roomFrameInterval(this.mobile,this.lowQuality,this.steadyFrames):32;
    if(animated&&this.lastDraw&&t-this.lastDraw<interval){this.invalidate();return}
    if(animated&&this.mode==='room'&&this.lastDraw){
      const gap=t-this.lastDraw;
      // Require a stable second before increasing cadence. Keep the existing
      // resolution, actor and emergency budgets independent of this cap.
      const fast=interval===16;
      const healthy=gap<=(fast?34:this.lowQuality&&this.mobile?56:44);
      this.steadyFrames=healthy?Math.min(24,this.steadyFrames+1):0;
      this.catastrophicGaps=catastrophicLobbyGap(this.catastrophicGaps,gap);
      if(this.catastrophicGaps===1)warmLiteLobby(this.target);
      if(this.catastrophicGaps>=2){this.fail('performance');return}
      const budget=lobbyFrameBudget(this.lowQuality,this.severeGaps,this.frameSamples,gap);
      this.severeGaps=budget.severeGaps;this.frameSamples=budget.samples;
      if(budget.tier){
        this.steadyFrames=0;
        this.viewport.dataset.adaptiveCause=budget.cause;this.viewport.dataset.adaptiveGap=String(Math.round(budget.measure));
        if(budget.tier==='low'){warmLiteLobby(this.target);this.lowQuality=true;this.resize();}
        else{this.stillMode=true;animated=false;this.updateQualityButton();if(this.state.count!==null){this.viewport.dataset.quality='adaptive-static';this.freezeCountdown();return}this.resize();}
      }
    }
    const counting=this.mode==='room'&&this.state.deadline>0;
    const cinematic=this.updateCinematic(animated,performance.now());
    if(counting)this.updateScreen();
    const actorMotion=animated&&!counting;
    const age=Math.max(0,t-this.powerAt),power=animated?Math.min(1,age/540):1;
    this.viewport.dataset.frameInterval=String(this.lastDraw?Math.round(t-this.lastDraw):0);this.lastDraw=t;this.viewport.dataset.quality=this.reduce.matches?'reduced-motion':this.savedata?'data-saver':this.manualStill?'manual-static':this.stillMode?'adaptive-static':this.lowQuality?'adaptive-low':'normal';
    const dummy=new THREE.Object3D(),counts=new Map([...this.groups?.keys()??[]].map(k=>[k,0]));
    const elapsed=this.previousDraw?Math.min(.08,(t-this.previousDraw)/1000):.016;this.previousDraw=t;
    if(this.groups){
      this.advanceSeatArrivals(t,actorMotion);
      let shadows=0,movers=0,drawn=0;const labels=[],heads=[];
      const desired=actorMotion?[...this.elements.filter(o=>!o.seated&&this.motionAssets.has(o.key))]:[];
      const activeCap=this.mobile?(this.lowQuality?3:6):(this.lowQuality?6:12);
      const turnLength=8500,epoch=Math.floor(age/turnLength),phase=(age%turnLength)/turnLength;
      const fade=Math.min(1,phase/.10,(1-phase)/.12);
      const walkEnvelope=fade*fade*(3-2*fade);
      this.viewport.dataset.motionEpoch=String(epoch);
      // Round-robin physical slots ensures every individual gets a walk turn.
      const chosen=chooseWalkActors(desired,epoch,activeCap);
      const seated=actorMotion?this.elements.filter(o=>o.seated&&!this.arrivals.has(o.id)&&this.seatMotionAssets.has(o.key)):[];
      const ids=new Set([...chosen,...seated].map(o=>o.id));let breathing=0;const walkingSpecies=new Set();
      for(const [id,w] of this.walkers)if(!ids.has(id)){this.removeWalker(w);this.walkers.delete(id)}
      const projectLabels=this.labelsDirty||!animated||t-(this.lastLabelAt??0)>(this.mobile?82:45);
      for(const o of this.elements??[]){
        const arrival=this.arrivals.get(o.id),arrivalPose=arrival?seatArrivalPose(arrival.plan,arrival.startAt===null?0:(t-arrival.startAt)/1000,o.y):null;
        const key=o.key+(o.seated&&!arrival?'-sit':'');
        const group=this.groups.get(key);if(!group){const tag=this.labels.get(o.id);if(tag)tag.style.visibility='hidden';continue;}drawn++;
        let walker=arrival?.walker??this.walkers.get(o.id);
        if(!arrival&&walker&&(walker.key!==o.key||walker.seated!==o.seated)){this.removeWalker(walker);this.walkers.delete(o.id);walker=null}
        if(!arrival&&ids.has(o.id)&&!walker){walker=this.makeWalker(o);if(walker)this.walkers.set(o.id,walker)}
        const moving=!!walker&&!o.seated;
        const drift=o.drift??.10;
        const {p,dx,dz}=walkOffset(t,o.i,drift,moving?walkEnvelope:0);
        const px=arrivalPose?.x??o.x+dx,py=arrivalPose?.y??o.y,pz=arrivalPose?.z??o.z+dz;
        dummy.position.set(px,py,pz);
        const yaw=moving&&drift>0?walkHeading(p,o.yaw,phase,walkEnvelope):o.yaw;
        dummy.rotation.set(0,arrivalPose?.yaw??yaw,0);dummy.scale.setScalar(1);dummy.updateMatrix();
        if(walker){
          walker.group.position.copy(dummy.position);walker.group.rotation.copy(dummy.rotation);
          if(arrivalPose&&arrival?.sitAction){restoreSeatArrivalStyle(walker);walker.action.time=seatGaitTime(arrival.plan,arrivalPose,walker.action.getClip().duration);walker.action.setEffectiveWeight(1-arrivalPose.blend);arrival.sitAction.setEffectiveWeight(arrivalPose.blend);}
          if(moving){const speed=1.3*drift*Math.hypot(Math.cos(p),Math.sin(p)*1.22);walker.action.setEffectiveTimeScale(Math.min(1.35,speed/ WALK_SPEED[o.key]));walker.action.setEffectiveWeight(walkEnvelope*Math.min(1,speed/(WALK_SPEED[o.key]*.55)))}
          walker.mixer.update(elapsed);if(arrival&&arrivalPose){applySeatArrivalStyle(walker,arrival.plan,arrivalPose);if(arrivalPose.phase==='walk'||arrivalPose.phase==='turn')movers++;}else if(o.seated)breathing++;else{movers++;walkingSpecies.add(o.key)}
          for(const m of walker.owned){fillLook(m.userData.lobbyFur,o.look,'fur');fillLook(m.userData.lobbyEye,o.look,'eye')}
        }else{
          const n=counts.get(key);group.setMatrixAt(n,dummy.matrix);counts.set(key,n+1);
          const fur=this.batchFur,eye=this.batchEye;fillLook(fur,o.look,'fur');fillLook(eye,o.look,'eye');
          group.geometry.getAttribute('lobbyFur').setXYZW(n,fur.x,fur.y,fur.z,fur.w);group.geometry.getAttribute('lobbyEye').setXYZW(n,eye.x,eye.y,eye.z,eye.w);
        }
        this.gearFor(arrival?{...o,seated:false}:o,dummy.matrix,walker);
        if(projectLabels){
          const head=new THREE.Vector3(px,py+HEIGHT,pz).project(this.camera);
          if(head.z<1&&Math.abs(head.x)<1.04&&Math.abs(head.y)<1.04){
            const x=(head.x*.5+.5)*this.width,y=(-head.y*.5+.5)*this.height;
            heads.push({id:o.id,x,y,w:this.mobile?10:22,h:this.mobile?15:30});
            const tag=this.labels.get(o.id);
            if(tag)labels.push({tag,id:o.id,self:o.self,priority:o.id===this.focusId?3:o.self?2:0,depth:head.z,x,y:y-4,w:tag.__w>0?tag.__w+3:Math.min(this.mobile?47:80,(tag.textContent.length+2)*(this.mobile?4.3:5.7)),h:tag.__h>0?tag.__h+2:(this.mobile?11:15)});
          }else this.labels.get(o.id)?.style.setProperty('visibility','hidden');
        }
        if(!o.seated||arrivalPose&&(arrivalPose.phase==='walk'||arrivalPose.phase==='turn'||arrivalPose.motionStage==='prepare')){
          dummy.position.set(px,py+.004,pz);dummy.rotation.set(0,0,0);dummy.scale.set(1.12,1,.76);dummy.updateMatrix();
          this.shadows.setMatrixAt(shadows++,dummy.matrix);
        }
      }
      for(const [key,group] of this.groups){
        group.count=counts.get(key);group.instanceMatrix.needsUpdate=true;group.geometry.getAttribute('lobbyFur').needsUpdate=true;group.geometry.getAttribute('lobbyEye').needsUpdate=true;
      }
      this.shadows.count=shadows;this.shadows.instanceMatrix.needsUpdate=true;
      if(projectLabels){
        // All disclosed names remain in the accessible list; congested projected tags are
        // selectively suppressed, never pushed far away from the actual avatar's head.
        const {placed,occupied}=placeLobbyLabels(labels,heads,this.width,this.height,this.mobile);let visible=0;const leaders=[];
        for(const {label:l,result:r} of placed){
          l.tag.style.visibility=r?'visible':'hidden';
          if(r){visible++;l.tag.style.transform='translate3d('+Math.round(r.x)+'px,'+Math.round(r.y)+'px,0) translate(-50%,-100%)';
            if(this.mobile&&labels.length<=12&&(Math.abs(r.x-r.anchorX)>6||Math.abs(r.y-r.anchorY)>14))leaders.push(`M${Math.round(r.x)} ${Math.round(r.y)}L${Math.round(r.anchorX)} ${Math.round(r.anchorY)}`);
          }
        }
        const bounds=`0 0 ${this.width} ${this.height}`,lines=leaders.join(' ');if(this.labelLeaders.getAttribute('viewBox')!==bounds)this.labelLeaders.setAttribute('viewBox',bounds);if(this.labelLeaderPath.getAttribute('d')!==lines)this.labelLeaderPath.setAttribute('d',lines);
        this.projectReactions(heads,occupied);this.viewport.dataset.visibleTags=String(visible);this.lastLabelAt=t;this.labelsDirty=false;
      }
      this.viewport.dataset.renderedActors=String(drawn);
      this.viewport.dataset.activeWalkSpecies=[...walkingSpecies].sort().join(',');this.viewport.dataset.movingActors=String(movers);this.viewport.dataset.skinnedActors=String(movers);this.viewport.dataset.breathingActors=String(breathing);this.viewport.dataset.paletteCount=String(this.elements.filter(o=>o.look?.fur||o.look?.eye).length);this.viewport.dataset.gearCount=String([...this.actorGear.values()].filter(g=>g.group.visible).length);
    }
    if(this.screen)this.screen.scale.y=this.screenBaseY*(.025+.975*Math.min(1,power*2));
    if(this.tvPivot){this.tvPivot.rotation.y=.18*(1-power)*(1-power);this.tvPivot.rotation.x=-.06*(1-power);this.tvPivot.scale.setScalar(.94+.06*power)}
    this.renderer.render(this.scene,this.camera);
    this.viewport.dataset.drawCalls=String(this.renderer.info.render.calls);this.viewport.dataset.tvPower=String(power.toFixed(2));if(this.tvPivot)this.viewport.dataset.tvAngle=String(this.tvPivot.rotation.y.toFixed(3));
    this.viewport.dataset.triangles=String(this.renderer.info.render.triangles);
    this.viewport.dataset.pixelRatio=String(this.renderer.getPixelRatio());
    this.viewport.dataset.rendered='true';
    if(this.mode==='room'&&!this.firstRoomPaint){
      this.firstRoomPaint=true;
      // Let the real room/TV present before decoding remaining real avatars.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!this.closed&&!this.failed)for(const o of this.elements??[]){this.ensureGroup(o.key+(o.seated?'-sit':''));if(this.arrivals.has(o.id))this.ensureGroup(o.key)}}));
    }
    if(animated&&(power<1||counting&&cinematic>=0||!counting&&(this.mode==='room'&&(this.elements?.length??0)>0)))this.invalidate();
  }

  fail(reason){
    if(this.closed||this.failed)return;this.failed=true;
    if(reason){this.fallbackReason=reason;this.target.dataset.sceneFallback=reason;}
    this.target.dataset.sceneStatus='unavailable';activateLiteLobby(this.target);this.updateQualityButton();this.viewport.remove();
    this.cleanup();
  }

  cleanup(){
    cancelAnimationFrame(this.frame);this.frame=0;
    this.resizeObserver?.disconnect();this.countObserver?.disconnect();clearTimeout(this.reactionTimer);
    if(this.visibility)document.removeEventListener('visibilitychange',this.visibility);
    if(this.motion)this.reduce.removeEventListener('change',this.motion);
    if(this.onLoss)this.renderer?.domElement.removeEventListener('webglcontextlost',this.onLoss);
    for(const id of [...this.arrivals.keys()])this.finishArrival(id);for(const a of this.arrivalWalkAssets.values())release(a.scene);for(const w of this.walkers.values())this.removeWalker(w);for(const g of this.motionAssets.values())release(g.scene);for(const g of this.seatMotionAssets.values())release(g.scene);for(const g of this.gearCache.values())if(g.scene)release(g.scene);release(this.scene);this.staticShadow?.shadow.dispose();this.screenStatic?.dispose();this.screenMaterial?.dispose();this.countMaterial?.dispose();this.displayTexture?.dispose();
    // The canvas is permanently removed on exit or fallback. dispose() frees
    // Three resources but does not release the browser context; explicitly
    // release it after disconnecting our loss listener to avoid re-entry.
    if(this.renderer){const gl=this.renderer.getContext();this.renderer.dispose();if(!gl.isContextLost())this.renderer.forceContextLoss()}
  }

  destroy(){
    if(this.closed)return;this.closed=true;
    if(!this.failed)this.cleanup();this.viewport.remove();
  }
}

let active;
export function syncLobby3D(root){
  const target=root.querySelector('[data-room-viewport],[data-host-viewport]');
  if(!target){active?.destroy();active=undefined;return}
  const host=target.hasAttribute('data-host-viewport');
  const parent=host?target.closest('[data-host-tv]'):target.closest('[data-lobby-room]');
  const mode=host?'host':'room',key=mode+':'+(host?parent.dataset.hostRoom:parent.dataset.lobbyRoom);
  const state=readState(parent,host);
  if(active?.key===key){active.attach(target,state);return}
  active?.destroy();active=new LoungeView(mode,key,target,state);
}




