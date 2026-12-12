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
  if(path.endsWith('/quiz_save_profile')){
   const {display_name,icon,...extra}=route.request().postDataJSON()
   expect(extra).toEqual({})
   expect(['book','pen','lamp','knight','telescope','compass']).toContain(icon)
   profile={name:display_name,avatar:icon}
   return route.fulfill({json:null})
  }
  return route.abort()
 })
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto('/Quiz/#/profile')
 const selected=page.locator('[data-avatar-choice][aria-checked=true]')
 await expect(selected).toHaveAttribute('data-avatar-choice','compass')
 for(const key of ['book','calculator','pen','eraser','globe','lamp']){
  await page.locator('[data-avatar-step="1"]').click()
  await expect(selected).toHaveAttribute('data-avatar-choice',key)
  await page.locator('[data-frame-choice=aurora]').click()
  await page.locator('.character-identity button.primary').click()
  await expect(page.locator('.desk')).toBeVisible()
  await page.goto('/Quiz/#/profile')
  await page.reload()
  await expect(selected).toHaveAttribute('data-avatar-choice',key)
  await expect(page.locator('input[name=frame]')).toHaveValue('aurora')
  await expect(page.locator('canvas')).toHaveCount(0)
 }
})
