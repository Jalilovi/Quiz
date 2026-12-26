import {test,expect} from '@playwright/test'
import {timedGame} from './timed-fixture.mjs'
import {id} from './host-fixture.mjs'

test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_TIMED_ROOMS!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'local timed build only')
const candidate=process.env.VITE_PRIVATE_ROOM_FEED==='true'

test('room transport sends only selected channel; RPC survives lost and stale events', async({page})=>{
 const game=await timedGame(), room=game.room, connections=[], joins=[], leaves=[], errors=[];
 let state=game.turns[0].active, reads=0, accepted=0, current, joinRef;
 const topic='realtime:room'+(candidate?':':'-')+room;
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(user=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user,access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600})),{id:id(10),is_anonymous:true});
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:54321\//,ws=>{
  connections.push(ws);current=ws;
  ws.onMessage(raw=>{
   const m=JSON.parse(String(raw));
   const [jr,ref,t,event,payload]=Array.isArray(m)?m:[m.join_ref??null,m.ref,m.topic,m.event,m.payload];
   const reply=response=>ws.send(JSON.stringify(Array.isArray(m)?[jr,ref,t,'phx_reply',{status:'ok',response}]:{join_ref:jr,ref,topic:t,event:'phx_reply',payload:{status:'ok',response}}));
   if(event==='phx_join'){
    joinRef=jr; joins.push({topic:t,config:payload.config,array:Array.isArray(m)});
    reply(candidate?{}:{postgres_changes:(payload.config.postgres_changes||[]).map((x,i)=>({...x,id:i+1}))});
   }else if(event==='phx_leave'){leaves.push(t);reply({})}
   else if(ref)reply({});
  });
 });
 await page.route('http://127.0.0.1:54321/**',r=>{
  const name=new URL(r.request().url()).pathname.split('/quiz_').at(-1)
  if(name==='me')return r.fulfill({json:{profile:{name:'Player',avatar:'lamp'},role:'student',canHost:false}})
  if(name==='student_room'){
    expect(r.request().postDataJSON().room).toBe(room); reads++;
    const now=Date.now();return r.fulfill({json:{...state,serverTime:new Date(now).toISOString(),starts:new Date(now-1000).toISOString(),ends:new Date(now+30000).toISOString()}});
  }
  if(name==='answer'){
    expect(r.request().postDataJSON()).toEqual({room,question_position:1,selected:2});accepted++;state=game.turns[0].waiting;return r.fulfill({json:2});
  }
  return r.abort();
 });
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.choice')).toHaveCount(4);
 await expect.poll(()=>joins.length).toBe(1);
 expect(joins[0].topic).toBe(topic);
 expect(Boolean(joins[0].config.private)).toBe(candidate);
 expect(joins[0].config.postgres_changes.length).toBe(candidate?0:1);
 const send=(event,payload)=>current.send(JSON.stringify(joins.at(-1).array?[joinRef,null,topic,event,payload]:{join_ref:joinRef,ref:null,topic,event,payload}));
 const hint=(revision,room_id=room)=>send('broadcast',{event:'UPDATE',type:'broadcast',payload:{room_id,revision}});
 await page.locator('[data-action=answer][data-id="2"]').click();
 await expect(page.locator('.scene-waiting .answer-receipt')).toBeVisible();
 expect(accepted).toBe(1);
 // Deliberately omit a phase notification: fallback polling must find the new server state.
 state=game.turns[0].personal;
 await expect(page.locator('.earned')).toContainText('1000',{timeout:8000});
 expect(accepted).toBe(1);
 if(candidate){
  state=game.turns[1].active;hint(9);
  await expect(page.locator('.choice')).toHaveCount(4,{timeout:2000});
  const after=reads;
  hint(9);hint(8);hint(10,'00000000-0000-4000-8000-000000000001');hint('bad');
  await page.waitForTimeout(250);
  expect(reads).toBe(after);
  // Lose the underlying socket and omit the next event; rejoin must request a fresh snapshot.
  state=game.turns[1].personal;
  current.close({code:1012,reason:'rehearsal disconnect'});
  await expect.poll(()=>joins.length,{timeout:8000}).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.earned')).toContainText('1000',{timeout:8000});
  expect(joins.every(x=>x.topic===topic&&x.config.private&&x.config.postgres_changes.length===0)).toBe(true);
  expect(connections.length).toBeGreaterThanOrEqual(2);
  const before=reads;
  state=game.final;hint(12);
  await expect(page.locator('.result-summary .score')).toContainText('2000 / 4000',{timeout:2000});
  expect(reads).toBeGreaterThan(before);
  expect(accepted).toBe(1);
 }
 await page.goto('/Quiz/#/');
 await expect.poll(()=>leaves.length,{timeout:3000}).toBeGreaterThanOrEqual(1);
 const afterExit=reads;await page.waitForTimeout(300);expect(reads).toBe(afterExit);
 expect(errors).toEqual([]);
 console.log(candidate?'Private Broadcast hints and reconnect, dropped-event polling, route cleanup, single answer verified':'Default CDC subscription and lost-event polling preserved');
});
