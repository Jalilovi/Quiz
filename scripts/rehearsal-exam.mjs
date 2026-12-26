// Only the guarded, fresh --base-only Docker rehearsal. No env, URL or remote connection.
import {sql,verify} from './rehearsal-stack.mjs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {id,question} from '../tests/host-fixture.mjs'
const read=name=>readFileSync(new URL('./release-sql/'+name+'.sql',import.meta.url),'utf8')
const user=n=>`set role authenticated; set request.jwt.claim.sub='${id(n)}';
 set request.jwt.claims='{"sub":"${id(n)}","is_anonymous":true,"role":"authenticated"}';`
if(!isMainThread){
 parentPort.postMessage(sql(workerData))
}else{
 verify()
 assert.equal(sql("select to_regclass('quiz_private.rollout_v3') is null and not exists(select 1 from quiz_private.rooms)"),'t')
 sql(read('20261226000100_competition_v3'))
 sql(read('20261226000200_exam'))
 const room=id(30)
 sql(`insert into auth.users(id,is_anonymous) values('${id(6)}',false),('${id(10)}',true),('${id(11)}',true);
 insert into quiz_private.rooms(id,teacher_id,title,pin,questions,phase,position,starts_at,ends_at,exam_mode,score_mode,score_revision)
 values('${room}','${id(6)}','Race','123456','${JSON.stringify([question])}','question',1,now()-interval '12 seconds',now()+interval '48 seconds',true,'timed',2);
 ${[10,11].map(n=>`insert into quiz_private.participants(id,room_id,user_id,name,avatar,guest)
 values('${id(n)}','${room}','${id(n)}','Synthetic ${n}','lamp',true);
 insert into quiz_private.exam_events(player,episode,pos,started,ended,strike)
 values('${id(n)}','${id(n+10)}',1,now()-interval '10 seconds',now()-interval '6 seconds',1),
 ('${id(n)}','${id(n+30)}',1,now()-interval '5 seconds',null,null);`).join('\n')}`)
 for(const n of [10,11]){
  const answer=`select public.quiz_answer('${room}',1,0);`
  const confirm=`select public.quiz_exam_event('${room}',1,'${id(n+30)}','visible_confirm');`
  const worker=new Worker(new URL(import.meta.url),{workerData:`begin;set application_name='quizoo_exam_${n}';${user(n)}${n===10?answer:confirm} select pg_sleep(5);commit;`})
  const done=new Promise((ok,fail)=>{worker.on('message',ok);worker.on('error',fail)})
  let started=false
  for(let i=0;i<8 && !started;i++)started=sql(`select exists(select 1 from pg_stat_activity where application_name='quizoo_exam_${n}' and wait_event='PgSleep')`)==='t'
  assert.ok(started,'first RPC must hold the participant lock')
  // Prove the competing operation really waited for the row, then let it finish.
  const competing=user(n)+(n===10?confirm:answer)
  assert.throws(()=>sql("set lock_timeout='150ms';"+competing),/lock timeout/)
  if(n===10)assert.equal(sql(competing),'t')
  else assert.throws(()=>sql(competing),/exam_question_locked/)
  assert.equal(await done,n===10?'0':'t')
 }
 assert.equal(sql(user(10)+`select public.quiz_answer('${room}',1,3)`),'0')
 assert.equal(sql("select count(*)=1 and min(award)>0 from quiz_private.answers"),'t')
 assert.equal(sql(`select player='${id(11)}' from quiz_private.exam_events where locked`),'t')
 console.log('Two real concurrent lock orders passed. One preserved award; no synthetic answer for locked player.')
}
