import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
import {reportRoom,player1,reportFixture,detailFixture} from './studio-report-fixture.mjs';
test.describe('enabled report',()=>{
 test.skip(process.env.VITE_STUDIO_REPORTS!=='true','feature enabled isolated fixture only');
for(const [width,lang] of [[320,'ka'],[390,'tr'],[1366,'az']])test('Studio completed report '+width+' '+lang,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
 const calls=[];
 const errors=await mockSession(page,6,(name,body)=>{
  calls.push({name,body});
  if(name==='me')return {profile:{name:'Synthetic owner',avatar:'book'},canHost:true};
  if(name==='teacher')return {quizzes:[],rooms:[{id:reportRoom,title:reportFixture.title,phase:'finished',pin:'123456'},{id:id(88),title:'Live game',phase:'question',pin:'555555'}]};
  if(name==='studio_report'&&body.room===reportRoom)return {...reportFixture,detail:body.participant===player1?detailFixture:null};
 },lang);
 await page.goto('/#/quiz-studio/sessions');
 const completed=page.locator('.qs-row').filter({hasText:reportFixture.title});
 expect(await completed.locator('a').getAttribute('href')).toBe('#/studio-report/'+reportRoom);
 expect(await page.locator('.qs-row').filter({hasText:'Live game'}).locator('a').getAttribute('href')).toBe('#/host/'+id(88));
 await completed.locator('a').click();
 await expect(page.locator('.sr-title h1')).toHaveText(reportFixture.title);
 await expect(page.locator('.sr-legacy-link')).toHaveAttribute('href','https://quizoo.sezarlabs.com/#/host/'+reportRoom);
 await expect(page.locator('.sr-legacy-link')).toHaveAttribute('rel','noreferrer');
 const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await expect(page.locator('.sr-tabs button svg[aria-hidden=true]')).toHaveCount(3);
 await expect(page.locator('.sr-metric strong')).toHaveText(['2','810','50%',await page.evaluate(lang=>new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(2.5),lang)+' '+(lang==='tr'?'sn':lang==='az'?'san':'წმ')]);
 await expect(page.locator('.sr-coverage')).toContainText('1/2');
 await expect(page.locator('.sr-distribution-legend strong')).toHaveText(['2','1','1']);
 await expect(page.locator('.sr-info')).not.toHaveAttribute('open','');
 await expect(page.locator('.sr-info p').first()).not.toBeVisible();
 await page.locator('.sr-info summary').focus();
 await page.keyboard.press('Enter');
 await expect(page.locator('.sr-info p').first()).toBeVisible();
 await page.keyboard.press('Enter');
 await expect(page.locator('.sr-info p').first()).not.toBeVisible();
 await noOverflow();await page.screenshot({path:'.test-output/studio-report-summary-'+width+'.png'});
 await page.locator('[data-action="studio-report-tab"][data-id=players]').click();
 await expect(page.locator('.sr-player strong')).toHaveText(['#1 · Same name','#2 · Same name']);
 await noOverflow();await page.screenshot({path:'.test-output/studio-report-players-'+width+'.png'});
 await page.locator('[data-action="studio-report-player"][data-id="'+player1+'"]').click();
 await expect(page.locator('.sr-player b')).toHaveCount(2);
 await expect(page.locator('.sr-player b').first()).toContainText('+900');
 await expect(page.locator('.sr-player b').last()).toContainText('+720');
 await noOverflow();await page.screenshot({path:'.test-output/studio-report-detail-'+width+'.png'});
 await page.locator('[data-action="studio-report-filter"][data-id=wrong]').click();
 await expect(page.locator('.sr-player')).toHaveCount(0);
 await expect(page.locator('.sr-note[role=status]')).toBeVisible();
 await page.locator('[data-action="studio-report-filter"][data-id=all]').click();
 await expect(page.locator('.sr-player')).toHaveCount(2);
 await page.locator('[data-action="studio-report-tab"][data-id=questions]').click();
 await expect(page.locator('.sr-player strong')).toHaveText(['1. How much is 2+2?','2. Select the second option']);
 await page.locator('.sr-list details summary').first().click();
 await expect(page.locator('.sr-list details[open] progress')).toHaveCount(4);
 await noOverflow();await page.screenshot({path:'.test-output/studio-report-questions-'+width+'.png'});
 expect(calls.filter(x=>x.name==='studio_report').map(x=>x.body)).toEqual([{room:reportRoom,player_offset:0,participant:null},{room:reportRoom,player_offset:0,participant:player1}]);
 expect(errors).toEqual([]);
});
// Full visual matrix of the compact report and existing editor-independent route.
for(const width of [320,390,1366])for(const lang of ['az','tr','ka'])for(const theme of ['light','dark']){
 test('Compact report matrix '+width+' '+lang+' '+theme,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
  const errors=await mockSession(page,6,name=>name==='me'?{profile:{name:'Synthetic owner',avatar:'book'},canHost:true}:name==='studio_report'?reportFixture:undefined,lang);
  await page.goto('/#/studio-report/'+reportRoom);
  await expect(page.locator('.sr-title h1')).toHaveText(reportFixture.title);
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.locator('.sr-metric')).toHaveCount(4);
  await expect(page.locator('.sr-distribution-legend li')).toHaveCount(3);
  const report=page.locator('.sr-shell');
  const dims=await report.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,buttons:[...el.querySelectorAll('button,a,summary')].map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height})),screen:document.documentElement.scrollWidth}));
  expect(dims.scroll).toBeLessThanOrEqual(dims.width+1);
  expect(dims.screen).toBeLessThanOrEqual(width);
  expect(dims.buttons.every(b=>b.w>=44&&b.h>=44)).toBeTruthy();
  await page.screenshot({path:'.test-output/compact-'+width+'-'+lang+'-'+theme+'.png'});
  expect(errors).toEqual([]);
 });
}
test('Timing without measurements preserves no-data distinction and coverage',async({page})=>{
 const absent={...reportFixture,summary:{...reportFixture.summary,measuredCorrect:0,averageCorrectMs:null},players:reportFixture.players.map(p=>({...p,measured:0,averageCorrectMs:null})),questions:reportFixture.questions.map(q=>({...q,measured:0,averageCorrectMs:null}))};
 await mockSession(page,6,name=>name==='me'?{profile:{name:'Synthetic owner',avatar:'book'},canHost:true}:name==='studio_report'?absent:undefined,'tr');
 await page.goto('/#/studio-report/'+reportRoom);
 await expect(page.locator('.sr-metric strong').last()).toHaveText('—');
 await expect(page.locator('.sr-coverage')).toContainText('0/2');
 await expect(page.locator('.sr-coverage')).toContainText('Veri kaydedilmemiş');
});
test('Deep link anonymous gate and denied owner never leak report data',async({browser})=>{
 const anon=await browser.newPage();
 const calls=[];
 await anon.route('http://127.0.0.1:43898/**',r=>{calls.push(r.request().url());return r.abort()});
 await anon.goto('/#/studio-report/'+reportRoom);
 await expect(anon.locator('[data-action=host-login]')).toBeVisible();
 await expect(anon.locator('.sr-legacy-link')).toHaveCount(0);
 await anon.locator('[data-action=host-login]').click();
 await expect(anon).toHaveURL(/#\/login$/);
 expect(await anon.evaluate(()=>sessionStorage.getItem('quiz-create-after-login'))).toBe('report:'+reportRoom);
 expect(calls).toEqual([]);await anon.close();
 const denied=await browser.newPage();
 await mockSession(denied,6,name=>name==='me'?{profile:{name:'Other',avatar:'book'},canHost:true}:name==='studio_report'?null:undefined);
 await denied.goto('/#/studio-report/'+reportRoom);
 await expect(denied.locator('.sr-shell')).toHaveCount(0);
 await expect(denied.locator('.sr-legacy-link')).toHaveCount(0);
 await expect(denied.locator('#view')).toContainText('Hesabat hazır deyil');
 await expect(denied.getByText(reportFixture.title)).toHaveCount(0);
 await denied.close();
});
test('Stale report RPC after cross-tab account signout cannot restore private rows',async({browser})=>{
 const ctx=await browser.newContext();
 try{
  let started,unblock;
  const ready=new Promise(r=>started=r),held=new Promise(r=>unblock=r);
  await ctx.route('http://127.0.0.1:43898/**',async r=>{
   const url=new URL(r.request().url());
   if(url.pathname.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic owner',avatar:'book'},canHost:true}});
   if(url.pathname.endsWith('/quiz_studio_report')){started();await held;return r.fulfill({json:reportFixture}).catch(()=>{})}
   if(url.pathname.endsWith('/logout'))return r.fulfill({status:204,body:''});
   return r.abort();
  });
  const p=await ctx.newPage();
  await p.addInitScript(user=>{if(localStorage.getItem('report-seed'))return;localStorage.setItem('report-seed','1');localStorage.setItem('sb-127-auth-token',JSON.stringify({user,access_token:'fixture-token',refresh_token:'fixture-token',expires_at:Math.ceil(Date.now()/1000)+3600}))},{id:id(6),is_anonymous:false});
  await p.goto('/#/studio-report/'+reportRoom,{waitUntil:'commit'});
  await ready;
  const q=await ctx.newPage();await q.goto('/#/panel');await q.locator('[data-action=logout]').click();
  await expect(p.locator('[data-action=host-login]')).toBeVisible();
  unblock();
  await expect(p.getByText(reportFixture.title)).toHaveCount(0);
  await expect(p.locator('.sr-shell')).toHaveCount(0);
 }finally{await ctx.close()}
});

test('Synthetic Google PKCE resumes exact intended report room after anonymous login',async({page})=>{
 let redirects=0,tokens=0,reportRequests=0;
 await page.route('http://127.0.0.1:43898/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}});
  if(u.pathname.endsWith('/authorize')){
   redirects++;expect(u.searchParams.get('redirect_to')).toBe('http://127.0.0.1:43983/');
   expect(u.searchParams.get('code_challenge_method').toLowerCase()).toBe('s256');
   expect(u.searchParams.get('code_challenge')).toBeTruthy();
   return r.fulfill({status:302,headers:{location:'http://127.0.0.1:43983/?code=fixture-code'}});
  }
  if(u.pathname.endsWith('/token')){tokens++;expect(u.searchParams.get('grant_type')).toBe('pkce');return r.fulfill({json:{access_token:'fixture-token',refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user:{id:id(6),is_anonymous:false}}})}
  if(u.pathname.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic',avatar:'book'},canHost:true}});
  if(u.pathname.endsWith('/quiz_studio_report')){reportRequests++;expect(r.request().postDataJSON()).toEqual({room:reportRoom,player_offset:0,participant:null});return r.fulfill({json:reportFixture})}
  return r.abort();
 });
 await page.goto('/#/studio-report/'+reportRoom);
 await page.locator('[data-action=host-login]').click();
 await page.locator('[data-action=google]').click();
 await expect(page.locator('.sr-title h1')).toHaveText(reportFixture.title);
 await expect(page.locator('.sr-legacy-link')).toHaveAttribute('href','https://quizoo.sezarlabs.com/#/host/'+reportRoom);
 await expect(page.locator('.sr-legacy-link')).toHaveAttribute('rel','noreferrer');
 expect(page.url()).toBe('http://127.0.0.1:43983/#/studio-report/'+reportRoom);
 expect(redirects).toBe(1);expect(tokens).toBe(1);expect(reportRequests).toBe(1);
});
});
test('Disabled report feature keeps completed rooms on existing owner host route and never calls new RPC',async({page})=>{
 test.skip(process.env.VITE_STUDIO_REPORTS==='true','flag off build only');
 const calls=[];
 await mockSession(page,6,(name,body)=>{
  calls.push(name);
  if(name==='me')return {profile:{name:'Synthetic owner',avatar:'book'},canHost:true};
  if(name==='teacher')return {quizzes:[],rooms:[{id:reportRoom,title:reportFixture.title,phase:'finished'}]};
 });
 await page.goto('/#/quiz-studio/sessions');
 await expect(page.locator('.qs-row a')).toHaveAttribute('href','#/host/'+reportRoom);
 await page.goto('/#/studio-report/'+reportRoom);
 await expect(page).toHaveURL(/#\/quiz-studio\/sessions$/);
 expect(calls).not.toContain('studio_report');
});
