import {test,expect} from '@playwright/test';
const liveOnly=process.env.VITE_QUIZ_V3==='true'&&process.env.VITE_PRACTICE!=='true';
for(const [language,width,live,practice] of [
 ['az',1366,'öz quizini hazırla','öz sürətinlə məşq'],
 ['tr',390,'kendi quizini hazırla','kendi hızında pratik'],
 ['ka',390,'შექმენი საკუთარი ქვიზი','ტემპით']
])test('Accurate home copy '+language,async({page})=>{
 await page.setViewportSize({width,height:840});
 await page.addInitScript(lang=>localStorage.setItem('quiz-language',lang),language);
 await page.route('http://127.0.0.1:54321/**',r=>r.abort());
 await page.goto('/Quiz/#/');
 await expect(page.locator('meta[name=description]')).toHaveAttribute('content','Quizoo — canlı quizlər və oyun otaqları.');
 if(liveOnly){
  await expect(page.locator('.intro p')).toContainText(live);
  await expect(page.locator('.intro p')).not.toContainText(practice);
  await expect(page.locator('.paths a[href="#/practice"]')).toHaveCount(0);
 }else{
  await expect(page.locator('.intro p')).toHaveText(/.+/);
  await expect(page.locator('.intro p')).not.toContainText(live);
 }
});
