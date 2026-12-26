// Independent HTTP-only timing probe. No channel subscriptions or scoring changes.
// Starts just after a poll at each transition to measure a full fallback interval.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {verify,sql} from './rehearsal-stack.mjs'
import {roomPollDelay} from '../src/room-sync.js'
const p95=a=>a.toSorted((x,y)=>x-y)[Math.ceil(a.length*.95)-1]
export async function probe({signup,post}){
 verify()
 assert.equal(sql("select to_regclass('quiz_private.rollout_v3') is null and to_regclass('quiz_private.host_pilot') is null and not exists(select 1 from quiz_private.rooms)"),'t')
 for(const file of ['20261226000100_competition_v3','20261226000200_exam','20261226000300_developer'])
   sql(readFileSync(new URL('./release-sql/'+file+'.sql',import.meta.url),'utf8'))
 const login=async email=>{
   const identity=await signup(email)
   assert.match(identity.user.id,/^[a-f0-9-]{36}$/)
   return {id:identity.user.id,rpc:(name,data)=>post(name,data,identity.access_token)}
 }
 const host=await login(true),players=[]
 sql(`insert into quiz_private.roles(user_id,role) values('${host.id}','teacher');
 update quiz_private.rollout_v3 set timed=true;notify pgrst,'reload schema';`)
 const quiz_id=await host.rpc('save',{quiz_id:null,quiz_title:'Synthetic timing',
   items:[1,2].map(n=>({text:'Sample '+n,seconds:5,options:['A','B','C','D'],correct:0}))})
 for(const n of [25,50,75]){
   while(players.length<n){
     const member=players.length>=70
     players.push(...await Promise.all(Array.from({length:5},async(_,j)=>{
       const p=await login(member)
       if(member)await p.rpc('save_profile',{display_name:'Player '+(players.length+j),icon:'book'})
       return p
     })))
   }
   for(const fast of n===50?[true,false]:[false,true]){
     const room=await host.rpc('open_timed',{quiz_id,room_title:null,lang:'az'})
     const {pin}=await host.rpc('host_room',{room})
     await Promise.all(players.map(async(p,i)=>assert.equal(await p.rpc('join',{room_pin:pin,display_name:'Player '+i,icon:'book'}),room)))
     for(const expected of [0,1]){
       if(expected){
         const q=await host.rpc('host_room',{room})
         await sleep(Math.max(0,Date.parse(q.ends)-Date.parse(q.serverTime)+4100))
       }
       await host.rpc('advance',{room,expected})
       const start=performance.now(),latencies=[],times=[],cadences=[]
       await Promise.all(players.map(async(p,i)=>{
         const jitter=Math.floor(999*i/(n-1))
         const delay=expected?(fast?750:1400)+jitter:
           roomPollDelay({phase:'lobby',host:false,connected:true,jitter})-(fast?1000:0)
         const tick=expected?150:250
         const cadence=Math.ceil(delay/tick)*tick
         cadences.push(cadence)
         await sleep(cadence)
         const sent=performance.now(),s=await p.rpc('student_room',{room}),received=performance.now()
         assert.equal(s.phase,'question');assert.equal(s.position,expected+1)
         assert.ok(s.question && !s.personal && !('score' in s))
         latencies.push(Math.round(received-sent));times.push(Math.round(received-start))
       }))
       console.log(JSON.stringify({n,fast,position:expected+1,readers:times.length,
         rpcP95:p95(latencies),convergeP95:p95(times),max:Math.max(...times),
         windowRps:+(1000*n/Math.max(...times)).toFixed(1),
         estimatedIdleLobbyRps:expected?null:+cadences.reduce((sum,c)=>sum+1000/c,0).toFixed(1)}))
     }
     await host.rpc('close',{room})
   }
 }
}
