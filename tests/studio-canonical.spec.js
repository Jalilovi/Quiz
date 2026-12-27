import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
test.skip(process.env.VITE_QUIZ_STUDIO_CANONICAL_ONLY!=='true','canonical build only');
const canonical='https://studio.quizoo.sezarlabs.com';
const mirror='https://quizoo-studio.pages.dev';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const dist=resolve('dist-e2e');
test('Production origin guard blocks every auth route and stale auth on mirror; canonical gate has one CTA',async({browser})=>{
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const calls=[],errors=[];
 try{
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if([canonical,mirror].includes(u.origin)){
    const file=resolve(dist,u.pathname.slice(1)||'index.html');
    if(!file.startsWith(dist+sep))return r.fulfill({status:404});
    try{return await r.fulfill({body:await readFile(file),contentType:mime[extname(file)]||'application/octet-stream'})}catch{return r.fulfill({status:404})}
   }
   calls.push({origin:u.origin,path:u.pathname});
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
   const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,brand:getComputedStyle(document.querySelector('.qs-brand-text span')).display,small:[...document.querySelectorAll('.qs-access :is(a,button)')].filter(e=>e.getBoundingClientRect().width<44||e.getBoundingClientRect().height<44).map(e=>e.textContent),logoRight:document.querySelector('header .brand').getBoundingClientRect().right,navLeft:document.querySelector('header .nav-actions').getBoundingClientRect().left}));
   expect(geometry.width).toBeLessThanOrEqual(width);expect(geometry.brand).not.toBe('none');expect(geometry.small).toEqual([]);expect(geometry.logoRight).toBeLessThanOrEqual(geometry.navLeft);
   await page.screenshot({path:'.test-output/studio-login-'+width+'.png',fullPage:true});
  }
  await page.locator('[data-action=host-login]').click();
  await expect(page).toHaveURL(canonical+'/#/login');
  await expect(page.locator('[data-action=google]')).toBeVisible();
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
 }finally{await ctx.close()}
});
