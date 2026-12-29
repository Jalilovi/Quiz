import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,id,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';
test('lobby scene is room-bound, 40 cap, own seat, 60s active, no question/answer leakage, reversible grants',async()=>{
 const db=new PGlite();
 const admin=s=>db.exec('reset role;'+s);
 const as=n=>admin(uid(n,n>=10));
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v;
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args);
 const def=()=>get("pg_get_functiondef('public.quiz_student_room(uuid)'::regprocedure)");
 const acl=async()=>(await db.query("select prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where oid='public.quiz_student_room(uuid)'::regprocedure")).rows;
 try {
 await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'));
 await admin(read('20261227000100_presence'));
 const previous=await def(),before=await acl();
 await admin(read('20261228000100_lobby_scene'));
 assert.deepEqual(await acl(),before);
 await as(6);const quiz=await rpc('save',null,'Lobby fixture',JSON.stringify([question]));
 await admin('update quiz_private.rollout_v3 set exam=true,timed=true');
 await as(6);const room=await rpc('open_exam',quiz,true);
 const pin=(await rpc('host_room',room)).pin;
 for(let n=10;n<85;n++){await as(n);await rpc('join',pin,'Duplicate','lamp')}
 await as(84);let state=await rpc('student_room',room);
 assert.equal(state.lobbyScene.total,75);assert.equal(state.lobbyScene.actors.length,40);assert.equal(state.lobbyScene.actors.filter(p=>p.self).length,1);
 assert.equal(state.lobbyScene.actors[0].self,true);
 for(const actor of state.lobbyScene.actors)assert.deepEqual(Object.keys(actor).sort(),['avatar','id','self']);
 assert.ok(!('question' in state));assert.ok(!('roster' in state));assert.ok(!('results' in state));
 await as(90);await assert.rejects(rpc('student_room',room),/forbidden/);
 await admin("update quiz_private.participants set seen_at=clock_timestamp()-interval '61 seconds' where user_id='"+id(10)+"'");
 await as(84);state=await rpc('exam_snapshot',room,false);assert.equal(state.lobbyScene.total,74);
 await as(10);state=await rpc('student_room',room);assert.equal(state.lobbyScene.total,75);
 await as(6);await rpc('advance',room,0);
 await as(84);state=await rpc('student_room',room);assert.equal(state.position,1);assert.equal(state.lobbyScene.total,75);assert.ok(!('question' in state));
 await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second',ends_at=clock_timestamp()+interval '59 seconds' where id='"+room+"'");
 await as(84);state=await rpc('student_room',room);assert.ok(state.question);assert.ok(!('lobbyScene' in state));assert.ok(!('correct' in state.question));
 await admin(previous+';');assert.deepEqual(await acl(),before);
 await as(84);assert.ok(!('lobbyScene' in await rpc('student_room',room)));
 } finally {await db.close()}
});
