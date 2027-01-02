import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=process.env.SEZAC_CONTINUITY_ROOT;
test.skip(process.env.QUIZ_CONTINUITY_FIXTURE!=='true'||!root,'isolated explicit SezAc receiver fixture only');
const lessonBase='https://sezac.sezarlabs.com/public/';
const demo={text:'84-ün dörddə biri neçədir?',options:['18','20','24','21'],source:{id:'demo-m2',kind:'demo',originalLanguage:'az',language:'az'}};
const room='11111111-1111-4111-8111-111111111111';
const user='22222222-2222-4222-8222-222222222222';
async function mocks(page,locale='az',stateRef={current:null},question=demo){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({locale,user})=>{
   localStorage.setItem('quiz-language',locale);
   localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id:user,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Math.ceil(Date.now()/1000)+3600}))
 },{locale,user});
 // Deny any network destination not explicitly a local static/test RPC or intercepted SezAc file.
 await page.route('**/*',route=>new URL(route.request().url()).origin==='http://127.0.0.1:43983'?route.continue():route.abort());
 await page.route('http://127.0.0.1:54321/**',route=>{
  const path=new URL(route.request().url()).pathname;
  const result=x=>route.fulfill({json:x});
  if(path.endsWith('/quiz_me'))return result({profile:{name:'QA',avatar:'lamp'},canHost:true,role:null});
  if(path.endsWith('/quiz_teacher'))return result({rooms:[],quizzes:[]});
  if(path.endsWith('/quiz_student_room'))return result(stateRef.current);
  if(path.endsWith('/quiz_catalog'))return result([{id:'demo-m2',subject:'math',grade:6,topic:'numbers',difficulty:'normal',kind:'demo',language:'az',languages:['az','tr','ka']}]);
  if(path.endsWith('/quiz_bank_items'))return result([question]);
  if(path.endsWith('/quiz_practice_answer'))return result({correct:3,explanation:'84 ÷ 4 = 21.'});
  return route.abort()
 });
 return errors
}
async function finishPractice(page){
 await page.goto('/Quiz/#/practice');
 await page.locator('[name=subject]').selectOption('math');
 await page.locator('[name=grade]').selectOption('6');
 await expect(page.locator('[data-pick="demo-m2"]')).toBeChecked();
 await page.locator('[data-action="catalog-continue"]').click();
 await page.locator('[data-action="practice-answer"][data-id="0"]').click();
 await page.locator('[data-action="practice-next"]').click();
 await expect(page.locator('.score')).toHaveText('0 / 100');
}
const finalized=(question=demo)=>({phase:'finished',scoreVersion:3,position:1,total:1,score:0,name:'QA',avatar:'lamp',frame:'plain',serverTime:new Date().toISOString(),review:[{question,correct:3,choice:0}]});
test('actual V3 active and finished route never suggests historical/demo or forged authored question',async({page})=>{
 const state={current:{...finalized(),phase:'question',starts:new Date(Date.now()-1000).toISOString(),ends:new Date(Date.now()+59000).toISOString(),question:demo,choice:null}};
 const errors=await mocks(page,'az',state);
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('[data-action=answer]')).toHaveCount(4);
 await expect(page.locator('a[href^="'+lessonBase+'"]')).toHaveCount(0);
 state.current=finalized();await page.reload();
 await expect(page.locator('.result-review')).toHaveCount(1);
 await expect(page.locator('a[href^="'+lessonBase+'"]')).toHaveCount(0);
 state.current=finalized({text:'Different authored question',options:['A','B','C','D'],source:{id:'demo-m2',kind:'demo',language:'az',originalLanguage:'az',topicId:'math.fractions'}});
 await page.reload();await expect(page.locator('.result-review')).toHaveCount(1);
 await expect(page.locator('a[href^="'+lessonBase+'"]')).toHaveCount(0);
 expect(errors).toEqual([]);
});
const practiceEnabled=process.env.VITE_PRACTICE==='true',secureEnabled=process.env.VITE_SEZAC_SECURE==='true';
for(const [locale,width,heading] of [['az',1440,'Kəsrlər'],['ka',360,'წილადები']]){
 test('historical exact '+locale+' practice link or flag-off gate, real SezAc receiver',async({page})=>{
  await page.setViewportSize({width,height:850});
  const errors=await mocks(page,locale);
  if(!practiceEnabled){
   await page.goto('/Quiz/#/practice');await expect(page).not.toHaveURL(/#\/practice/);
   await expect(page.locator('a[href^="'+lessonBase+'"]')).toHaveCount(0);return
  }
  const nav=[];
  await page.route(lessonBase+'**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.isNavigationRequest()){nav.push(url.href);expect(req.method()).toBe('GET');expect(req.postData()).toBeNull();expect(await req.headerValue('referer')).toBeNull();expect(await req.headerValue('authorization')).toBeNull();expect(await req.headerValue('cookie')).toBeNull()}
   const suffix=decodeURIComponent(url.pathname.slice('/public/'.length))||'index.html',file=resolve(root,suffix);
   if(!file.startsWith(root+sep))return route.abort();
   const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2'}[extname(file)]||'application/octet-stream';
   try{return route.fulfill({body:await readFile(file),contentType:mime})}catch{return route.fulfill({status:404,body:''})}
  });
  await finishPractice(page);
  const link=page.locator('a[href^="'+lessonBase+'"]');
  if(!secureEnabled){await expect(link).toHaveCount(0);return}
  await expect(link).toHaveCount(1);await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(link).toHaveAttribute('href',lessonBase+'?continuity=1&lang='+locale+'#/lessons/fractions');
  await link.click();
  await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await expect(page).toHaveURL(lessonBase+'#/lessons/fractions');
  expect(nav).toHaveLength(1);
  expect([...new URL(nav[0]).searchParams]).toEqual([['continuity','1'],['lang',locale]]);
  expect(await page.evaluate(()=>localStorage.getItem('sezac-language'))).toBeNull();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(errors).toEqual([]);
 });
}
test('historical practice with edited text retaining demo source ID is not linked',async({page})=>{
 test.skip(!practiceEnabled,'Practice off');
 await mocks(page,'az',{current:null},{...demo,text:'Edited text, same source metadata'});
 await finishPractice(page);await expect(page.locator('a[href^="'+lessonBase+'"]')).toHaveCount(0);
});
