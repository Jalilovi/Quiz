import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'
const privacy=read('20261228000100_exam_privacy')
const presence=read('20261227000100_presence')
const developer=read('20261226000300_developer')

test('privacy migration refuses an enabled baseline',async()=>{
 const db=new PGlite()
 try{
   await db.exec(fixture+infra+base+roles+release+exam+developer+presence)
   await db.exec('update quiz_private.rollout_v3 set exam=true')
   await assert.rejects(db.exec(privacy),/exam_privacy_requires_disabled_empty_baseline/)
   await db.exec('rollback')
   assert.equal((await db.query("select to_regclass('quiz_private.exam_state') is null as v")).rows[0].v,true)
 }finally{await db.close()}
})

test('exam privacy admission, bounded state, lock redaction, answer-first and terminal purge',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n>=10))
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 let room,normal,pin
 const event=(n,k='hidden_start',pos=1,r=room)=>rpc('exam_event',r,pos,id(n),k)
 const show=(n,pos=1)=>event(n,'visible_confirm',pos)
 const self=()=>rpc('exam_snapshot',room,false)
 const age=async(n,user=10)=>{
  await admin(`update quiz_private.exam_state s set pending_started=clock_timestamp()-interval '4 seconds'
    from quiz_private.participants p where p.id=s.player and p.user_id='${id(user)}' and s.pending_episode='${id(n)}'`)
  await as(user)
 }
 const clock=async(r,start,end)=>admin(`update quiz_private.rooms set starts_at=now()+interval '${start} seconds',
  ends_at=now()+interval '${end} seconds' where id='${r}'`)
 try{
  await db.exec(fixture+infra+base+roles+release+exam+developer+presence+privacy)
  await as(6)
  const quiz=await rpc('save',null,'Synthetic',JSON.stringify([question,question]))
  normal=await rpc('open',quiz)
  const normalPin=(await rpc('host_room',normal)).pin
  await assert.rejects(rpc('open_exam',quiz,true),/forbidden/)
  await as(10)
  assert.deepEqual(await rpc('exam_preview',normalPin),{valid:true,exam:false,noticeVersion:null})
  assert.equal(await rpc('join',normalPin,'Normal','lamp'),normal)
  await assert.rejects(rpc('join_exam',normalPin,'Normal','lamp',{},1),/exam_notice_required/)
  await assert.rejects(event(1,'hidden_start',1,normal),/forbidden/)
  assert.equal((await rpc('exam_snapshot',normal,false)).exam,undefined)

  await admin('update quiz_private.rollout_v3 set exam=true,timed=true;')
  await as(6);room=await rpc('open_exam',quiz,true);pin=(await rpc('host_room',room)).pin
  await as(10)
  assert.deepEqual(await rpc('exam_preview',pin),{valid:true,exam:true,noticeVersion:1})
  await assert.rejects(rpc('join',pin,'Player 10','lamp'),/exam_notice_required/)
  await assert.rejects(rpc('join_avatar',pin,'Player 10','lamp',{}),/exam_notice_required/)
  await assert.rejects(rpc('join_exam',pin,'Player 10','lamp',{},0),/exam_notice_required/)
  await admin('')
  assert.equal(await get(`(select count(*)::int from quiz_private.participants where room_id='${room}')`),0)
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state)'),0)
  await as(10)
  assert.equal(await rpc('join_exam',pin,'Player 10','lamp',{},1),room)
  assert.equal(await rpc('join_exam',pin,'Changed','lamp',{},1),room)
  assert.equal((await rpc('student_room',room)).name,'Player 10')
  assert.equal(await event(1),false)
  await as(11);await rpc('join_exam',pin,'Player 11','lamp',{},1)
  await as(1);await rpc('save_profile','Signed','lamp');await rpc('join_exam',pin,null,null,null,1)
  await as(12);await assert.rejects(event(1),/forbidden/)
  await assert.rejects(rpc('exam_snapshot',room,false),/forbidden/)
  await as(6);await rpc('advance',room,0);await clock(room,-10,60)

  // A late entrant still needs the exact notice before membership.
  await as(12);await assert.rejects(rpc('join',pin,'Late','lamp'),/exam_notice_required/)
  await rpc('join_exam',pin,'Late','lamp',{},1)
  await as(10)
  for(let i=1;i<=30;i++)assert.equal(await event(i),true)
  assert.equal(await show(29),false)
  await admin('')
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state)'),1)
  assert.equal(await get('(select count(*)::int from quiz_private.exam_events)'),0)
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state where pending_episode is not null)'),1)
  await as(10);assert.equal(await show(30),false)
  assert.equal(await event(30),false)
  await admin('')
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state where pending_started is not null)'),0)
  await as(10);await event(31);await age(31);assert.equal(await show(31),true)
  assert.equal((await self()).strikes,1)
  assert.equal(await event(31),false)
  await event(32);await age(32);assert.equal(await show(32),true)
  const locked=await self()
  assert.equal(locked.locked,true)
  assert.ok(!('question' in locked))
  assert.ok(!('question' in await rpc('student_room',room)))
  await assert.rejects(rpc('answer',room,1,0),/exam_question_locked/)
  await event(33);await age(33);await show(33)
  assert.equal((await self()).strikes,3);assert.equal(await event(34),false)
  assert.ok(!('incidents' in await self()))
  await assert.rejects(rpc('exam_incidents',room),/forbidden/)
  await assert.rejects(db.exec('select * from quiz_private.exam_state'),/permission denied/)
  await as(7);await assert.rejects(rpc('exam_incidents',room),/forbidden/)
  await as(6)
  assert.deepEqual(await rpc('exam_incidents',room),[{name:'Player 10',position:1}])

  // Answer-first: the pending state is cleared, no later strike/lock.
  await as(11);await event(41);await age(41,11)
  assert.equal(await rpc('answer',room,1,0),0)
  assert.equal(await show(41),false)
  assert.equal(await event(42),false)
  assert.equal((await self()).strikes,0)
  await admin('')
  assert.equal(await get(`(select count(*)::int from quiz_private.exam_state s join quiz_private.participants p on p.id=s.player where p.user_id='${id(11)}')`),0)

  // Closing a round clears stale pending timestamps; strike count persists, lock does not.
  await as(12);await event(50)
  await clock(room,-25,-10)
  await as(6);await rpc('advance',room,1)
  await as(10);assert.equal((await self()).locked,false);assert.equal((await self()).strikes,3)
  await admin('')
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state where pending_started is not null)'),0)

  // Close immediately deletes monitoring state/acknowledgment only.
  await as(6);await rpc('close',room);assert.deepEqual(await rpc('exam_incidents',room),[])
  await as(11);assert.equal(await rpc('answer',room,1,3),0)
  assert.equal((await rpc('student_room',room)).phase,'closed')
  await admin('')
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state)'),0)
  assert.equal(await get(`(select count(*)::int from quiz_private.participants where room_id='${room}' and exam_notice_version<>0)`),0)
  assert.equal(await get('(select count(*)::int from quiz_private.answers)'),1)
  assert.equal(await get('(select min(award)>0 from quiz_private.answers)'),true)
  assert.equal(await get(`(select phase from quiz_private.rooms where id='${normal}')`),'lobby')
 }finally{await db.close()}
})

test('operator-only bounded stale cleanup and finished-room deletion keep answers',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n>=10))
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 try{
  await db.exec(fixture+infra+base+roles+release+exam+developer+presence+privacy)
  await admin('update quiz_private.rollout_v3 set exam=true,timed=true;')
  await as(6)
  const quiz=await rpc('save',null,'Synthetic',JSON.stringify([question,question]))
  const stale=await rpc('open_exam',quiz,true),fresh=await rpc('open_exam',quiz,true)
  const pin1=(await rpc('host_room',stale)).pin,pin2=(await rpc('host_room',fresh)).pin
  await as(10);await rpc('join_exam',pin1,'Stale','lamp',{},1)
  await as(11);await rpc('join_exam',pin2,'Fresh','lamp',{},1)
  await as(6);await rpc('advance',stale,0);await rpc('advance',fresh,0)
  await admin(`update quiz_private.rooms set created_at=now()-interval '25 hours',starts_at=now()-interval '20 seconds',ends_at=now()+interval '30 seconds' where id='${stale}';
    update quiz_private.participants set seen_at=now()-interval '2 hours' where room_id='${stale}';
    update quiz_private.rooms set starts_at=now()-interval '20 seconds',ends_at=now()+interval '30 seconds' where id='${fresh}';`)
  await as(10);await rpc('exam_event',stale,1,id(60),'hidden_start')
  await as(11);await rpc('exam_event',fresh,1,id(61),'hidden_start')
  await admin('')
  assert.equal(await get("has_function_privilege('authenticated','quiz_private.cleanup_exam_privacy_v1(integer)','execute')"),false)
  await as(11)
  await assert.rejects(get('quiz_private.cleanup_exam_privacy_v1(1)'),/permission denied/)
  await admin('')
  await assert.rejects(get('quiz_private.cleanup_exam_privacy_v1(101)'),/invalid_limit/)
  assert.deepEqual(await get('quiz_private.cleanup_exam_privacy_v1(1)'),{roomsClosed:1,pendingCleared:0})
  assert.equal(await get(`(select phase from quiz_private.rooms where id='${stale}')`),'closed')
  assert.equal(await get(`(select phase from quiz_private.rooms where id='${fresh}')`),'question')
  await admin(`update quiz_private.rooms set ends_at=now()-interval '10 seconds' where id='${fresh}'`)
  assert.deepEqual(await get('quiz_private.cleanup_exam_privacy_v1(1)'),{roomsClosed:0,pendingCleared:1})
  await as(6);await rpc('advance',fresh,1)
  await admin(`update quiz_private.rooms set starts_at=now()-interval '20 seconds',ends_at=now()+interval '30 seconds' where id='${fresh}'`)
  await as(11);await rpc('exam_event',fresh,2,id(62),'hidden_start')
  await admin(`update quiz_private.exam_state set pending_started=clock_timestamp()-interval '4 seconds' where pending_episode='${id(62)}'`)
  await as(11);await rpc('exam_event',fresh,2,id(62),'visible_confirm')
  await rpc('answer',fresh,2,0)
  await admin(`update quiz_private.rooms set ends_at=now()-interval '10 seconds' where id='${fresh}'`)
  await as(6);await rpc('advance',fresh,2)
  await admin('')
  assert.equal(await get('(select count(*)::int from quiz_private.exam_state)'),0)
  assert.equal(await get('(select count(*)::int from quiz_private.answers)'),1)
  assert.equal(await get('(select min(award)>0 from quiz_private.answers)'),true)
  assert.equal(await get(`(select phase from quiz_private.rooms where id='${fresh}')`),'finished')
 }finally{await db.close()}
})
