import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'local V3 only')
for(const width of [390,1366]) test('five questions, menus and avatar reselection '+width,async({page})=>{
 const id='00000000-0000-4000-8000-000000000006'
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.setViewportSize({width,height:840})
 await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:width===390?'reduce':'no-preference'})
 await page.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600})),id)
 let saved
 await page.route('http://127.0.0.1:54321/**',r=>{
  const path=new URL(r.request().url()).pathname
  if(path.endsWith('quiz_me'))return r.fulfill({json:{profile:{name:'Host',avatar:'book'},role:'teacher',canHost:true}})
  if(path.endsWith('quiz_teacher'))return r.fulfill({json:{rooms:[],quizzes:[{id,title:'Riyaziyyat'},{id:id.slice(0,-1)+'7',title:'Demo Club'}]}})
  if(path.endsWith('quiz_save')){saved=r.request().postDataJSON();return r.fulfill({json:id})}
  return r.abort()
 })
 const at=s=>page.locator(s)
 const action=a=>at('[data-action='+a+']')
 const shot=async name=>{
  await page.waitForTimeout(300)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.screenshot({path:'.test-output/curve-'+name+'-'+width+'.png'})
 }
 await page.goto('/Quiz/#/create-room')
 await expect(at('[name=quiz] option')).toHaveText(['Riyaziyyat','Demo Club'])
 await expect(at('[data-form=room-demo]')).toHaveCount(0)
 await expect(at('.language-menu .short-lang')).toBeVisible()
 await expect(at('.language-menu .language-label')).toBeHidden()
 await expect(at('.sound-menu .menu-chevron')).toBeVisible()
 await shot('closed')
 for(const menu of ['language','sound']){
  await at('.'+menu+'-menu summary').click()
  await shot(menu)
  await page.keyboard.press('Escape')
 }
 await action('new-quiz').click()
 const submit=at('[data-form=editor] [type=submit]')
 await submit.click()
 await expect(at('.editor-warning')).toBeVisible()
 const start=Date.now()
 await at('[name=title]').fill('Five')
 await at('[name=text]').fill('1 + 1?')
 for(let i=0;i<4;i++)await at('[name=option-'+i+']').fill(String(i+2))
 for(let i=1;i<5;i++){
  await action('editor-duplicate').last().click()
  await expect(at('[name=text]').last()).toBeFocused()
  await at('[name=text]').last().fill((i+1)+' + 1?')
  await at('[name=option-0]').last().fill(String(i+2))
  await at('[name=option-1]').last().fill('10')
  await at('[name=option-2]').last().fill('11')
  await at('[name=option-3]').last().fill('12')
 }
 const prepared=Date.now()-start
 await page.keyboard.press('Control+Enter')
 await expect(at('.wb-index')).toHaveCount(6)
 await action('editor-remove').last().click()
 page.once('dialog',d=>d.dismiss())
 await action('editor-remove').last().click()
 await expect(at('.wb-index')).toHaveCount(5)
 await page.reload()
 await expect(at('[name=text]').last()).toHaveValue('5 + 1?')
 await shot('editor')
 await submit.click()
 await expect.poll(()=>saved?.items.length).toBe(5)
 console.log({width,automatedPreparationMs:prepared})
 await page.goto('/Quiz/#/profile/avatar')
 const stage=at('.v3-drag')
 await expect(stage).toBeVisible()
 const layout=()=>stage.evaluate(el=>[el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight])
 const bounds=await layout()
 for(const key of ['calculator','lamp','eraser','book','globe','pen','eraser']){
  await at('.v3-cast [data-id='+key+']').click()
  const actor=stage.locator('.avatar')
  await expect(actor).toHaveAttribute('data-character',key)
  await expect(actor).toHaveCSS('animation-name',width===390?'none':'cast-select')
  expect(await layout()).toEqual(bounds)
 }
 await shot('avatar')
 expect(errors).toEqual([])
})
