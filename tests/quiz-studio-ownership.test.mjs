import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,id,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';

test('Studio reused production-equivalent RPCs isolate all quizzes, sessions and saves by owner',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const rpc=async(name,...args)=>(await db.query('select public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;
 try{
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer')+read('20261227000100_presence'));
  await admin('update quiz_private.rollout_v3 set google_hosts=true,timed=true');
  await as(1);assert.equal((await rpc('me')).canHost,true);
  const mine=await rpc('save',null,'Google owner',JSON.stringify([question]));
  const mineRoom=await rpc('open_timed',mine,null,'az');
  await as(6);assert.equal((await rpc('me')).canHost,true);
  const other=await rpc('save',null,'Teacher owner',JSON.stringify([{...question,correct:1}]));
  const otherRoom=await rpc('open_timed',other,null,'az');
  const otherList=await rpc('teacher');
  assert.deepEqual(otherList.quizzes.map(q=>q.id),[other]);
  assert.deepEqual(otherList.rooms.map(q=>q.id),[otherRoom]);
  assert.equal(otherList.quizzes[0].questions[0].correct,1);
  await assert.rejects(rpc('save',mine,'Foreign edit',JSON.stringify([question])),/forbidden/);
  await assert.rejects(rpc('open_timed',mine,null,'az'),/forbidden/);
  await assert.rejects(rpc('host_room',mineRoom),/forbidden/);
  await as(1);
  await rpc('close',mineRoom);
  const mineList=await rpc('teacher');
  assert.deepEqual(mineList.quizzes.map(q=>q.id),[mine]);
  assert.deepEqual(mineList.rooms.map(q=>q.id),[mineRoom]);
  assert.equal(mineList.rooms[0].phase,'closed');
  assert.equal(mineList.quizzes[0].title,'Google owner');
  assert.equal(mineList.quizzes[0].questions[0].correct,question.correct);
  await assert.rejects(rpc('save',other,'Foreign edit',JSON.stringify([question])),/forbidden/);
  await assert.rejects(rpc('host_room',otherRoom),/forbidden/);
  await as(7);const adminList=await rpc('teacher');assert.equal(adminList.quizzes.length,0);assert.equal(adminList.rooms.length,0);
  for(const n of [2,10]){
   await as(n);await assert.rejects(rpc('teacher'),/forbidden/);
   await assert.rejects(rpc('save',null,'Denied',JSON.stringify([question])),/forbidden/);
  }
 }finally{await db.close()}
});
