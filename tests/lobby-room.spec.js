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
   return {...base,lobbyScene:{total:count,actors:[peers[count-1],...peers.slice(0,count-1)].slice(0,40)}};
  }
  return undefined;
 },'tr');
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.living-lobby')).toBeVisible();
 await expect(page.locator('.lobby-actor')).toHaveCount(4);
 await expect(page.locator('.seat-middle[data-self]')).toHaveCount(1);
 await expect(page.locator('.lobby-snow')).toHaveCount(1);
 await expect(page.locator('.living-lobby canvas,.living-lobby [data-cue]')).toHaveCount(0);
 await page.waitForTimeout(550);
 await page.screenshot({path:testInfo.outputPath('player-4.png')});
 count=75;
 await expect(page.locator('[data-lobby-total]')).toHaveAttribute('data-lobby-total','75');
 await expect(page.locator('.lobby-actor')).toHaveCount(40);
 await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','35');
 await expect(page.locator('.seat-middle[data-self]')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 const scene=await page.locator('.lobby-set').boundingBox();
 const actors=await page.locator('.lobby-actor').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}));
 expect(actors.filter(r=>!(r.left>=scene.x-2&&r.right<=scene.x+scene.width+2&&r.bottom<=scene.y+scene.height+2))).toEqual([]);
 const animationCount=await page.locator('.lobby-set').evaluate(el=>el.getAnimations({subtree:true}).length);
 expect(animationCount).toBeLessThanOrEqual(width<=390?15:40);
 if(width===320)expect(animationCount).toBe(0);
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
  console.log('390px 40 actors, frame samples=',frames.length,'p95=',frames.length?Math.round(sorted[Math.ceil(sorted.length*.95)-1]):'unavailable','max=',frames.length?Math.round(sorted.at(-1)):'unavailable');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
  await expect(page.locator('.living-lobby')).toHaveAttribute('data-hidden','');
  expect(await page.locator('.lobby-walker').first().evaluate(n=>getComputedStyle(n).animationPlayState)).toBe('paused');
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
  await expect(page.locator('.living-lobby')).not.toHaveAttribute('data-hidden','');
 }
 count=41;
 await expect(page.locator('[data-lobby-overflow]')).toHaveAttribute('data-lobby-overflow','1');
 await expect(page.locator('.lobby-actor')).toHaveCount(40);
 armStart=true;
 await expect(page.locator('.lobby-tv-count span')).toHaveText('3',{timeout:7000});
 await page.screenshot({path:testInfo.outputPath('player-3.png')});
 await expect(page.locator('.lobby-tv-count span')).toHaveText('2');
 await expect(page.locator('.lobby-tv-count span')).toHaveText('1');
 await page.screenshot({path:testInfo.outputPath('player-1.png')});
 await expect(page.locator('.living-lobby')).toHaveCount(0);
 await expect(page.getByText(question.text)).toBeVisible();
 expect(Date.now()).toBeLessThan(start+3000);
 await page.screenshot({path:testInfo.outputPath('player-game.png')});
 expect(errors).toEqual([]);
})
for(const width of [390,1366])test('host presents TV only, countdown then live closed-points board '+width,async({page},testInfo)=>{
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
 await expect(page.locator('.lobby-sofa,.lobby-set,.lobby-actor')).toHaveCount(0);
 await expect(page.locator('.lobby-snow')).toHaveCount(1);
 await expect(page.locator('.pin-display')).toHaveText('012345');
 await page.screenshot({path:testInfo.outputPath('host-lobby.png')});
 await page.locator('[data-action=advance]').click();
 await expect(page.locator('.lobby-tv-count span')).toHaveText('3');
 await page.screenshot({path:testInfo.outputPath('host-countdown.png')});
 await expect(page.locator('.lobby-tv-count span')).toHaveText('2');
 await expect(page.locator('.lobby-tv-count span')).toHaveText('1');
 await expect(page.locator('.lobby-score-screen')).toBeVisible();
 await expect(page.locator('.lobby-tv-board li')).toHaveCount(4);
 await expect(page.locator('.lobby-tv-board [data-status]')).toHaveCount(0);
 await expect(page.getByText(question.text)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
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
