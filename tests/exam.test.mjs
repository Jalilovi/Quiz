import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam} from './release-fixture.mjs'
import {examMonitor} from '../src/exam.js'

test('exam monitor drops short, offline, reload, stale and unacknowledged events',async()=>{
 let clock=0,ctx={room:id(8),position:1,revision:1},calls=[],refreshes=0
 const watcher=examMonitor({context:()=>ctx,now:()=>clock,uuid:()=>id(9),
   send:async e=>{calls.push(e.event_kind);return true},refresh:()=>refreshes++})
 const hide=()=>watcher.visibility(true),show=()=>watcher.visibility(false)
 await hide();clock+=2000;await show()
 await hide();clock+=4000;watcher.reset();await show()
 await hide();clock+=4000;ctx.position++;await show()
 const delayed=hide();clock+=4000;await show();await delayed
 assert.equal(calls.includes('visible_confirm'),false)
 await hide();await hide();clock+=3100;await show();await show()
 assert.equal(refreshes,1);assert.equal(calls.length,6)
})

test('exam upgrade, member privacy, idempotency, lock order outcomes and timed scores',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n>=10))
 const rpc=async(name,...args)=>(await db.query('select public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as v',args)).rows[0].v
 try{
  await db.exec(fixture+infra+base+roles+release)
  await as(6)
  const quiz=await rpc('save',null,'Synthetic',JSON.stringify([question,question]))
  const normal=await rpc('open',quiz)
  await admin(exam);await as(6)
  await assert.rejects(rpc('open_exam',quiz,true),/forbidden/)
  assert.deepEqual((await rpc('exam_snapshot',normal,true)).exam,undefined)
  await admin('update quiz_private.rollout_v3 set exam=true,timed=true')
  await as(10);await assert.rejects(rpc('open_exam',quiz,true),/forbidden/)
  await as(6);const room=await rpc('open_exam',quiz,true)
  const pin=(await rpc('host_room',room)).pin
  const event=(n,k='hidden_start',pos=1,r=room)=>rpc('exam_event',r,pos,id(n),k)
  const show=n=>event(n,'visible_confirm')
  const self=()=>rpc('exam_snapshot',room,false)
  const age=async(n,user=10)=>{
   await admin(`update quiz_private.exam_events set started=clock_timestamp()-interval '4 seconds' where episode='${id(n)}'`)
   await as(user)
  }
  await as(12);await assert.rejects(event(1),/forbidden/)
  for(const n of [10,11]){await as(n);await rpc('join',pin,'Player '+n,'lamp')}
  await as(6);await rpc('advance',room,0)
  await admin(`update quiz_private.rooms set starts_at=now()-interval '10 seconds',ends_at=now()+interval '50 seconds' where id='${room}';update quiz_private.rollout_v3 set exam=false`)
  await as(10)
  await assert.rejects(event(1,'hidden_start',1,normal),/forbidden/)
  await assert.rejects(rpc('exam_incidents',room),/forbidden/)
  await assert.rejects(rpc('exam_snapshot',room,true),/forbidden/)
  assert.equal(await show(1),false);assert.equal(await event(1),true)
  assert.equal(await show(1),false);assert.equal(await event(1),false)
  await event(2);await age(2);await event(3);assert.equal(await show(2),false)
  assert.equal(await event(3),false);await age(3);assert.equal(await show(3),true)
  assert.equal(await show(3),false);assert.equal((await self()).strikes,1)
  await event(4);await age(4);await show(4)
  assert.equal((await self()).locked,true)
  await assert.rejects(rpc('answer',room,1,0),/exam_question_locked/)
  await event(5);await age(5);await show(5)
  assert.equal((await self()).strikes,3);assert.equal(await event(6),false)
  await as(11);assert.equal((await self()).strikes,0)
  for(const n of [7,8]){
    await event(n);await age(n,11)
    if(n===8)assert.equal(await rpc('answer',room,1,0),0)
    await show(n)
  }
  assert.equal(await rpc('answer',room,1,1),0)
  const state=await self()
  assert.equal(state.locked,false)
  for(const key of ['personal','incidents','score','question'])assert.ok(!(key in state))
  await event(9);await age(9,11)
  await admin(`update quiz_private.rooms set ends_at=now()-interval '5 seconds' where id='${room}'`)
  await as(11);assert.equal(await show(9),false)
  assert.ok((await self()).personal.points>0)
  await as(7);await assert.rejects(rpc('exam_incidents',room),/forbidden/)
  await as(6);assert.deepEqual(await rpc('exam_incidents',room),[{name:'Player 10',position:1}])
  assert.equal((await rpc('exam_snapshot',room,true)).incidents.length,1)
  await rpc('advance',room,1);await as(10);assert.equal((await self()).locked,false)
  assert.equal(await event(99),false)
  await assert.rejects(db.exec('select * from quiz_private.exam_events'),/permission denied/)
 }finally{await db.close()}
})
