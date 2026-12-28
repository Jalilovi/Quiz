import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const MODEL_KEYS=['kairo','velis','raven','lynx','orion','zyne'];
const HEIGHT=1.54, CAP=50;
const stationary=[
  [0,.55,.69,Math.PI],[-1.30,.55,.69,Math.PI],[1.30,.55,.69,Math.PI]
];
const sparse=[
  [-3.85,.08,1.70,.35],[3.72,.08,1.55,-.52],
  [-3.65,.08,-.15,1.13],[3.64,.08,-.25,-1.13],
  [-2.75,.08,-2.12,2.01],[2.88,.08,-2.02,-1.75],
  [-3.70,.08,-2.30,.61],[3.70,.08,-2.42,-.52],[-1.75,.08,2.85,.65]
];
const dense=[];
for(let row=0;row<6;row++){
  const z=[-2.75,-1.45,-.20,1.10,2.35,3.55][row];
  // The side cabinet occupies the far outside at z~-1.8.
  for(const x of [-3.10,3.10,-4.22,4.22,-5.3,5.3]){
    dense.push([x,.08,z+(Math.abs(x)>4&&row===1?.35:0),x>0?-1.08:1.08]);
  }
}
for(const z of [2.68,3.88])for(const x of [-2.35,-1.18,0,1.18,2.35])dense.push([x,.08,z,Math.PI+(x>0?.28:-.28)]);
for(const x of [-1.7,0,1.7])dense.push([x,.08,-3.0,x>0?-.4:.4]);

export function avatarLayout(count){
  const n=Math.max(0,Math.min(CAP,Math.trunc(count)||0));
  return Array.from({length:n},(_,i)=>{
    const [x,y,z,yaw]=i<3?stationary[i]:(n<=12?sparse:dense)[i-3];
    return {x,y,z,yaw,seated:i<3,height:HEIGHT};
  });
}

function release(object){
  if(!object)return;
  const geometry=new Set(),material=new Set(),textures=new Set();
  object.traverse(o=>{
    if(o.geometry)geometry.add(o.geometry);
    for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){
      material.add(m);
      for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    }
  });
  geometry.forEach(g=>g.dispose());material.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}

function meshFrom(root){
  let result;root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh&&!result)result=o});
  if(!result)throw Error('Invalid lobby character');
  const geo=result.geometry.clone().applyMatrix4(result.matrixWorld);
  geo.computeBoundingBox();
  const b=geo.boundingBox, height=b.max.y-b.min.y;
  // Geometry is already normalized in Blender; a final defensive normalization checks actual bounds.
  if(!Number.isFinite(height)||height<.2)throw Error('Invalid lobby character height');
  geo.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);
  const f=HEIGHT/height;geo.scale(f,f,f);geo.computeBoundingSphere();
  return {geometry:geo,material:result.material.clone()};
}

function readState(root,host){
  const actors=host?[]:[...root.querySelectorAll('[data-lobby-actor]')].slice(0,CAP)
    .map(node=>({id:node.dataset.lobbyActor,key:MODEL_KEYS.includes(node.dataset.model)?node.dataset.model:'zyne',name:node.dataset.nickname||'',self:node.dataset.self==='true'}));
  const count=Number(root.querySelector('.lobby-tv-count span')?.textContent);
  return {actors,count:[1,2,3].includes(count)?count:null,scoreboard:host&&root.dataset.hostTv==='scoreboard'};
}

class LoungeView{
  constructor(mode,key,target,state){
    this.mode=mode;this.key=key;this.state=state;this.closed=false;this.failed=false;this.ready=false;
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)');
    this.savedata=navigator.connection?.saveData===true;
    this.lowQuality=Number.isFinite(navigator.deviceMemory)&&navigator.deviceMemory<=4;this.slowFrames=0;this.stillMode=false;
    this.viewport=document.createElement('div');this.viewport.className='lobby-gl-view';
    this.viewport.setAttribute('aria-hidden','true');this.viewport.dataset.scene3d=mode;
    this.labelLayer=document.createElement('div');this.labelLayer.className='lobby-world-names';this.labels=new Map();this.viewport.append(this.labelLayer);
    this.scene=new THREE.Scene();
    this.scene.background=mode==='room'?new THREE.Color(0x4c425e):null;
    this.scene.add(new THREE.HemisphereLight(0xf2e5ff,0x9b89aa,2.15));
    for(const [color,intensity,x,y,z] of [[0xffddba,2.4,-5,7,3],[0xd5d5ff,1.6,5,5,-3],[0xdfc9ff,1.1,0,5,1]]){
      const light=new THREE.DirectionalLight(color,intensity);light.position.set(x,y,z);this.scene.add(light);
      if(mode==='room'&&x===-5){
        light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-8;light.shadow.camera.right=8;light.shadow.camera.top=7;light.shadow.camera.bottom=-7;light.shadow.bias=-.0006;light.shadow.normalBias=.025;light.shadow.radius=3;
        this.staticShadow=light;
      }
    }
    this.camera=mode==='room'?new THREE.PerspectiveCamera(40,1,.1,80):new THREE.OrthographicCamera(-2.3,2.3,1.3,-1.3,.1,50);
    if(mode==='room'){this.camera.position.set(0,8.35,13.3);this.camera.lookAt(0,1.35,-.63)}
    else{this.camera.position.set(0,0,9);this.camera.lookAt(0,0,0)}
    this.attach(target,state);
    try{
      this.renderer=new THREE.WebGLRenderer({alpha:mode==='host',antialias:true,powerPreference:'low-power'});
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.32;
      if(this.mode==='room'){this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;}
      this.renderer.domElement.setAttribute('aria-hidden','true');
      this.renderer.domElement.addEventListener('webglcontextlost',this.onLoss=e=>{e.preventDefault();this.fail()});
      this.viewport.prepend(this.renderer.domElement);
      this.resizeObserver=new ResizeObserver(()=>this.resize());
      this.resizeObserver.observe(this.viewport);
      this.visibility=()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0}else this.invalidate()};
      document.addEventListener('visibilitychange',this.visibility);
      this.motion=()=>this.invalidate();
      this.reduce.addEventListener('change',this.motion);
      this.resize();this.load();
    }catch(e){this.fail()}
  }

  attach(target,state){
    this.target=target;this.state=state;
    if(!this.failed&&this.viewport.parentNode!==target)target.append(this.viewport);
    target.dataset.sceneStatus=this.failed?'unavailable':this.ready?'ready':'loading';
    if(this.ready&&!this.failed){this.updateActors();this.updateScreen();this.resize();this.invalidate()}
  }

  async load(){
    const loader=new GLTFLoader();

    // GitHub Pages serves this app below /Quiz/; use the document's own directory, not origin root.
    const url=name=>new URL('lounge3d/'+name,document.baseURI).href;
    const files=this.mode==='room'?['lounge-room','lounge-tv',...MODEL_KEYS]:['lounge-tv'];
    const loaded=await Promise.allSettled(files.map(name=>loader.loadAsync(url(name+'.glb'))));
    if(this.closed||this.failed||loaded.some(v=>v.status==='rejected')){
      for(const v of loaded)if(v.status==='fulfilled')release(v.value.scene);
      if(!this.closed)this.fail();return;
    }
    try{
      let tv;
      if(this.mode==='room'){
        loaded[0].value.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
        this.scene.add(loaded[0].value.scene);
        tv=loaded[1].value.scene;tv.traverse(o=>{if(o.isMesh&&o.name!=='TV_DISPLAY_DYNAMIC'){o.castShadow=true;o.receiveShadow=true}});this.scene.add(tv);
        this.groups=new Map();
        for(let i=0;i<MODEL_KEYS.length;i++){
          const src=loaded[i+2].value.scene;
          const m=meshFrom(src);
          const batch=new THREE.InstancedMesh(m.geometry,m.material,CAP);
          batch.count=0;batch.name=MODEL_KEYS[i]+'_instances';batch.frustumCulled=false;
          batch.receiveShadow=true;this.scene.add(batch);this.groups.set(MODEL_KEYS[i],batch);
          release(src);
        }
        const geo=new THREE.PlaneGeometry(.92,.92);geo.rotateX(-Math.PI/2);
        const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
        const ctx=canvas.getContext('2d');const gradient=ctx.createRadialGradient(32,32,4,32,32,31);
        gradient.addColorStop(0,'rgba(18,12,30,.72)');gradient.addColorStop(.46,'rgba(18,12,30,.42)');gradient.addColorStop(1,'rgba(18,12,30,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
        const shadowTexture=new THREE.CanvasTexture(canvas);
        const mat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.72,depthWrite:false});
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
      this.displayCanvas=document.createElement('canvas');this.displayCanvas.width=512;this.displayCanvas.height=288;
      this.displayTexture=new THREE.CanvasTexture(this.displayCanvas);this.displayTexture.colorSpace=THREE.SRGBColorSpace;
      if(this.staticShadow){if(this.mobile)this.staticShadow.shadow.mapSize.set(512,512);this.renderer.shadowMap.needsUpdate=true}
      this.powerAt=performance.now();this.ready=true;this.target.dataset.sceneStatus='ready';
      this.updateActors();this.updateScreen();this.resize();this.invalidate();
    }catch(e){this.fail()}
  }

  resize(){
    if(!this.renderer||this.closed||this.failed)return;
    const w=Math.max(1,this.viewport.clientWidth),h=Math.max(1,this.viewport.clientHeight);
    this.mobile=w<=520;
    const pixelRatio=Math.min(devicePixelRatio||1,this.mobile?(this.lowQuality?1:1.25):1.5);if(this.renderer.getPixelRatio()!==pixelRatio)this.renderer.setPixelRatio(pixelRatio);
    if(w!==this.width||h!==this.height){this.renderer.setSize(w,h,false);this.width=w;this.height=h;}
    const aspect=w/h;
    if(this.mode==='room'){
      this.camera.aspect=aspect;
      const ref=1.4;
      this.camera.fov=aspect<ref?THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(40)/2)*ref/aspect)):40;
    }else{
      const halfW=2.08,halfH=Math.max(1.16,halfW/aspect);
      this.camera.left=-halfH*aspect;this.camera.right=halfH*aspect;this.camera.top=halfH;this.camera.bottom=-halfH;
      // Project the true 3D display plane into DOM coordinates.
      const screenW=3.78,screenH=2.04;
      const left=(1-screenW/(halfH*aspect*2))/2*100,top=(1-screenH/(halfH*2))/2*100;
      this.viewport.parentElement?.style.setProperty('--tv-screen-x',left+'%');
      this.viewport.parentElement?.style.setProperty('--tv-screen-y',top+'%');
    }
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);this.invalidate();
  }

  updateActors(){
    if(!this.groups)return;
    const actors=this.state.actors,layout=avatarLayout(actors.length);
    this.elements=actors.map((actor,i)=>({...layout[i],key:actor.key,i,id:actor.id,name:actor.name,self:actor.self}));
    const current=new Set(actors.filter(o=>o.name).map(o=>o.id));
    for(const [id,tag] of this.labels){if(!current.has(id)){tag.remove();this.labels.delete(id)}}
    for(const o of actors){if(!o.name)continue;
      let tag=this.labels.get(o.id);
      if(!tag){tag=document.createElement('span');tag.className='lobby-world-name';this.labels.set(o.id,tag);this.labelLayer.append(tag)}
      tag.toggleAttribute('data-self',o.self===true);
      if(tag.dataset.fullName!==o.name){tag.dataset.fullName=o.name;tag.title=o.name;tag.textContent=Array.from(o.name).slice(0,12).join('')+(Array.from(o.name).length>12?'…':'')}
    }
    this.viewport.dataset.nicknameCount=String(current.size);
    this.viewport.dataset.actorCount=String(actors.length);
    this.viewport.dataset.avatarHeight=String(HEIGHT);
  }

  updateScreen(){
    if(!this.screen)return;
    const {count,scoreboard}=this.state,key=scoreboard?'score':count??'snow';
    if(this.screenKey===key)return;
    this.screenKey=key;
    const mat=this.screenMaterial;
    if(scoreboard||count!==null){
      const ctx=this.displayCanvas.getContext('2d');
      ctx.fillStyle='#30234e';ctx.fillRect(0,0,512,288);
      if(count!==null){
        const g=ctx.createRadialGradient(256,144,10,256,144,270);
        g.addColorStop(0,'#8664cd');g.addColorStop(1,'#352353');ctx.fillStyle=g;ctx.fillRect(0,0,512,288);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 170px Arial';ctx.fillStyle='#ffffff';ctx.fillText(String(count),256,147);
      }
      this.displayTexture.needsUpdate=true;
      mat.map=this.displayTexture;mat.emissiveMap=this.displayTexture;mat.emissive.set(0xffffff);mat.emissiveIntensity=.4;
    }else{
      mat.map=this.screenStatic.map;mat.emissiveMap=this.screenStatic.emissiveMap;
      mat.emissiveMap=this.screenStatic.map;mat.emissive.set(0xffffff);mat.emissiveIntensity=.68;
    }
    mat.needsUpdate=true;
  }

  invalidate(){
    if(this.closed||this.failed||!this.renderer||document.hidden||this.frame)return;
    this.frame=requestAnimationFrame(t=>this.draw(t));
  }

  draw(t){
    this.frame=0;
    if(this.closed||this.failed||!this.ready||document.hidden)return;
    let animated=!this.reduce.matches&&!this.savedata&&!this.stillMode;
    if(animated&&this.mobile&&this.lastDraw){
      const gap=t-this.lastDraw;
      if(gap>68&&gap<1000)this.slowFrames++;else if(gap>30)this.slowFrames=Math.max(0,this.slowFrames-1);
      if(this.slowFrames>=6&&!this.lowQuality){this.lowQuality=true;this.slowFrames=0;this.resize()}
      else if(this.slowFrames>=10&&this.lowQuality){this.stillMode=true;animated=false}
    }
    const age=Math.max(0,t-this.powerAt),power=animated?Math.min(1,age/540):1;
    if(animated&&this.mobile&&this.lastDraw&&t-this.lastDraw<(this.lowQuality?42:32)){this.invalidate();return}
    this.viewport.dataset.frameInterval=String(this.lastDraw?Math.round(t-this.lastDraw):0);this.lastDraw=t;this.viewport.dataset.quality=this.reduce.matches?'reduced-motion':this.savedata?'data-saver':this.stillMode?'adaptive-static':this.lowQuality?'adaptive-low':'normal';
    const dummy=new THREE.Object3D(),counts=new Map(MODEL_KEYS.map(k=>[k,0]));
    if(this.groups){
      let shadows=0,movers=0;const labels=[];
      for(const o of this.elements??[]){
        const group=this.groups.get(o.key);if(!group)continue;
        const moving=animated&&!o.seated&&movers<(this.mobile?(this.lowQuality?6:12):20);
        const p=t*.0012+o.i*1.71,dx=moving?Math.sin(p)*.18:0,dz=moving?Math.cos(p*.85)*.11:0;
        const hop=moving?Math.abs(Math.sin(t*.005+o.i))*.035:0;
        if(moving)movers++;
        dummy.position.set(o.x+dx,o.y+hop,o.z+dz);
        dummy.rotation.set(moving?Math.sin(p*.9)*.025:o.i===0&&animated?Math.sin(power*Math.PI)*.045:0,o.yaw+(moving?Math.sin(p)*.20:0),moving?Math.sin(p*2)*.035:0);
        dummy.scale.setScalar(1);dummy.updateMatrix();
        const tag=this.labels.get(o.id);
        if(tag){
          const projected=new THREE.Vector3(o.x+dx,o.y+hop+HEIGHT+.055,o.z+dz).project(this.camera);
          if(projected.z<1&&Math.abs(projected.x)<1.08&&Math.abs(projected.y)<1.08){
            const x=(projected.x*.5+.5)*this.width,y=(-projected.y*.5+.5)*this.height;
            labels.push({tag,x,y,w:Math.min(this.mobile?45:81,(tag.textContent.length+2)*(this.mobile?4.0:5.7)),h:this.mobile?10:15});
          }else tag.style.visibility='hidden';
        }
        const n=counts.get(o.key);group.setMatrixAt(n,dummy.matrix);counts.set(o.key,n+1);
        if(!o.seated){
          dummy.position.set(o.x+dx,.085,o.z+dz);dummy.rotation.set(0,0,0);dummy.scale.set(1.12,1,.76);dummy.updateMatrix();
          this.shadows.setMatrixAt(shadows++,dummy.matrix);
        }
      }
      for(const [key,group] of this.groups){group.count=counts.get(key);group.instanceMatrix.needsUpdate=true}
      this.shadows.count=shadows;this.shadows.instanceMatrix.needsUpdate=true;
      // Stable projection + bounded vertical nudges to reduce collisions; names remain tied to actual heads.
      const occupied=[];
      labels.sort((a,b)=>a.y-b.y||a.x-b.x);
      for(const l of labels){
        let y=l.y;
        for(let j=0;j<5&&occupied.some(p=>Math.abs(p.x-l.x)<(p.w+l.w)/2&&Math.abs(p.y-y)<l.h);j++)y-=l.h;
        occupied.push({x:l.x,y,w:l.w});
        l.tag.style.visibility='visible';
        l.tag.style.transform='translate3d('+Math.round(l.x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)';
      }
      this.viewport.dataset.movingActors=String(movers);
    }
    if(this.screen)this.screen.scale.y=this.screenBaseY*(.025+.975*Math.min(1,power*2));
    if(this.tvPivot){this.tvPivot.rotation.y=.18*(1-power)*(1-power);this.tvPivot.rotation.x=-.06*(1-power);this.tvPivot.scale.setScalar(.94+.06*power)}
    this.renderer.render(this.scene,this.camera);
    this.viewport.dataset.drawCalls=String(this.renderer.info.render.calls);this.viewport.dataset.tvPower=String(power.toFixed(2));if(this.tvPivot)this.viewport.dataset.tvAngle=String(this.tvPivot.rotation.y.toFixed(3));
    this.viewport.dataset.triangles=String(this.renderer.info.render.triangles);
    this.viewport.dataset.pixelRatio=String(this.renderer.getPixelRatio());
    this.viewport.dataset.rendered='true';
    if(animated&&(power<1||(this.mode==='room'&&this.elements?.length>3)))this.invalidate();
  }

  fail(){
    if(this.closed||this.failed)return;this.failed=true;
    this.target.dataset.sceneStatus='unavailable';this.viewport.remove();
    this.cleanup();
  }

  cleanup(){
    cancelAnimationFrame(this.frame);this.frame=0;
    this.resizeObserver?.disconnect();
    if(this.visibility)document.removeEventListener('visibilitychange',this.visibility);
    if(this.motion)this.reduce.removeEventListener('change',this.motion);
    if(this.onLoss)this.renderer?.domElement.removeEventListener('webglcontextlost',this.onLoss);
    release(this.scene);this.staticShadow?.shadow.dispose();this.screenStatic?.dispose();this.displayTexture?.dispose();
    this.renderer?.dispose();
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


