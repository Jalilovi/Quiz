import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {base,pilot,timed} from '../scripts/host-pilot.mjs'
import {fixture} from './host-fixture.mjs'
import {timedGame} from './timed-fixture.mjs'
test('1000-point server formula boundaries and duration',async()=>{
 const db=new PGlite()
 try{
  await db.exec(fixture+base+pilot+timed)
  const prior=await db.query("select quiz_private.timed_award_v1(true,now(),now()+interval '20 seconds',now()+interval '10 seconds') as score")
  assert.equal(prior.rows[0].score,750)
  for(const [ms,duration,right,expected] of [[-1,10,true,0],[0,10,true,1000],[499,10,true,1000],[500,10,true,973],[500,20,true,986],[5000,10,true,725],[10000,20,true,725],[19800,20,true,456],[9999,10,true,450],[19999,20,true,450],[20000,20,true,0],[10000,10,true,0],[10001,10,true,0],[2,10,false,0]]){
   const r=await db.query("select quiz_private.timed_award($1,now(),now()+$2*interval '1 second',now()+$3*interval '1 millisecond') as score",[right,duration,ms])
   assert.equal(r.rows[0].score,expected)
  }
 }finally{await db.close()}
})
test('timed locked rooms, closed-only private responses, owner report, standings and rollback',async()=>{
 const {turns,podium,final}=await timedGame()
 for(const [i,t] of turns.entries()){
  for(const payload of [t.active,t.waiting,t.host].filter(Boolean))
   assert.doesNotMatch(JSON.stringify(payload),/"(correct|streak|points|score|nextGap|place|movement|personal|results)"/)
  assert.deepEqual(t.personal.personal,t.resumed.personal)
  assert.equal(t.personal.place,t.resumed.place)
  assert.equal(t.personal.personal.streak,[1,2,0,0][i])
  assert.equal(t.personal.personal.status,['correct','correct','wrong','blank'][i])
  assert.equal(t.personal.personal.points,[1000,1000,0,0][i])
  assert.equal(t.personal.place,[1,1,1,2][i])
  assert.equal(t.personal.movement,[null,0,0,-1][i])
  assert.equal(t.personal.nextGap,[null,null,null,1000][i])
  assert.equal(t.last.personal.streak,0)
  assert.equal(t.last.place,3)
  assert.equal(t.other.movement,[null,-1,1,0][i])
  assert.doesNotMatch(JSON.stringify(t.personal),/Aylin|Bora|Tuna|roster|question"|choice"/)
  for(const row of t.closed.results)assert.deepEqual(Object.keys(row).sort(),['name','points','status'])
  assert.equal(t.closed.results[0].points,t.personal.personal.points)
  assert.equal(t.closed.results[0].status,t.personal.personal.status)
 }
 assert.deepEqual(podium.roster.map(p=>p.score),[3000,2000,0])
 assert.deepEqual(podium.roster.map(p=>p.rank),[1,2,3])
 assert.equal(final.score,2000)
 assert.equal(final.nextGap,1000)
 assert.deepEqual(final.review.map(x=>x.points),[1000,1000,0,0])
})
