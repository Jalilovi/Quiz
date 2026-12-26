// Called only by the verified disposable gateway. No configurable hosts or account identifiers.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {sql,verify} from './rehearsal-stack.mjs'

export async function proveP1({browser,signup,post,base}){
 verify()
 assert.equal(base,'http://127.0.0.1:43897')
 assert.equal(sql("select to_regclass('quiz_private.rollout_v3') is null and to_regclass('quiz_private.host_pilot') is null and not exists(select 1 from quiz_private.rooms)"),'t')
 const apply=file=>sql(readFileSync(new URL('./release-sql/'+file+'.sql',import.meta.url),'utf8'))
 const create=async(email=true)=>{
   const auth=await signup(email)
   assert.match(auth.user.id,/^[a-f0-9-]{36}$/)
   assert.equal(auth.user.is_anonymous,!email)
   const rpc=(name,args={})=>post(name,args,auth.access_token)
   return {id:auth.user.id,rpc,auth}
 }
 const teacher=await create(),host=await create(),other=await create(),third=await create(),guest=await create(false)
 sql(`insert into quiz_private.roles(user_id,role) values ('${teacher.id}','teacher')`)
 const save=(owner,seconds)=>owner.rpc('save',{quiz_id:null,quiz_title:'Synthetic',items:[
   {text:'2 + 2?',seconds,options:['1','2','4','5'],correct:2}]})
 const oldQuiz=await save(teacher,60)
 const old=await teacher.rpc('open',{quiz_id:oldQuiz})
 const pin=(await teacher.rpc('host_room',{room:old})).pin
 await guest.rpc('join',{room_pin:pin,display_name:'Legacy',icon:'book'})
 await teacher.rpc('advance',{room:old,expected:0})
 await sleep(3150)
 const oldAnswer={room:old,question_position:1,selected:2}
 assert.equal(await guest.rpc('answer',oldAnswer),2)
 const preserved=async()=>{
   const s=await guest.rpc('student_room',{room:old})
   assert.equal(s.choice,2);assert.equal(s.scoreVersion,1)
   assert.equal(await guest.rpc('answer',{...oldAnswer,selected:0}),2)
   assert.equal((await teacher.rpc('host_room',{room:old})).phase,'question')
 }
 for(const file of ['20261226000100_competition_v3','20261226000200_exam','20261226000300_developer'])apply(file)
 for(let i=0;i<30 && (await host.rpc('me')).canDevelop===undefined;i++)await sleep(150)
 await preserved()
 assert.equal(sql('select not (google_hosts or timed or rival or broadcast or exam or developer) from quiz_private.rollout_v3'),'t')
 const list=member=>member.rpc('management_v1',{section:'rooms',page_index:0})
 const open=(member,quiz_id)=>member.rpc('open_exam',{quiz_id,timed_mode:true})
 await assert.rejects(open(teacher,oldQuiz),/forbidden/)
 await assert.rejects(list(host),/forbidden/)
 sql(`insert into quiz_private.developer_admins(user_id,slot,active) values
   ('${host.id}',1,true),('${other.id}',2,true);
   update quiz_private.rollout_v3 set developer=true;`)
 await assert.rejects(list(host),/forbidden/)
 sql(`insert into auth.identities(user_id,provider_id,provider,identity_data)
    select id,id::text,'google',jsonb_build_object('sub',id::text,'email',email,'email_verified',true)
    from auth.users where id in ('${host.id}','${other.id}','${third.id}');`)
 for(const member of [host,other]){
   assert.equal((await member.rpc('me')).canDevelop,true)
   assert.equal((await list(member)).active,1)
 }
 for(const member of [third,guest])await assert.rejects(list(member),/forbidden/)
 const spare=await teacher.rpc('open',{quiz_id:oldQuiz})
 const close=(member,confirmation)=>member.rpc('management_close_v1',{room:spare,confirmation})
 await assert.rejects(close(other,'yes'),/confirmation_required/)
 assert.equal(await close(other,'close_lobby:'+spare),true)
 assert.equal(sql("select count(*) from quiz_private.developer_audit where action='close_lobby'"),'1')
 sql(`update quiz_private.developer_admins set active=false where user_id='${other.id}'`)
 await assert.rejects(list(other),/forbidden/)
 await assert.rejects(close(other,'close_lobby:'+spare),/forbidden/)
 assert.equal((await other.rpc('me')).canDevelop,false)
 console.log('RPC: 2 synthetic verified identities allowed, email-only/third/guest denied, audited closure, same JWT revoked')
 sql('update quiz_private.rollout_v3 set google_hosts=true,timed=true,broadcast=true,exam=true,rival=true')
 await host.rpc('save_profile',{display_name:'Exam host',icon:'lamp'})
 const quiz=await save(host,30), room=await open(host,quiz)
 const lobby=await host.rpc('host_room',{room})
 await assert.rejects(other.rpc('exam_incidents',{room}),/forbidden/)
 const owner=await browser.newPage({viewport:{width:1366,height:850}})
 const player=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 const errors=[]
 for(const p of [owner,player]){
   p.setDefaultTimeout(12000)
   p.on('pageerror',()=>errors.push('pageerror'))
 }
 await owner.addInitScript(({auth,room})=>{
   localStorage.setItem('sb-127-auth-token',JSON.stringify(auth))
   sessionStorage.setItem('quiz-manual:'+room,'true')
 },{auth:host.auth,room})
 await owner.goto(base+'/Quiz/#/host/'+room)
 await owner.locator('.exam-note').waitFor()
 await player.goto(base+'/Quiz/#/')
 await player.locator('#room-pin').fill(lobby.pin)
 await player.locator('[data-form=pin] button').click()
 await player.locator('[data-form=guest] input[name=name]').fill('Synthetic Player')
 await player.locator('[data-form=guest] button[type=submit]').click()
 await player.locator('.waiting-lobby').waitFor()
 await host.rpc('advance',{room,expected:0})
 await player.locator('.choice').first().waitFor()
 // Real document event handler and server clock, no mocked API or synthetic duration.
 // Headless tabs do not reliably change visibility. Only the DOM signal is simulated.
 async function visibility(hidden){
   const response=player.waitForResponse(r=>r.url().endsWith('/rpc/quiz_exam_event'))
   await player.evaluate(value=>{
    Object.defineProperty(document,'hidden',{configurable:true,value})
    document.dispatchEvent(new Event('visibilitychange'))
   },hidden)
   const result=await response
   assert.equal(result.status(),200)
   assert.equal(await result.json(),true)
 }
 for(let i=1;i<=3;i++){
   await visibility(true);await sleep(3200);await visibility(false)
   if(i===1)await player.locator('.exam-note').filter({hasText:'1/3'}).waitFor()
   if(i===2){
    await player.locator('.scene-locked').waitFor()
    assert.equal(await player.locator('.choice,.earned,.live-streak,.prompt').count(),0)
    await player.screenshot({path:'.test-output/p1-real-player.png'})
   }
 }
 await owner.locator('.exam-note').filter({hasText:'Synthetic Player'}).waitFor()
 await owner.screenshot({path:'.test-output/p1-real-host.png'})
 assert.deepEqual(await host.rpc('exam_incidents',{room}),[{position:1,name:'Synthetic Player'}])
 assert.equal((await host.rpc('host_room',{room})).answeredCount,0)
 console.log('Real PIN, guest and host browser sessions: warning, lock without answer, one private incident')
 for(const stage of ['disable-p1','disable-new']){
   apply(stage);apply(stage)
   await preserved()
   await assert.rejects(list(host),/forbidden/)
   await assert.rejects(open(host,quiz),/forbidden/)
   assert.equal((await host.rpc('exam_snapshot',{room,as_host:true})).incidents.length,1)
 }
 await assert.rejects(host.rpc('open_timed',{quiz_id:quiz,room_title:null,lang:'az'}),/forbidden/)
 assert.equal(sql('select not (google_hosts or timed or rival or broadcast or exam or developer) from quiz_private.rollout_v3'),'t')
 assert.equal(sql('select count(*) from quiz_private.answers'),'1')
 const state=await host.rpc('host_room',{room})
 assert.equal(state.phase,'question')
 await sleep(Math.max(0,Date.parse(state.ends)-Date.parse(state.serverTime)+4150))
 await host.rpc('advance',{room,expected:1})
 await player.locator('.result-summary').waitFor()
 assert.equal((await host.rpc('host_room',{room})).roster[0].score,0)
 assert.ok(await teacher.rpc('open',{quiz_id:oldQuiz}))
 await preserved()
 assert.equal(errors.length,0)
 console.log('Both disables twice: legacy active answer retained; classic teacher can open; active exam drained to zero; no page errors')
}
