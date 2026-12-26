// Windows, ephemeral local cluster only. No external connection settings.
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:net'
import {mkdtempSync,writeFileSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import pg from '../.test-output/db/node_modules/pg/lib/index.js'
import {base,pilot,rollback,timed,timedRollback} from './host-pilot.mjs'
import {enableHosts,fixture,roles,uid,question} from '../tests/host-fixture.mjs'
const dir=mkdtempSync(resolve('.test-output/db/run-')),data=dir+'/data'
const run=(cmd,...args)=>execFileSync(resolve('.test-output/db/node_modules/@embedded-postgres/windows-x64/native/bin/'+cmd+'.exe'),args,{windowsHide:true,stdio:'inherit'})
const password=randomBytes(24).toString('hex'),port=await new Promise((resolve,reject)=>{
 const probe=createServer()
 probe.once('error',reject)
 probe.listen(0,'127.0.0.1',()=>{
  const free=probe.address().port
  probe.close(err=>err?reject(err):resolve(free))
 })
})
writeFileSync(dir+'/pw',password+'\n')
try{run('initdb','-D',data,'-U','postgres','-A','scram-sha-256','--pwfile='+dir+'/pw','--locale=C','-E','UTF8')}finally{unlinkSync(dir+'/pw')}
run('pg_ctl','-D',data,'-l',dir+'/log','-o','-h 127.0.0.1 -p '+port+' -c wal_level=logical -c max_connections=100 -c shared_buffers=32MB','-w','start')
const speed=process.argv.includes('--timed')
const clients=[]
async function connect(n){
 const c=new pg.Client({host:'127.0.0.1',port,user:'postgres',password,database:'postgres',ssl:false,connectionTimeoutMillis:20000})
 await c.connect()
 clients.push(c)
 if(n)await c.query("set quiz.rival='on';set quiz.timed='on';"+uid(n,n>=10))
 return c
}
async function rpc(c,name,...args){
 return (await c.query('select quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as x',args)).rows[0].x
}
try{
 const db=await connect(), hostId=1
 await db.query(fixture+base+roles+pilot+enableHosts+(speed?timed:""))
 const host=await connect(hostId),second=await connect(hostId)
 const quiz=await rpc(host,'save',null,'Local',JSON.stringify([question,question,question]))
 const rehearse=speed && process.argv.includes('--rehearse')
 const players=rehearse
  ? await (await import('./timed-rehearsal.mjs')).rehearsal({db,connect,rpc,host,second,question})
  : []
 for(const n of rehearse?[]:[25,50,75]){
  while(players.length<n)players.push(...await Promise.all(Array.from({length:5},(_,i)=>connect(players.length+i+10))))
  const room=await rpc(host,...(speed?['open_timed',quiz,null,null]:['open',quiz])),pin=(await rpc(host,'host_room',room)).pin
  await Promise.all(players.map(async(c,i)=>{
   assert.equal(await rpc(c,'pin',pin),true)
   assert.equal(await rpc(c,'join',pin,'Player '+i,'book'),room)
  }))
  assert.equal((await rpc(host,'host_room',room)).roster.length,n)
  const advance=async pos=>{
   const a=await Promise.allSettled([host,second].map(c=>rpc(c,'advance',room,pos)))
   assert.equal(a.filter(x=>x.status==='fulfilled').length,1)
   assert.match(a.find(x=>x.status==='rejected').reason.message,/room_changed/)
  }
  await advance(0)
  await assert.rejects(rpc(players[0],'answer',room,1,0),/answer_closed/)
  await db.query("update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second' where id=$1",[room])
  const times=[],reads=[]
  for(let pos=1;pos<=3;pos++){
   await Promise.all(players.map(async(c,i)=>{
    const t=performance.now()
    assert.equal(await rpc(c,'answer',room,pos,i%2),i%2)
    times.push(performance.now()-t)
    assert.equal(await rpc(c,'answer',room,pos,1-i%2),i%2)
   }))
   if(speed){
    await db.query("update quiz_private.rooms set ends_at=clock_timestamp()-interval '1 millisecond' where id=$1",[room])
    const [report]=await Promise.all([rpc(host,'host_room',room),...players.map(async(c,i)=>{
     const start=performance.now()
     const state=await rpc(c,'student_room',room)
     reads.push(performance.now()-start)
     assert.equal(state.phase,'intermission')
     assert.equal(state.personal.streak,i%2===0?pos:0)
     assert.equal(state.personal.status,i%2===0?'correct':'wrong')
     assert.ok(!('roster' in state)&&!('results' in state))
     return state
    })])
    assert.equal(report.results.length,n)
    assert.equal(report.results.filter(r=>r.status==='correct').length,Math.ceil(n/2))
   }
   await db.query("update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id=$1",[room])
   await advance(pos)
  }
  const result=await rpc(host,'host_room',room)
  assert.equal(result.phase,'finished')
  assert.equal(result.roster.filter(x=>speed?x.score>=1350&&x.score<=3000:x.score===3&&x.rank===1).length,Math.ceil(n/2))
  const scores=result.roster.map(x=>x.score)
  for(const row of result.roster)assert.equal(row.rank,1+scores.filter(s=>s>row.score).length)
  assert.equal(result.roster.filter(x=>x.score===0).length,Math.floor(n/2))
  assert.equal((await rpc(players[1],'student_room',room)).nextGap,Math.min(...scores.filter(s=>s>0)))
  const top=await rpc(players[0],'student_room',room)
  assert.equal(top.nextGap,scores.filter(s=>s>top.score).at(-1)-top.score || null)
  if(speed)assert.equal(top.score,top.review.reduce((sum,item)=>sum+item.points,0))
  const saved=await db.query('select count(*)::int as n from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.room_id=$1',[room])
  assert.equal(saved.rows[0].n,n*3)
  await players[0].end()
  players[0]=await connect(10)
  assert.equal((await rpc(players[0],'student_room',room)).score,top.score)
  if(speed)console.log({reads:reads.length,readP95:Math.round(reads.sort((a,b)=>a-b)[Math.ceil(reads.length*.95)-1])})
  console.log({n,answers:n*3,p95ms:Math.round(times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1])})
 }
 // Hold the room row across expiry. Both clients must check the locked state.
 const r=await rpc(host,...(speed?['open_timed',quiz,null,null]:['open',quiz]))
 const pin=(await rpc(host,'host_room',r)).pin
 await rpc(players[0],'join',pin,'Race','book')
 await rpc(host,'advance',r,0)
 await db.query('begin')
 try {
  await db.query("update quiz_private.rooms set starts_at=clock_timestamp()-interval '65 seconds', ends_at=clock_timestamp()-interval '5 seconds' where id=$1",[r])
  const late=assert.rejects(rpc(players[0],'answer',r,1,0),/answer_closed/)
  const move=rpc(second,'advance',r,1)
  let waiting=0
  for(let i=0;i<100 && waiting<2;i++){
    await db.query('select pg_stat_clear_snapshot()')
    waiting=(await db.query("select count(*)::int as n from pg_stat_activity where pid in ($1,$2) and wait_event_type='Lock'",[players[0].processID,second.processID])).rows[0].n
    if(waiting<2)await new Promise(done=>setTimeout(done,10))
  }
  await db.query('commit')
  await Promise.all([late,move])
  assert.equal(waiting,2)
  assert.equal((await rpc(host,'host_room',r)).position,2)
  assert.equal((await db.query('select count(*)::int as n from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.room_id=$1',[r])).rows[0].n,0)
  console.log('Locked deadline race passed')
 } finally {await db.query('rollback')}
 if(speed)await db.query(timedRollback)
 await db.query(rollback)
}finally{
 await Promise.allSettled(clients.map(c=>c.end()))
 run('pg_ctl','-D',data,'-w','stop')
}
