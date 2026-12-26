import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base,pilot,rollback,targets} from '../scripts/host-pilot.mjs'
import {enableHosts,fixture,roles,uid,question} from './host-fixture.mjs'

test('isolated verified owner, feed, revocation and rollback',async()=>{
 const db=new PGlite()
 try {
  await db.exec(fixture+base+roles)
  const snapshot=async()=> (await db.query(`
    select proname, pg_get_functiondef(oid) as definition, proacl::text as acl,
      proowner::text as owner, prosecdef, proconfig::text as settings
    from pg_proc where pronamespace='public'::regnamespace and proname like 'quiz_%'
    order by proname, oid`)).rows
  const before=await snapshot()
  await db.exec(pilot)
  const after=await snapshot()
  assert.deepEqual(after.map(({definition,...rest})=>rest),before.map(({definition,...rest})=>rest))
  const changed=after.filter((entry,i)=>entry.definition!==before[i].definition)
  assert.deepEqual(changed.map(x=>x.proname).sort(),[...targets].sort())
  for(const f of changed){
   assert.match(f.definition,/auth[.]uid[(][)]/,f.proname)
   assert.ok(f.prosecdef)
   if(f.proname!=='quiz_student_room')assert.match(f.definition,/quiz_private[.]can_host[(][)]/)
  }
  async function as(n,guest=false){
   await db.exec('reset role; '+uid(n,guest))
  }
  async function call(name,...args){
   return (await db.query('select quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result
  }
  await db.exec("set quiz.uid=''; set role authenticated")
  assert.equal((await call('me')).canHost,false)
  await assert.rejects(call('teacher'),/forbidden/)
  await db.exec('reset role; set role anon')
  await assert.rejects(call('teacher'),/permission denied/)
  for(const [n,g] of [[1,false],[3,true]]){
   await as(n,g)
   assert.equal((await call('me')).canHost,false)
   await assert.rejects(call('teacher'),/forbidden/)
   await assert.rejects(db.exec(enableHosts),/permission denied/)
  }
  await as(6)
  assert.equal((await call('me')).canHost,true)
  await call('teacher')
  await as(7)
  assert.equal((await call('me')).canHost,true)
  await db.exec('reset role;'+enableHosts)
  await as(7)
  assert.equal((await call('me')).role,'admin')
  assert.equal((await call('me')).canHost,true)
  await call('admin')
  await as(6)
  await assert.rejects(call('admin'),/forbidden/)
  for(const [n,g] of [[7,true],[6,true],[2,false],[3,true],[3,false],[1,true],[5,false]]){
   await as(n,g)
   assert.equal((await call('me')).canHost,false)
   await assert.rejects(call('teacher'),/forbidden/)
   await assert.rejects(call('admin'),/forbidden/)
   await assert.rejects(call('bank_items',['demo-m1'],'tr',true),/forbidden/)
   await assert.rejects(call('save',null,'Quiz',JSON.stringify([question])),/forbidden/)
  }
  await as(1)
  const me=await call('me')
  assert.equal(me.role,null)
  assert.equal(me.canHost,true)
  await assert.rejects(call('admin'),/forbidden/)
  await assert.rejects(call('bank_items',['demo-m1'],'tr',true),/forbidden/)
  await assert.rejects(call('open_demo','Demo','az'),/forbidden/)
  const q=await call('save',null,'Quiz',JSON.stringify([{...question,source:{id:'demo-m1',language:'tr'}}]))
  assert.equal((await call('teacher')).quizzes[0].questions[0].source.kind,'original')
  const r=await call('open',q)
  assert.match((await call('host_room',r)).pin,/^\d{6}$/)
  assert.equal((await db.query('select * from quiz_room_feed')).rows.length,1)
  for(const n of [7,6,5,3]){
   await as(n,n===3)
   await assert.rejects(call('host_room',r),/forbidden/)
   await assert.rejects(call('student_room',r),/forbidden/)
   await assert.rejects(call('open',q),/forbidden/)
   assert.equal(await call('feed_allowed',r),false)
  }
  await as(4)
  assert.equal((await call('teacher')).quizzes.length,0)
  assert.equal((await db.query('select * from quiz_room_feed')).rows.length,0)
  for(const args of [['host_room',r],['open',q],['advance',r,0],['close',r],['save',q,'Other',JSON.stringify([question])]])
    await assert.rejects(call(...args),args[0]==='close'?/room_changed/:/forbidden/)
  await as(1)
  await db.exec('reset role; update quiz_private.host_pilot set enabled=false')
  await as(1)
  await assert.rejects(call('open',q),/forbidden/)
  await assert.rejects(call('host_room',r),/forbidden/)
  await as(7)
  assert.equal((await call('me')).canHost,true)
  await db.exec('reset role;'+enableHosts)
  await as(1)
  assert.equal((await call('teacher')).quizzes[0].id,q)
  await call('advance',r,0)
  await call('close',r)
  await db.exec('reset role;'+rollback)
  assert.deepEqual(await snapshot(),before)
  assert.equal((await db.query("select to_regprocedure('quiz_private.can_host()') is null as removed")).rows[0].removed,true)
  await as(1)
  await assert.rejects(call('teacher'),/forbidden/)
  await as(6)
  await call('open_demo','Teacher','tr')
 } finally {await db.close()}
})
