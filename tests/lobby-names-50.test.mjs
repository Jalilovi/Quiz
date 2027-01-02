import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,id,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';
test('50 render cap, only explicitly disclosed room labels, no auth/profile/score leakage',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v;
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args);
 const acl=async()=>(await db.query("select prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where oid='public.quiz_student_room(uuid)'::regprocedure")).rows;
 try{
   await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'));
   await admin(read('20261227000100_presence'));await admin(read('20261228000100_lobby_scene'));
   const before=await acl();await admin(read('20261228000400_lobby_names_50'));assert.deepEqual(await acl(),before);
   await as(6);const quiz=await rpc('save',null,'Lobby name fixture',JSON.stringify([question]));
   await admin('update quiz_private.rollout_v3 set timed=true');
   await as(6);const room=await rpc('open_timed',quiz,'Room','az');const pin=(await rpc('host_room',room)).pin;
   await as(10);await rpc('join',pin,'Old hidden label','lamp');
   await as(11);await assert.rejects(rpc('join_lobby',pin,'Unshared','pen',null,false),/forbidden/);
   await rpc('join_lobby',pin,'Shown <name>','pen',null,true);
   let state=await rpc('student_room',room);
   assert.equal(state.lobbyScene.total,2);
   assert.equal(state.lobbyScene.actors[0].name,'Shown <name>');
   assert.ok(!('name' in state.lobbyScene.actors[1]));
   for(const a of state.lobbyScene.actors){
     assert.ok(Object.keys(a).every(k=>['id','self','avatar','name'].includes(k)));
     assert.ok(!('user_id' in a));assert.ok(!('email' in a));assert.ok(!('score' in a));
   }
   await as(1);await rpc('save_profile','Private Profile Label','pen');
   await assert.rejects(rpc('join_lobby',pin,null,null,null,true),/invalid_nickname/);
   await rpc('join_lobby',pin,'Room only nickname',null,null,true);
   state=await rpc('student_room',room);assert.equal(state.lobbyScene.actors[0].name,'Room only nickname');
   assert.ok(!JSON.stringify(state.lobbyScene).includes('Private Profile Label'));
   for(let n=12;n<84;n++){await as(n);await rpc('join_lobby',pin,'Player '+n,'lamp',null,true)}
   await as(83);state=await rpc('student_room',room);
   assert.equal(state.lobbyScene.total,75);assert.equal(state.lobbyScene.actors.length,50);
   assert.equal(state.lobbyScene.actors[0].self,true);assert.equal(state.lobbyScene.actors[0].name,'Player 83');
   await as(90);await assert.rejects(rpc('student_room',room),/forbidden/);
 }finally{await db.close()}
});

