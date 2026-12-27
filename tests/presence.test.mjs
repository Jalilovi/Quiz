import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'

test('60 second live presence preserves answers, history, re-entry and RPC privileges',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n>=10))
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 const presence=read('20261227000100_presence')
 const signature="oid in ('public.quiz_host_room(uuid)'::regprocedure,'public.quiz_student_room(uuid)'::regprocedure)"
 const metadata=async()=>(await db.query("select proname,prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where "+signature+" order by proname")).rows
 try{
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'))
  const original=(await db.query('select pg_get_functiondef(oid) as def from pg_proc where '+signature+' order by proname')).rows
  const before=await metadata()
  await as(6)
  const quiz=await rpc('save',null,'Presence fixture',JSON.stringify([question]))
  await admin('update quiz_private.rollout_v3 set exam=true,timed=true')
  await as(6);const room=await rpc('open_exam',quiz,true)
  const pin=(await rpc('host_room',room)).pin
  for(const n of [10,11]){await as(n);await rpc('join',pin,'P'+n,'lamp')}
  const age=(n,seconds)=>admin("update quiz_private.participants set seen_at=clock_timestamp()-make_interval(secs=>"+seconds+") where room_id='"+room+"' and user_id='"+id(n)+"'")
  const roster=async()=>{await as(6);return rpc('exam_snapshot',room,true)}
  const snapshot=async n=>{await as(n);return rpc('exam_snapshot',room,false)}
  const participants=()=>get("(select jsonb_agg(jsonb_build_object('id',id,'user',user_id) order by id) from quiz_private.participants where room_id='"+room+"')")
  const answers=()=>get("(select jsonb_agg(to_jsonb(a) order by a.participant_id,a.position) from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.room_id='"+room+"')")
  await admin('');const originalParticipants=await participants()
  await age(10,58);await age(11,61)
  assert.equal((await roster()).roster.length,2)
  await admin(presence);assert.deepEqual(await metadata(),before)
  assert.deepEqual((await roster()).roster.map(p=>p.name),['P10'])
  await as(12);await assert.rejects(rpc('exam_snapshot',room,false),/forbidden/)
  await as(10);await assert.rejects(rpc('exam_snapshot',room,true),/forbidden/)
  await snapshot(11);assert.equal((await roster()).roster.length,2)
  await as(6);await rpc('advance',room,0)
  await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '10 seconds',ends_at=clock_timestamp()+interval '50 seconds' where id='"+room+"'")
  for(const n of [10,11]){await as(n);assert.equal(await rpc('answer',room,1,0),0)}
  await admin('');const originalAnswers=await answers()
  await age(11,61)
  let state=await roster();assert.deepEqual(state.roster.map(p=>p.name),['P10']);assert.equal(state.answeredCount,1)
  await snapshot(11);state=await roster();assert.equal(state.roster.length,2);assert.equal(state.answeredCount,2)
  await age(11,61)
  await admin("update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='"+room+"'")
  const pause=await snapshot(11);assert.equal(pause.phase,'intermission');assert.ok(pause.personal.points>0)
  await admin('');assert.ok(await get("(select seen_at>clock_timestamp()-interval '8 seconds' from quiz_private.participants where room_id='"+room+"' and user_id='"+id(11)+"')"))
  await age(11,61)
  const report=await roster();assert.equal(report.results.length,2);assert.equal(report.pin,pin);assert.equal(report.title,'Presence fixture');assert.equal(report.question.text,question.text);assert.ok(!('correct' in report.question));assert.ok(!('question' in pause));assert.ok(!('roster' in pause))
  await as(6);await rpc('advance',room,1)
  state=await roster();assert.equal(state.phase,'finished');assert.equal(state.roster.length,2)
  assert.equal(state.roster.find(p=>p.name==='P11').score,pause.personal.points)
  await admin('');assert.deepEqual(await participants(),originalParticipants);assert.deepEqual(await answers(),originalAnswers)
  await admin(original.map(r=>r.def+';').join('\n'))
  assert.deepEqual((await db.query('select pg_get_functiondef(oid) as def from pg_proc where '+signature+' order by proname')).rows,original)
  assert.deepEqual(await metadata(),before);assert.equal((await roster()).roster.length,2)
 }finally{await db.close()}
})
