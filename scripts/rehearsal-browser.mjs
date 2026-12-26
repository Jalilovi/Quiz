import {createServer,request} from 'node:http'
import {connect} from 'node:net'
import {createHmac,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from '@playwright/test'
import {RealtimeClient} from '@supabase/supabase-js'
import {verify,sql,project} from './rehearsal-stack.mjs'
verify()
const host='127.0.0.1',port=43897,base=`http://${host}:${port}`,key='sb_publishable_quizoo_disposable',dist=resolve('.test-output/browser-real-dist')
assert.ok(process.env.QUIZ_CHROMIUM,'Use cached Chromium only')
const state=JSON.parse(readFileSync('.test-output/v3-disposable.json'))
assert.equal(state.project,project)
const credential=spawnSync('docker',['--context','desktop-linux','exec',state.auth,'printenv','GOTRUE_JWT_SECRET'],{encoding:'utf8',windowsHide:true})
assert.equal(credential.status,0)
const secret=credential.stdout.trim();assert.match(secret,/^[0-9a-f]{80}$/)
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
const unsigned=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'anon',iss:'supabase',exp:Math.floor(Date.now()/1000)+900})
const anon=unsigned+'.'+createHmac('sha256',secret).update(unsigned).digest('base64url')
const connections=new Set(), upstreams=new Set(), types={'.html':'text/html','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}
let blocked=false, upgrades=0, rpcReads=0, browserAnswers=0
const gateway=createServer(async(req,res)=>{
 const url=new URL(req.url,base),path=url.pathname
 if(req.headers.host!==`${host}:${port}` || url.origin!==base)return res.writeHead(403).end()
 if(path.startsWith('/Quiz/')){
  const file=resolve(dist,path.slice(6)||'index.html');if(!file.startsWith(dist+sep))return res.writeHead(404).end()
  try{res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(await readFile(file))}catch{res.writeHead(404).end()}return
 }
 const api=path.match(/^\/(auth\/v1|rest\/v1)(\/[^\\]*)$/)
 if(!api||req.headers.apikey!==key)return res.writeHead(404).end()
 const [,kind,tail]=api
 if(kind==='auth/v1'&&!['/signup','/token','/user','/logout'].includes(tail))return res.writeHead(404).end()
 if(kind==='rest/v1'&&!/^\/rpc\/quiz_[a-z_]+$/.test(tail))return res.writeHead(404).end()
 if(tail==='/rpc/quiz_student_room')rpcReads++
 if(tail==='/rpc/quiz_answer')browserAnswers++
 const target=kind==='auth/v1'?56324:56321
 const headers={...req.headers,host:`${host}:${target}`,apikey:anon}
 if(headers.authorization===`Bearer ${key}`)headers.authorization=`Bearer ${anon}`
 const forward=request({hostname:host,port:target,path:tail+url.search,method:req.method,headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)})
 forward.on('error',()=>res.writeHead(502).end());req.pipe(forward)
})
gateway.on('upgrade',(req,socket,head)=>{
 const url=new URL(req.url,base)
 if(blocked||req.headers.host!==`${host}:${port}`||url.pathname!=='/realtime/v1/websocket'||url.searchParams.get('apikey')!==key)return socket.destroy()
 url.searchParams.set('apikey',anon)
 const upstream=connect(56325,host);connections.add(socket);upstreams.add(upstream);upgrades++
 const close=()=>{socket.destroy();upstream.destroy();connections.delete(socket);upstreams.delete(upstream)}
 socket.on('error',close).on('close',close);upstream.on('error',close).on('close',close)
 upstream.write('GET /socket/websocket'+url.search+' HTTP/1.1\r\nHost: realtime-dev.localhost\r\n'+Object.entries(req.headers).filter(([k])=>k!=='host').map(([k,v])=>k+': '+v).join('\r\n')+'\r\n\r\n')
 if(head.length)upstream.write(head);socket.pipe(upstream).pipe(socket)
})
const post=async(path,data,token)=>{
 const url=`http://${host}:${token?'56321/rpc/quiz_':'56324/'}${path}`
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(5000)})
 const raw=await r.text(),body=raw?JSON.parse(raw):null;if(!r.ok)throw Error(path+' '+r.status+' '+body.code+' '+body.message);return body
}
const signup=async(email=false)=>post('signup',email?{email:'browser-'+randomBytes(6).toString('hex')+'@example.com',password:randomBytes(18).toString('hex')}:{data:{}})
async function until(fn,label,ms=12000){const end=Date.now()+ms;do{if(await fn())return;await sleep(100)}while(Date.now()<end);throw Error('timeout '+label)}
await new Promise((ok,bad)=>gateway.once('error',bad).listen(port,host,ok))
let browser,outsiderRt,renamed=false
try{
 if(process.argv.includes('--probe')){
   const {probe}=await import('./rehearsal-fallback.mjs')
   await probe({signup,post})
 }else if(process.argv.includes('--p1')){
   const {proveP1}=await import('./rehearsal-p1.mjs')
   browser=await chromium.launch({executablePath:process.env.QUIZ_CHROMIUM,headless:true,args:['--proxy-server=http://127.0.0.1:1',`--proxy-bypass-list=<-loopback>;${host}:${port}`]})
   await proveP1({browser,signup,post,base})
 }else{
 const release=process.argv.includes('--release')
 if(!release && sql("select count(*) from pg_trigger where tgname='v3_revision'")==='0')sql(readFileSync(new URL('./local-sql/rehearsal-broadcast.sql',import.meta.url),'utf8'))
 if(!release)sql('update quiz_private.host_pilot set enabled=true where singleton')
 const owner=await signup(true), outsider=await signup();const h=(name,args)=>post(name,args,owner.access_token)
 if(release){
  assert.match(owner.user.id,/^[a-f0-9-]{36}$/)
  assert.equal(sql("select not (google_hosts or timed or rival or broadcast) from quiz_private.rollout_v3"),'t')
  assert.equal((await h('me',{})).canHost,false)
  sql('update quiz_private.rollout_v3 set google_hosts=true,timed=true,rival=true,broadcast=true')
  assert.equal((await h('me',{})).canHost,false)
  // Synthetic provider record in the label-checked disposable cluster only. No OAuth call.
  sql(`insert into auth.identities(user_id,provider_id,provider,identity_data)
    select id,id::text,'google',jsonb_build_object('sub',id::text,'email',email,'email_verified',true)
    from auth.users where id='${owner.user.id}'`)
  assert.equal((await h('me',{})).canHost,true)
  console.log('Release gates default off; email-only denied; synthetic Google identity allowed')
 }
 const quiz_id=await h('save',{quiz_id:null,quiz_title:'Browser synthetic',items:[{text:'2 + 2?',seconds:12,options:['1','2','4','5'],correct:2},{text:'3 + 3?',seconds:12,options:['1','2','6','5'],correct:2}]})
 const room=await h('open_timed',{quiz_id,room_title:null,lang:'az'}),lobby=await h('host_room',{room})
 await assert.rejects(post('student_room',{room},outsider.access_token),/forbidden/)
 // Direct outsider private join uses validated short-lived synthetic auth token.
 outsiderRt=new RealtimeClient(`ws://${host}:${port}/realtime/v1`,{params:{apikey:key},accessToken:async()=>outsider.access_token,timeout:14000})
 await outsiderRt.setAuth(outsider.access_token)
 const denied=await new Promise(ok=>outsiderRt.channel('room:'+room,{config:{private:true}}).on('broadcast',{event:'UPDATE'},()=>{}).subscribe((s,e)=>{if(s==='CHANNEL_ERROR'||s==='SUBSCRIBED'||s==='TIMED_OUT')ok({s,permission:/unauthori|permission|not allowed/i.test(e?.message||'')})}))
 assert.equal(denied.s,'CHANNEL_ERROR');assert.ok(denied.permission);outsiderRt.disconnect();console.log('Real outsider RPC + private channel denied')
 browser=await chromium.launch({executablePath:process.env.QUIZ_CHROMIUM,headless:true,args:['--proxy-server=http://127.0.0.1:1',`--proxy-bypass-list=<-loopback>;${host}:${port}`]})
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],events=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('websocket',ws=>{ws.on('framereceived',f=>{try{const raw=f.payload;if(typeof raw==='string')events.push(JSON.parse(raw));else if(Buffer.isBuffer(raw)&&raw[0]===4&&raw[4]===1){const topic=raw.subarray(5,5+raw[1]).toString();const event=raw.subarray(5+raw[1],5+raw[1]+raw[2]).toString();const payload=JSON.parse(raw.subarray(5+raw[1]+raw[2]+raw[3]).toString());events.push({topic,event:'broadcast',payload:{event,payload}})}}catch{}})})
 await page.goto(base+'/Quiz/#/');await page.locator('#room-pin').fill(String(lobby.pin));await page.locator('[data-form=pin] button').click()
 await page.locator('[data-form=guest] input[name=name]').fill('Synthetic Browser');await page.locator('[data-form=guest] button[type=submit]').click()
 await until(()=>page.url().endsWith(room),'browser UI joined');await until(async()=>{const s=await h('host_room',{room});return s.roster.length===1},'server roster')
 await until(()=>events.some(e=>{const [topic,event,payload]=Array.isArray(e)?e.slice(2):[e.topic,e.event,e.payload];return topic==='realtime:room:'+room&&event==='phx_reply'&&payload?.status==='ok'}),'browser actual subscription reply')
 console.log('Real anonymous auth, UI PIN/join, actual private WebSocket channel')
 await h('advance',{room,expected:0})
 await until(()=>events.some(e=>{const [t,v,p]=Array.isArray(e)?e.slice(2):[e.topic,e.event,e.payload];return t==='realtime:room:'+room&&v==='broadcast'&&p?.payload?.room_id===room&&Number(p.payload.revision)>=1&&Object.keys(p.payload).every(k=>['id','room_id','revision'].includes(k))&&(!p.payload.id||/^[0-9a-f-]{36}$/.test(p.payload.id))}),'actual broadcast revision frame');console.log('Real private binary Broadcast revision, only room/revision plus generated message ID')
 await page.locator('[data-action=answer][data-id="2"]').waitFor({timeout:15000})
 await page.locator('[data-action=answer][data-id="2"]').click();await page.locator('.scene-waiting .answer-receipt').waitFor()
 assert.equal(browserAnswers,1);assert.equal((await h('host_room',{room})).answeredCount,1)
 const active=await h('host_room',{room});await sleep(Math.max(0,Date.parse(active.ends)-Date.parse(active.serverTime)+100))
 await page.locator('.earned').waitFor({timeout:10000});const pause=await h('host_room',{room});assert.equal(pause.phase,'intermission');const points1=pause.results[0].points;assert.ok(points1>=450&&points1<=1000)
 console.log('Real answer accepted once, first result',points1)
 // Drop actual browser transport and hold it down to omit next notification.
 blocked=true;const oldUpgrades=upgrades;for(const sock of connections)sock.destroy()
 await sleep(Math.max(0,Date.parse(pause.ends)-Date.parse(pause.serverTime)+100))
 // Rename the exact disposable notification function to force a real SQL failure.
 const signature=sql("select pg_get_function_identity_arguments(oid) from pg_proc where pronamespace='realtime'::regnamespace and proname='send'")
 assert.match(signature,/^payload jsonb, event text, topic text, private boolean$/)
 sql('alter function realtime.send(jsonb,text,text,boolean) rename to v3_rehearsal_disabled_send');renamed=true
 await h('advance',{room,expected:1})
 assert.equal((await h('host_room',{room})).position,2)
 sql('alter function realtime.v3_rehearsal_disabled_send(jsonb,text,text,boolean) rename to send');renamed=false
 await page.locator('[data-action=answer][data-id="2"]').waitFor({timeout:12000});assert.equal(upgrades,oldUpgrades)
 console.log('Real SQL notification error isolated; advance persists and UI polls with socket down')
 const oldReplies=events.filter(e=>{const [t,v,p]=Array.isArray(e)?e.slice(2):[e.topic,e.event,e.payload];return t==='realtime:room:'+room&&v==='phx_reply'&&p?.status==='ok'}).length
 blocked=false;await until(()=>upgrades>oldUpgrades,'actual socket reconnect')
 await until(()=>events.filter(e=>{const [t,v,p]=Array.isArray(e)?e.slice(2):[e.topic,e.event,e.payload];return t==='realtime:room:'+room&&v==='phx_reply'&&p?.status==='ok'}).length>oldReplies,'private channel rejoined')
 await page.locator('[data-action=answer][data-id="2"]').click();await page.locator('.scene-waiting .answer-receipt').waitFor();assert.equal(browserAnswers,2)
 const second=await h('host_room',{room});await sleep(Math.max(0,Date.parse(second.ends)-Date.parse(second.serverTime)+100));await page.locator('.earned').waitFor()
 const last=await h('host_room',{room});assert.equal(last.phase,'intermission');const points2=last.results[0].points
 await sleep(Math.max(0,Date.parse(last.ends)-Date.parse(last.serverTime)+100));await h('advance',{room,expected:2})
 await page.locator('.result-summary .score').waitFor({timeout:10000});const final=await h('host_room',{room});assert.equal(final.roster[0].score,points1+points2);await until(async()=> (await page.locator('.result-summary .score').innerText()).includes(String(points1+points2)),'settled final score display');assert.deepEqual(errors,[])
 console.log(JSON.stringify({browserAnswers,rpcReads,upgrades,points1,points2,total:points1+points2,appErrors:errors.length}))
 }
}finally{
 if(renamed)sql('alter function realtime.v3_rehearsal_disabled_send(jsonb,text,text,boolean) rename to send')
 outsiderRt?.disconnect();await browser?.close();for(const sock of connections)sock.destroy();for(const s of upstreams)s.destroy();gateway.close();setTimeout(()=>process.exit(process.exitCode||0),200).unref()
}
