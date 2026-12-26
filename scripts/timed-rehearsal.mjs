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
  let correct=0,wrong=0,late=0,expectedPoints=0
  const scoresByRound=[]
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
   const duration=JSON.parse(items)[pos-1].seconds*1000
   const elapsed=[0,10000,13500,0,15000,19800][pos-1]
   await db.query(`update quiz_private.rooms set starts_at=statement_timestamp()-$2*interval '1 millisecond',
    ends_at=statement_timestamp()+$3*interval '1 millisecond' where id=$1`,[room,elapsed,duration-elapsed])
   const awards=Array(n).fill(0)
   await all(async(c,i)=>{
    if(status(i)==='blank')return
    const op=()=>rpc(c,'answer',room,pos,choice(i))
    const ans=measure('answer',op)
    if(i===0)assert.equal(await rpc(twin,'answer',room,pos,choice(i)),choice(i))
    assert.equal(await ans,choice(i))
    assert.equal(await measure('retry',()=>rpc(c,'answer',room,pos,1-choice(i))),choice(i))
   })
   // SQL timestamps bracket the answer burst independently of each client's clock.
   const captured=await db.query(`select p.name,a.award,extract(epoch from statement_timestamp()-r.starts_at)*1000 as latest
    from quiz_private.rooms r join quiz_private.participants p on p.room_id=r.id
    join quiz_private.answers a on a.participant_id=p.id where r.id=$1 and a.position=$2`,[room,pos])
   const formula=t=>t<500?1000:Math.round(1000-550*t/duration)
   for(const row of captured.rows){
    const i=Number(row.name.slice(1))
    if(status(i)==='correct')assert.ok(row.award>=formula(Number(row.latest)) && row.award<=formula(elapsed))
    else assert.equal(row.award,0)
    awards[i]=row.award
   }
   scoresByRound.push(awards.reduce((a,b)=>a+b,0))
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
    if(streak[i])assert.ok(awards[i]>=450)
    totals[i]+=awards[i]
    expectedPoints+=awards[i]
   })
   const report=await rpc(host,'host_room',room)
   assert.equal(report.results.length,n)
   await all(async(c,i)=>{
    const s=await measure('read',()=>rpc(c,'student_room',room))
    const points=awards[i]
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
  assert.deepEqual(stored,{rows:correct+wrong,points:expectedPoints})
  assert.equal(await rev(room)-startRev,7)
  assert.equal(await rev(other),otherRev)
  assert.equal((await rpc(peer,'host_room',other)).roster.length,1)
  console.log(JSON.stringify({n,correct,wrong,late,early:1,duplicateRetries:correct+wrong+6,
   attempts:2*(correct+wrong)+late+7,stored,expectedPoints,scoresByRound,advances:7,stale:7,feedRevisions:7,
   ms:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,latency(v)]))}))
 }
 return players
}
