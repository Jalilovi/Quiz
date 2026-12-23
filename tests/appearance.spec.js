import { test, expect } from '@playwright/test'

// Exercise the v1 wire contract with an isolated in-browser account.
for (const width of [390,1366]) test('avatar compatibility and motion '+width, async ({page})=>{
 test.skip(process.env.VITE_QUIZ_SCHEMA!=='v1','Pages compatibility build only')
 const api = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321'
 const user = {id:'00000000-0000-4000-8000-000000000017',is_anonymous:false}
 let profile = {name:'Test',avatar:'compass'}
 await page.setViewportSize({width,height:820})
 await page.addInitScript(({api,user})=>{
  const key='sb-'+new URL(api).hostname.split('.')[0]+'-auth-token'
  localStorage.setItem(key,JSON.stringify({access_token:'test-access-token',refresh_token:'test-refresh-token',expires_at:Math.ceil(Date.now()/1000)+3600,user}))
 },{api,user})
 await page.route(api+'/**',async route=>{
  const path=new URL(route.request().url()).pathname
  if(path.endsWith('/quiz_me'))return route.fulfill({json:{profile}})
  if(path.endsWith('/quiz_save_avatar')){
   const {display_name,icon,avatar_frame,customization}=route.request().postDataJSON()
   expect(avatar_frame).toBe("aurora")
   expect(['book','pen','lamp','eraser','calculator','globe']).toContain(icon)
   profile={name:display_name,avatar:icon,frame:avatar_frame,look:customization}
   return route.fulfill({json:null})
  }
  return route.abort()
 })
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('/Quiz/#/profile')
 const portrait=page.locator('.profile-portrait')
 const selected=page.locator('.v3-cast [aria-pressed=true]')
 await expect(page.locator('.v3-stage')).toBeHidden()
 for(const key of ['book','calculator','pen','eraser','globe','lamp']){
  await portrait.click()
  await expect(page.locator('.v3-stage')).toBeVisible()
  await page.locator('[data-id='+key+']').click()
  await expect(selected).toHaveAttribute('data-id',key)
  await page.locator('[data-value=Crown]').click()
  await page.locator('[data-frame-choice=aurora]').click()
  await page.locator('.v3-save button.primary').click()
  await expect(page.locator('.desk')).toBeVisible()
  await page.goto('/Quiz/#/profile')
  await page.reload()
  await expect(portrait.locator('.avatar')).toHaveAttribute('data-character',key)
  await expect(page.locator('[name=frame]')).toHaveValue('aurora')
  await expect(page.locator('[data-value=Crown]')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.v3-stage')).toBeHidden()
 }
})
