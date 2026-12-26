import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'

test('two verified slots, minimal management, audited confirmation, revocation and no self-promotion',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n===3))
 const rpc=async(name,...args)=>(await db.query('select public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as v',args)).rows[0].v
 const list=(section='rooms',page=0)=>rpc('management_v1',section,page)
 const assignment=(n,slot)=>`insert into quiz_private.developer_admins(user_id,slot,active) values('${id(n)}',${slot},true);`
 const close=(room,confirmation='close_lobby:'+room)=>rpc('management_close_v1',room,confirmation)
 try{
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'))
  await as(6);const quiz=await rpc('save',null,'Confidential',JSON.stringify([question]))
  const rooms=[]
  for(let i=0;i<10;i++)rooms.push(await rpc('open',quiz))
  await rpc('advance',rooms[0],0)
  await admin(`insert into auth.identities select id,'google',jsonb_build_object('email',email,'email_verified',true)
    from auth.users where id in ('${id(2)}','${id(4)}','${id(8)}');`+assignment(1,1)+assignment(4,2))
  await as(1);assert.equal((await rpc('me')).canDevelop,false)
  await assert.rejects(list(),/forbidden/)
  await admin('update quiz_private.rollout_v3 set developer=true')
  await assert.rejects(db.exec(assignment(8,2)),/duplicate key/)
  for(const n of [1,4]){
    await as(n);const me=await rpc('me')
    assert.equal(me.canDevelop,true);assert.equal(me.canAdmin,true);assert.equal(me.canHost,false)
    assert.equal(me.role,null);await assert.rejects(rpc('admin'),/forbidden/)
    const first=await list();assert.equal(first.items.length,8);assert.equal(first.active,10)
    assert.equal((await list('rooms',1)).items.length,2)
    assert.equal((await list('quizzes')).quizzes,1)
    assert.doesNotMatch(JSON.stringify([first,await list('quizzes')]),/Confidential|teacher_id|pin|email|answer|questions|token|user_id/i)
    await assert.rejects(list('rooms',-1),/invalid_page/)
    await assert.rejects(db.exec('select * from quiz_private.developer_audit'),/permission denied/)
    await assert.rejects(db.exec(assignment(8,1)),/permission denied/)
  }
  await assert.rejects(close(rooms[0]),/room_changed/)
  await assert.rejects(close(rooms[1],'yes'),/confirmation_required/)
  assert.equal(await close(rooms[1]),true)
  await assert.rejects(close(rooms[1]),/room_changed/)
  for(const n of [3,6,7,8]){
    await as(n);await db.exec(`set request.jwt.claims='{"user_metadata":{"role":"admin","canDevelop":true}}'`)
    assert.equal((await rpc('me')).canDevelop,false)
    await assert.rejects(list(),/forbidden/);await assert.rejects(close(rooms[2]),/forbidden/)
  }
  await as(7);assert.equal((await rpc('me')).canAdmin,true)
  await admin("set role anon;");await assert.rejects(list(),/permission denied/)
  // Same session claims and UID. No sign-out or token refresh.
  await as(4);await db.exec(`reset role;update quiz_private.developer_admins set active=false where user_id='${id(4)}';set role authenticated;`)
  await assert.rejects(list(),/forbidden/);await assert.rejects(close(rooms[3]),/forbidden/)
  await admin(assignment(2,2));await as(2);await assert.rejects(list(),/forbidden/)
  await admin(`update quiz_private.developer_admins set active=false where user_id='${id(2)}';`+assignment(3,2))
  await as(3);await assert.rejects(list(),/forbidden/)
  await admin(read('disable-p1')+read('disable-p1'))
  await as(1);await assert.rejects(list(),/forbidden/)
  await admin(`update quiz_private.rollout_v3 set developer=true;update auth.identities set identity_data=identity_data-'email_verified' where user_id='${id(1)}'`)
  await as(1);await assert.rejects(list(),/forbidden/)
  await as(6);assert.equal((await rpc('host_room',rooms[0])).phase,'question')
  assert.equal((await rpc('host_room',rooms[1])).phase,'closed')
  await admin('')
  assert.equal((await db.query("select count(*)::int as n from quiz_private.developer_audit where action='close_lobby'")).rows[0].n,1)
 }finally{await db.close()}
})
