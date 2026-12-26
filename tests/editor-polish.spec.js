import {test,expect} from '@playwright/test'
test.skip(process.env.VITE_QUIZ_V3!=='true'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'local UI only')
for(const width of [360,390,1366])test('editor palette, touch targets and long quiz '+width,async({page})=>{
 const id='00000000-0000-4000-8000-000000000006'
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setViewportSize({width,height:width===360?800:width===390?844:880})
 await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'})
 await page.addInitScript(id=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600})),id)
 await page.route('http://127.0.0.1:54321/**',route=>{
  const path=new URL(route.request().url()).pathname
  if(path.endsWith('quiz_me'))return route.fulfill({json:{profile:{name:'Host',avatar:'book'},role:'teacher',canHost:true}})
  if(path.endsWith('quiz_teacher'))return route.fulfill({json:{rooms:[],quizzes:[]}})
  return route.abort()
 })
 const at=s=>page.locator(s), field=k=>at('[name="'+k+'"]'), act=k=>at('[data-action="editor-'+k+'"]')
 const nav=at('.wb-index')
 await page.goto('/Quiz/#/create-room')
 await at('[data-action=new-quiz]').click()
 await expect(field('seconds')).toHaveValue('20')
 await expect(act('remove')).toBeDisabled()
 await expect(at('.wb-line [data-action=editor-remove]')).toHaveCount(1)
 await expect(at('.wb-fox,[data-action=editor-library]')).toHaveCount(0)
 await field('title').fill('Riyaziyyat • 5-ci sinif')
 const texts=['Kvadratın neçə tərəfi var?','Bir saat neçə dəqiqədir?','Hansı ədəd cütdür?','12 və 15-in cəmi neçədir?','48 almanı 6 səbətə bərabər bölsək, hər səbətdə neçə alma olar?']
 const options=[['Üç','Dörd','Beş','Altı'],['15','30','45','60'],['8','5','3','9'],['15','26','27','29'],['6 alma','8 alma','9 alma','12 alma']]
 for(let i=0;i<5;i++){
  if(i)await act('add').click()
  await expect(field('seconds')).toHaveValue('20')
  await field('text').fill(texts[i])
  for(const [j,x] of options[i].entries())await field('option-'+j).fill(x)
  await field('correct').nth([1,3,0,2,1][i]).check()
 }
 await field('seconds').fill('35')
 for(const theme of ['light','dark']){
  if(theme==='dark')await at('.theme-button').click()
  await expect(at('html')).toHaveAttribute('data-theme',theme)
  for(const index of [0,4]){
   await nav.nth(index).click()
   await page.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)})
   await expect(field('text')).toHaveValue(texts[index])
   await expect(act('remove')).toBeEnabled()
   await at(".wb-more summary").click()
   const small=await at('.workbench :is(button,a,input,textarea,summary)').evaluateAll(els=>els.flatMap(el=>{
    const target=el.type==='checkbox'?el.closest('label'):el
    const {width,height}=target.getBoundingClientRect()
    return width && (height<43.99||width<43.99)?[[el.name||el.dataset.action||el.tagName,width,height]]:[]
   }))
   expect(small).toEqual([])
   await at(".wb-more summary").click()
   await page.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)})
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
   await page.screenshot({path:'.test-output/polish-'+width+'-'+theme+'-'+(index+1)+'.png'})
  }
  const contrast=await at('.wb-option').evaluateAll(rows=>{
   const lum=color=>{
    const [r,g,b]=color.match(/[\d.]+/g).slice(0,3).map(n=>Number(n)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return .2126*r+.7152*g+.0722*b
   }
   const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
   return rows.map(row=>{
    const badge=getComputedStyle(row.querySelector('.wb-letter'))
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.fillStyle=getComputedStyle(row).backgroundColor
    ctx.fillRect(0,0,1,1)
    const bg=lum(ctx.getImageData(0,0,1,1).data.join(','))
    return [ratio(lum(getComputedStyle(row.querySelector('textarea')).color),bg),ratio(lum(badge.color),lum(badge.backgroundColor))]
   })
  })
  console.log(theme,'minimum answer/letter contrast',...[0,1].map(i=>Math.min(...contrast.map(pair=>pair[i])).toFixed(2)))
  expect(Math.min(...contrast.flat())).toBeGreaterThanOrEqual(4.5)
  for(let j=0;j<4;j++){
   await field('correct').nth(j).check()
   await expect(at('.wb-option:has(:checked) .wb-letter')).toHaveText('ABCD'[j])
   await expect(at('.wb-check :checked+span')).toHaveCSS('background-color','rgb(80, 33, 171)')
   await expect(at('.wb-option:has(:checked)')).toHaveCSS('border-top-color','rgb(84, 35, 182)')
  }
 }
 await act('duplicate').click()
 await expect(field('seconds')).toHaveValue('35')
 await page.reload()
 await expect(field('seconds')).toHaveValue('35')
 await expect(field('correct').nth(3)).toBeChecked()
 for(let i=6;i<23;i++)await act('add').click()
 await expect(nav).toHaveCount(23)
 await expect(nav.last()).toBeInViewport()
 await expect(field('seconds')).toHaveValue('20')
 if(width<940)expect(await at('.wb-nav').evaluate(el=>el.scrollWidth>el.clientWidth&&el.scrollLeft>0)).toBe(true)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
 await page.screenshot({path:'.test-output/polish-long-'+width+'.png'})
 await nav.first().click()
 await expect(field('text')).toHaveValue(texts[0])
 await page.goto('/Quiz/#/library')
 await expect(page).toHaveURL(/#\/editor$/)
 expect(errors).toEqual([])
})
