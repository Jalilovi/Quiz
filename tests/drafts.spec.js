import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_VERIFIED_HOSTS!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'local only')
test('drafts survive navigation, closed tab, account change and failed save',async({context})=>{
 const uid='00000000-0000-4000-8000-000000000041'
 let fail=true, tries=0, submitted
 await context.route('http://127.0.0.1:54321/**',r=>{
  const path=new URL(r.request().url()).pathname
  if(path.endsWith('quiz_me'))return r.fulfill({json:{profile:{name:'Owner',avatar:'book'},role:null,canHost:true}})
  if(path.endsWith('quiz_teacher'))return r.fulfill({json:{rooms:[],quizzes:[{id:uid,title:'Original',
   questions:[{text:'Question',options:['A','B','C','D'],correct:0,seconds:20}]}]}})
  if(path.endsWith('quiz_save')){
   submitted=r.request().postDataJSON()
   tries++
   return fail?r.fulfill({status:400,json:{message:'test error'}}):r.fulfill({json:uid})
  }
  return r.abort()
 })
 async function open(id,width){
  const p=await context.newPage()
  await p.setViewportSize({width,height:840})
  await p.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'})
  await p.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'test',expires_at:Math.ceil(Date.now()/1000)+3600})),id)
  await p.goto('/Quiz/#/create-room')
  await expect(p.locator('[data-action=new-quiz]')).toBeVisible()
  return p
 }
 let p=await open(uid,390)
 async function globe(width){
  const menu=p.locator('.language-menu')
  await expect(menu.locator('.language-globe')).toBeVisible()
  await p.screenshot({path:'.test-output/globe-closed-'+width+'.png'})
  await menu.locator('summary').click()
  await expect(menu.locator('.lang-tick')).toBeVisible()
  await p.waitForTimeout(250)
  await p.screenshot({path:'.test-output/globe-open-'+width+'.png'})
  await p.keyboard.press('Escape')
 }
 await globe(390)
 const create=async title=>{
  await p.locator('[data-action=new-quiz]').click()
  await p.locator('[name=title]').fill(title)
 }
 await create('Alpha')
 const fields={text:'Capital?',seconds:'35',explanation:'Note',image:'https://example.org/a.png'}
 for(let i=0;i<4;i++)fields['option-'+i]='Answer '+i
 const input=k=>p.locator('[name="'+k+'"]')
 await p.locator('.wb-more summary').click()
 for(const [key,value] of Object.entries(fields)) await input(key).fill(value)
 await p.locator('[name=correct][value="2"]').check()
 await p.goBack()
 await create('Beta')
 await p.reload()
 await expect(input('title')).toHaveValue('Beta')
 await p.goto('/Quiz/')
 await p.close()
 p=await open(uid.slice(0,-1)+'2',390)
 await expect(p.locator('.saved-row')).toHaveCount(0)
 await p.close()
 p=await open(uid,1366)
 await p.reload()
 await expect(p.locator('.saved-row')).toHaveCount(2)
 await globe(1366)
 await p.locator('.saved-row').filter({hasText:'Alpha'}).locator('[data-action=recover-draft]').click()
 for(const [key,value] of Object.entries(fields)) await expect(input(key)).toHaveValue(value)
 await expect(p.locator('[name=correct]:checked')).toHaveValue('2')
 const save=p.locator('[data-form=editor] [type=submit]')
 await save.click()
 await expect.poll(()=>tries).toBe(1)
 await p.goto('/Quiz/#/create-room')
 await expect(p.locator('.saved-row')).toHaveCount(2)
 await p.locator('.saved-row').filter({hasText:'Alpha'}).locator('[data-action=recover-draft]').click()
 fail=false
 await save.click()
 await expect.poll(()=>tries).toBe(2)
 await p.goto('/Quiz/#/create-room')
 await expect(p.locator('.saved-row')).toHaveCount(1)
 await expect(p.locator('.saved-row')).toContainText('Beta')
 p.once('dialog',d=>d.accept())
 await p.locator('[data-action=discard-draft]').click()
 await expect(p.locator('.saved-row')).toHaveCount(0)
 await p.goto('/Quiz/#/host-tools')
 await p.locator('[data-action=edit-quiz]').click()
 await input('title').fill('Revised')
 await p.goto('/Quiz/#/host-tools')
 await p.locator('[data-action=recover-draft]').click()
 await expect(input('title')).toHaveValue('Revised')
 await save.click()
 await expect.poll(()=>tries).toBe(3)
 expect(submitted.quiz_id).toBe(uid)
 await p.goto('/Quiz/#/create-room')
 await expect(p.locator('.saved-row')).toHaveCount(0)
 await p.evaluate(uid=>sessionStorage.setItem('quiz-v3-draft:'+uid,JSON.stringify({
  title:'Old',questions:[{text:'Q',options:['a','b','c','d'],correct:1,seconds:10}]
 })),uid)
 await p.reload()
 await expect(p.locator('.saved-row')).toContainText('Old')
 await p.reload()
 await expect(p.locator('.saved-row')).toHaveCount(1)
 const other=await open(uid,390)
 await other.locator('[data-action=recover-draft]').click()
 await expect(other.locator('[name=title]')).toHaveValue('Old')
 await p.locator('[data-action=recover-draft]').click()
 await input('title').fill('First tab')
 await other.locator('[name=title]').fill('Second tab')
 await other.close()
 await p.goto('/Quiz/#/create-room')
 await expect(p.locator('.saved-row')).toHaveCount(2)
 await expect(p.locator('.saved-row strong')).toHaveText(['Second tab','First tab'])
 await p.evaluate(()=>{Storage.prototype.setItem=function(){throw new Error('quota')}})
 await p.locator('[data-action=recover-draft]').first().click()
 await input('title').fill('Updated')
 await expect(p.locator('[data-autosave]')).toContainText('saxlanmadı')
})
