import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_LOBBY_SCENE!=='true','isolated integrated Quizoo profile');
const room=id(90),q={text:'2+2?',options:['1','2','3','4'],seconds:20};
const actors=n=>Array.from({length:n},(_,i)=>({id:id(100+i),avatar:['globe','lamp','calculator','eraser'][i%4],name:'Player '+(i+1),self:i===0}));
function snapshot(peers,extra={}){
 return {phase:'lobby',name:'Player 1',avatar:'globe',scoreVersion:3,serverTime:new Date().toISOString(),lobbyScene:{total:peers.length,actors:peers},...extra};
}
test('three actual players walk one by one and blend into seats, no replay on reload',async({page},testInfo)=>{
 await page.setViewportSize({width:1366,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const peers=actors(3),errors=await mockSession(page,10,name=>name==='student_room'?snapshot(peers):undefined,'tr');
 await page.addInitScript(()=>{window.seatEvents=[];window.seatQueueMax=0;new MutationObserver(()=>{const s=document.querySelector('.lobby-gl-view');if(s){const o={key:s.dataset.arrivalActive,phase:s.dataset.arrivalPhase,queued:Number(s.dataset.arrivalQueued),completed:Number(s.dataset.arrivalCompleted),fallback:Number(s.dataset.arrivalFallback)};window.seatQueueMax=Math.max(window.seatQueueMax,Number(o.queued)||0);if(o.key&&JSON.stringify(window.seatEvents.at(-1))!==JSON.stringify(o))window.seatEvents.push(o)}}).observe(document,{attributes:true,subtree:true,attributeFilter:['data-arrival-active','data-arrival-phase','data-arrival-completed']});});
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');
 await expect(page.locator('.lobby-actor')).toHaveCount(3);await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});
 await expect.poll(()=>stage.evaluate(s=>Number(s.dataset.arrivalQueued)===0&&Number(s.dataset.arrivalCompleted)+Number(s.dataset.arrivalFallback)===window.seatQueueMax&&window.seatQueueMax>0),{timeout:22000}).toBe(true);
 const state=await stage.evaluate(s=>({quality:s.dataset.quality,complete:Number(s.dataset.arrivalCompleted),fallback:Number(s.dataset.arrivalFallback),events:window.seatEvents,maxQueue:window.seatQueueMax}));
 const keys=[...new Set(state.events.filter(e=>e.phase==='walk').map(e=>e.key))];console.log('seat arrivals actual',state.complete,state.fallback,keys,state.quality);
 expect(state.maxQueue).toBe(3);if(state.complete===3){expect(keys).toEqual(['zyne','velis','kairo']);expect(state.events.some(e=>e.phase==='sit')).toBe(true);}
 else{expect(state.quality==='adaptive-static'||state.fallback>0||state.quality==='adaptive-low').toBe(true);expect(process.env.QUIZ_REQUIRE_SEATING).not.toBe('true');}
 await page.screenshot({path:testInfo.outputPath('seat-settled.png')});
 await page.reload();await expect(stage).toHaveAttribute('data-rendered-actors','3',{timeout:25000});await expect(stage).toHaveAttribute('data-arrival-queued','0');await expect(stage).toHaveAttribute('data-arrival-completed','0');expect(errors).toEqual([]);
});
test('reduced motion seats immediately and actual 1/2/3 roster never invents peers',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});let n=1;
 const errors=await mockSession(page,10,name=>name==='student_room'?snapshot(actors(n)):undefined,'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','1',{timeout:25000});await expect(stage).toHaveAttribute('data-moving-actors','0');await expect(stage).toHaveAttribute('data-arrival-queued','0');
 for(n of [2,3]){await expect(page.locator('.lobby-actor')).toHaveCount(n);await expect(stage).toHaveAttribute('data-rendered-actors',String(n),{timeout:25000});await expect(stage).toHaveAttribute('data-arrival-queued','0');}
 expect(errors).toEqual([]);
});
for(const width of [320,390])test('server-authorized finite reaction, 44px picker, real own and peer bubble, expiry and phase removal '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:width===320?568:850});await page.emulateMedia({reducedMotion:'reduce'});let rev=0,own=null,peer=null,calls=[],phase='lobby',start=0;
 const errors=await mockSession(page,10,(name,body)=>{
 if(name==='lobby_react'){calls.push(body);expect(body).toEqual({room,code:'heart',expected_revision:0});rev++;own={code:'heart',expiresAt:new Date(Date.now()+3000).toISOString()};peer={code:'wave',expiresAt:new Date(Date.now()+3000).toISOString()};return {...own,revision:rev};}
 if(name==='student_room'){const peers=actors(4);if(own&&Date.parse(own.expiresAt)>Date.now())peers[0].reaction=own;if(peer&&Date.parse(peer.expiresAt)>Date.now())peers[1].reaction=peer;peers[2].reaction={code:'<img onerror=x>',expiresAt:new Date(Date.now()+3000).toISOString()};
 const base=snapshot(peers,{phase,lobbyScene:{total:4,actors:peers,reactionsEnabled:phase==='lobby',reactionRevision:rev}});
 if(phase==='question')Object.assign(base,{position:1,total:3,starts:new Date(start).toISOString(),ends:new Date(start+20000).toISOString(),choice:null,...(Date.now()>=start?{question:q}:{})});return base;}
 },'tr');
 await page.goto('/Quiz/#/room/'+room);const stage=page.locator('.lobby-gl-view');await expect(stage).toHaveAttribute('data-rendered-actors','4',{timeout:25000});const panel=page.locator('[data-lobby-reactions]'),summary=panel.locator('summary');await expect(summary).toBeVisible();
 const size=await summary.boundingBox();expect(size.width).toBeGreaterThanOrEqual(44);expect(size.height).toBeGreaterThanOrEqual(44);
 await summary.focus();await page.keyboard.press('Enter');await expect(panel).toHaveAttribute('open','');await expect(panel.locator('button')).toHaveCount(6);await expect(panel.locator('button svg[data-reaction-icon]')).toHaveCount(6);await expect(summary.locator('svg[aria-hidden=true]')).toHaveCount(1);
 await expect.poll(()=>panel.locator('button').evaluateAll(els=>els.every(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44}))).toBe(true);
 await page.screenshot({path:testInfo.outputPath('reaction-picker.png')});await page.keyboard.press('Escape');await expect(panel).not.toHaveAttribute('open','');await summary.click();await panel.locator('[data-id=heart]').click();
 await expect.poll(()=>calls.length).toBe(1);await expect(stage.locator('.lobby-reaction-bubble[data-self] [data-reaction-icon=heart]')).toBeVisible();await expect(stage.locator('.lobby-reaction-bubble[data-self]')).toBeVisible();await expect(stage.locator('.lobby-reaction-bubble [data-reaction-icon=wave]')).toBeVisible();await expect(stage).toHaveAttribute('data-visible-reactions','2');await expect(page.locator('[data-roster-reactions]')).toContainText('2');await expect(page.locator('[data-roster-reaction-deadline]')).toHaveCount(2);await page.screenshot({path:testInfo.outputPath('reaction-own-peer.png')});
 await expect(stage.locator('.lobby-reaction-bubble[data-self]')).toHaveCount(0,{timeout:6500});await expect(page.locator('[data-roster-reaction-deadline]')).toHaveCount(0,{timeout:6500});expect(calls.length).toBe(1);
 phase='question';start=Date.now()+3000;await expect(panel).toHaveCount(0);await expect(stage.locator('.lobby-reaction-bubble')).toHaveCount(0);await expect(page.getByText(q.text)).toBeVisible({timeout:10000});expect(errors).toEqual([]);
});
test('flag off never exposes reaction control or malformed actor effects',async({page})=>{
 await page.setViewportSize({width:320,height:568});await page.emulateMedia({reducedMotion:'reduce'});const peers=actors(2);peers[0].reaction={code:'heart',expiresAt:new Date(Date.now()+3000).toISOString()};
 const errors=await mockSession(page,10,name=>name==='student_room'?snapshot(peers):undefined,'az');
 await page.goto('/Quiz/#/room/'+room);await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','2',{timeout:25000});await expect(page.locator('[data-lobby-reactions]')).toHaveCount(0);await expect(page.locator('.lobby-reaction-bubble')).toHaveCount(0);expect(errors).toEqual([]);
});

test('static loader remains until module ready, no-script fallback is readable',async({page,browser})=>{
 await page.route(/\/assets\/index-[^/]+\.js$/,async route=>{await new Promise(r=>setTimeout(r,1300));await route.continue()});
 await page.goto('/Quiz/',{waitUntil:'commit'});await expect(page.locator('#signature')).toBeVisible();await expect(page.locator('#app header')).toBeVisible({timeout:15000});
 const context=await browser.newContext({javaScriptEnabled:false});const staticPage=await context.newPage();await staticPage.goto('http://127.0.0.1:43883/Quiz/');await expect(staticPage.locator('.quiz-noscript')).toBeVisible();await expect(staticPage.locator('#signature')).toBeHidden();await context.close();
});

test('reaction RPC failure does not lock picker or game; valid retry sends once',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});let attempts=0,rev=0,reaction=null;
 const errors=await mockSession(page,10,(name,body)=>{
  if(name==='lobby_react'){attempts++;if(attempts===1)return null;expect(body.expected_revision).toBe(0);rev++;reaction={code:body.code,expiresAt:new Date(Date.now()+3000).toISOString()};return {...reaction,revision:rev};}
  if(name==='student_room'){const peers=actors(4);if(reaction)peers[0].reaction=reaction;return snapshot(peers,{lobbyScene:{total:4,actors:peers,reactionsEnabled:true,reactionRevision:rev}});}
 },'tr');
 await page.goto('/Quiz/#/room/'+room);const panel=page.locator('[data-lobby-reactions]');await panel.locator('summary').click();await panel.locator('[data-id=wave]').click();await expect.poll(()=>attempts).toBe(1);await expect(panel.locator('[data-id=wave]')).toBeEnabled();await panel.locator('[data-id=wave]').click();await expect.poll(()=>attempts).toBe(2);await expect(page.locator('.lobby-reaction-bubble[data-self] [data-reaction-icon=wave]')).toBeVisible();expect(errors).toEqual([]);
});
test('all six avatar Studio choices use actual select cue, reduced motion stays idle',async({page})=>{
 await page.setViewportSize({width:1366,height:850});await page.emulateMedia({reducedMotion:'no-preference'});
 const errors=await mockSession(page,6,name=>name==='me'?{profile:{name:'Owner',avatar:'book'},role:'teacher',canHost:true}:undefined,'tr');
 await page.goto('/Quiz/#/profile/avatar');const stage=page.locator('.v3-drag');await expect(stage).toBeVisible();
 for(const key of ['calculator','lamp','eraser','book','globe','pen']){await page.locator('.v3-cast [data-id='+key+']').click();await expect(stage.locator('.avatar')).toHaveAttribute('data-character',key);await expect(stage.locator('.avatar')).toHaveAttribute('data-cue','select');}
 await expect(stage.locator('.avatar')).toHaveAttribute('data-auto-select','');await page.emulateMedia({reducedMotion:'reduce'});await expect(stage.locator('.avatar')).toHaveAttribute('data-cue','idle');await expect(stage.locator('.avatar[data-auto-select]')).toHaveCount(0);await page.locator('.v3-cast [data-id=calculator]').click();await expect(stage.locator('.avatar')).toHaveAttribute('data-cue','idle');expect(errors).toEqual([]);
});
