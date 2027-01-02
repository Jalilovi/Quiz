import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';

test('lobby-rollback.sql restores all five replaced RPCs, ACLs, removes lobby artifacts and preserves data',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v;
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args);
 const replaced=[
  'public.quiz_host_room(uuid)',
  'public.quiz_student_room(uuid)',
  'public.quiz_answer(uuid,integer,integer)',
  'public.quiz_save_avatar(text,text,text,jsonb)',
  'public.quiz_join_avatar(text,text,text,jsonb)',
 ];
 const aclOf=async sig=>(await db.query('select prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where oid=$1::regprocedure',[sig])).rows;
 try {
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'));
  await admin(read('20261227000100_presence'));
  const beforeAcl={};
  for(const sig of replaced)beforeAcl[sig]=await aclOf(sig);

  // Apply all 5 lobby migrations in required order
  for(const name of [
   '20261228000100_lobby_scene',
   '20261228000200_lobby_timing',
   '20261228000400_lobby_names_50',
   '20261228000500_lobby_customize',
   '20261228000600_lobby_reactions',
  ])await admin(read(name));
  await admin('update quiz_private.rollout_v3 set timed=true,lobby_reactions=true');

  // Exercise lobby + room + answer with response_ms
  await as(6);const quiz=await rpc('save',null,'Rollback check',JSON.stringify([question]));
  await as(6);const room=await rpc('open',quiz);
  const pin=(await rpc('host_room',room)).pin;
  await as(10);await rpc('join_lobby',pin,'PlayerTen','lamp',JSON.stringify({}),true);
  await as(10);await rpc('lobby_react',room,'wave',0);
  await as(10);assert.ok((await rpc('student_room',room)).lobbyScene);
  await as(6);await rpc('advance',room,0);
  await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second',ends_at=clock_timestamp()+interval '30 seconds' where id='"+room+"'");
  await as(10);await rpc('answer',room,1,question.correct);

  // Run rollback once, then a second time to verify idempotency
  await admin(read('lobby-rollback'));
  await admin(read('lobby-rollback'));

  // Replaced RPCs keep identical security/ACL metadata
  for(const sig of replaced)assert.deepEqual(await aclOf(sig),beforeAcl[sig],sig);

  // Lobby-only functions, trigger and columns are gone
  for(const fn of ['quiz_lobby_react','quiz_lobby_customize','quiz_join_lobby','clear_lobby_reactions_on_exit','lobby_nickname','closed_scoreboard_v1','host_scoreboard_v1']){
   const n=(await db.query('select count(*)::int as v from pg_proc where proname=$1',[fn])).rows[0].v;
   assert.equal(n,0,fn+' should be dropped');
  }
  assert.equal((await db.query("select count(*)::int as v from pg_trigger where tgname='clear_lobby_reactions_on_exit'")).rows[0].v,0);
  assert.equal((await db.query("select count(*)::int as v from information_schema.columns where table_schema='quiz_private' and table_name='participants' and column_name like 'lobby_%'")).rows[0].v,0);
  assert.equal((await db.query("select count(*)::int as v from information_schema.columns where table_schema='quiz_private' and table_name='rollout_v3' and column_name='lobby_reactions'")).rows[0].v,0);

  // Pre-lobby runtime behavior restored & existing data (including response_ms) preserved
  await as(10);const student=await rpc('student_room',room);
  assert.ok(!('lobbyScene' in student));
  await as(6);const host=await rpc('host_room',room);
  assert.ok(!('scoreboard' in host));
  await admin('select 1');
  assert.equal((await db.query("select count(*)::int as v from quiz_private.answers where response_ms is not null")).rows[0].v,1);
  assert.equal((await db.query("select count(*)::int as v from quiz_private.participants")).rows[0].v,1);
 } finally {await db.close()}
});
