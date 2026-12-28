import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,id,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';
import {studioReportView,studioReportWords,validateStudioReport} from '../src/studio-report.js';
const migration=read('20261228000300_studio_report_candidate');
test('Studio report is owner-only, finished-only, retains exact points, duplicate names and missing latency',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v;
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args);
 try{
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer')+read('20261227000100_presence')+migration)
  await admin('update quiz_private.rollout_v3 set google_hosts=true,timed=true')
  assert.equal(await get("has_function_privilege('anon','public.quiz_studio_report(uuid,integer,uuid)','execute')"),false)
  assert.equal(await get("has_function_privilege('service_role','public.quiz_studio_report(uuid,integer,uuid)','execute')"),false)
  await as(1);const quiz=await rpc('save',null,'Synthetic report',JSON.stringify([question,{...question,text:'Other?',correct:1}]));
  const room=await rpc('open_timed',quiz,null,'az'),pin=(await rpc('host_room',room)).pin;
  const report=(p=null,o=0)=>rpc('studio_report',room,o,p);
  await assert.rejects(report(),/forbidden/);
  for(const k of [10,11]){await as(k);await rpc('join',pin,'same','lamp');}
  await as(1);await rpc('advance',room,0);
  await admin(`update quiz_private.rooms set starts_at=clock_timestamp()-interval '10 seconds',ends_at=clock_timestamp()+interval '10 seconds' where id='${room}'`);
  await as(10);await rpc('answer',room,1,0);await assert.rejects(report(),/forbidden/);
  await as(11);await rpc('answer',room,1,2);
  await as(1);await assert.rejects(report(),/forbidden/);
  await admin(`update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='${room}'`);
  await as(1);await rpc('advance',room,1)
  await admin(`update quiz_private.rooms set starts_at=clock_timestamp()-interval '10 seconds',ends_at=clock_timestamp()+interval '10 seconds' where id='${room}'`);
  await as(10);await rpc('answer',room,2,1)
  await admin(`update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='${room}'`)
  await as(1);await rpc('advance',room,2)
  const old=validateStudioReport(await report()),host=await rpc('host_room',room)
  assert.deepEqual(old.players.map(p=>p.score),host.roster.map(p=>p.score));
  assert.deepEqual(old.players.map(p=>p.name),['same','same']);assert.notEqual(old.players[0].id,old.players[1].id)
  assert.deepEqual([old.summary.correct,old.summary.wrong,old.summary.blank],[2,1,1]);
  assert.equal(old.summary.averageCorrectMs,null);assert.equal(old.summary.measuredCorrect,0)
  assert.equal(old.questions[0].correctChoice,question.correct);assert.deepEqual(old.questions[0].choices,[1,0,1,0])
  const detail=validateStudioReport(await report(old.players[0].id));assert.deepEqual(detail.detail.answers.map(a=>a.status),['correct','correct'])
  assert.equal(detail.detail.answers.reduce((n,a)=>n+a.points,0),old.players[0].score)
  assert.ok(JSON.stringify(detail).includes('"correctMs":null'));assert.ok(!JSON.stringify(detail).includes(id(10)));assert.ok(!JSON.stringify(detail).includes(id(1)));assert.ok(!JSON.stringify(detail).includes('"pin"'))
  await assert.rejects(report(id(99)),/forbidden/);await assert.rejects(report(null,100),/invalid_offset/);
  for(const k of [6,7,10,11]){await as(k);await assert.rejects(report(),/forbidden/)}
  // Timing column is optional. Historical measured milliseconds, if present, are real values.
  await admin(`alter table quiz_private.answers add column response_ms integer;update quiz_private.answers set response_ms=2500 where participant_id='${old.players[0].id}' and position=1`);
  await as(1);const known=validateStudioReport(await report(old.players[0].id))
  assert.equal(known.summary.averageCorrectMs,2500);assert.equal(known.summary.measuredCorrect,1);
  assert.deepEqual(known.detail.answers.map(x=>x.correctMs),[2500,null]);assert.equal(known.questions[1].averageCorrectMs,null)
  const L=k=>studioReportWords[k]?.[1]||k,h=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  for(const tab of ['summary','players','questions','detail'])assert.ok(studioReportView(known,{label:L,escapeHtml:h,tab,locale:'tr'}).includes('Synthetic report'))
  assert.throws(()=>validateStudioReport({...known,phase:'question'}));assert.throws(()=>validateStudioReport({...known,summary:{...known.summary,correct:5}}))
  await admin('drop function public.quiz_studio_report(uuid,integer,uuid)');await as(1);assert.deepEqual((await rpc('host_room',room)).roster,host.roster)
 }finally{await db.close()}
});
