import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_QUIZ_STUDIO_APP!=='true'||process.env.QUIZOO_URL!=='http://127.0.0.1:43898','synthetic standalone Studio only');
const sourceOrigin='http://127.0.0.1:43883',targetOrigin='http://127.0.0.1:43884';
const owner=id(6);
const question={text:'Transfer question',options:['1','2','3','4'],correct:2,seconds:45,image:'https://example.invalid/figure.png',explanation:'Owned explanation',bonus:false,source:{id:'bank-1',kind:'official',url:'https://example.invalid/source.pdf',year:2026,number:'1',language:'az',originalLanguage:'ka'}};
const sourceKey='quiz-v3-drafts:'+owner+':00000000-0000-4000-8000-000000000999';
test('Independent Studio origin has its own PKCE account, explicit native backup transfer and no credential handoff',async({browser})=>{
 const ctx=await browser.newContext({viewport:{width:390,height:880},colorScheme:'dark',reducedMotion:'reduce'});
 try{
  const calls=[],saves=[];let authRedirect,tokenRequests=0;
  await ctx.route('http://127.0.0.1:43898/**',async r=>{
   const url=new URL(r.request().url()),req=r.request(),name=url.pathname.split('/quiz_').at(-1);
   calls.push({path:url.pathname,origin:req.headers().origin||''});
   if(url.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}});
   if(url.pathname.endsWith('/authorize')){
    authRedirect=url.searchParams.get('redirect_to');
    expect(authRedirect).toBe(targetOrigin+'/');
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
    expect(url.searchParams.get('code_challenge_method').toLowerCase()).toBe('s256');
    return r.fulfill({status:302,headers:{location:targetOrigin+'/?code=fixture-target-code'}});
   }
   if(url.pathname.endsWith('/token')){
    tokenRequests++;
    expect(url.searchParams.get('grant_type')).toBe('pkce');
    return r.fulfill({json:{access_token:'target-own-fixture',refresh_token:'target-refresh',token_type:'bearer',expires_in:3600,user:{id:owner,is_anonymous:false}}});
   }
   if(name==='me')return r.fulfill({json:{profile:{name:'Synthetic owner',avatar:'book'},role:null,canHost:true}});
   if(name==='teacher')return r.fulfill({json:{quizzes:[{id:id(20),title:'Same owner server quiz',questions:[question]}],rooms:[]}});
   if(name==='save'){saves.push(req.postDataJSON());return r.fulfill({json:id(21)})}
   return r.abort();
  });
  await ctx.route('https://example.invalid/**',r=>r.abort());
  const source=await ctx.newPage();
  await source.addInitScript(({owner,sourceKey,question})=>{
   if(location.origin!=='http://127.0.0.1:43883')return;
   if(localStorage.getItem('source-seeded'))return;
   localStorage.setItem('source-seeded','1');
   localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id:owner,is_anonymous:false},access_token:'source-own-fixture',refresh_token:'source-refresh',expires_at:Math.ceil(Date.now()/1000)+3600}));
   localStorage.setItem(sourceKey,JSON.stringify({time:1,data:{title:'Transfer from old Quizoo',questions:[question]}}));
  },{owner,sourceKey,question});
  await source.goto(sourceOrigin+'/Quiz/');
  await expect(source).toHaveURL(/#\/quiz-studio\/home$/);
  await expect(source).toHaveTitle('Quizoo Studio');
  await expect(source.getByText('Same owner server quiz')).toBeVisible();
  expect(await source.locator('.qs-mobile-back').getAttribute('href')).toBe('https://quizoo.sezarlabs.com/');
  await source.locator('.qs-side nav a[href="#/quiz-studio/drafts"]').click();
  await source.locator('[data-action=recover-draft]').click();
  await expect(source.locator('[name=title]')).toHaveValue('Transfer from old Quizoo');
  await source.locator('.wb-menu summary').click();
  const pending=source.waitForEvent('download');
  await source.locator('[data-wb=wbBackup]').click();
  const download=await pending;
  const native=await readFile(await download.path());
  expect(JSON.parse(native.toString()).format).toBe('quizoo-quiz');
  const original=await source.evaluate(key=>localStorage.getItem(key),sourceKey);
  const target=await ctx.newPage();
  const cspViolations=[];
  await target.exposeFunction('reportCspViolation',v=>cspViolations.push(v));
  await target.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.reportCspViolation({directive:e.violatedDirective,blocked:e.blockedURI})));
  await target.goto(targetOrigin+'/');
  await expect(target).toHaveURL(/#\/quiz-studio\/home$/);
  await expect(target.locator('[data-action=host-login]')).toBeVisible();
  expect(await target.evaluate(key=>({draft:localStorage.getItem(key),session:localStorage.getItem('sb-127-auth-token')}),sourceKey)).toEqual({draft:null,session:null});
  const before=calls.filter(x=>x.path.endsWith('quiz_teacher')).length;
  await target.locator('[data-action=host-login]').click();
  await target.locator('[data-action=google]').click();
  await expect(target.getByText('Same owner server quiz')).toBeVisible();
  expect(calls.filter(x=>x.path.endsWith('quiz_teacher')).length).toBeGreaterThan(before);
  expect(await target.evaluate(()=>JSON.parse(localStorage.getItem('sb-127-auth-token')).access_token)).toBe('target-own-fixture');
  expect(tokenRequests).toBe(1);
  expect(authRedirect).toBe(targetOrigin+'/');
  expect(target.url()).not.toContain('fixture-target-code');
  expect(target.url()).not.toContain('target-own-fixture');
  await target.locator('.qs-side nav a[href="#/quiz-studio/drafts"]').click();
  await expect(target.locator('.qs-row')).toHaveCount(0);
  target.once('dialog',d=>d.accept());
  await target.locator('[data-qs-import]').setInputFiles({name:'native.json',mimeType:'application/json',buffer:native});
  await expect(target.getByText('Transfer from old Quizoo')).toBeVisible();
  await target.locator('[data-action=recover-draft]').click();
  await expect(target.locator('[name=text]')).toHaveValue(question.text);
  await expect(target.locator('[name=seconds]')).toHaveValue('45');
  expect(saves).toHaveLength(0);
  await target.locator('[data-form=editor] button[type=submit]').click();
  await expect.poll(()=>saves.length).toBe(1);
  expect(saves[0]).toEqual({quiz_id:null,quiz_title:'Transfer from old Quizoo',items:[{text:question.text,options:question.options,correct:question.correct,seconds:question.seconds,image:question.image,explanation:question.explanation,bonus:false,source:{id:'bank-1',language:'az'}}]});
  expect(await source.evaluate(key=>localStorage.getItem(key),sourceKey)).toBe(original);
  await target.goto(targetOrigin+'/#/room/'+id(30));
  await expect(target).toHaveURL(/#\/quiz-studio\/home$/);
  expect(calls.some(x=>x.path.endsWith('quiz_student_room')||x.path.endsWith('quiz_join'))).toBe(false);
  expect(await target.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(cspViolations).toEqual([]);
  await target.screenshot({path:'.test-output/studio-origin-390.png'});
  await target.setViewportSize({width:320,height:844});
  const header=await target.evaluate(()=>({width:document.documentElement.scrollWidth,brand:getComputedStyle(document.querySelector('.qs-brand-text span')).display,logoRight:document.querySelector('header .brand').getBoundingClientRect().right,navLeft:document.querySelector('header .nav-actions').getBoundingClientRect().left}));
  expect(header.width).toBeLessThanOrEqual(320);
  expect(header.brand).not.toBe('none');
  expect(header.logoRight).toBeLessThanOrEqual(header.navLeft);
  await target.screenshot({path:'.test-output/studio-origin-320.png'});

 }finally{await ctx.close()}
});
