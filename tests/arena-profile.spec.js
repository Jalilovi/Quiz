import {test,expect} from '@playwright/test'
test.skip(process.env.QUIZ_ARENA_PROFILE!=='true'||process.env.VITE_QUIZ_V3!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'opt-in local Chromium profile')
for(const width of [390,1366]) test('arena background frame sample '+width,async({page})=>{
 const variant=process.env.VITE_SIMPLE_ARENA==='true'?'B':process.env.VITE_ARENA_C==='true'?'C':'A'
 const id='00000000-0000-4000-8000-000000000010'
 await page.setViewportSize({width,height:840})
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.addInitScript(id=>{
  localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'test',expires_at:Math.ceil(Date.now()/1000)+3600}))
  window.tasks=[]
  new PerformanceObserver(list=>window.tasks.push(...list.getEntries().map(t=>[t.startTime,t.duration]))).observe({type:'longtask'})
 },id)
 const profile={name:'Test',avatar:'lamp'}
 await page.route('http://127.0.0.1:54321/**',r=>{
  const path=new URL(r.request().url()).pathname
  if(path.endsWith('quiz_me'))return r.fulfill({json:{profile,role:null,canHost:false}})
  if(path.endsWith('quiz_student_room'))return r.fulfill({json:{...profile,phase:'intermission',scoreVersion:3,position:6,total:10,place:2,movement:1,nextGap:160,totalPoints:4810,personal:{status:'correct',points:888,streak:3},serverTime:new Date().toISOString(),ends:new Date(Date.now()+20000).toISOString()}})
  return r.abort()
 })
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 await page.goto('/Quiz/#/room/'+id)
 await expect(page.locator('.scene-correct')).toBeVisible()
 await expect(page.locator('.arena-pattern')).toHaveCount(variant==='B'?0:1)
 await expect(page.locator('.arena-pattern.sparse')).toHaveCount(variant==='C'?1:0)
 const metrics=await page.evaluate(async()=>{
  const start=performance.now(),frames=[]
  let prev=start
  const animated=new Set()
  while(prev-start<1600){
   const now=await new Promise(requestAnimationFrame)
   if(now>prev)frames.push(now-prev)
   prev=now
   for(const a of document.querySelector('.game-scene').getAnimations({subtree:true}))animated.add(a.animationName)
  }
  return {maxLoadTask:Math.max(0,...tasks.map(x=>x[1])),maxSceneTask:Math.max(0,...tasks.filter(x=>x[0]>=start).map(x=>x[1])),maxFrame:Math.round(Math.max(...frames)),frames:frames.length,animated:[...animated]}
 })
 console.log({variant,width,...metrics})
 await page.screenshot({path:'.test-output/arena-'+variant+'-'+width+'.png'})
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect(page.locator('.arena-mark')).toHaveCSS('animation-name','none')
 await expect(page.locator('.live-streak span')).toHaveCSS('animation-name','none')
})
