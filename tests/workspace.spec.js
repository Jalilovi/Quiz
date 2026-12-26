import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'only local V3 fixtures')
for(const width of [390,1366])test('question workspace under 4x CPU '+width,async({page})=>{
 const id='00000000-0000-4000-8000-000000000006'
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setViewportSize({width,height:width===390?844:860})
 await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:width===390?'reduce':'no-preference'})
 await page.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({
  user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600
 })),id)
 let submissions=[]
 await page.route('http://127.0.0.1:54321/**',route=>{
  const path=new URL(route.request().url()).pathname
  const ok=json=>route.fulfill({json})
  if(path.endsWith('quiz_me'))return ok({profile:{name:'Host',avatar:'book'},role:'teacher',canHost:true})
  if(path.endsWith('quiz_teacher'))return ok({rooms:[],quizzes:[]})
  if(path.endsWith('quiz_save')){
   submissions.push(route.request().postDataJSON())
   return submissions.length===1?route.fulfill({status:400,json:{message:'offline'}}):ok(id)
  }
  return route.abort()
 })
 const at=s=>page.locator(s)
 const field=name=>at('[name="'+name+'"]')
 const action=name=>at('[data-action="'+name+'"]')
 const current=at('.wb-index[aria-current=step]')
 const pick=n=>at('.wb-index').nth(n-1).click()
 const submit=at('.workbench [type=submit]')
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 await page.goto('/Quiz/#/create-room')
 await action('new-quiz').click()
 await expect(field('title')).toBeVisible()
 await page.evaluate(async()=>{
  await document.fonts.ready
  const m=window.measure={frames:[],tasks:[],click:[],input:[],count:0}
  const start=performance.now()
  new PerformanceObserver(l=>{for(const t of l.getEntries())if(t.startTime>=start)m.tasks.push(t.duration)}).observe({type:'longtask'})
  let prev=start
  requestAnimationFrame(function frame(now){
   if(now>prev)m.frames.push(now-prev)
   prev=now
   if(!m.stop)requestAnimationFrame(frame)
  })
  for(const type of ['click','input'])document.addEventListener(type,e=>{
   if(m.stop||!e.target.closest('.workbench'))return
   if(type==='click')m.count++
   const t=performance.now()
   requestAnimationFrame(()=>m[type].push(performance.now()-t))
  },true)
 })
 const start=Date.now()
 await field('title').fill('Riyaziyyat • 5-ci sinif')
 const questions=[
  ['Kvadratın neçə tərəfi var?', ['Üç','Dörd','Beş','Altı'],1],
  ['Bir saat neçə dəqiqədir?', ['30','45','60','90'],2],
  ['Hansı ədəd cütdür?', ['8','5','3','9'],0],
  ['12 və 15-in cəmi neçədir?', ['17','18','26','27'],3],
  ['48 almanı 6 səbətə bərabər bölsək, hər səbətdə neçə alma olar?', ['6 alma','8 alma','9 alma','12 alma'],1]
 ]
 for(const [i,[prompt,options,correct]] of questions.entries()){
  if(i)await action(i===1?'editor-add':'editor-duplicate').click()
  await field('text').fill(prompt)
  for(const [j,value] of options.entries())await field('option-'+j).fill(value)
  await field('correct').nth(correct).check()
  await field('seconds').fill(String(10+5*i))
  if(i===0){
   await at('.wb-more summary').click()
   await field('image').fill('https://example.org/shape.png')
   await field('explanation').fill('Kvadratın dörd bərabər tərəfi var.')
   await at('.wb-more summary').click()
  }
 }
 const ms=Date.now()-start
 await page.waitForTimeout(120)
 const metrics=await page.evaluate(()=>{
  const m=window.measure
  m.stop=true
  function stats(a){
   const x=a.sort((a,b)=>a-b)
   return [x.length,Math.round(x[Math.ceil(x.length*.95)-1]||0),Math.round(x.at(-1)||0)]
  }
  return {clicks:m.count,click:stats(m.click),input:stats(m.input),frames:stats(m.frames),tasks:stats(m.tasks)}
 })
 console.log(JSON.stringify({width,ms,...metrics}))
 async function snap(n){
  await expect(current).toHaveAttribute('data-index',String(n-1))
  await expect(at('[data-question]')).toHaveCount(1)
  await expect(field('text')).toHaveValue(questions[n-1][0])
  await expect(at('[name=correct]:checked')).toHaveValue(String(questions[n-1][2]))
  await page.evaluate(()=>scrollTo(0,0))
  await expect(at('.wb-more')).not.toHaveAttribute('open','')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({path:'.test-output/workspace-'+n+'-'+width+'.png'})
 }
 await snap(5)
 await pick(1)
 await snap(1)
 await expect(field('image')).toHaveValue('https://example.org/shape.png')
 await expect(field('explanation')).toHaveValue('Kvadratın dörd bərabər tərəfi var.')
 await page.keyboard.press('Alt+ArrowDown')
 await expect(field('text')).toHaveValue(questions[1][0])
 await page.keyboard.press('Alt+Shift+ArrowUp')
 await expect(current).toHaveAttribute('data-index','0')
 await expect(field('text')).toHaveValue(questions[1][0])
 await action('editor-down').click()
 await expect(current).toHaveAttribute('data-index','1')
 page.once('dialog',d=>d.accept())
 await action('editor-remove').click()
 await expect(at('.wb-index')).toHaveCount(4)
 await at('[data-undo-remove]').click()
 await expect(field('text')).toHaveValue(questions[1][0])
 await field('option-2').fill(' ')
 await pick(5)
 await submit.click()
 await expect(current).toHaveAttribute('data-index','1')
 await expect(field('option-2')).toBeFocused()
 expect(submissions).toHaveLength(0)
 await field('option-2').fill('60')
 await at('.wb-more summary').click()
 await field('image').fill('http://example.org/invalid')
 await pick(4)
 await submit.click()
 await expect(field('image')).toBeFocused()
 await field('image').fill('')
 await at('.wb-more summary').click()
 await action('editor-preview').click()
 await expect(at('.wb-paper .prompt')).toBeVisible()
 await action('editor-preview').click()
 await pick(5)
 await submit.click()
 await expect.poll(()=>submissions.length).toBe(1)
 await page.reload()
 await expect(current).toHaveAttribute('data-index','4')
 await submit.click()
 await expect.poll(()=>submissions.length).toBe(2)
 expect(submissions[0]).toEqual(submissions[1])
 for(const [i,[text,options,correct]] of questions.entries())
  expect(submissions[1].items[i]).toMatchObject({text,options,correct,seconds:10+5*i})
 expect(errors).toEqual([])
})
