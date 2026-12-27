import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_TIMED_ROOMS!=='true'||!!process.env.VITE_SUPABASE_URL,'isolated arena only')
for(const width of [390,1366])test('arena and owner '+width,async({page})=>{
 const room='00000000-0000-4000-8000-000000000010'
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setViewportSize({width,height:width===390?844:820})
 await page.emulateMedia({reducedMotion:width===390?'reduce':'no-preference',colorScheme:width===390?'dark':'light'})
 await page.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Math.ceil(Date.now()/1000)+3600})),room)
 const profile={name:'Aylin',look:{fur:'#ac7645'},avatar:width===390?'lamp':'globe'}
 const common={scoreVersion:3,total:10,position:6}
 const active={...common,...profile,phase:'question',question:{text:'2 + 2 = ?',options:['1','3','4','5']}}
 let state=active
 await page.route('http://127.0.0.1:54321/**',r=>{
  const name=new URL(r.request().url()).pathname.split('/quiz_').at(-1)
  const ok=json=>r.fulfill({json})
  if(name==='me')return ok({profile,canHost:true,role:null})
  if(name==='teacher')return ok({rooms:[],quizzes:[{id:room,title:'Riyaziyyat'}]})
  if(name==='open_timed')return ok(room)
  if(name==='answer'){state={...active,question:null,choice:2};return ok(2)}
  if(name==='host_room')return ok({...active,title:'Riyaziyyat',pin:'123456',answeredCount:1,roster:[{...profile,id:room}],starts:new Date().toISOString(),ends:new Date(Date.now()+60000).toISOString(),serverTime:new Date().toISOString()})
  if(name==='student_room')return ok({...state,starts:new Date(Date.now()-4000).toISOString(),ends:new Date(Date.now()+20000).toISOString(),serverTime:new Date().toISOString()})
  return r.abort()
 })
 async function snap(name){
  await page.waitForTimeout(width===390?120:650)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({path:'.test-output/arena-'+name+'-'+width+'.png'})
 }
 await page.goto('/Quiz/#/create-room')
 await expect(page.locator('[name=mode]')).toHaveValue('timed')
 await snap('open')
 await page.locator('[data-form=room-saved] button').click()
 await expect(page.locator('.host-progress')).toBeVisible()
 await snap('host')
 await page.goto('/Quiz/#/room/'+room)
 await expect(page.locator('.scene-question .arena-top')).toBeVisible()
 await expect(page.locator('.scene-question .arena-bottom')).toBeVisible()
 await expect(page.locator('.question-head .avatar img.portrait')).toBeVisible()
 await expect(page.locator('.question-head [data-cue], .question-head [data-look]')).toHaveCount(0)
 await page.locator('[data-action=answer][data-id="2"]').click()
 await expect(page.locator('.scene-waiting')).toBeVisible()
 await expect(page.locator('.choice,.earned,.standings,.live-streak')).toHaveCount(0)
 await snap('waiting')
 for(const status of ['correct','wrong','blank']){
  state={...common,phase:'intermission',place:2,movement:status==='correct'?1:-1,totalPoints:status==='correct'?4810:3922,nextGap:160,personal:{status,points:status==='correct'?888:0,streak:status==='correct'?3:0}}
  await page.reload()
  await expect(page.locator('.scene-'+status)).toBeVisible()
  await expect(page.locator('.live-streak')).toHaveCount(status==='correct'?1:0)
  await expect(page.locator('.choice,.prompt')).toHaveCount(0)
  await snap(status)
 }
 state={...active,position:7}
 await page.reload()
 await expect(page.locator('.choice')).toHaveCount(4)
 await expect(page.locator('.scene-question')).toBeVisible()
 for(const place of [1,4,null]){
  state={...common,...profile,phase:'finished',place,score:place===1?8540:5280,review:[]}
  await page.reload()
  await expect(page.locator('.scene-final')).toBeVisible()
  await expect(page.locator('.arena-medal')).toHaveCount(place===1?1:0)
  await expect(page.locator('.arena-sparks')).toHaveCount(place===1?1:0)
  if(place===1){
   const winner=page.locator('.scene-final .avatar[data-cue="win"]')
   await expect(winner).toHaveAttribute('data-look',/ac7645/)
   if(width===1366)await expect(winner.locator('canvas')).toBeVisible({timeout:15000})
  }
  if(place)await snap('final'+place)
 }
 await page.locator('.arena-details').click()
 await expect(page.locator('.result-summary')).toBeInViewport()
 expect(errors).toEqual([])
})
