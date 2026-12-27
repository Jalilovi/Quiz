import {test,expect} from '@playwright/test'
import {mockSession} from './p1-mock.mjs'
import {id} from './host-fixture.mjs'
test.skip(process.env.VITE_DEVELOPER!=='true'||process.env.QUIZOO_URL!=='http://127.0.0.1:43898','isolated management build only')
for(const [width,lang] of [[390,'ka'],[1366,'az']])test('management '+width,async({browser})=>{
 const page=await browser.newPage({viewport:{width,height:855},reducedMotion:'reduce',colorScheme:width===390?'dark':'light'})
 let allowed=true,closed=false,attempts=0,roleChecks=0
 const errors=await mockSession(page,1,async(name,body)=>{
   if(name==='me'){roleChecks++;return {profile:{name:'Synthetic',avatar:'book'},canDevelop:allowed}}
   if(name==='management_v1'){
     if(!allowed){await new Promise(resolve=>setTimeout(resolve,250));return null}
     const {section,page_index:index}=body
     return {section,index,active:closed?1:2,rooms:10,quizzes:1,more:section==='rooms'&&!index,
       items:section==='rooms'?[{id:id(18),phase:closed?'closed':'lobby',players:3,position:0,size:6,created_at:new Date()},
         {id:id(19),phase:'question',players:5,position:3,size:5,created_at:new Date()}]:
         [{ref:'1234abcd',size:9,updated_at:new Date()}]}
   }
   if(name==='management_close_v1'){
     expect(body).toEqual({room:id(18),confirmation:'close_lobby:'+id(18)})
     attempts++;closed=true;return true
   }
 },lang)
 await page.goto('/Quiz/#/panel')
 await page.locator('a[href="#/management/rooms-0"]').click()
 const close=page.locator('[data-action=management-close]')
 await expect(close).toHaveCount(1)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
 await page.screenshot({path:'.test-output/management-'+width+'.png'})
 page.once('dialog',d=>d.dismiss());await close.click()
 expect(attempts).toBe(0)
 page.once('dialog',d=>d.accept());await close.click()
 await expect.poll(()=>attempts).toBe(1)
 await expect(close).toHaveCount(0)
 await page.locator('a[href="#/management/rooms-1"]').click()
 await expect(page.locator('.management nav')).toBeVisible()
 await page.locator('a[href="#/management/quizzes-0"]').click()
 await expect(page.locator('.management')).toContainText('1234abcd')
 const checksBeforeRevocation=roleChecks
 allowed=false;await page.locator('.management [data-action=retry]').click()
 await expect(page.locator('.management')).toHaveCount(0)
 await page.goto('/Quiz/#/panel')
 await expect(page.locator('a[href="#/management/rooms-0"]')).toHaveCount(0)
 await expect.poll(()=>roleChecks).toBeGreaterThan(checksBeforeRevocation)
 // Reload with the same signed-in account; revoked link stays absent.
 await page.reload()
 await expect(page.locator('a[href="#/management/rooms-0"]')).toHaveCount(0)
 expect(errors).toEqual([])
 await page.close()
})
