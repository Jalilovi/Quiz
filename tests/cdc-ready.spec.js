import {test,expect} from '@playwright/test'
import {mockSession} from './p1-mock.mjs'
import {id} from './host-fixture.mjs'

test.skip(process.env.QUIZOO_URL!=='http://127.0.0.1:43898'||process.env.VITE_PRIVATE_ROOM_FEED==='true'||process.env.VITE_EXAM==='true','isolated CDC build only')
test('legacy lobby polls while join is pending and refreshes on CDC readiness without a hint',async({page})=>{
 const room=id(9)
 let release,config,reads=0,phase='lobby'
 const errors=await mockSession(page,10,name=>{
   if(name==='student_room'){
     reads++
     return {name:'Test',avatar:'lamp',phase,position:1,total:2,
       question:phase==='question'?{text:'2+2?',options:['4','5','6','7']}:undefined,
       starts:new Date(Date.now()-1000),ends:new Date(Date.now()+30000),serverTime:new Date()}
   }
 })
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:43898\//,ws=>ws.onMessage(raw=>{
   const m=JSON.parse(String(raw)),array=Array.isArray(m)
   const [jr,ref,topic,event,payload]=array?m:[m.join_ref,m.ref,m.topic,m.event,m.payload]
   if(event!=='phx_join')return
   config=payload.config
   const response={postgres_changes:config.postgres_changes.map((x,i)=>({...x,id:i+1}))}
   const reply={status:'ok',response}
   release=()=>ws.send(JSON.stringify(array?[jr,ref,topic,'phx_reply',reply]:
     {join_ref:jr,ref,topic,event:'phx_reply',payload:reply}))
 }))
 await page.goto('/Quiz/#/room/'+room)
 await expect(page.locator('.waiting-lobby')).toBeVisible()
 await expect.poll(()=>config?.postgres_changes_options).toEqual({wait:true,timeout:5000})
 // SUBSCRIBED has not fired. Keep the disconnected lobby cadence and then
 // force a phase transition with no CDC update while the join is in flight.
 await expect.poll(()=>reads,{timeout:3200}).toBeGreaterThanOrEqual(2)
 phase='question'
 release()
 await expect(page.locator('.choice')).toHaveCount(4,{timeout:950})
 expect(errors).toEqual([])
})
