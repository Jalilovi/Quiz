import {test,expect} from '@playwright/test'
import {mockSession} from './p1-mock.mjs'
import {id} from './host-fixture.mjs'
test.skip(process.env.VITE_LOBBY_SCENE!=='true','isolated lobby profile only')
const avatars=['globe','lamp','calculator','eraser','book','pen'];
const roster=n=>Array.from({length:n},(_,i)=>({id:id(i+100),name:'Player '+(i%10+1),avatar:avatars[i%6],guest:true,frame:'plain'}));
const room=id(90);
const question={text:'Which city is Azerbaijan’s capital?',options:['Bakı','Gəncə','Şəki','Quba'],seconds:20};
for(const width of [320,390,1366])test('player room, true presence, actual countdown '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:850});
 await page.emulateMedia({reducedMotion:width===320?'reduce':'no-preference',colorScheme:width===390?'dark':'light'});
 let count=4,phase='lobby',start=0,armStart=false;
 const errors=await mockSession(page,10,name=>{
  if(name==='student_room'){
   if(armStart&&!start){start=Date.now()+3000;phase='question'}
   const base={phase,name:'Aylin',avatar:'eraser',scoreVersion:3,serverTime:new Date().toISOString()};
   if(phase==='question')Object.assign(base,{position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),choice:null});
   if(phase==='question'&&Date.now()>=start)return {...base,question};
   const peers=roster(count);peers[count-1]={...peers[count-1],avatar:'eraser',self:true};
   return {...base,lobbyScene:{total:count,actors:[peers[count-1],...peers.slice(0,count-1)].slice(0,50)}};
  }
  return undefined;
 },'tr');
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.living-lobby')).toBeVisible();
 await expect(page.locator('#view > .living-lobby')).toHaveCount(1);
 await expect(page.locator('.living-lobby-card')).toHaveCount(0);
 const stageBox=await page.locator('.living-lobby .lobby-set').boundingBox();expect(stageBox.x).toBeCloseTo(0,0);expect(stageBox.y).toBeCloseTo(0,0);expect(stageBox.width).toBeCloseTo(width,0);expect(stageBox.height).toBeCloseTo(850,0);await expect(page.locator('footer')).toBeHidden();
 await expect(page.locator('.lobby-actor')).toHaveCount(4);
 await expect(page.locator('.lobby-scene-foot')).toContainText('Başlamayı bekliyoruz');
 await expect(page.locator('.lobby-scene-foot')).not.toContainText('Televizyon hazır');
 await expect(page.locator('.seat-middle[data-self]')).toHaveCount(1);
 await expect(page.locator('.lobby-snow')).toHaveCount(1);
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','ready',{timeout:22000});
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered','true',{timeout:22000});
 await expect(page.locator('.living-lobby canvas')).toHaveCount(1);
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-avatar-height','1.54');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-nickname-count','4');
 await expect.poll(()=>page.locator('.lobby-world-name[data-self]').evaluate(t=>getComputedStyle(t).visibility)).toBe('visible');
 await page.waitForTimeout(550);
 await page.screenshot({path:testInfo.outputPath('player-4.png')});
 count=75;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','75');
 await expect(page.locator('.lobby-actor')).toHaveCount(50);
 await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','25');
 await expect(page.locator('.seat-middle[data-self]')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-actor-count','50');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','50',{timeout:22000});
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-nickname-count','50');
 await expect(page.locator('.lobby-world-name')).toHaveCount(50);
 const metrics=await page.locator('.lobby-gl-view').evaluate(el=>({
  calls:Number(el.dataset.drawCalls),triangles:Number(el.dataset.triangles),moves:Number(el.dataset.movingActors),pixelRatio:Number(el.dataset.pixelRatio)
 }));
 console.log(width+'px real 3D 50 participants',metrics);
 expect(metrics.calls).toBeGreaterThan(0);expect(metrics.calls).toBeLessThanOrEqual(55);
 expect(metrics.triangles).toBeGreaterThan(100000);expect(metrics.triangles).toBeLessThanOrEqual(270000);
 expect(metrics.moves).toBeLessThanOrEqual(width<=390?6:12);
 if(width===320){expect(metrics.moves).toBe(0);await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-breathing-actors','0')}
 if(width!==320){
  const stage=page.locator('.lobby-gl-view');
  await expect.poll(()=>stage.evaluate(el=>el.dataset.quality==='adaptive-static'||(Number(el.dataset.motionClips)===6&&Number(el.dataset.skinnedActors)>0&&Number(el.dataset.breathingActors)===3)),{timeout:22000}).toBe(true);
  const motion=await stage.evaluate(el=>({quality:el.dataset.quality,clips:Number(el.dataset.motionClips||0),moving:Number(el.dataset.movingActors),breathing:Number(el.dataset.breathingActors),loaded:(el.dataset.motionSpecies||'').split(',').filter(Boolean),active:(el.dataset.activeWalkSpecies||'').split(',').filter(Boolean)}));
  if(motion.quality==='adaptive-static'){expect(motion.moving).toBe(0);expect(motion.breathing).toBe(0);expect(motion.clips).toBeLessThanOrEqual(6)}
  else{expect(motion.clips).toBe(6);expect(motion.moving).toBeGreaterThan(0);expect(motion.breathing).toBe(3);expect(motion.active.length).toBeGreaterThan(0);expect(motion.active.every(k=>motion.loaded.includes(k))).toBe(true)}
 }
 const tags=await page.locator('.lobby-world-name').evaluateAll(nodes=>nodes.filter(t=>getComputedStyle(t).visibility==='visible').map(t=>{const r=t.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}));
 const viewport=await page.locator('.lobby-gl-view').boundingBox();expect(tags.length).toBeGreaterThan(0);
 for(const r of tags)expect(r.left>=viewport.x-2&&r.right<=viewport.x+viewport.width+2&&r.top>=viewport.y-2&&r.bottom<=viewport.y+viewport.height+2).toBe(true);
 for(let i=0;i<tags.length;i++)for(let j=i+1;j<tags.length;j++){const a=tags[i],b=tags[j],x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);expect(x>1&&y>1).toBe(false)}
 await expect(page.locator('.lobby-names [data-lobby-focus]')).toHaveCount(50);
 await page.screenshot({path:testInfo.outputPath('player-75.png')});
 if(width===390){
  // Headless shell may not emit presentation frames; independent timeout prevents a false hang.
  const frames=await page.evaluate(()=>new Promise(resolve=>{
   const intervals=[];let last=null,done=false;
   const stop=()=>{if(!done){done=true;resolve(intervals)}};
   const timeout=setTimeout(stop,1500);
   function tick(t){if(done)return;if(last!==null)intervals.push(t-last);last=t;if(intervals.length>=45){clearTimeout(timeout);stop();return}requestAnimationFrame(tick)}
   requestAnimationFrame(tick);
  }));
  const sorted=[...frames].sort((a,b)=>a-b);
  console.log('390px 50 actual 3D actors, frame samples=',frames.length,'p95=',frames.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]):'unavailable','max=',frames.length?Math.round(sorted.at(-1)):'unavailable');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
  await expect(page.locator('.living-lobby')).toHaveAttribute('data-hidden','');
  await expect(page.locator('.living-lobby canvas')).toHaveCount(1);
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
  await expect(page.locator('.living-lobby')).not.toHaveAttribute('data-hidden','');
 }
 count=51;
 await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','1');
 await expect(page.locator('.lobby-actor')).toHaveCount(50);
 // Dense software rendering may legitimately receive the authoritative first phase late.
 // Observe actual digits without requiring a replay, and enforce original answer deadline.
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-moving-actors','0');
 await page.evaluate(()=>{window.__denseDigits=[];new MutationObserver(()=>{const n=Number(document.querySelector('.lobby-tv-count span')?.textContent);if(n>=1&&n<=3&&window.__denseDigits.at(-1)!==n)window.__denseDigits.push(n)}).observe(document,{childList:true,subtree:true,characterData:true});});
 armStart=true;
 await expect(page.getByText(question.text)).toBeVisible({timeout:15000});
 await expect(page.locator('.living-lobby')).toHaveCount(0);
 const observed=await page.evaluate(()=>window.__denseDigits);
 expect(observed.every((n,i)=>i===0||n<observed[i-1])).toBe(true);
 const remaining=Number(await page.locator('.timer-number').textContent());expect(remaining).toBeLessThanOrEqual(Math.ceil((start+20000-Date.now())/1000)+1);expect(remaining).toBeLessThanOrEqual(20);
 await page.screenshot({path:testInfo.outputPath('player-game.png')});
 expect(errors).toEqual([]);
})
for(const width of [320,390,1366])test('host presents TV only, countdown then live closed-points board '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:850});
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 let phase='lobby',start=0;
 const errors=await mockSession(page,6,name=>{
  if(name==='me')return {role:'teacher',profile:{avatar:'globe',name:'Owner'}};
  if(name==='advance'){phase='question';start=Date.now()+3000;return {}}
  if(name==='host_room'){
   const active=roster(4);
   const state={title:'Dədə Qorqud',pin:'012345',phase,position:phase==='lobby'?0:1,total:3,scoreVersion:3,serverTime:new Date().toISOString(),report:[],roster:active,answeredCount:phase==='question'?2:0};
   if(phase==='question')Object.assign(state,{starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),question,scoreboard:active.map((row,i)=>({...row,totalPoints:0,answered:i<2}))});
   if(phase==='intermission')Object.assign(state,{starts:new Date(Date.now()-1000).toISOString(),ends:new Date(Date.now()+5000).toISOString(),question,results:active.map((row,i)=>({name:row.name,status:i===0?'correct':i===1?'wrong':'blank',points:i===0?800:0})),scoreboard:active.map((row,i)=>({...row,totalPoints:i===0?800:0,points:i===0?800:0,responseMs:i<2?2400:null,status:i===0?'correct':i===1?'wrong':'blank'}))});
   return state;
  }
  return undefined;
 },'az');
 await page.goto('/Quiz/#/host/'+room);
 await expect(page.locator('.host-lobby-tv')).toBeVisible();
 await expect(page.locator('[data-host-viewport]')).toHaveAttribute('data-scene-status','ready',{timeout:22000});
 await expect(page.locator('.host-lobby-tv canvas')).toHaveCount(1);
 const tvBox=await page.locator('.host-lobby-tv').boundingBox();expect(tvBox.width).toBeGreaterThan(width<=390?width-45:width*.46);
 await expect(page.locator('footer')).toBeHidden();const hostStage=await page.locator('.host-room-layout').boundingBox();expect(hostStage.x).toBeCloseTo(0,0);expect(hostStage.width).toBeCloseTo(width,0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await expect(page.locator('.lobby-sofa,.lobby-set,.lobby-actor')).toHaveCount(0);
 await expect(page.locator('.lobby-snow')).toHaveCount(1);
 await expect(page.locator('.pin-display')).toHaveText('012345');
 await page.screenshot({path:testInfo.outputPath('host-lobby.png')});
 // Observe the live countdown independently of screenshot latency. A late server sync
 // may skip elapsed digits, but it must never replay or delay the question.
 await page.evaluate(()=>{window.__hostDigits=[];new MutationObserver(()=>{const n=Number(document.querySelector('.lobby-tv-count span')?.textContent);if(n>=1&&n<=3&&window.__hostDigits.at(-1)!==n)window.__hostDigits.push(n)}).observe(document,{childList:true,subtree:true,characterData:true});});
 await page.locator('[data-action=advance]').click();
 await expect(page.locator('.lobby-tv-count span')).toHaveText('3');
 await expect(page.locator('.lobby-score-screen')).toBeVisible();
 const observed=await page.evaluate(()=>window.__hostDigits);expect(observed[0]).toBe(3);expect(observed.every((n,i)=>i===0||n<observed[i-1])).toBe(true);
 expect(Date.now()).toBeGreaterThanOrEqual(start-100);expect(Date.now()).toBeLessThan(start+10000);
 console.log('Host countdown observed',width,observed);
 await expect(page.locator('.lobby-tv-board li')).toHaveCount(4);
 await expect(page.locator('.lobby-tv-board [data-status]')).toHaveCount(0);
 await expect(page.getByText(question.text)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await expect(page.locator('[data-host-viewport]')).toHaveAttribute('data-scene-status','ready');
 const rowsFit=await page.locator('.lobby-tv-board li').evaluateAll(rows=>rows.every(r=>{const rect=r.getBoundingClientRect();return [...r.querySelectorAll('strong,small')].every(n=>{const c=n.getBoundingClientRect();return c.bottom<=rect.bottom+1&&c.top>=rect.top-1})}));
 expect(rowsFit).toBe(true);
 await page.locator('.lobby-tv-board').evaluate(el=>{el.scrollTop=el.scrollHeight});
 await expect(page.locator('.lobby-tv-board li').last()).toBeInViewport();
 await page.locator('.lobby-tv-board').evaluate(el=>{el.scrollTop=0});
 await page.screenshot({path:testInfo.outputPath('host-scoreboard.png')});
 phase='intermission';
 await expect(page.locator('.lobby-score-screen [data-status=correct]')).toHaveCount(1);
 await expect(page.locator('.lobby-score-screen [data-status=wrong]')).toHaveCount(1);
 await expect(page.locator('.lobby-score-screen [data-status=blank]')).toHaveCount(2);
 await expect(page.locator('.lobby-score-screen [data-status=correct]')).toContainText('2.40 s');
 await expect(page.locator('.lobby-score-screen [data-status=blank]').first()).not.toContainText('2.40 s');
 await expect(page.locator('a[href*="studio.quizoo.sezarlabs.com"]')).toHaveCount(0);
 await page.screenshot({path:testInfo.outputPath('host-closed-round.png')});
 expect(errors).toEqual([]);
})

test('host scrolling at 50 survives a same-question live answer update',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 let answered=2;const start=Date.now()-4000;
 const errors=await mockSession(page,6,name=>{
  if(name==='me')return {role:'teacher',profile:{avatar:'globe',name:'Owner'}};
  if(name==='host_room'){const active=roster(50);return {title:'Live room',pin:'012345',phase:'question',position:1,total:3,scoreVersion:3,starts:new Date(start).toISOString(),ends:new Date(start+120000).toISOString(),serverTime:new Date().toISOString(),report:[],question,roster:active,answeredCount:answered,scoreboard:active.map((row,i)=>({...row,totalPoints:0,answered:i<answered}))};}
 },'tr');
 await page.goto('/Quiz/#/host/'+room);const board=page.locator('.lobby-tv-board');await expect(board.locator('li')).toHaveCount(50);
 await board.evaluate(el=>{el.scrollTop=el.scrollHeight});
 const bottom=await board.evaluate(el=>el.scrollTop);expect(bottom).toBeGreaterThan(0);
 answered=3;await expect(page.locator('.lobby-tv-metrics span').first().locator('b')).toHaveText('3',{timeout:15000});
 const result=await board.evaluate(el=>({top:el.scrollTop,end:el.scrollHeight-el.clientHeight}));expect(result.top).toBeGreaterThanOrEqual(result.end-2);
 await board.evaluate(el=>el.scrollTop=500);const middle=await board.evaluate(el=>el.scrollTop);answered=4;await expect(page.locator('.lobby-tv-metrics span').first().locator('b')).toHaveText('4',{timeout:15000});expect(Math.abs(await board.evaluate(el=>el.scrollTop)-middle)).toBeLessThanOrEqual(1);
 expect(errors).toEqual([]);
});

test('signed-in player must enter room-only nickname on Join, not profile name',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 let joinPayload;
 const errors=await mockSession(page,6,(name,args)=>{
  if(name==='me')return {role:'teacher',profile:{avatar:'globe',name:'Private Profile Label'}};
  if(name==='pin')return true;
  if(name==='join_lobby'){joinPayload=args;return room}
  if(name==='student_room')return {phase:'lobby',name:'Room Only',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:[{id:'a',avatar:'globe',name:'Room Only',self:true}]}};
 },'tr');
 await page.goto('/Quiz/#/');
 const field=page.locator('input[name=roomNickname]');
 await expect(field).toBeVisible();await field.fill('Room Only');
 await page.locator('input[name=pin]').fill('123456');
 await page.locator('form[data-form=pin] button[type=submit]').click();
 await expect.poll(()=>joinPayload).toMatchObject({display_name:'Room Only',disclose_nickname:true,room_pin:'123456'});
 await expect(page.locator('.living-lobby')).toBeVisible();
 expect(joinPayload.display_name).not.toContain('Private Profile Label');
 expect(errors).toEqual([]);
});

test('unavailable WebGL keeps real count and server countdown visible',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 await page.addInitScript(()=>{
   const real=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){return ['webgl','webgl2','experimental-webgl'].includes(type)?null:real.call(this,type,...args)};
 });
 let start=0;
 const errors=await mockSession(page,10,name=>{
  if(name!=='student_room')return;
  const data={name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:[{id:'a',name:'Aylin',avatar:'globe',self:true}]}};
  if(!start)return {...data,phase:'lobby'};
  const active=Date.now()>=start;
  return {...data,phase:'question',position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),choice:null,...(active?{question}: {})};
 },'tr');
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','unavailable');
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','1');
 await expect(page.locator('.living-lobby canvas')).toHaveCount(0);
 start=Date.now()+4200;
 await expect(page.locator('.lobby-tv-count span')).toHaveText('3',{timeout:8000});
 const statusBox=await page.locator('.lobby-scene-unavailable').boundingBox(),digitBox=await page.locator('.lobby-tv-count').boundingBox();
 expect(statusBox.y).toBeGreaterThanOrEqual(digitBox.y+digitBox.height+4);
 const c=await page.locator('.lobby-tv-count').evaluate(el=>({width:el.getBoundingClientRect().width,clip:getComputedStyle(el).clipPath}));
 expect(c.width).toBeGreaterThan(16);expect(c.clip).toBe('none');
 await expect(page.locator('.lobby-tv-count span')).toHaveText('2');await expect(page.locator('.lobby-tv-count span')).toHaveText('1');
 await expect(page.getByText(question.text)).toBeVisible({timeout:10000});
 expect(errors).toEqual([]);
});

test('actual host TV enters with depth and settles front-on',async({page},testInfo)=>{
 await page.setViewportSize({width:1366,height:850});
 await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
 const errors=await mockSession(page,6,name=>{
  if(name==='me')return {role:'teacher',profile:{name:'Owner',avatar:'globe'}};
  if(name==='host_room')return {title:'Room fixture',pin:'123456',phase:'lobby',scoreVersion:3,total:3,position:0,serverTime:new Date().toISOString(),roster:[],answeredCount:0,report:[]};
 },'az');
 await page.addInitScript(()=>{window.__lobbyAngles=[];new MutationObserver(records=>{for(const r of records){if(r.target instanceof HTMLElement&&r.target.matches('.lobby-gl-view'))window.__lobbyAngles.push(Number(r.target.dataset.tvAngle));}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-tv-angle']})});
 await page.goto('/Quiz/#/host/'+room);
 const stage=page.locator('.host-lobby-tv .lobby-gl-view');
 await expect(stage).toHaveAttribute('data-rendered','true',{timeout:25000});
 await expect(stage).toHaveAttribute('data-tv-power','1.00',{timeout:4000});
 await expect(stage).toHaveAttribute('data-tv-angle','0.000');
 expect(await page.evaluate(()=>window.__lobbyAngles.some(a=>a>.01))).toBe(true);
 await page.screenshot({path:testInfo.outputPath('host-tv-final.png')});
 expect(errors).toEqual([]);
});


test('50 participants under simulated mobile CPU pressure retain truthful count and bounded quality',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:850});
 await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:75,actors:roster(50).map((r,i)=>({...r,self:i===0}))}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);
 const stage=page.locator('.lobby-gl-view');
 await expect(stage).toHaveAttribute('data-rendered','true',{timeout:25000});
 await expect(stage).toHaveAttribute('data-actor-count','50');await expect(stage).toHaveAttribute('data-rendered-actors','50',{timeout:22000});
 const session=await page.context().newCDPSession(page);await session.send('Emulation.setCPUThrottlingRate',{rate:4});
 const samples=await stage.evaluate(el=>new Promise(resolve=>{
  const frames=[];const obs=new MutationObserver(()=>{const n=Number(el.dataset.frameInterval);if(n>0)frames.push(n)});
  obs.observe(el,{attributes:true,attributeFilter:['data-frame-interval']});
  setTimeout(()=>{obs.disconnect();resolve({frames,quality:el.dataset.quality,moves:Number(el.dataset.movingActors),calls:Number(el.dataset.drawCalls),triangles:Number(el.dataset.triangles)})},2200);
 }));
 await session.send('Emulation.setCPUThrottlingRate',{rate:1});await session.detach();
 const sorted=samples.frames.sort((a,b)=>a-b);
 console.log('390px CPU4x actual draw interval samples',sorted.length,'p95',sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:'unavailable','max',sorted.at(-1),'quality',samples.quality,'moves',samples.moves);
 if(sorted.length>=3&&sorted.slice(-3).every(n=>n>150))await expect(stage).toHaveAttribute('data-quality','adaptive-static',{timeout:7000});
 expect(samples.moves).toBeLessThanOrEqual(6);expect(samples.calls).toBeLessThanOrEqual(55);expect(samples.triangles).toBeLessThanOrEqual(270000);
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','75');
 await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','25');
 await page.screenshot({path:testInfo.outputPath('mobile-cpu4x.png')});
 expect(errors).toEqual([]);
});

test('lobby edit saves entered name, species and palette/gear then closes before countdown',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:850});
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 let self={id:'self',name:'Old name',avatar:'globe',look:{},self:true},payload,starts=0;
 const errors=await mockSession(page,10,(name,args)=>{
  if(name==='lobby_customize'){payload=args;self={...self,name:args.nickname,avatar:args.icon,look:args.customization};return self}
  if(name==='student_room'){
    const base={name:self.name,avatar:self.avatar,look:self.look,scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:2,actors:[self,{id:'other',avatar:'lamp',name:'Other'}]}};
    if(!starts)return {...base,phase:'lobby'};
    return {...base,phase:'question',position:1,total:3,starts:new Date(starts).toISOString(),ends:new Date(starts+20000).toISOString(),choice:null,...(Date.now()>=starts?{question}:{})};
  }
 },'tr');
 const consoleErrors=[];page.on('console',msg=>{if(msg.type()==='error'&&/shader|webgl|THREE/i.test(msg.text()))consoleErrors.push(msg.text())});
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered','true',{timeout:25000});
 await page.locator('[data-lobby-edit] summary').click();
 await page.locator('[data-form=lobby-customize] input[name=nickname]').fill('Room New');
 await page.locator('[data-form=lobby-customize] input[name=avatar][value=calculator]').check();
 await page.locator('[data-form=lobby-customize] input[name=fur][value="#8a6eb6"]').check();
 await page.locator('[data-form=lobby-customize] select[name=gear]').selectOption('Crown');
 await page.locator('[data-form=lobby-customize] button[type=submit]').click();
 await expect.poll(()=>payload).toMatchObject({room,nickname:'Room New',icon:'calculator',customization:{fur:'#8a6eb6',gear:'Crown'}});
 await expect(page.locator('[data-lobby-actor=self]')).toHaveAttribute('data-model','kairo');
 await expect(page.locator('[data-lobby-actor=self]')).toHaveAttribute('data-nickname','Room New');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-palette-count','1');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-gear-count','1',{timeout:10000});
 await page.screenshot({path:testInfo.outputPath('edited-avatar.png')});
 starts=Date.now()+4200;await expect(page.locator('[data-lobby-edit]')).toHaveCount(0,{timeout:8000});
 await expect(page.getByText(question.text)).toBeVisible({timeout:10000});
 expect(consoleErrors).toEqual([]);expect(errors).toEqual([]);
});

// Transfer profile: 20 Mbit/s downstream, 40ms RTT; mock session data.
test('cold lobby first usable count and progressive real-mesh arrival',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:50,actors:roster(50).map((r,i)=>({...r,self:i===0}))}}:undefined,'tr');
 const cdp=await page.context().newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:2500000,uploadThroughput:1000000});
 const start=Date.now();await page.goto('/Quiz/#/room/'+room,{waitUntil:'domcontentloaded'});await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','50');const countMs=Date.now()-start;
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered','true',{timeout:25000});const roomMs=Date.now()-start;
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','50',{timeout:25000});const fullMs=Date.now()-start;
 const assets=await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/lounge3d/')).map(e=>({file:e.name.split('/').pop(),transfer:e.transferSize,duration:Math.round(e.duration)})));
 console.log('cold 20Mbps/40ms lobby first count, room frame, 50 drawn:',{countMs,roomMs,fullMs,assets});
 expect(assets.filter(e=>e.file.endsWith('-walk.glb')||e.file.endsWith('-sit-idle.glb'))).toHaveLength(0);expect(errors).toEqual([]);
 await page.screenshot({path:testInfo.outputPath('startup-50.png')});await cdp.detach();
});

 test('sustained severe frame pressure stops animation while controls and room updates remain responsive',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});let total=50;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total,actors:roster(50).map((r,i)=>({...r,self:i===0}))}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view'),toggle=page.locator('[data-lobby-quality]');await expect(stage).toHaveAttribute('data-rendered-actors','50',{timeout:25000});
 await page.evaluate(()=>{window.__severeTimer=setInterval(()=>{const start=performance.now();while(performance.now()-start<110){}},145)});
 try{await expect(stage).toHaveAttribute('data-quality','adaptive-static',{timeout:15000})}finally{await page.evaluate(()=>clearInterval(window.__severeTimer))}
 await expect(stage).toHaveAttribute('data-moving-actors','0');await expect(stage).toHaveAttribute('data-breathing-actors','0');await expect(stage).toHaveAttribute('data-pixel-ratio','0.65');await expect(toggle).toHaveAttribute('aria-pressed','true');
 const start=Date.now();await page.locator('.lobby-names summary').click();await expect(page.locator('.lobby-names')).toHaveAttribute('open','');expect(Date.now()-start).toBeLessThan(2000);
 total=52;await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','52');await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','2');await expect(stage).toHaveAttribute('data-rendered-actors','50');
 expect(errors).toEqual([]);
 });

 test('lightweight hardware scene animates selected real species or objectively degrades under slow renderer',async({page})=>{
 await page.setViewportSize({width:1366,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:4,actors:roster(4).map((r,i)=>({...r,self:i===0}))}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','4',{timeout:25000});
 const expected=await page.locator('.lobby-walker').getAttribute('data-model');
 await expect.poll(()=>stage.evaluate((el,k)=>el.dataset.quality==='adaptive-static'||el.dataset.activeWalkSpecies===k&&Number(el.dataset.breathingActors)===3,expected),{timeout:25000}).toBe(true);
 const measured=await stage.evaluate(el=>({quality:el.dataset.quality,reason:el.dataset.adaptiveCause,gap:Number(el.dataset.adaptiveGap),active:el.dataset.activeWalkSpecies,loaded:el.dataset.motionSpecies,movers:Number(el.dataset.movingActors),breathing:Number(el.dataset.breathingActors)}));
 if(measured.quality==='adaptive-static'){
  expect(['three-slow-frames','sustained-slow-window']).toContain(measured.reason);expect(measured.gap).toBeGreaterThan(0);expect(measured.movers).toBe(0);expect(measured.breathing).toBe(0);
  await expect(page.locator('[data-lobby-quality]')).toHaveAttribute('aria-pressed','true');
  await page.locator('.lobby-names summary').click();await expect(page.locator('.lobby-names')).toHaveAttribute('open','');await expect(page.locator('.lobby-names [data-lobby-focus]')).toHaveCount(4);
  expect(process.env.QUIZ_REQUIRE_NORMAL_MOTION,'hardware-required validation must actually animate').not.toBe('true');
 }else{expect(measured.loaded).toBe(expected);expect(measured.active).toBe(expected);expect(measured.movers).toBe(1);expect(measured.breathing).toBe(3)}
 console.log('lightweight actual motion',measured);expect(errors).toEqual([]);
 });;

 test('late countdown sync never replays three or adds answering time',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{window.__countdownSeen=[];new MutationObserver(()=>{const el=document.querySelector('.lobby-tv-count span');if(el){const n=Number(el.textContent);if(Number.isFinite(n))window.__countdownSeen.push(n)}}).observe(document,{childList:true,subtree:true});});
 let start,ends;const errors=await mockSession(page,10,name=>{if(name!=='student_room')return undefined;if(!start){start=Date.now()+850;ends=start+20000}const state={phase:'question',position:1,total:3,scoreVersion:3,name:'Aylin',avatar:'globe',serverTime:new Date().toISOString(),starts:new Date(start).toISOString(),ends:new Date(ends).toISOString(),choice:null,lobbyScene:{total:1,actors:roster(1).map(r=>({...r,self:true}))}};if(Date.now()>=start)state.question=question;return state;},'tr');
 await page.goto('/Quiz/#/room/'+room);await expect(page.getByText(question.text)).toBeVisible({timeout:15000});
 const observed=await page.evaluate(()=>window.__countdownSeen);expect(observed.every(n=>n===1)).toBe(true);await expect(page.locator('.lobby-tv-count')).toHaveCount(0);
 const remaining=Number(await page.locator('.timer-number').textContent());expect(remaining).toBeLessThanOrEqual(Math.ceil((ends-Date.now())/1000)+1);expect(remaining).toBeLessThanOrEqual(20);expect(errors).toEqual([]);
 });

test('real TV camera push follows authoritative countdown without delaying answer',async({page},testInfo)=>{
 const hardware=process.env.QUIZ_REQUIRE_NORMAL_MOTION==='true'||process.env.QUIZ_REQUIRE_SEATING==='true';
 // On software CI, obtain a genuine still 3D frame first to isolate the
 // countdown from cold-start GPU stalls. The capable-device gate starts in
 // normal motion, never accepts a fallback and requires real camera travel.
 await page.setViewportSize({width:1366,height:850});await page.emulateMedia({reducedMotion:hardware?'no-preference':'reduce'});
 let arm=false,start=0;const errors=await mockSession(page,10,name=>{
 if(name!=='student_room')return;
 if(arm&&!start)start=Date.now()+3600;
 const base={phase:start?'question':'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:roster(1).map(r=>({...r,self:true}))}};
 if(start)Object.assign(base,{position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),choice:null,...(Date.now()>=start?{question}:{})});
 return base;
 },'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','1',{timeout:25000});await expect(stage).toHaveAttribute('data-rendered','true');
 // Observe actual frames and semantic digits continuously. Screenshotting
 // during a 3s software-GPU countdown would itself perturb the timing.
 await page.evaluate(()=>{window.__cine=[];window.__cineFallback=[];window.__cineDigits=[];new MutationObserver(()=>{
   const e=document.querySelector('.lobby-gl-view'),target=document.querySelector('[data-room-viewport]'),counter=document.querySelector('.lobby-tv-count'),digit=Number(counter?.textContent),box=counter?.getBoundingClientRect();
   if(e?.dataset.cinematic!=='waiting'&&e){const value={p:Number(e.dataset.cinematicProgress),z:Number(e.dataset.cameraZ),count:Number(e.dataset.tvCount),mode:e.dataset.cinematic,rendered:e.dataset.rendered==='true',frozen:!!e.closest('[data-static-countdown]'),interval:e.dataset.frameInterval};if(JSON.stringify(window.__cine.at(-1))!==JSON.stringify(value))window.__cine.push(value)}
   if(digit>=1&&digit<=3){const shown=!!box&&box.width>20&&box.height>20;if(window.__cineDigits.at(-1)?.digit!==digit||window.__cineDigits.at(-1)?.shown!==shown)window.__cineDigits.push({digit,shown});}
   if(target?.dataset.sceneStatus==='unavailable'){const detail={reason:target.dataset.sceneFallback,actors:target.querySelectorAll('.lobby-lite-actor').length,canvas:target.querySelectorAll('canvas').length,digit,shown:!!box&&box.width>20&&box.height>20};if(JSON.stringify(window.__cineFallback.at(-1))!==JSON.stringify(detail))window.__cineFallback.push(detail);}
 }).observe(document,{attributes:true,childList:true,characterData:true,subtree:true,attributeFilter:['data-cinematic','data-cinematic-progress','data-tv-count','data-camera-z','data-frame-interval','data-static-countdown','data-scene-status','data-scene-fallback']});});
 if(!hardware)await page.emulateMedia({reducedMotion:'no-preference'});
 arm=true;await expect(page.locator('.lobby-tv-count span')).toBeVisible({timeout:10000});await expect(page.getByText(question.text)).toBeVisible({timeout:15000});
 const {values,fallback,digits}=await page.evaluate(()=>({values:window.__cine,fallback:window.__cineFallback,digits:window.__cineDigits}));const push=values.filter(v=>v.mode==='push'&&v.p>0),frozen=values.filter(v=>v.mode==='still');console.log('cinematic frames',push.length,'progress',Math.max(0,...push.map(x=>x.p)),'modes',[...new Set(values.map(x=>x.mode))],{fallback,digits});
 expect(digits.length).toBeGreaterThan(0);expect(digits.every((d,i)=>i===0||d.digit<=digits[i-1].digit)).toBe(true);
 if(hardware||(!frozen.length&&!fallback.length)){
  expect(frozen,'capable-device camera validation must really animate').toHaveLength(0);expect(fallback).toHaveLength(0);expect(digits.some(d=>d.digit===1)).toBe(true);
  expect(push.length).toBeGreaterThanOrEqual(2);expect(Math.max(...push.map(v=>v.p))).toBeGreaterThanOrEqual(.78);expect(Math.min(...push.map(v=>v.z))).toBeLessThan(Math.max(...push.map(v=>v.z)));
 }else if(fallback.length){
  // Catastrophic rendering is measured separately. Here it may interrupt an
  // already verified real frame; the real count/DOM path must survive it.
  expect(fallback.every(v=>v.reason==='performance'||v.reason==='countdown-static')).toBe(true);expect(fallback.some(v=>v.actors===1&&v.canvas===0&&v.shown)).toBe(true);
 }else{
  expect(frozen.every(v=>v.frozen&&v.rendered&&Number.isFinite(v.z)&&Number.isFinite(v.p))).toBe(true);
  expect(new Set(frozen.map(v=>`${v.z}:${v.p}:${v.interval}`)).size).toBe(1);expect(digits.some(d=>d.shown)).toBe(true);
 }
 const remaining=Number(await page.locator('.timer-number').textContent());expect(remaining).toBeLessThanOrEqual(Math.ceil((start+20000-Date.now())/1000)+1);expect(remaining).toBeLessThanOrEqual(20);
 await page.screenshot({path:testInfo.outputPath('cinematic-question.png')});expect(errors).toEqual([]);
});

// Regression: separate fingertips and opposing, independently moving palms must
// remain discernible in the real mobile reaction picker and avatar bubble.
test('wave and clap art stays distinct in the mobile picker and live bubble',async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 let rev=0,own=null;
 const errors=await mockSession(page,10,(name,body)=>{
  if(name==='lobby_react'){expect(['wave','clap']).toContain(body.code);expect(body.expected_revision).toBe(rev);own={code:body.code,expiresAt:new Date(Date.now()+3000).toISOString()};return {...own,revision:++rev};}
  if(name==='student_room'){const peers=roster(3);peers[0].self=true;if(own&&Date.parse(own.expiresAt)>Date.now())peers[0].reaction=own;return {phase:'lobby',name:'Player 1',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers,reactionsEnabled:true,reactionRevision:rev}};}
 },'tr');
 await page.goto('/Quiz/#/room/'+room);await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','3',{timeout:25000});
 const panel=page.locator('[data-lobby-reactions]');await panel.locator('summary').click();
 const wave=panel.locator('[data-id=wave] svg'),clap=panel.locator('[data-id=clap] svg');
 await expect(wave.locator('.reaction-finger')).toHaveCount(5);
 const digits=await wave.locator('.reaction-finger').evaluateAll(parts=>parts.map(p=>({cls:p.getAttribute('class'),x:p.getBBox().x,w:p.getBBox().width})));
 expect(new Set(digits.map(d=>d.cls)).size).toBe(5);expect(digits.every(d=>d.w>0)).toBe(true);
 const palms=clap.locator('path[class^=reaction-clap-hand][fill]:not([fill=none])');await expect(palms).toHaveCount(2);
 const rest=await palms.evaluateAll(els=>{const [l,r]=els.map(e=>e.getBoundingClientRect());return {gap:r.left-l.right,width:l.width,other:r.width,transforms:els.map(e=>e.getAttribute('transform'))}});
 expect(rest.gap).toBeLessThan(-0.8);expect(rest.gap).toBeGreaterThan(-3.2);expect(rest.width).toBeGreaterThan(7);expect(rest.other).toBeGreaterThan(7);expect(rest.transforms).toEqual([null,null]);
 await page.screenshot({path:testInfo.outputPath('hands-picker.png')});
 await panel.locator('[data-id=wave]').click();let bubble=page.locator('.lobby-reaction-bubble[data-self] [data-reaction-icon=wave]');await expect(bubble).toBeVisible();
 const moves=await bubble.locator('.reaction-finger').evaluateAll(els=>els.map(e=>{const a=e.getAnimations()[0];return {name:a?.animationName,delay:getComputedStyle(e).animationDelay,origin:getComputedStyle(e).transformOrigin};}));
 expect(moves.every(x=>x.name==='lobby-finger-flex')).toBe(true);expect(new Set(moves.map(x=>x.delay)).size).toBe(5);expect(new Set(moves.map(x=>x.origin)).size).toBe(5);
 await expect(bubble).toHaveCount(0,{timeout:7000});await expect(panel.locator('[data-id=clap]')).toBeEnabled();await panel.locator('summary').click();await panel.locator('[data-id=clap]').click();bubble=page.locator('.lobby-reaction-bubble[data-self] [data-reaction-icon=clap]');await expect(bubble).toBeVisible();
 const gaps=await bubble.evaluate(svg=>{const parts=[...svg.querySelectorAll('path[class^=reaction-clap-hand]')];const palms=parts.filter(p=>p.getAttribute('fill')!=='none');const a=parts.map(p=>p.getAnimations()[0]);if(a.some(x=>!x))return null;const t=a[0].effect.getTiming().duration;const samples=[0,.2,.4,.6,.8,1].map(f=>{for(const x of a){x.pause();x.currentTime=t*f;}const [l,r]=palms.map(p=>p.getBoundingClientRect());const inverses=palms.map(p=>p.getScreenCTM().inverse());let shared=0,backOnly=0,frontOnly=0;for(let y=Math.min(l.top,r.top);y<Math.max(l.bottom,r.bottom);y+=.75)for(let x=Math.min(l.left,r.left);x<Math.max(l.right,r.right);x+=.75){const hit=palms.map((p,i)=>p.isPointInFill(new DOMPoint(x,y).matrixTransform(inverses[i])));if(hit[0]&&hit[1])shared++;else if(hit[0])backOnly++;else if(hit[1])frontOnly++;}return {gap:r.left-l.right,shared,backOnly,frontOnly};});for(const x of a)x.play();return samples;});
 expect(gaps).not.toBeNull();expect(gaps[1].gap).toBeGreaterThan(gaps[0].gap);expect(gaps[2].gap).toBeLessThan(gaps[0].gap);expect(gaps[2].gap).toBeLessThan(-2);expect(gaps[2].gap).toBeGreaterThan(-6);expect(gaps[4].gap).toBeLessThan(gaps[3].gap);expect(gaps[2].shared).toBeGreaterThan(gaps[1].shared);expect(gaps[2].shared).toBeGreaterThan(2);expect(gaps[2].backOnly).toBeGreaterThan(30);expect(gaps[2].frontOnly).toBeGreaterThan(30);console.log('Clap geometry actual',gaps);
 await page.screenshot({path:testInfo.outputPath('hands-clap-bubble.png')});await expect(bubble).toHaveCount(0,{timeout:7000});expect(rev).toBe(2);expect(errors).toEqual([]);
});

// A throttled background cleanup may not remove a prior reaction before the
// server presents a legitimate next reaction of that same type. Preserve only
// identical events, not identical icons, and do not restart a polled event.
test('same reaction on a new authoritative expiry replays despite a delayed cleanup timer',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 let firstExpiry=0,nextExpiry=0,received=0;
 const peers=roster(4);peers[0].self=true;
 const errors=await mockSession(page,10,name=>{
  if(name!=='student_room')return;
  const actors=peers.map(x=>({...x}));
  if(firstExpiry){if(Date.now()>=firstExpiry&&!nextExpiry)nextExpiry=Date.now()+3000;const expiry=nextExpiry||firstExpiry;actors[1].reaction={code:'wave',expiresAt:new Date(expiry).toISOString()};received++;}
  return {phase:'lobby',name:'Player 1',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:4,actors,reactionsEnabled:true,reactionRevision:0}};
 },'tr');
 await page.addInitScript(()=>{const native=window.setTimeout.bind(window);window.setTimeout=(callback,delay,...args)=>native(callback,typeof callback==='function'&&String(callback).includes('refreshReactions')?Number(delay)+6000:delay,...args)});
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','4',{timeout:25000});
 firstExpiry=Date.now()+3000;await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 const bubble=stage.locator('.lobby-reaction-bubble').filter({has:page.locator('[data-reaction-icon=wave]')});await expect(bubble).toBeVisible();await bubble.evaluate(el=>el.dataset.auditOld='1');
 // Same event must keep the exact DOM node when repeated by the server.
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await expect.poll(()=>received).toBeGreaterThanOrEqual(2);await expect(bubble).toHaveAttribute('data-audit-old','1');
 // The old expiry has passed, but its timer is deliberately delayed. A
 // new reaction event of the same wave code arrives with a fresh expiry.
 await new Promise(r=>setTimeout(r,Math.max(0,firstExpiry-Date.now()+30)));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await expect.poll(()=>nextExpiry).toBeGreaterThan(firstExpiry);
 await expect(bubble).toBeVisible();await expect(bubble).not.toHaveAttribute('data-audit-old','1',{timeout:2500});expect(errors).toEqual([]);
});

// The rendering is still real WebGL; only the draw callback's timestamp is
// controlled. A shared/slow CI software GPU must not turn the intended three
// 185-ms gaps into catastrophic >700-ms gaps before we can test the low tier.
function installModerateDrawClock(){
 Object.defineProperty(navigator,'deviceMemory',{configurable:true,get:()=>8});window.auditRatios={};window.auditTiers=[];window.auditInjectedGaps=[];
 new MutationObserver(()=>{const v=document.querySelector('.lobby-gl-view');if(v?.dataset.quality){if(window.auditTiers.at(-1)!==v.dataset.quality)window.auditTiers.push(v.dataset.quality);if(Number(v.dataset.pixelRatio)>0)window.auditRatios[v.dataset.quality]??=Number(v.dataset.pixelRatio)}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-quality','data-pixel-ratio']});
 const native=requestAnimationFrame.bind(window);let frameClock=null;
 window.requestAnimationFrame=cb=>native(t=>{
  if(!String(cb).includes('.draw('))return cb(t);
  if(frameClock===null)frameClock=t;
  else{const stage=document.querySelector('.lobby-gl-view'),inject=stage?.dataset.rendered==='true'&&stage.dataset.quality==='normal'&&window.auditInjectedGaps.length<3,gap=inject?185:48;if(inject)window.auditInjectedGaps.push(gap);frameClock+=gap;}
  cb(frameClock);
 });
}
for(const width of [390,1366])test('moderate deterministic frames select adaptive-low, real render pixel ratio '+width,async({page})=>{
 await page.setViewportSize({width,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const peers=roster(3);peers[0].self=true;const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Player 1',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}}:undefined,'tr');
 await page.addInitScript(installModerateDrawClock);await page.goto('/Quiz/#/room/'+room);
 const stage=page.locator('.lobby-gl-view');await expect.poll(()=>page.evaluate(()=>window.auditRatios['adaptive-low']||0),{timeout:30000}).toBeGreaterThan(0);
 await expect(stage).toHaveAttribute('data-quality','adaptive-low');await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','ready');await expect(page.locator('.living-lobby canvas')).toHaveCount(1);
 const observed=await page.evaluate(()=>{const canvas=document.querySelector('.lobby-gl-view canvas');return {dpr:devicePixelRatio,ratios:window.auditRatios,tiers:window.auditTiers,gaps:window.auditInjectedGaps,actual:canvas.width/canvas.clientWidth}});console.log('Moderate adaptive real canvas',width,observed);
 expect(observed.dpr).toBe(1);expect(observed.gaps).toEqual([185,185,185]);expect(observed.tiers.find(t=>t.startsWith('adaptive-'))).toBe('adaptive-low');expect(observed.ratios.normal).toBe(1);expect(observed.ratios['adaptive-low']).toBeLessThan(observed.ratios.normal);expect(observed.ratios['adaptive-low']).toBeGreaterThanOrEqual(.70);expect(observed.actual).toBeCloseTo(observed.ratios['adaptive-low'],2);expect(errors).toEqual([]);
});

for(const width of [320,1366])test('language menu accessible name contains its visible language label '+width,async({page})=>{
 await page.setViewportSize({width,height:850});
 await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(3);peers[0].self=true;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}}:undefined,'az');
 await page.goto('/Quiz/#/room/'+room);
 const summary=page.locator('.language-menu summary');
 for(const lang of ['az','ka','tr']){
  if(lang!=='az'){await summary.click();await page.locator('[data-language="'+lang+'"]').click();}
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(summary).toHaveAccessibleName(new RegExp(' · '+lang.toUpperCase()+'$'));
  for(const label of await summary.locator('.language-label,.short-lang').all()){
   if(await label.isVisible()){
    const visible=await label.innerText();
    await expect(summary).toHaveAccessibleName(new RegExp(visible.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'),'i'));
   }
  }
 }
 expect(errors).toEqual([]);
});

for(const width of [320,390,1366])test('visible player exit is available at the top of lobby and arena '+width,async({page})=>{
 await page.setViewportSize({width,height:width===320?568:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(3);peers[0].self=true;let phase='lobby',reads=0;
 const started=Date.now()-1000;
 const errors=await mockSession(page,10,name=>{
  if(name==='student_room'){reads++;return {phase,name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),position:1,total:3,starts:new Date(started).toISOString(),ends:new Date(started+120000).toISOString(),choice:null,lobbyScene:{total:3,actors:peers},...(phase==='question'?{question}: {})};}
 },'tr');
 const target='/Quiz/#/room/'+room;
 await page.goto(target);await expect(page.locator('.living-lobby')).toBeVisible();
 const exit=page.locator('a[data-room-exit]:visible');
 await expect(exit).toBeVisible();await expect(exit).toHaveAccessibleName(/çıkış/i);
 let box=await exit.boundingBox();expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.y).toBeLessThan(100);
 await exit.click();await expect(page).toHaveURL(/\/Quiz\/#\/$/);await expect(page.locator('.living-lobby')).toHaveCount(0);
 phase='question';await page.goto(target);await expect(page.locator('.scene-question')).toBeVisible();await expect(exit).toBeVisible();
 box=await exit.boundingBox();expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.y).toBeLessThan(100);
 await expect(page.locator('.choice')).toHaveCount(4);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await exit.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/Quiz\/#\/$/);await expect(page.locator('.scene-question')).toHaveCount(0);
 const after=reads;await page.waitForTimeout(1800);expect(reads).toBe(after);expect(errors).toEqual([]);
});

test('live lobby polling preserves nickname focus and current HUD panel exclusivity',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(3);peers[0].self=true;let total=3;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total,actors:peers,reactionsEnabled:true,reactionRevision:1}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);
 const edit=page.locator('[data-lobby-edit]'),reaction=page.locator('[data-lobby-reactions]');
 await edit.locator('summary').click();
 const nickname=edit.locator('input[name=nickname]');
 await nickname.fill('Typing before poll');
 await nickname.evaluate(el=>{el.focus();el.setSelectionRange(7,13)});
 await page.evaluate(()=>{window.oldEdit=document.querySelector('[data-lobby-edit]');window.oldReaction=document.querySelector('[data-lobby-reactions]')});
 total=4;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','4',{timeout:12000});
 expect(await page.evaluate(()=>window.oldEdit===document.querySelector('[data-lobby-edit]')&&window.oldReaction!==document.querySelector('[data-lobby-reactions]'))).toBe(true);
 await expect(nickname).toHaveValue('Typing before poll');
 await expect(nickname).toBeFocused();
 expect(await nickname.evaluate(el=>[el.selectionStart,el.selectionEnd])).toEqual([7,13]);
 await reaction.locator('summary').focus();await page.keyboard.press('Enter');await expect(edit).not.toHaveAttribute('open','');
 await edit.locator('summary').focus();await page.keyboard.press('Enter');await expect(edit).toHaveAttribute('open','');await expect(reaction).not.toHaveAttribute('open','');
 expect(errors).toEqual([]);
});

test('lobby keyboard focus follows roster refresh and keeps the quality control reachable',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 let peers=roster(3);peers[0].self=true;let total=3;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total,actors:peers}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const names=page.locator('.lobby-names');await names.locator('summary').click();
 const player=names.locator('[data-lobby-focus="'+peers[1].id+'"]');await player.focus();total=4;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','4',{timeout:12000});await expect(player).toBeFocused();
 peers=peers.filter((_,i)=>i!==1);total=2;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','2',{timeout:12000});await expect(names.locator('summary')).toBeFocused();
 await names.locator('summary').press('Enter');const quality=page.locator('[data-lobby-quality]');await quality.focus();total=5;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','5',{timeout:12000});await expect(quality).toBeFocused();expect(errors).toEqual([]);
});

test('changing lobby language refreshes edit labels without losing an unsaved draft',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(3);peers[0].self=true;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const edit=page.locator('[data-lobby-edit]');await edit.locator('summary').click();
 await edit.locator('input[name=nickname]').fill('Draft nickname');
 await edit.locator('input[name=avatar][value=calculator]').check();
 await edit.locator('input[name=fur][value="#8a6eb6"]').check();
 await edit.locator('select[name=gear]').selectOption('Crown');
 await page.locator('.language-menu summary').click();await page.locator('[data-language=ka]').click();
 await expect(page.locator('html')).toHaveAttribute('lang','ka');await expect(edit).toHaveAttribute('open','');
 await expect(edit.locator('summary')).toHaveText('ავატარი და მეტსახელი');
 await expect(edit.locator('input[name=nickname]')).toHaveValue('Draft nickname');
 await expect(edit.locator('input[name=avatar][value=calculator]')).toBeChecked();await expect(edit.locator('input[name=fur][value="#8a6eb6"]')).toBeChecked();await expect(edit.locator('select[name=gear]')).toHaveValue('Crown');expect(errors).toEqual([]);
});

test('landscape touch lobby palettes and roster use 44px targets',async({browser})=>{
 const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try{
  const page=await context.newPage(),peers=roster(3);peers[0].self=true;
  const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:3,actors:peers}}:undefined,'tr');
  await page.goto('/Quiz/#/room/'+room);
  expect(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches)).toBe(true);
  const names=page.locator('.lobby-names');await names.locator('summary').click();
  const nameSizes=await names.locator('[data-lobby-focus]').evaluateAll(els=>els.map(el=>[el.getBoundingClientRect().width,el.getBoundingClientRect().height]));
  expect(nameSizes.length).toBe(3);expect(nameSizes.every(([w,h])=>w>=44&&h>=44)).toBe(true);
  await names.locator('summary').click();const panel=page.locator('[data-lobby-edit]');await panel.locator('summary').click();
  const sizes=await panel.locator('.lobby-swatch').evaluateAll(els=>els.map(el=>[el.getBoundingClientRect().width,el.getBoundingClientRect().height]));
  expect(sizes.length).toBeGreaterThan(10);expect(sizes.every(([w,h])=>w>=44&&h>=44)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);expect(errors).toEqual([]);
 }finally{await context.close()}
});

for(const saveData of [false,true])test('verified PIN alone warms only common room assets; save-data stays quiet '+saveData,async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(save=>{Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:save}})},saveData);
 let valid=false,pinChecks=0,joins=0;
 const errors=await mockSession(page,10,name=>{if(name==='pin'){pinChecks++;return valid;}if(name==='join_lobby'){joins++;return room;}if(name==='student_room')return{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:[{...roster(1)[0],self:true}]}}},'tr');
 await page.goto('/Quiz/');const form=page.locator('form[data-form=pin]');
 await form.locator('[name=pin]').fill('123456');await form.locator('button').click();await expect.poll(()=>pinChecks).toBe(1);
 expect(await page.locator('link[data-lobby-preload]').count()).toBe(0);
 valid=true;await form.locator('button').click();await expect(page).toHaveURL(/#\/join\/123456$/);
 await expect.poll(()=>page.locator('link[data-lobby-preload]').evaluateAll(els=>els.map(e=>e.dataset.lobbyPreload).sort())).toEqual(saveData?[]:['lounge-room','lounge-tv']);
 expect(joins).toBe(0);expect(errors).toEqual([]);
});

test('failed room asset explains the 3D fallback and disables the no-op motion control',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:[{...roster(1)[0],self:true}]}}:undefined,'tr');
 await page.route('**/lounge-room.glb',r=>r.fulfill({status:503,body:''}));
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','unavailable');
 await expect(page.locator('.lobby-scene-unavailable')).toBeVisible();
 await expect(page.locator('.lobby-scene-unavailable')).toContainText('3D görünüm açılamadı');
 await expect(page.locator('.lobby-scene-loading')).toBeHidden();
 await expect(page.locator('[data-lobby-quality]')).toBeDisabled();
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','1');
 await expect(page.locator('.lobby-names summary')).toBeVisible();
 expect(errors).toEqual([]);
});
test('while room assets are delayed the fallback states that the 3D room is preparing',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:[{...roster(1)[0],self:true}]}}:undefined,'tr');
 let release;const gate=new Promise(resolve=>release=resolve);
 await page.route('**/lounge-room.glb',async r=>{await gate;await r.continue()});
 try{
  await page.goto('/Quiz/#/room/'+room,{waitUntil:'domcontentloaded'});
  await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','loading');
  await expect(page.locator('.lobby-scene-loading')).toBeVisible();
  await expect(page.locator('.lobby-scene-loading')).toContainText('3D oda hazırlanıyor');
  await expect(page.locator('.lobby-scene-unavailable')).toBeHidden();
  await expect(page.locator('[data-lobby-quality]')).toBeDisabled();
 }finally{release()}
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','ready',{timeout:25000});
 await expect(page.locator('[data-lobby-quality]')).toBeEnabled();
 expect(errors).toEqual([]);
});

test('leaving and reentering the lobby releases the old WebGL context',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(1);peers[0].self=true;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:peers}}:undefined,'tr');
 const target='/Quiz/#/room/'+room;
 for(let i=0;i<2;i++){
  await page.goto(target);await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered','true',{timeout:25000});
  await page.locator('.lobby-gl-view canvas').evaluate(canvas=>{window.auditContexts??=[];const gl=canvas.getContext('webgl2');if(!gl||!gl.getExtension('WEBGL_lose_context'))throw Error('Missing actual WebGL2 context loss support');window.auditContexts.push(gl)});
  await page.locator('a[data-room-exit]:visible').click();await expect(page.locator('.living-lobby')).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>window.auditContexts.map(gl=>gl.isContextLost())),{timeout:5000}).toEqual(Array(i+1).fill(true));
 }
 expect(errors).toEqual([]);
});

test('actual unexpected WebGL context loss falls back without recreating the renderer',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(1);peers[0].self=true;let total=1;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total,actors:peers}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered','true',{timeout:25000});
 await page.locator('.lobby-gl-view canvas').evaluate(canvas=>canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-scene-status','unavailable');
 await expect(page.locator('.lobby-gl-view')).toHaveCount(0);
 await expect(page.locator('.lobby-scene-unavailable')).toBeVisible();
 total=2;await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','2');await expect(page.locator('.lobby-gl-view')).toHaveCount(0);
 await expect(page.locator('[data-lobby-quality]')).toBeDisabled();expect(errors).toEqual([]);
});

test('temporary avatar download failure retries once and restores the real player',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(1);peers[0].self=true;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:peers}}:undefined,'tr');
 let attempts=0;
 await page.route('**/zyne-sit.glb',r=>++attempts===1?r.fulfill({status:503,body:''}):r.continue());
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','1');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','1',{timeout:18000});
 expect(attempts).toBe(2);expect(errors).toEqual([]);
});

test('permanent avatar error discloses partial view without hiding the real roster',async({page})=>{
 await page.setViewportSize({width:320,height:568});await page.emulateMedia({reducedMotion:'reduce'});
 const self={...roster(1)[0],self:true};let peers=[self];
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:peers[0].avatar,scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:peers.length,actors:peers}}:undefined,'tr');
 let attempts=0;await page.route('**/zyne-sit.glb',r=>{attempts++;return r.fulfill({status:503,body:''})});
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('[data-room-viewport]')).toHaveAttribute('data-avatar-load','partial');
 await expect(page.locator('.lobby-avatar-partial')).toBeVisible();await expect(page.locator('.lobby-avatar-partial')).toContainText('Bazı karakterler görünmüyor');
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','1');
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','0');
 await page.locator('.lobby-names summary').click();await expect(page.locator('.lobby-names li')).toHaveCount(1);
 await page.waitForTimeout(2200);expect(attempts).toBe(2);
 peers=[{...self,avatar:'lamp'}];
 await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','1',{timeout:18000});
 await expect(page.locator('.lobby-avatar-partial')).toBeHidden();
 expect(attempts).toBe(2);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);expect(errors).toEqual([]);
});

for(const [width,height,lang] of [[320,568,'az'],[844,390,'ka']])test('3D failure countdown keeps status below digit without overlap '+width,async({page})=>{
 await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(1);peers[0].self=true;let start=0;
 const errors=await mockSession(page,10,name=>name==='student_room'?{name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:1,actors:peers},...(start?{phase:'question',position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),choice:null,...(Date.now()>=start?{question}: {})}:{phase:'lobby'})}:undefined,lang);
 await page.route('**/lounge-room.glb',r=>r.fulfill({status:503,body:''}));await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.lobby-scene-unavailable')).toBeVisible();
 start=Date.now()+4200;await expect(page.locator('.lobby-tv-count span')).toBeVisible({timeout:8000});
 const message=await page.locator('.lobby-scene-unavailable').boundingBox(),digit=await page.locator('.lobby-tv-count').boundingBox();
 expect(message.y).toBeGreaterThanOrEqual(digit.y+digit.height+4);
 expect(message.y+message.height).toBeLessThanOrEqual(height);
 await expect(page.getByText(question.text)).toBeVisible({timeout:10000});expect(errors).toEqual([]);
});

for(const [width,height] of [[320,568],[844,390]])test('long question scroll region keeps timer, exit and answer hit areas separate '+width,async({page})=>{
 await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
 let choice=null,answers=0;const start=Date.now()-1000;
 const text='Bir okulda 48 kitap, altı sınıfa eşit olarak dağıtılıyor. Her sınıfta öğrencilerin birlikte çalışması için kitaplar önce üç gruba bölünüyor. Aşağıdaki açıklamalardan hangisi toplam kitap sayısı ile her gruba düşen kitap adedini eksiksiz ve doğru biçimde ifade eder?';
 const options=['Her sınıfa sekiz kitap verilir ve üç grubun toplamı sekiz kitaptır. Her bir grupta aynı kitap adedi olmak zorunda değildir.','Her sınıfa altı kitap ve üç grubun her birine dört kitap dağıtılır. Dağıtım sonunda on iki kitap artar.','Toplam kırk sekiz kitap altı sınıfa ayrılınca her sınıfa sekiz kitap düşer; gruplar eşit olacaksa kalan kitap ayrıca değerlendirilir.','Sınıfların her birindeki bütün kitapların tamamı tekrar dağıtılır.'];
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'question',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+120000).toISOString(),choice,...(choice===null?{question:{text,options,seconds:120}}:{})}:name==='answer'?(answers++,choice=0,0):undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);await expect(page.locator('.scene-question')).toHaveAttribute('data-scroll-assist','');
 const region=page.locator('.arena-question-content'),first=page.locator('.choice').first();
 await expect(region).toBeVisible();expect(await region.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
 await first.scrollIntoViewIfNeeded();
 const geometry=await page.evaluate(()=>{
  const h=document.querySelector('.question-head').getBoundingClientRect(),c=document.querySelector('.arena-question-content').getBoundingClientRect(),a=document.querySelector('.choice').getBoundingClientRect();
  const top=Math.max(a.top,c.top),bottom=Math.min(a.bottom,c.bottom);
  const hit=document.elementFromPoint((a.left+a.right)/2,(top+bottom)/2);
  return {separate:c.top>=h.bottom-1,hit:!!hit?.closest('.choice'),pageScroll:scrollY};
 });
 expect(geometry).toEqual({separate:true,hit:true,pageScroll:0});
 await expect(page.locator('.question-timer')).toBeInViewport();await expect(page.locator('a.arena-exit')).toBeInViewport();
 await first.click();await expect(page.locator('.scene-waiting')).toBeVisible();expect(answers).toBe(1);expect(errors).toEqual([]);
});

for(const [width,height] of [[320,850],[390,850],[320,568]])test('dense portrait room centers the real crowd without hiding roster '+width+'x'+height,async({page})=>{
 await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
 const peers=roster(50);peers[0].self=true;
 const errors=await mockSession(page,10,name=>name==='student_room'?{phase:'lobby',name:'Aylin',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:50,actors:peers}}:undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');
 await expect(stage).toHaveAttribute('data-rendered-actors','50',{timeout:25000});
 const metrics=await stage.evaluate(el=>{const bounds=el.getBoundingClientRect(),labels=[...el.querySelectorAll('.lobby-world-name')].filter(n=>getComputedStyle(n).visibility==='visible').map(n=>{const r=n.getBoundingClientRect();return (r.top+r.height/2-bounds.top)/bounds.height}).sort((a,b)=>a-b);return {median:labels[Math.floor(labels.length/2)],min:labels[0],max:labels.at(-1),count:labels.length}});
 expect(metrics.median).toBeGreaterThanOrEqual(.40);expect(metrics.max).toBeLessThan(.76);expect(metrics.min).toBeGreaterThan(.13);expect(metrics.count).toBeGreaterThan(5);
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','50');await expect(page.locator('.lobby-names [data-lobby-focus]')).toHaveCount(50);expect(errors).toEqual([]);
});
