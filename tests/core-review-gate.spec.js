import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_SUPABASE_URL!=='http://127.0.0.1:43898','isolated V3 mock only');
test('actual V3 never exposes unreviewed authored or historical demo lesson links before or after completion',async({page})=>{
 await page.setViewportSize({width:390,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const question={text:'84-ün dörddə biri neçədir?',options:['18','20','24','21'],source:{id:'demo-m2',kind:'demo',originalLanguage:'az',language:'az',topicId:'math.fractions'}};
 const start=Date.now()-1000,room=id(90),base={position:1,total:1,scoreVersion:3,name:'QA',avatar:'globe',score:0,starts:new Date(start).toISOString(),ends:new Date(start+60000).toISOString()};
 let state={...base,phase:'question',question,choice:null};
 const errors=await mockSession(page,10,name=>name==='student_room'?{...state,serverTime:new Date().toISOString()}:undefined,'az');
 await page.goto('/Quiz/#/room/'+room);await expect(page.locator('.choice')).toHaveCount(4);await expect(page.locator('a[href^="https://sezac.sezarlabs.com/public/"]')).toHaveCount(0);
 for(const [q,choice] of [[question,0],[question,3],[question,null],[{...question,text:'Modified authored question'},0]]){
  state={...base,phase:'finished',review:[{question:q,correct:3,choice}]};
  await page.reload();await expect(page.locator('.scene-final')).toBeVisible();await expect(page.locator('a[href^="https://sezac.sezarlabs.com/public/"]')).toHaveCount(0);
 }
 expect(errors).toEqual([]);
});
