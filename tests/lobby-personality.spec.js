import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_LOBBY_SCENE!=='true','isolated lobby profile only');
for(const [width,avatars,keys] of [[1366,['calculator','lamp','eraser'],['kairo','velis','raven']],[390,['pen','book','globe'],['lynx','orion','zyne']]])test('real room queues three distinct entrances '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const peers=avatars.map((a,i)=>({id:id(210+i),avatar:a,name:keys[i],self:i===0}));
 const snapshot=()=>({phase:'lobby',name:peers[0].name,avatar:peers[0].avatar,scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}});
 const errors=await mockSession(page,10,name=>name==='student_room'?snapshot():undefined,'tr');
 await page.addInitScript(()=>{window.seatEvents=[];new MutationObserver(()=>{const s=document.querySelector('.lobby-gl-view');if(!s)return;const o={key:s.dataset.arrivalActive,style:s.dataset.arrivalStyle,phase:s.dataset.arrivalPhase,beat:s.dataset.arrivalBeat};if(o.key&&JSON.stringify(window.seatEvents.at(-1))!==JSON.stringify(o))window.seatEvents.push(o)}).observe(document,{attributes:true,subtree:true,attributeFilter:['data-arrival-active','data-arrival-phase','data-arrival-style','data-arrival-beat']})});
 await page.goto('/Quiz/#/room/'+id(width===390?92:91));const stage=page.locator('.lobby-gl-view');
 await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});
 await expect.poll(()=>stage.evaluate(s=>Number(s.dataset.arrivalQueued)===0&&Number(s.dataset.arrivalCompleted)+Number(s.dataset.arrivalFallback)===3),{timeout:40000}).toBe(true);
 const result=await stage.evaluate(s=>({complete:Number(s.dataset.arrivalCompleted),fallback:Number(s.dataset.arrivalFallback),quality:s.dataset.quality,events:window.seatEvents,drawCalls:Number(s.dataset.drawCalls)}));
 console.log(JSON.stringify(result));
 if(result.complete===3){expect([...new Set(result.events.map(e=>e.key))]).toEqual(keys);expect(new Set(result.events.map(e=>e.style)).size).toBe(3);for(const key of keys)expect(result.events.filter(e=>e.key===key).some(e=>e.phase==='sit')).toBe(true)}
 else{expect(result.quality==='adaptive-static'||result.fallback>0||result.quality==='adaptive-low').toBe(true);expect(process.env.QUIZ_REQUIRE_SEATING).not.toBe('true')}
 await page.screenshot({path:testInfo.outputPath('room-'+width+'.png')});
 await page.reload();await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});await expect(stage).toHaveAttribute('data-arrival-queued','0');await expect(stage).toHaveAttribute('data-arrival-completed','0');expect(errors).toEqual([]);
});
test('queued seating loads the first actor rig before requesting later entrances',async({page})=>{
 await page.setViewportSize({width:1366,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const peers=['calculator','lamp','eraser'].map((avatar,i)=>({id:id(410+i),avatar,name:'seat'+i,self:i===0}));
 const snapshot=()=>({phase:'lobby',name:peers[0].name,avatar:peers[0].avatar,scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}});
 const errors=await mockSession(page,10,name=>name==='student_room'?snapshot():undefined,'tr');
 const rigRequests=[];let releaseFirst;const held=new Promise(resolve=>{releaseFirst=resolve});
 await page.route(/\/(kairo|velis|raven)-(walk|sit-idle)\.glb(?:\?.*)?$/,async route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop();
   rigRequests.push(name);if(name==='kairo-walk.glb')await held;await route.continue();
 });
 try{
   await page.goto('/Quiz/#/room/'+id(99));
   await expect.poll(()=>rigRequests.includes('kairo-walk.glb'),{timeout:20000}).toBe(true);
   await page.waitForTimeout(350);
   console.log('rig request order before first walk is ready',rigRequests);
   expect(rigRequests.filter(name=>name!=='kairo-walk.glb'&&name!=='kairo-sit-idle.glb')).toEqual([]);
 }finally{releaseFirst()}
 expect(errors).toEqual([]);
});
for(const width of [320,390])test('portrait sparse room centers visible sofa occupants '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=['calculator','lamp','eraser'].map((avatar,i)=>({id:id(510+i),avatar,name:'seat'+i,self:i===0}));
 const snapshot=()=>({phase:'lobby',name:peers[0].name,avatar:peers[0].avatar,scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}});
 const errors=await mockSession(page,10,name=>name==='student_room'?snapshot():undefined,'tr');
 await page.goto('/Quiz/#/room/'+id(109));const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});
 await expect.poll(()=>page.locator('.lobby-world-name').evaluateAll(tags=>tags.filter(el=>getComputedStyle(el).visibility==='visible').length)).toBe(3);
 const framing=await stage.evaluate(el=>{const box=el.getBoundingClientRect(),tags=[...el.querySelectorAll('.lobby-world-name')].map(tag=>{const r=tag.getBoundingClientRect();return {x:(r.x+r.width/2-box.x)/box.width,y:(r.y+r.height/2-box.y)/box.height}});return {tags,center:tags[0],spread:Math.max(...tags.map(t=>t.x))-Math.min(...tags.map(t=>t.x))}});
 console.log('portrait sofa framing',width,framing);await page.screenshot({path:testInfo.outputPath('framing-'+width+'.png')});
 expect(framing.center.y).toBeGreaterThanOrEqual(.39);expect(framing.center.y).toBeLessThanOrEqual(.62);expect(framing.spread).toBeGreaterThanOrEqual(.23);expect(framing.spread).toBeLessThan(.80);expect(errors).toEqual([]);
});
