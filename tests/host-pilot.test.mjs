import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base,pilot,rollback} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,question} from './host-fixture.mjs'

test('isolated verified owner, feed, revocation and rollback',async()=>{
 const db=new PGlite()
 try {
  await db.exec(fixture+base+roles+pilot)
  async function as(n,guest=false){
   await db.exec('reset role; '+uid(n,guest))
  }
  async function call(name,...args){
   return (await db.query('select quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result
  }
  for(const [n,g] of [[2,false],[3,true],[3,false],[1,true],[5,false]]){
   await as(n,g)
   assert.equal((await call('me')).canHost,false)
   await assert.rejects(call('teacher'),/forbidden/)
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
  await as(4)
  assert.equal((await call('teacher')).quizzes.length,0)
  assert.equal((await db.query('select * from quiz_room_feed')).rows.length,0)
  for(const args of [['host_room',r],['open',q],['advance',r,0],['close',r],['save',q,'Other',JSON.stringify([question])]])
    await assert.rejects(call(...args),args[0]==='close'?/room_changed/:/forbidden/)
  await as(1)
  await call('advance',r,0)
  await call('close',r)
  await db.exec('reset role;'+rollback)
  await as(1)
  await assert.rejects(call('teacher'),/forbidden/)
  await as(6)
  await call('open_demo','Teacher','tr')
 } finally {await db.close()}
})


