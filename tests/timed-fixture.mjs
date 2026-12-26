import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {base,pilot,timed,timedRollback,rollback} from '../scripts/host-pilot.mjs'
import {enableHosts,fixture,roles,uid,question} from './host-fixture.mjs'

export async function timedGame(){
 const db=new PGlite()
 const as=n=>db.exec('reset role;'+uid(n,n>=10))
 const rpc=async(name,...args)=>(await db.query('select quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as x',args)).rows[0].x
 const turns=[]
 try{
  await db.exec(fixture+base+roles+pilot+enableHosts)
  await as(1)
  const items=[10,20,15,30].map((seconds,i)=>({...question,seconds,text:(i+2)+' + 2 = ?',options:[2,3,4,5].map(x=>String(x+i)),correct:2}))
  const quiz=await rpc('save',null,'Riyaziyyat',JSON.stringify(items))
  const old=await rpc('open',quiz)
  await db.exec('reset role;'+timed)
  await as(1)
  await assert.rejects(rpc('open_timed',quiz,null,null),/forbidden/)
  await db.exec("set quiz.timed='on';set quiz.rival='on'")
  for(const n of [4,10]){
   await as(n)
   await assert.rejects(rpc('open_timed',quiz,null,null),/forbidden/)
  }
  await as(1)
  const room=await rpc('open_timed',quiz,null,null)
  await db.exec("set quiz.timed='off'")
  const lobby=await rpc('host_room',room)
  assert.equal(lobby.scoreVersion,3)
  assert.equal((await rpc('host_room',old)).scoreVersion,1)
  const pin=lobby.pin
  for(const [i,name] of ['Aylin','Bora','Tuna'].entries()){
   await as(10+i)
   await rpc('join',pin,name,'lamp')
  }
  await as(1)
  await rpc('advance',room,0)
  for(let pos=1;pos<=4;pos++){
   const t={}
   const state=await rpc('host_room',room)
   assert.equal(Date.parse(state.ends)-Date.parse(state.starts),items[pos-1].seconds*1000)
   await db.exec("reset role;update quiz_private.rooms set starts_at=now(),ends_at=now()+interval '"+items[pos-1].seconds+" seconds' where id='"+room+"'")
   await as(10)
   t.active=await rpc('student_room',room)
   if(pos!==4){
    const choice=pos===3?0:2
    assert.equal(await rpc('answer',room,pos,choice),choice)
    assert.equal(await rpc('answer',room,pos,1),choice)
    t.waiting=await rpc('student_room',room)
    assert.ok(!('question' in t.waiting))
   }
   await as(11)
   await rpc('answer',room,pos,pos===2?1:2)
   await as(1)
   t.host=await rpc('host_room',room)
   assert.equal(t.host.answeredCount,pos===4?1:2)
   assert.ok(t.host.roster.every(p=>!('answered'in p)&&!('score'in p)&&!('rank'in p)))
   await assert.rejects(rpc('question_results',room,pos),/question_active/)
   await db.exec("reset role;update quiz_private.rooms set ends_at=clock_timestamp()-interval '1 millisecond' where id='"+room+"'")
   await as(10)
   if(pos===1)assert.equal(await rpc('answer',room,1,0),2)
   if(pos===4)await assert.rejects(rpc('answer',room,pos,2),/answer_closed/)
   t.personal=await rpc('student_room',room)
   await as(11)
   t.other=await rpc('student_room',room)
   await as(12)
   t.last=await rpc('student_room',room)
   await as(10)
   t.resumed=await rpc('student_room',room)
   await db.exec("set quiz.rival='off'")
   const hidden=await rpc('student_room',room)
   assert.ok(!('nextGap' in hidden)&&!('place'in hidden))
   await db.exec("set quiz.rival='on'")
   for(const n of [10,4,6,7]){
    await as(n)
    await assert.rejects(rpc('question_results',room,pos),/forbidden/)
   }
   await db.exec('reset role;set role anon')
   await assert.rejects(rpc('question_results',room,pos),/permission denied/)
   await as(1)
   t.closed=await rpc('host_room',room)
   assert.equal(t.closed.phase,'intermission')
   await assert.rejects(rpc('advance',room,pos),/room_changed/)
   await db.exec("reset role;update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='"+room+"'")
   await as(1)
   await rpc('advance',room,pos)
   assert.deepEqual(await rpc('question_results',room,pos),t.closed.results)
   turns.push(t)
  }
  const podium=await rpc('host_room',room)
  await as(10)
  const final=await rpc('student_room',room)
  // Old clients can host a legacy game on the same installed candidate.
  await as(1)
  const legacy=await rpc('open',quiz)
  const oldPin=(await rpc('host_room',legacy)).pin
  await as(12)
  await rpc('join',oldPin,'Legacy','lamp')
  await as(1)
  await rpc('advance',legacy,0)
  for(let pos=1;pos<=4;pos++){
   await db.exec("reset role;update quiz_private.rooms set starts_at=now()-interval '1 second' where id='"+legacy+"'")
   await as(12)
   await rpc('answer',legacy,pos,2)
   await db.exec("reset role;update quiz_private.rooms set ends_at=now() where id='"+legacy+"'")
   await as(1)
   await rpc('advance',legacy,pos)
  }
  assert.equal((await rpc('host_room',legacy)).roster[0].score,4)
  await as(12)
  assert.equal((await rpc('student_room',legacy)).score,4)
  await db.exec('reset role;'+timedRollback)
  await as(12)
  assert.equal((await rpc('student_room',legacy)).score,4)
  await as(1)
  assert.equal((await rpc('host_room',old)).phase,'lobby')
  await db.exec('reset role;'+rollback)
  return {room,lobby,turns,podium,final,quiz}
 }finally{await db.close()}
}
