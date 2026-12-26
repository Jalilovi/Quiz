// Called only by the disposable loopback cluster in competition-local.mjs.
import assert from 'node:assert/strict'
function latency(samples){
 const sorted=samples.sort((a,b)=>a-b)
 const at=q=>Math.round(sorted[Math.ceil(q*sorted.length)-1]*10)/10
 return {count:sorted.length,p50:at(.5),p95:at(.95),max:at(1)}
}
export async function rehearsal({db,connect,rpc,host,second,question}){
 const items=JSON.stringify([10,20,15,10,30,20].map((seconds,i)=>({...question,seconds,text:'Round '+(i+1)})))
 const peer=await connect(8), outsider=await connect(95), twin=await connect(10)
 const create=async c=>rpc(c,'save',null,'Rehearsal',items)
 const quiz=await create(host), peerQuiz=await create(peer)
 const open=(c,id)=>rpc(c,'open_timed',id,null,null)
 const other=await open(peer,peerQuiz)
 await rpc(outsider,'join',(await rpc(peer,'host_room',other)).pin,'Control','book')
 await rpc(peer,'advance',other,0)
 const rev=async id=>Number((await db.query('select revision from public.quiz_room_feed where room_id=$1',[id])).rows[0].revision)
 const otherRev=await rev(other)
 const players=[]
 for(const n of [25,50,75]){
  while(players.length<n)players.push(...await Promise.all(Array.from({length:5},(_,i)=>connect(players.length+i+10))))
  const room=await open(host,quiz),pin=(await rpc(host,'host_room',room)).pin
  const all=fn=>Promise.all(players.map(fn))
  const timings={join:[],answer:[],retry:[],read:[],final:[]}
  const measure=async(key,fn)=>{
   const t=performance.now()
   try{return await fn()}finally{timings[key].push(performance.now()-t)}
  }
  await all(async(c,i)=>assert.equal(await measure('join',()=>rpc(c,'join',pin,'P'+i,'book')),room))
  assert.equal(await rpc(twin,'join',pin,'Duplicate','book'),room)
  assert.equal((await rpc(host,'host_room',room)).roster.length,n)
  const startRev=await rev(room)
  const advance=async pos=>{
   const results=await Promise.allSettled([host,second].map(c=>rpc(c,'advance',room,pos)))
   assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
   assert.match(results.find(x=>x.status==='rejected').reason.message,/room_changed/)
  }
  await advance(0)
  for(const [c,op,r] of [[peer,'host_room',room],[players[0],'host_room',room],[outsider,'student_room',room],[players[0],'student_room',other],[outsider,'answer',room],[players[0],'answer',other],[peer,'question_results',room],[players[0],'question_results',room]]){
   await assert.rejects(rpc(c,op,r,...(op==='answer'?[1,0]:op==='question_results'?[1]:[])),/forbidden/)
  }
  await assert.rejects(rpc(players[0],'answer',room,1,0),/answer_closed/)
  const totals=Array(n).fill(0), streak=Array(n).fill(0)
  let correct=0,wrong=0,late=0
  const rank=i=>1+totals.filter(x=>x>totals[i]).length
  const check=(state,i)=>{
   assert.equal(state.place,rank(i))
   assert.equal(state.totalPoints,totals[i])
   const next=Math.min(...totals.filter(x=>x>totals[i]))
   assert.equal(state.nextGap,Number.isFinite(next)?next-totals[i]:null)
   assert.ok(!('roster' in state || 'results' in state))
  }
  for(let pos=1;pos<=6;pos++){
   const old=totals.map((_,i)=>rank(i))
   const status=i=>(i+pos)%10===0?'blank':(i+pos)%3===0?'wrong':'correct'
   const choice=i=>Number(status(i)==='wrong')
   const start=await rpc(host,'host_room',room)
   assert.equal(start.position,pos)
   assert.equal(Date.parse(start.ends)-Date.parse(start.starts),JSON.parse(items)[pos-1].seconds*1000)
   await db.query("update quiz_private.rooms set starts_at=clock_timestamp(),ends_at=clock_timestamp()+($2::int*interval '1 second') where id=$1",[room,JSON.parse(items)[pos-1].seconds])
   await all(async(c,i)=>{
    if(status(i)==='blank')return
    const op=()=>rpc(c,'answer',room,pos,choice(i))
    const ans=measure('answer',op)
    if(i===0)assert.equal(await rpc(twin,'answer',room,pos,choice(i)),choice(i))
    assert.equal(await ans,choice(i))
    assert.equal(await measure('retry',()=>rpc(c,'answer',room,pos,1-choice(i))),choice(i))
   })
   if(pos===3){await players[0].end();players[0]=await connect(10)}
   await all(async(c,i)=>{
    const s=await rpc(c,'student_room',room)
    assert.equal(s.phase,'question')
    assert.equal(s.choice,status(i)==='blank'?null:choice(i))
    for(const k of ['personal','score','place','nextGap','totalPoints','review','results','streak'])assert.ok(!(k in s))
    if(s.question)assert.ok(!('correct'in s.question || 'explanation'in s.question))
   })
   const live=await rpc(host,'host_room',room)
   assert.equal(live.answeredCount,players.filter((_,i)=>status(i)!=='blank').length)
   assert.ok(live.roster.every(p=>!('score'in p || 'answered'in p || 'currentChoice'in p)))
   await assert.rejects(rpc(host,'question_results',room,pos),/question_active/)
   await db.query("update quiz_private.rooms set ends_at=clock_timestamp()-interval '1 ms' where id=$1",[room])
   await assert.rejects(rpc(host,'advance',room,pos),/room_changed/)
   await all(async(c,i)=>{
    if(status(i)==='blank'){late++;await assert.rejects(rpc(c,'answer',room,pos,0),/answer_closed/)}
    else if(status(i)==='correct')correct++
    else wrong++
    streak[i]=status(i)==='correct'?streak[i]+1:0
    if(streak[i])totals[i]+=1000
   })
   const report=await rpc(host,'host_room',room)
   assert.equal(report.results.length,n)
   await all(async(c,i)=>{
    const s=await measure('read',()=>rpc(c,'student_room',room))
    const points=streak[i]?1000:0
    assert.deepEqual(s.personal,{status:status(i),points,streak:streak[i]})
    assert.deepEqual(report.results.find(p=>p.name==='P'+i),{name:'P'+i,status:status(i),points})
    check(s,i)
    if(pos>1)assert.equal(s.movement,old[i]-rank(i))
   })
   await db.query("update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id=$1",[room])
   await advance(pos)
  }
  const result=await rpc(host,'host_room',room)
  assert.equal(result.phase,'finished')
  await all(async(c,i)=>{
   const s=await measure('final',()=>rpc(c,'student_room',room))
   const row=result.roster.find(x=>x.name==='P'+i)
   check(s,i)
   assert.equal(row.rank,rank(i))
   assert.equal(row.score,totals[i])
   assert.equal(s.score,totals[i])
   assert.equal(s.review.reduce((sum,x)=>sum+x.points,0),s.score)
  })
  const stored=(await db.query('select count(*)::int as rows,sum(a.award)::int as points from quiz_private.answers a join quiz_private.participants p on p.id=a.participant_id where p.room_id=$1',[room])).rows[0]
  assert.deepEqual(stored,{rows:correct+wrong,points:1000*correct})
  assert.equal(await rev(room)-startRev,7)
  assert.equal(await rev(other),otherRev)
  assert.equal((await rpc(peer,'host_room',other)).roster.length,1)
  console.log(JSON.stringify({n,correct,wrong,late,early:1,duplicateRetries:correct+wrong+6,
   attempts:2*(correct+wrong)+late+7,stored,expectedPoints:correct*1000,advances:7,stale:7,feedRevisions:7,
   ms:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,latency(v)]))}))
 }
 return players
}
