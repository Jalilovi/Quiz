import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'
test('server response timing is immutable, old rows untouched, active owner board has no current correctness',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v;
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args);
 const sig="oid in ('public.quiz_student_room(uuid)'::regprocedure,'public.quiz_host_room(uuid)'::regprocedure,'public.quiz_answer(uuid,integer,integer)'::regprocedure,'public.quiz_question_results(uuid,integer)'::regprocedure)";
 const metadata=async()=>(await db.query('select proname,prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where '+sig+' order by proname')).rows;
 try {
 await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'));
 await admin(read('20261227000100_presence'));
 await admin(read('20261228000100_lobby_scene'));
 await admin('update quiz_private.rollout_v3 set exam=true,timed=true');
 await as(6);const quiz=await rpc('save',null,'Timing fixture',JSON.stringify([question,question]));
 const room=await rpc('open_exam',quiz,true),pin=(await rpc('host_room',room)).pin;
 for(const n of [10,11,12]){await as(n);await rpc('join',pin,'Duplicate','lamp')}
 await as(6);await rpc('advance',room,0);
 const setWindow=async()=>admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '2 seconds',ends_at=clock_timestamp()+interval '58 seconds' where id='"+room+"'");
 await setWindow();await as(10);await rpc('answer',room,1,0);
 await admin('');const oldAward=await get('(select award from quiz_private.answers)');
 const defs=(await db.query('select pg_get_functiondef(oid) def from pg_proc where '+sig+' order by proname')).rows;
 const before=await metadata();
 await admin(read('20261228000200_lobby_timing'));
 assert.deepEqual(await metadata(),before);
 assert.equal(await get('(select response_ms from quiz_private.answers)'),null);
 await as(11);assert.equal(await rpc('answer',room,1,1),1);
 await admin('');let answer=(await db.query("select a.response_ms,a.award from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.user_id='"+id(11)+"'")).rows[0];
 assert.ok(answer.response_ms>=2000&&answer.response_ms<10000);assert.equal(answer.award,0);
 await as(11);assert.equal(await rpc('answer',room,1,0),1);
 await admin('');assert.deepEqual((await db.query("select a.response_ms,a.award from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.user_id='"+id(11)+"'")).rows[0],answer);
 // Exam migration is still authoritative: two confirmed hidden episodes lock
 // the current question. A response_ms write must not bypass that guard.
 await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '10 seconds' where id='"+room+"'");
 await as(12);
 for(const episode of [id(91),id(92)]){
   assert.equal(await rpc('exam_event',room,1,episode,'hidden_start'),true);
   await admin("update quiz_private.exam_events set started=clock_timestamp()-interval '4 seconds' where episode='"+episode+"'");
   await as(12);
   assert.equal(await rpc('exam_event',room,1,episode,'visible_confirm'),true);
 }
 assert.equal((await rpc('exam_snapshot',room,false)).locked,true);
 await assert.rejects(rpc('answer',room,1,0),/exam_question_locked/);
 await admin('');
 assert.equal(await get("(select count(*)::int from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.user_id='"+id(12)+"')"),0);
 await as(6);let host=await rpc('host_room',room);
 assert.equal(host.scoreboard.length,3);assert.equal(host.scoreboard.filter(r=>r.answered).length,2);
 assert.ok(host.scoreboard.every(r=>r.totalPoints===0&&!('status'in r)&&!('responseMs'in r)&&!('choice'in r)));
 await assert.rejects(rpc('question_results',room,1),/question_active/);
 await as(10);let own=await rpc('student_room',room);assert.ok(!('scoreboard'in own));assert.ok(!('responseMs'in own));
 await assert.rejects(rpc('host_room',room),/forbidden/);
 await assert.rejects(rpc('question_results',room,1),/forbidden/);
 await admin("update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='"+room+"'");
 await as(6);host=await rpc('host_room',room);
 assert.equal(host.phase,'intermission');assert.equal(host.scoreboard.length,3);
 assert.deepEqual(host.scoreboard.map(r=>r.status).sort(),['blank','correct','wrong']);
 assert.equal(host.scoreboard.find(r=>r.status==='correct').totalPoints,oldAward);
 assert.equal(host.scoreboard.find(r=>r.status==='correct').responseMs,null);
 assert.equal(host.scoreboard.find(r=>r.status==='wrong').responseMs,answer.response_ms);
 assert.ok(host.results.every(r=>Object.keys(r).sort().join(',')==='name,points,status'));
 await rpc('advance',room,1);await setWindow();await as(12);await rpc('answer',room,2,0);
 await as(6);host=await rpc('host_room',room);
 assert.equal(host.scoreboard.find(r=>r.totalPoints===oldAward).answered,false);
 assert.ok(host.scoreboard.every(r=>!('status'in r)&&!('responseMs'in r)));
 // A rollback restores exact prior functions and grants, retaining measured nullable data harmlessly.
 await admin(defs.map(r=>r.def+';').join('\n'));
 assert.deepEqual(await metadata(),before);
 assert.equal(await get('(select count(*)::int from quiz_private.answers where response_ms is not null)'),2);
 }finally{await db.close()}
})
