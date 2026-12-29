import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_QUIZ_STUDIO_CANONICAL_ONLY!=='true','canonical build only');
const canonical='https://studio.quizoo.sezarlabs.com';
const mirror='https://quizoo-studio.pages.dev';
const backend=process.env.QUIZ_CANONICAL_TEST_BACKEND||'http://127.0.0.1:43898';
if(!['http://127.0.0.1:43898','https://studio-backend.invalid'].includes(backend))throw Error('Synthetic backend only');
const explicitHandoff=process.env.QUIZ_CANONICAL_TEST_HANDOFF==='true';
// Some isolated Chromium proxies cannot intercept a fulfilled cross-origin 302.
// This optional fixture proves PKCE callback processing, not redirect transport.
if(explicitHandoff&&backend!=='https://studio-backend.invalid')throw Error('Explicit handoff requires the isolated HTTPS fixture');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const dist=resolve('dist-e2e');
test('Production origin guard blocks every auth route and stale auth on mirror; canonical gate has one CTA',async({browser})=>{
 test.skip(process.env.VITE_STUDIO_AUTH_READY!=='true','ready auth build only');
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const calls=[],errors=[];let authRedirect,tokenRequests=0;
 try{
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if([canonical,mirror].includes(u.origin)){
    const file=resolve(dist,u.pathname.slice(1)||'index.html');
    if(!file.startsWith(dist+sep))return r.fulfill({status:404});
    try{return await r.fulfill({body:await readFile(file),contentType:mime[extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404})}
   }
   calls.push({origin:u.origin,path:u.pathname});
   if(u.origin===backend){
    if(u.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}});
    if(u.pathname.endsWith('/authorize')){
     authRedirect=u.searchParams.get('redirect_to');
     expect(authRedirect).toBe(canonical+'/');
     expect(u.searchParams.get('code_challenge')).toBeTruthy();
     expect(u.searchParams.get('code_challenge_method')?.toLowerCase()).toBe('s256');
     if(explicitHandoff)return r.fulfill({status:200,contentType:'text/html',body:'<h1>Isolated mocked authorization</h1>'});
     return r.fulfill({status:302,headers:{location:canonical+'/?code=ready-synthetic-code'}});
    }
    if(u.pathname.endsWith('/token')){
     tokenRequests++;
     return r.fulfill({json:{access_token:'ready-synthetic-token',refresh_token:'ready-synthetic-refresh',token_type:'bearer',expires_in:3600,user:{id:id(6),is_anonymous:false}}});
    }
    if(u.pathname.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic owner',avatar:'book'},role:null,canHost:true}});
    if(u.pathname.endsWith('/quiz_teacher'))return r.fulfill({json:{quizzes:[{id:id(20),title:'Canonical test quiz',questions:[]}],rooms:[]}});
   }
   return r.abort(); // never calls real service
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({mirror})=>{
   if(location.origin!==mirror)return;
   sessionStorage.setItem('quiz-google-pending','1');
   localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id:'stale-fixture'},access_token:'fake',refresh_token:'fake',expires_at:1}));
  },{mirror});
  await page.goto(mirror+'/?code=fixture-unsafe#/login');
  await expect(page).toHaveURL(mirror+'/#/quiz-studio/home');
  await expect(page.locator('.qs-canonical-link')).toHaveAttribute('href',canonical+'/');
  await expect(page.locator('[data-action=host-login]')).toHaveCount(0);
  await expect(page.locator('.profile-shortcut')).toHaveCount(0);
  await page.evaluate(()=>location.hash='#/login');
  await expect(page).toHaveURL(mirror+'/#/quiz-studio/home');
  await page.evaluate(()=>location.hash='#/panel');
  await expect(page).toHaveURL(mirror+'/#/quiz-studio/home');
  expect(calls).toEqual([]);
  await page.screenshot({path:'.test-output/studio-mirror-390.png'});
  await page.locator('.qs-canonical-link').click();
  await expect(page).toHaveURL(canonical+'/#/quiz-studio/home');
  await expect(page.locator('[data-action=host-login]')).toBeVisible();
  await expect(page.locator('[data-action=host-login]')).toHaveCount(1);
  await expect(page.locator('.profile-shortcut')).toHaveCount(0);
  await expect(page.locator('.qs-access-return')).toHaveAttribute('href','https://quizoo.sezarlabs.com/');
  expect(calls).toEqual([]);
  for(const [width,lang,theme] of [[320,'ka','dark'],[390,'tr','dark'],[1366,'az','light']]){
   await page.setViewportSize({width,height:width===1366?900:844});
   await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
   await page.evaluate(lang=>localStorage.setItem('quiz-language',lang),lang);
   await page.reload();
   await expect(page.locator('.qs-access')).toBeVisible();
   await expect(page.locator('html')).toHaveAttribute('lang',lang);
   await expect(page.locator('.language-menu summary')).toHaveAccessibleName(new RegExp(' · '+lang.toUpperCase()+'$'));
   const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,brand:getComputedStyle(document.querySelector('.qs-brand-text span')).display,small:[...document.querySelectorAll('.qs-access :is(a,button)')].filter(e=>e.getBoundingClientRect().width<44||e.getBoundingClientRect().height<44).map(e=>e.textContent),logoRight:document.querySelector('header .brand').getBoundingClientRect().right,navLeft:document.querySelector('header .nav-actions').getBoundingClientRect().left}));
   expect(geometry.width).toBeLessThanOrEqual(width);expect(geometry.brand).not.toBe('none');expect(geometry.small).toEqual([]);expect(geometry.logoRight).toBeLessThanOrEqual(geometry.navLeft);
   await page.screenshot({path:'.test-output/studio-login-'+width+'.png',fullPage:true});
  }
  await page.locator('[data-action=host-login]').click();
  await expect(page).toHaveURL(canonical+'/#/login');
  await expect(page.locator('[data-action=google]')).toBeVisible();
  expect(calls).toEqual([]);
  await page.locator('[data-action=google]').click();
  if(explicitHandoff){await expect(page.locator('h1')).toHaveText('Isolated mocked authorization');expect(authRedirect).toBe(canonical+'/');await page.goto(canonical+'/?code=ready-synthetic-code');}
  await expect(page).toHaveURL(canonical+'/#/quiz-studio/home');
  await expect(page.getByText('Canonical test quiz')).toBeVisible();
  expect(authRedirect).toBe(canonical+'/');expect(tokenRequests).toBe(1);
  expect(calls.every(c=>c.origin===backend)).toBe(true);
  expect(page.url()).not.toContain('ready-synthetic-code');
  expect(errors).toEqual([]);
 }finally{await ctx.close()}
});

test('Pending production canonical gate never restores auth or exposes login, including spoofed callbacks',async({browser})=>{
 test.skip(process.env.VITE_STUDIO_AUTH_READY==='true','pending auth build only');
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),calls=[],errors=[];
 try{
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if([canonical,mirror].includes(u.origin)){
    const file=resolve(dist,u.pathname.slice(1)||'index.html');
    if(!file.startsWith(dist+sep))return r.fulfill({status:404});
    try{return await r.fulfill({body:await readFile(file),contentType:mime[extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404})}
   }
   calls.push({origin:u.origin,path:u.pathname});return r.abort();
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id:'stale-fixture'},access_token:'fake',refresh_token:'fake',expires_at:1}));sessionStorage.setItem('quiz-google-pending','1')});
  await page.goto(mirror+'/?code=fixture-unsafe#/reset-password');
  await expect(page).toHaveURL(mirror+'/#/quiz-studio/home');
  await expect(page.locator('.qs-canonical-link')).toHaveAttribute('href',canonical+'/');
  await expect(page.locator('[data-action=host-login]')).toHaveCount(0);
  await page.locator('.qs-canonical-link').click();
  await expect(page).toHaveURL(canonical+'/#/quiz-studio/home');
  await expect(page.locator('.qs-access-notice')).toBeVisible();
  await expect(page.locator('.qs-pending-return')).toHaveAttribute('href','https://quizoo.sezarlabs.com/');
  await expect(page.locator('[data-action=host-login], .profile-shortcut, .qs-canonical-link')).toHaveCount(0);
  for(const route of ['login','panel','reset-password','profile','editor','host/fixture']){
   await page.evaluate(route=>location.hash='#/'+route,route);
   await expect(page).toHaveURL(canonical+'/#/quiz-studio/home');
  }
  await page.goto(canonical+'/?code=fixture-unsafe#/login');
  await expect(page).toHaveURL(canonical+'/#/quiz-studio/home');
  expect(calls).toEqual([]);expect(errors).toEqual([]);
  for(const [width,lang,theme] of [[320,'ka','dark'],[390,'tr','dark'],[1366,'az','light']]){
   await page.setViewportSize({width,height:width===1366?900:844});
   await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
   await page.evaluate(lang=>localStorage.setItem('quiz-language',lang),lang);
   await page.reload();
   await expect(page.locator('html')).toHaveAttribute('lang',lang);
   await expect(page.locator('.language-menu summary')).toHaveAccessibleName(new RegExp(' · '+lang.toUpperCase()+'$'));
   await expect(page.locator('.qs-pending-return')).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await page.screenshot({path:'.test-output/studio-pending-'+width+'.png',fullPage:true});
  }
  expect(calls).toEqual([]);expect(errors).toEqual([]);
 }finally{await ctx.close()}
});
