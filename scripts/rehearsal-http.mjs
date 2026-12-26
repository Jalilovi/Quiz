// Loopback only. Fresh identities from GoTrue, direct PostgREST, private and CDC events.
import {RealtimeClient} from '@supabase/supabase-js'
import {createServer} from 'node:http'
import {connect} from 'node:net'
import {setTimeout as sleep} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {roomPollDelay,shouldPollRoom} from '../src/room-sync.js'
import {verify,sql} from './rehearsal-stack.mjs'
verify()
const diagnose=process.argv.includes('--diagnose')
const waitCDC=process.argv.includes('--wait-cdc')
const p1=process.argv.includes('--p1')
if(diagnose)assert.ok(p1,'diagnostics require fresh P1 isolation')
if(p1){
 assert.equal(sql("select to_regclass('quiz_private.rollout_v3') is null and to_regclass('quiz_private.host_pilot') is null and not exists(select 1 from quiz_private.rooms)"),'t')
 for(const name of ['20261226000100_competition_v3','20261226000200_exam','20261226000300_developer'])
   sql(readFileSync(new URL('./release-sql/'+name+'.sql',import.meta.url),'utf8'))
 sql("notify pgrst,'reload schema'")
 await new Promise(resolve=>setTimeout(resolve,1200))
}else assert.equal(sql("select to_regclass('quiz_private.host_pilot') is not null and to_regclass('realtime.messages') is not null"),'t')
const host='127.0.0.1', workers=[], errors=[]
const relay=createServer((_,res)=>res.writeHead(404).end())
relay.on('upgrade',(req,socket,head)=>{
 // Direct Realtime identifies its seeded tenant by hostname. No general forward proxy.
 if(!req.url.startsWith('/socket/websocket?'))return socket.destroy()
 const server=connect(56325,host)
 const close=()=>{socket.destroy();server.destroy()}
 server.on('error',close);socket.on('error',close);socket.on('close',close);server.on('close',close)
 server.write('GET '+req.url+' HTTP/1.1\r\nHost: realtime-dev.localhost\r\n'+
  Object.entries(req.headers).filter(([k])=>k!=='host').map(([k,v])=>k+': '+v).join('\r\n')+'\r\n\r\n')
 if(head.length)server.write(head)
 socket.pipe(server).pipe(socket)
})
await new Promise((resolve,reject)=>relay.once('error',reject).listen(0,host,resolve))
const socketUrl='ws://'+host+':'+relay.address().port+'/socket'
async function post(path,data,token){
 const res=await fetch('http://127.0.0.1:'+(token?'56321/rpc/quiz_':'56324/')+path,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
  headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)})
 const raw=await res.text()
 const body=raw?JSON.parse(raw):null
 if(!res.ok)throw Error(path+' '+res.status+' '+(body?.error_code||body?.code)+' '+(/^(forbidden|room_changed|answer_closed|question_active)$/.test(body?.message)?body.message:''))
 return body
}
async function signup(email=false){
 const data=await post('signup',email?{email:'v3-'+randomBytes(8).toString('hex')+'@example.com',password:randomBytes(18).toString('hex')}:{data:{}})
 assert.ok(data.access_token,'No synthetic auth session')
 assert.equal(data.user.is_anonymous,!email)
 const p={token:data.access_token,id:data.user.id}
 p.rpc=(name,args={})=>post(name,args,p.token)
 return p
}
const wait=async fn=>{for(let i=0;i<50;i++){if(fn())return true;await sleep(100)}return false}
async function subscribe(p,room,negative=false){
 const rt=new RealtimeClient(socketUrl,{params:{apikey:p.token},accessToken:async()=>p.token,timeout:8000})
 workers.push(rt)
 p.rt=rt
 await rt.setAuth(p.token)
 const observe=(ch,kind)=>new Promise(resolve=>{
  let settled=false
  const done=status=>{if(!settled){settled=true;clearTimeout(timer);resolve(status)}}
  const timer=setTimeout(()=>done('TIMEOUT'),9500)
  ch.subscribe((status,err)=>{
   if(status==='SUBSCRIBED')done(status)
   else if(status!=='CLOSED'){
    if(negative)console.log('nonmember reason',/unauthori|permission|not allowed|not have permission/i.test(err?.message||'')?'permission denied':'unclassified')
    if(!negative && errors.length<3)errors.push([kind,status,(err?.message||'').replace(/[a-zA-Z0-9_.-]{20,}/g,'...').slice(0,130)])
    done(status)
   }
  })
 })
 const record=(kind,row)=>{
  if(row?.room_id!==room||!Number.isInteger(Number(row.revision)))return errors.push('malformed')
  p[kind].push(Number(row.revision))
 }
 const priv=rt.channel('room:'+room,{config:{private:true}}).on('broadcast',{event:'UPDATE'},msg=>record('broadcast',msg.payload))
 const b=observe(priv,'private')
 if(negative)return await b
 const legacy=rt.channel('room-'+room,waitCDC?{config:{postgres_changes_options:{wait:true,timeout:5000}}}:undefined)
 if(diagnose && !p.ready)legacy.on('system',{},msg=>{
  if(msg.extension==='postgres_changes')p.system.push({at:performance.now(),ok:msg.status==='ok'})
 })
 const c=observe(legacy.on('postgres_changes',{event:'UPDATE',schema:'public',table:'quiz_room_feed',filter:'room_id=eq.'+room},msg=>record('changes',msg.new)),'changes')
 const joined=await Promise.all([b,c])
 if(diagnose && !p.ready)p.ready=performance.now()
 return joined
}
async function disconnect(p){
 if(!p.rt)return
 await p.rt.removeAllChannels()
 p.rt.disconnect()
}
const sample=a=>{a.sort((a,b)=>a-b);return [.5,.95,1].map(q=>Math.round(a[Math.ceil(q*a.length)-1]))}
// Keep both wire counters strict. The shadow readers receive neither notification.
// Model a refresh immediately before a phase transition, with a full fallback interval.
async function recover(players,room,final){
 const start=Date.now()
 const measurements=await Promise.all(players.map(async(p,i)=>{
   const phase=final?'intermission':'lobby',jitter=Math.floor(999*i/(players.length-1))
   const delay=roomPollDelay({host:false,phase,connected:true,hasQuestion:false,jitter})
   while(Date.now()-start<8000){
     await sleep(250)
     if(!shouldPollRoom({now:Date.now(),lastSync:start,delay,host:false,phase,jitter}))continue
     const state=await p.rpc('student_room',{room})
     if(final){
       assert.equal(state.phase,'finished');assert.equal(state.score,p.points)
     }else{
       assert.equal(state.phase,'question');assert.equal(state.position,1)
       assert.ok(state.question || state.choice!=null)
       assert.ok(!('personal' in state || 'score' in state))
     }
     return Date.now()-start
   }
   throw Error('fallback timeout')
 }))
 console.log(JSON.stringify({suppressed:final?'finish':'start',clients:measurements.length,convergenceMs:sample(measurements)}))
}
async function run(){
 const host=await signup(true),outsider=await signup()
 if(p1)assert.equal(sql("select not (google_hosts or timed or broadcast or rival or exam or developer) from quiz_private.rollout_v3"),'t')
 else sql("update quiz_private.host_pilot set enabled=false where singleton")
 assert.equal((await host.rpc('me')).canHost,false)
 await assert.rejects(host.rpc('teacher'),/forbidden/)
 if(p1){
  assert.match(host.id,/^[a-f0-9-]{36}$/)
  sql(`insert into auth.identities(user_id,provider_id,provider,identity_data)
    select id,id::text,'google',jsonb_build_object('sub',id::text,'email',email,'email_verified',true)
    from auth.users where id='${host.id}';
    update quiz_private.rollout_v3 set google_hosts=true,timed=true,rival=true,broadcast=true;`)
  assert.equal((await host.rpc('me')).canDevelop,false)
  await assert.rejects(host.rpc('management_v1',{section:'rooms',page_index:0}),/forbidden/)
 }else sql("update quiz_private.host_pilot set enabled=true where singleton")
 assert.equal((await host.rpc('me')).canHost,true)
 assert.equal((await outsider.rpc('me')).canHost,false)
 await assert.rejects(outsider.rpc('teacher'),/forbidden/)
 console.log('GoTrue verified and anonymous, gate off/on and guest denial OK')
 if(!p1 && sql("select count(*) from pg_trigger where tgname='v3_revision'")==='0')
  sql(readFileSync(new URL('./local-sql/rehearsal-broadcast.sql',import.meta.url),'utf8'))
 const players=[]
 for(const n of (process.argv.includes("--remaining")?[50,75]:[25,50,75])){
  const items=[5,6].map((seconds,i)=>({text:'Local '+i,seconds,options:['A','B','C','D'],correct:2}))
  const quiz_id=await host.rpc('save',{quiz_id:null,quiz_title:'Rehearsal '+n,items})
  const room=await host.rpc('open_timed',{quiz_id,lang:'az',room_title:null})
  const lobby=await host.rpc('host_room',{room})
  assert.equal(lobby.scoreVersion,3)
  await assert.rejects(outsider.rpc('student_room',{room}),/forbidden/)
  await assert.rejects(outsider.rpc('host_room',{room}),/forbidden/)
  const denial=await subscribe(outsider,room,true)
  await disconnect(outsider)
  console.log('nonmember private subscription',denial)
  assert.notEqual(denial,'SUBSCRIBED')
  while(players.length<n){
   const first=players.length
   players.push(...await Promise.all(Array.from({length:5},async(_,j)=>{
    const member=first+j>=70
    const p=await signup(member)
    if(member)await p.rpc('save_profile',{display_name:'Guest '+(first+j),icon:'book'})
    return p
   })))
  }
  const all=fn=>Promise.all(players.map(fn))
  await all(async(p,i)=>{
   p.broadcast=[];p.changes=[];p.points=0;p.system=[];p.ready=null
   assert.equal(await p.rpc('join',{room_pin:lobby.pin,display_name:'Guest '+i,icon:'book'}),room)
  })
  assert.equal((await host.rpc('host_room',{room})).roster.length,n)
  console.log('HTTP joined',n)
  const subscriptions=[],joinStart=performance.now()
  for(let i=0;i<n;i+=5)subscriptions.push(...await Promise.all(players.slice(i,i+5).map(p=>subscribe(p,room))))
  console.log('subscription results',JSON.stringify(Object.entries(Object.groupBy(subscriptions,a=>a.join('/'))).map(([k,v])=>[k,v.length])),errors.slice(0,2))
  if(diagnose)console.log(JSON.stringify({n,waitCDC,allSubscribedMs:Math.round(performance.now()-joinStart)}))
  await sleep(750)
  const advance=async expected=>{
   const go=()=>host.rpc('advance',{room,expected})
   const race=await Promise.allSettled([go(),go()])
   assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
   assert.match(race.find(x=>x.status==='rejected').reason.message,/room_changed/)
  }
  const start=performance.now()
  await advance(0)
  const convergence=diagnose?recover(players,room,false).then(()=>null,e=>e):null
  const latencies=[],reads=[]
  for(let pos=1;pos<=2;pos++){
   const active=await host.rpc('host_room',{room})
   assert.equal(active.position,pos)
   await sleep(Math.max(0,Date.parse(active.starts)-Date.parse(active.serverTime)+100))
   await all(async(p,i)=>{
    const start=performance.now(),selected=i%3===0?1:2
    const answer=choice=>p.rpc('answer',{room,question_position:pos,selected:choice})
    assert.equal(await answer(selected),selected)
    latencies.push(performance.now()-start)
    assert.equal(await answer(0),selected)
    const waiting=await p.rpc('student_room',{room})
    assert.equal(waiting.choice,selected)
    assert.ok(!['score','question','personal','results','nextGap'].some(k=>k in waiting))
   })
   assert.equal((await host.rpc('host_room',{room})).answeredCount,n)
   if(pos===1){
    const p=players[0]
    await disconnect(p)
    assert.equal((await p.rpc('student_room',{room})).choice,1)
    await subscribe(p,room)
   }
   const clock=await host.rpc('host_room',{room})
   await sleep(Math.max(0,Date.parse(clock.ends)-Date.parse(clock.serverTime)+60))
   if(diagnose && pos===1){
     const failed=await convergence
     if(failed)throw failed
     const groups=[]
     for(let i=0;i<n;i+=5){
       const group=players.slice(i,i+5)
       groups.push({firstIndex:i,joinedBeforeMs:Math.round(start-Math.max(...group.map(p=>p.ready))),
         firstSystemMs:group.map(p=>p.system.length?Math.round(p.system[0].at-start):null),
         systemBefore:group.filter(p=>p.system.some(s=>s.ok&&s.at<=start)).length,
         systemAfter:group.filter(p=>p.system.some(s=>s.ok&&s.at>start)).length,
         missing:group.flatMap((p,j)=>p.changes.includes(1)?[]:[i+j])})
     }
     console.log(JSON.stringify({n,firstRevision:groups}))
   }
   const pause=await host.rpc('host_room',{room})
   assert.equal(pause.phase,'intermission')
   await all(async(p,i)=>{
    const t=performance.now()
    const state=await p.rpc('student_room',{room})
    reads.push(performance.now()-t)
    assert.equal(state.personal.status,i%3===0?'wrong':'correct')
    assert.equal(state.personal.streak,i%3===0?0:pos)
    assert.equal(state.personal.points,pause.results.find(row=>row.name==='Guest '+i).points)
    p.points+=state.personal.points
    assert.equal(state.totalPoints,p.points)
   })
   await sleep(Math.max(0,Date.parse(pause.ends)-Date.now()+100))
   await advance(pos)
  }
  if(diagnose)await recover(players,room,true)
  const final=await host.rpc('host_room',{room})
  assert.equal(final.phase,'finished')
  await all(async(p,i)=>{
   const s=await p.rpc('student_room',{room})
   assert.equal(s.score,p.points)
   const row=final.roster.find(r=>r.name==='Guest '+i)
   assert.equal(row.score,s.score)
   assert.equal(s.place,row.rank)
  })
  await wait(()=>players.every(p=>p.broadcast.includes(3)&&p.changes.includes(3)))
  const delivery=key=>({perRevision:[1,2,3].map(v=>players.filter(p=>p[key].includes(v)).length),unique:players.reduce((s,p)=>s+new Set(p[key].filter(v=>v>=1&&v<=3)).size,0),raw:players.reduce((s,p)=>s+p[key].length,0)})
  const result={n,accepted:n*2,retries:n*2,finals:n,points:players.reduce((s,p)=>s+p.points,0),answerMs:sample(latencies),readMs:sample(reads),expected:n*3,broadcast:delivery('broadcast'),changes:delivery('changes'),errors:errors.length}
  console.log(JSON.stringify(result))
  await all(disconnect)
  if(result.changes.unique!==n*3||result.changes.raw!==n*3)process.exitCode=1
  if(denial!=='CHANNEL_ERROR'||result.broadcast.unique!==n*3||result.broadcast.raw!==n*3||errors.length){process.exitCode=1;break}
 }
}
try{await run()}catch(e){console.log('STOP',String(e.message).replace(/[A-Za-z0-9_.-]{30,}/g,'...').slice(0,180),e.stack?.split('\n').find(l=>l.includes('rehearsal-http.mjs'))?.split('/').at(-1));process.exitCode=1}
finally{for(const rt of workers)rt.disconnect();relay.close();setTimeout(()=>process.exit(process.exitCode||0),300).unref()}
