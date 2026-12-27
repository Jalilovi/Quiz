import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_VERIFIED_HOSTS!=='true'||!!process.env.VITE_SUPABASE_URL,'V3 local fixture only')
for(const width of [390,1366])test('verified host draft, PIN, auto and manual '+width,async({page})=>{
 await page.setViewportSize({width,height:850})
 await page.emulateMedia({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const id='00000000-0000-4000-8000-000000000041'
 await page.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({
  user:{id,is_anonymous:false},access_token:'test-token',refresh_token:'test-refresh',expires_at:Math.ceil(Date.now()/1000)+3600
 })),id)
 let phase='lobby',position=0,advances=[]
 await page.route('http://127.0.0.1:54321/**',async r=>{
  const path=new URL(r.request().url()).pathname
  if(path.endsWith('quiz_me'))return r.fulfill({json:{profile:{name:'Owner',avatar:'book'},role:null,canHost:true}})
  if(path.endsWith('quiz_teacher'))return r.fulfill({json:{rooms:[],quizzes:[]}})
  if(path.endsWith('quiz_advance')){
   const {expected}=r.request().postDataJSON()
   advances.push(expected)
   phase='question';position++
   return r.fulfill({body:'null',contentType:'application/json'})
  }
  if(path.endsWith('quiz_host_room'))return r.fulfill({json:{phase,position,total:3,pin:'012345',title:'Room',roster:[],
   serverTime:new Date().toISOString(),starts:new Date(Date.now()-10000).toISOString(),ends:new Date(Date.now()+(position===1?-1000:60000)).toISOString()}})
  return r.abort()
 })
 if(process.env.VITE_PRACTICE==='true') await page.goto('/Quiz/')
 else await page.goto('/Quiz/#/practice')
 await expect(page.locator('[name=pin]')).toBeVisible()
 await expect(page.locator('a[href="#/practice"]')).toHaveCount(process.env.VITE_PRACTICE==='true'?1:0)
 await expect(page.locator('.panel-link')).toHaveCount(0)
 const links=page.locator('.quiz-paths .path')
 const boxes=await links.evaluateAll(nodes=>nodes.map(n=>{const {width,height,y}=n.getBoundingClientRect();return [Math.round(width),height,y]}))
 expect(boxes).toHaveLength(2)
 expect(boxes[0]).toEqual(boxes[1])
 await page.screenshot({path:'.test-output/live-home-'+width+'.png',fullPage:true})
 await page.locator('a[href="#/create-quiz"]').click()
 await expect(page.locator('input[name=title]')).toBeVisible()
 await page.goBack()
 await expect(page.locator('[name=pin]')).toBeVisible()
 await page.goto('/Quiz/#/create-room')
 await page.locator('[data-action=new-quiz]').click({timeout:8000})
 await expect(page.locator('[data-action=editor-library]')).toHaveCount(0)
 await page.locator('input[name=title]').fill('Local draft')
 await page.locator('[data-action=editor-add]').click()
 await page.reload()
 await page.goto('/Quiz/#/create-room')
 await page.locator('[data-action=recover-draft]').click({timeout:6000})
 await expect(page.locator('input[name=title]')).toHaveValue('Local draft')
 await expect(page.locator('.wb-index')).toHaveCount(2)
 await expect(page.locator('[data-question]')).toHaveCount(1)
 await page.locator('[data-action=editor-remove]').last().click()
 if(process.env.VITE_QUIZ_SCHEMA==='v1') await expect(page.locator('[name=bonus]')).toHaveCount(0)
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.screenshot({path:'.test-output/editor-'+width+'.png'})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
 for(const manual of [true,false]){
  phase='lobby';position=0;advances=[]
  await page.goto('/Quiz/#/host/'+id)
  await expect(page.locator('.pin-display')).toHaveText('012345')
  const mode=page.locator('[data-action=auto-mode]')
  await expect(mode).toHaveAttribute('aria-pressed',String(manual))
  await mode.click()
  await expect(mode).toHaveAttribute('aria-pressed',String(!manual))
  await page.screenshot({path:'.test-output/lobby-'+width+'.png'})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.locator('[data-action=advance]').click()
  if(manual){
    await page.waitForTimeout(950)
    expect(advances).toEqual([0])
    await page.locator('[data-action=advance]').click()
  }
  await expect.poll(()=>advances).toEqual([0,1])
  await page.goto('/Quiz/#/create-room')
  await expect(page.locator('[data-action=new-quiz]')).toBeVisible()
 }
 expect(errors).toEqual([])
})
test('Google PKCE redirect and cancellation, no external provider',async({page})=>{
 let request
 await page.route('http://127.0.0.1:54321/**',async r=>{
  const u=new URL(r.request().url())
  if(u.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}})
  if(u.pathname.endsWith('/authorize')){
   request=u.searchParams
   return r.fulfill({status:302,headers:{location:new URL('/Quiz/?error=access_denied&error_code=access_denied',page.url()).href}})
  }
  return r.abort()
 })
 await page.goto('/Quiz/#/login')
 await page.locator('[data-action=google]').click()
 await expect.poll(()=>request?.get('provider')).toBe('google')
 expect(request.get('code_challenge')).toBeTruthy()
 expect(request.get('code_challenge_method').toLowerCase()).toBe('s256')
 expect(request.get('redirect_to')).toBe(new URL('/Quiz/',page.url()).href)
 await expect(page.locator('#notice')).not.toBeEmpty()
 await expect(page).toHaveURL(/\/Quiz\/#\/login$/)
})

test('signed out create quiz routes to login and retains intent',async({page})=>{
 await page.route('http://127.0.0.1:54321/**',r=>r.abort())
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('/Quiz/')
 await page.locator('a[href="#/create-quiz"]').click()
 await page.locator('[data-action=host-login]').click()
 await expect(page).toHaveURL(/#\/login$/)
 expect(await page.evaluate(()=>sessionStorage.getItem('quiz-create-after-login'))).toBe('quiz')
 await expect(page.locator('input[name=title]')).toHaveCount(0)
})
