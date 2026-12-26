import {test,expect} from '@playwright/test'
import {mockSession} from './p1-mock.mjs'
import {id} from './host-fixture.mjs'
test.skip(process.env.VITE_EXAM!=='true'||process.env.QUIZOO_URL!=='http://127.0.0.1:43898','isolated exam build only')
test('exam opt-in, lobby, hidden events, lock, reload and owner incident',async({browser})=>{
 const owner=await browser.newPage({viewport:{width:1366,height:850}})
 const player=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 let open,phase='lobby',count=0
 const events=[]
 const snapshot=()=>({exam:true,phase,position:1,total:2,scoreVersion:3,pin:'245641',title:'Synthetic',
   name:'Test',avatar:'lamp',roster:[],answeredCount:0,
   question:{text:'2+2?',options:['4','5','6','7'],seconds:60},serverTime:new Date().toISOString(),
   starts:new Date(Date.now()-5000).toISOString(),ends:new Date(Date.now()+55000).toISOString()})
 const ownerErrors=await mockSession(owner,6,(name,body)=>{
   if(name==='me')return {profile:{name:'Owner',avatar:'book'},role:'teacher'}
   if(name==='teacher')return {quizzes:[{id:id(2),title:'Q'}],rooms:[]}
   if(name==='open_exam'){open=body;return id(9)}
   if(name==='exam_snapshot'&&body.as_host)return {...snapshot(),incidents:count===3?[{name:'Test',position:1}]:[]}
 })
 const errors=await mockSession(player,10,(name,body)=>{
   if(name==='exam_snapshot'&&!body.as_host)return {...snapshot(),strikes:count,locked:count>=2}
   if(name==='exam_event'){
     events.push(body);if(body.event_kind==='visible_confirm')count++
     return true
   }
 },'tr')
 await owner.goto('/Quiz/#/create-room')
 const exam=owner.locator('input[name=exam]')
 await expect(exam).not.toBeChecked();await exam.check()
 await owner.locator('[data-form=room-saved] button[type=submit]').click()
 await expect(owner.locator('.exam-note')).toBeVisible()
 expect(open).toEqual({quiz_id:id(2),timed_mode:true})
 await player.goto('/Quiz/#/room/'+id(9))
 await expect(player.locator('.exam-note')).toContainText('kopya')
 phase='question';await player.reload()
 await expect(player.locator('.choice')).toHaveCount(4)
 const visible=hidden=>player.evaluate(hidden=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
   document.dispatchEvent(new Event('visibilitychange'))
 },hidden)
 await visible(true);await expect.poll(()=>events.length).toBe(1)
 await player.reload();await expect(player.locator('.choice')).toHaveCount(4)
 await visible(false);expect(count).toBe(0)
 for(let i=1;i<=3;i++){
   await visible(true);await expect.poll(()=>events.length).toBe(i*2)
   await player.waitForTimeout(3100);await visible(false)
   await expect.poll(()=>count).toBe(i)
   expect(events.at(-1).episode_id).toEqual(events.at(-2).episode_id)
   if(i===1)await expect(player.locator('.exam-note')).toContainText('Uyarı')
   if(i===2){
     await expect(player.locator('.choice')).toHaveCount(0)
     await expect(player.locator('main')).toContainText('kilitlendi')
     await player.screenshot({path:'.test-output/exam-390.png'})
   }
 }
 await expect(owner.locator('.exam-note')).toContainText('Test')
 await owner.screenshot({path:'.test-output/exam-1366.png'})
 expect([...errors,...ownerErrors]).toEqual([])
 await owner.close();await player.close()
})
for(const width of [360,390,1366])for(const theme of ['light','dark'])test('lock scene '+width+' '+theme,async({browser})=>{
 const page=await browser.newPage({viewport:{width,height:width===360?690:844},colorScheme:theme,reducedMotion:theme==='dark'?'reduce':'no-preference'})
 const lang=width===360?'ka':width===390?'tr':'az'
 let locked=true
 const errors=await mockSession(page,10,(name,body)=>{
   if(name==='exam_snapshot'&&!body.as_host)return {exam:true,locked,phase:'question',choice:null,position:locked?2:3,total:8,avatar:'lamp',name:'Ada',strikes:2,
     question:{text:'Hidden prompt',options:['Alpha','Beta','Gamma','Delta']},personal:{points:999,streak:6},totalPoints:1234,
     starts:new Date(Date.now()-1000),ends:new Date(Date.now()+30000),serverTime:new Date()}
 },lang)
 await page.goto('/Quiz/#/room/'+id(9))
 const scene=page.locator('.scene-locked')
 await expect(scene.getByRole('heading')).toBeVisible()
 await expect(scene.locator('[role=status] p')).toBeVisible()
 await expect(scene.locator('.lock-sticker')).toHaveAttribute('aria-hidden','true')
 await expect(scene.locator('.lock-sticker')).toHaveCSS('animation-name',theme==='dark'?'none':'token-arrive')
 await expect(page.locator('.choice,.prompt,.earned,.live-streak,.standings,.exam-note,.scene-locked button')).toHaveCount(0)
 await expect(scene).not.toContainText(/Hidden prompt|Alpha|1234|999/)
 await page.waitForTimeout(500)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight+1)).toBe(true)
 await page.screenshot({path:'.test-output/locked-'+width+'-'+theme+'.png'})
 locked=false
 await page.evaluate(()=>window.dispatchEvent(new Event('online')))
 await expect(page.locator('.choice')).toHaveCount(4)
 await expect(scene).toHaveCount(0)
 expect(errors).toEqual([])
 await page.close()
})
