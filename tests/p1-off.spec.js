import {test,expect} from '@playwright/test'
import {mockSession} from './p1-mock.mjs'
import {id} from './host-fixture.mjs'
test.skip(process.env.VITE_EXAM==='true'||process.env.VITE_DEVELOPER==='true'||
 process.env.QUIZOO_URL!=='http://127.0.0.1:43898','isolated flag-off build only')
test('P1 off keeps legacy hosting and never calls P1 RPCs',async({page})=>{
 const calls=[]
 const errors=await mockSession(page,6,(name,body)=>{
   calls.push(name)
   if(name==='me')return {profile:{name:'Owner',avatar:'book'},role:'teacher',canDevelop:true}
   if(name==='teacher')return {quizzes:[{id:id(2),title:'Q'}],rooms:[]}
   if(name==='open'){expect(body).toEqual({quiz_id:id(2)});return id(9)}
   if(name==='host_room')return {title:'Synthetic',pin:'245641',phase:'lobby',total:1,
    position:0,roster:[],serverTime:new Date().toISOString()}
 })
 await page.goto('/Quiz/#/panel')
 await expect(page.locator('[data-action=new-quiz]').first()).toBeVisible()
 await expect(page.locator('a[href*="management"]')).toHaveCount(0)
 await page.goto('/Quiz/#/create-room')
 const form=page.locator('[data-form=room-saved]')
 await expect(form).toBeVisible()
 await expect(form.locator('input[name=exam]')).toHaveCount(0)
 await form.locator('button[type=submit]').click()
 await expect.poll(()=>calls.includes('host_room')).toBe(true)
 expect(calls.some(n=>n.includes('exam')||n.includes('management'))).toBe(false)
 expect(errors).toEqual([])
})

test('Studio switch off preserves the home and existing editor route',async({page})=>{
 const calls=[];
 await mockSession(page,6,name=>{
  calls.push(name);
  if(name==='me')return {profile:{name:'Owner',avatar:'book'},role:'teacher',canHost:true};
  if(name==='teacher')return {quizzes:[{id:id(20),title:'Owned quiz'}],rooms:[]};
 });
 await page.goto('/Quiz/#/quiz-studio/home');
 await expect(page).toHaveURL(/#\/$/);
 await expect(page.locator('.qs-home-link')).toHaveCount(0);
 await expect(page.locator('.qs-shell')).toHaveCount(0);
 expect(calls).not.toContain('teacher');
});
