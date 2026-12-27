import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_QUIZ_STUDIO!=='true'||process.env.QUIZOO_URL!=='http://127.0.0.1:43898','synthetic Studio-enabled only');
const question={text:'2 + 2?',options:['4','5','6','7'],correct:0,seconds:20,image:'',explanation:'Owned answer'};
const quiz={id:id(20),title:'Saved quiz',questions:[question]};
const otherDraft={title:'Another account private draft',questions:[question]};
const backup={format:'quizoo-studio-local',version:1,quizzes:[{id:'ignored',title:'Imported study',state:'ready',demo:false,updated:'2026-12-26T00:00:00.000Z',questions:[{id:'ignored-question',prompt:'Three plus two?',answers:['5','6','7','8'],correct:0,seconds:25}]}]};
for(const [width,lang] of [[360,'ka'],[390,'tr'],[1366,'az']])test('Studio owner workspace '+width+' '+lang,async({page})=>{
 await page.setViewportSize({width,height:880});
 await page.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
 const calls=[],saves=[];
 const errors=await mockSession(page,6,(name,body)=>{
  calls.push(name);
  if(name==='me')return {profile:{name:'Owner',avatar:'book'},role:'student',canHost:true};
  if(name==='teacher')return {quizzes:[quiz],rooms:[{id:id(30),title:'Owned session',phase:'finished',pin:'123456'}]};
  if(name==='save'){saves.push(body);return id(22)}
 },lang);
 await page.addInitScript(({other,own,question})=>{
  localStorage.setItem('quiz-v3-drafts:'+other+':00000000-0000-4000-8000-000000000998',JSON.stringify({time:Date.now(),data:question}));
  localStorage.setItem('quiz-v3-drafts:'+own+':00000000-0000-4000-8000-000000000997',JSON.stringify({time:Date.now(),data:{...question,title:'Owner draft'}}));
 },{other:id(5),own:id(6),question:otherDraft});
 await page.goto('/Quiz/#/');
 await expect(page.locator('.intro p')).toContainText(({az:'öz quizini hazırla',tr:'kendi quizini hazırla',ka:'შექმენი საკუთარი ქვიზი'})[lang]);
 const route=(tab)=>page.locator('.qs-side nav a[href="#/quiz-studio/'+tab+'"]');
 await page.locator('.qs-home-link').click();
 await expect(page.locator('.qs-shell')).toBeVisible();
 await expect(page.locator('.qs-overview b')).toHaveText(['1','1','1']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.screenshot({path:'.test-output/studio-home-'+width+'.png'});
 await route('quizzes').click();
 await expect(page.locator('.qs-row-title strong')).toHaveText(['Saved quiz']);
 await page.locator('[name=qs-search]').fill('does not exist');
 await expect(page.locator('[data-qs-item]').first()).toBeHidden();
 await expect(page.locator('[data-qs-search-empty]')).toBeVisible();
 await page.locator('[name=qs-search]').fill('Saved');
 await expect(page.locator('[data-qs-item]').first()).toBeVisible();
 await page.locator('[data-action=edit-quiz]').click();
 await expect(page.locator('[name=text]')).toHaveValue(question.text);
 await page.locator('[name=title]').fill('Saved quiz revised locally');
 await page.locator('.qs-editor-back').click();
 await expect(page.locator('.qs-shell')).toBeVisible();
 await route('drafts').click();
 await expect(page.locator('.qs-row-title strong')).toContainText(['Saved quiz revised locally','Owner draft']);
 await expect(page.getByText('Another account private draft')).toHaveCount(0);
 // Import rejects unknown keys and never writes to a server.
 const file=page.locator('[data-qs-import]');
 await file.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...backup,owner:'evil'}))});
 await expect(page.locator('#view')).not.toHaveAttribute('aria-busy','true');
 await expect(page.locator('.qs-row')).toHaveCount(2);
 page.once('dialog',d=>d.dismiss());
 await file.setInputFiles({name:'foundation-cancel.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await expect(page.locator('#view')).not.toHaveAttribute('aria-busy','true');
 await expect(page.locator('.qs-row')).toHaveCount(2);
 page.once('dialog',d=>d.accept());
 await file.setInputFiles({name:'foundation.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await expect(page.locator('.qs-row')).toHaveCount(3);
 expect(saves).toHaveLength(0);
 await page.locator('.qs-row').filter({hasText:'Imported study'}).locator('[data-action=recover-draft]').click();
 await expect(page.locator('[name=text]')).toHaveValue('Three plus two?');
 await expect(page.locator('[name=seconds]')).toHaveValue('25');
 await page.reload();
 await expect(page.locator('[name=title]')).toHaveValue('Imported study');
 await page.locator('[data-form=editor] button[type=submit]').click();
 await expect.poll(()=>saves.length).toBe(1);
 expect(saves[0]).toEqual({quiz_id:null,quiz_title:'Imported study',items:[{text:'Three plus two?',options:['5','6','7','8'],correct:0,seconds:25,image:'',explanation:''}]});
 await page.locator('.qs-editor-back').click();
 await route('sessions').click();
 await expect(page.locator('.qs-row-title strong')).toHaveText(['Owned session']);
 await expect(page.locator('.qs-row a[href="#/host/'+id(30)+'"]')).toBeVisible();
 expect(calls.some(x=>x==='open'||x==='join'||x==='management')).toBe(false);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.screenshot({path:'.test-output/studio-session-'+width+'.png'});
 expect(errors).toEqual([]);
 const other=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).data.title,'quiz-v3-drafts:'+id(5)+':00000000-0000-4000-8000-000000000998');
 expect(other).toBe(otherDraft.title);
});
test('Studio anonymous gate does not fetch owned data',async({page})=>{
 const calls=[];
 await page.route('http://127.0.0.1:43898/**',r=>{calls.push(r.request().url());return r.abort()});
 await page.goto('/Quiz/#/quiz-studio/drafts');
 await expect(page.locator('[data-action=host-login]')).toBeVisible();
 await expect(page.locator('.qs-shell')).toHaveCount(0);
 await page.locator('[data-action=host-login]').click();
 await expect(page).toHaveURL(/#\/login$/);
 expect(await page.evaluate(()=>sessionStorage.getItem('quiz-create-after-login'))).toBe('studio');
 expect(calls).toEqual([]);
});
test('Studio verified account gate denies unauthorized user',async({page})=>{
 const calls=[];
 await mockSession(page,5,name=>{
  calls.push(name);
  if(name==='me')return {profile:{name:'Not approved',avatar:'book'},role:'student',canHost:false};
 });
 await page.goto('/Quiz/#/quiz-studio/home');
 await expect(page.getByRole('heading',{name:'Quizoo Studio'})).toBeVisible();
 await expect(page.locator('.qs-shell')).toHaveCount(0);
 expect(calls).not.toContain('teacher');
});
test('Studio login resumes the same-origin workspace through a synthetic PKCE callback',async({page})=>{
 let redirect,tokenCalls=0,listCalls=0;
 await page.route('http://127.0.0.1:43898/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}});
  if(u.pathname.endsWith('/authorize')){
   redirect=u.searchParams;
   return r.fulfill({status:302,headers:{location:new URL('/Quiz/?code=fixture-studio-code',page.url()).href}});
  }
  if(u.pathname.endsWith('/token')){
   tokenCalls++;
   if(u.searchParams.get('grant_type')!=='pkce')return r.abort();
   return r.fulfill({json:{access_token:'fixture-studio-token',refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user:{id:id(6),is_anonymous:false}}});
  }
  if(u.pathname.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true}});
  if(u.pathname.endsWith('/quiz_teacher')){listCalls++;return r.fulfill({json:{quizzes:[],rooms:[]}})}
  return r.abort();
 });
 await page.goto('/Quiz/#/quiz-studio/home');
 await page.locator('[data-action=host-login]').click();
 await page.locator('[data-action=google]').click();
 await expect(page.locator('.qs-shell')).toBeVisible();
 expect(redirect.get('code_challenge')).toBeTruthy();
 expect(redirect.get('code_challenge_method').toLowerCase()).toBe('s256');
 expect(redirect.get('redirect_to')).toBe(new URL('/Quiz/',page.url()).href);
 expect(tokenCalls).toBe(1);
 expect(listCalls).toBe(1);
 expect(page.url()).toMatch(/\/Quiz\/#\/quiz-studio\/home$/);
 expect(page.url()).not.toContain('fixture-studio');
});
test('Studio clears private rows when a second tab signs the account out',async({browser})=>{
 const ctx=await browser.newContext();
 try{
  const calls=[];
  await ctx.route('http://127.0.0.1:43898/**',async r=>{
   const path=new URL(r.request().url()).pathname;
   calls.push(path);
   if(path.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true}});
   if(path.endsWith('/quiz_teacher'))return r.fulfill({json:{quizzes:[quiz],rooms:[]}});
   if(path.endsWith('/logout'))return r.fulfill({status:204,body:''});
   return r.abort();
  });
  const studio=await ctx.newPage();
  await studio.addInitScript(user=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user,access_token:'fixture-signout',refresh_token:'fixture-signout',expires_at:Math.ceil(Date.now()/1000)+3600})),{id:id(6),is_anonymous:false});
  await studio.goto('/Quiz/#/quiz-studio/home');
  await expect(studio.getByText('Saved quiz',{exact:true})).toBeVisible();
  const logout=await ctx.newPage();
  await logout.goto('/Quiz/#/panel');
  await logout.locator('[data-action=logout]').click();
  await expect(logout).toHaveURL(/#\/$/);
  await expect(studio.locator('.qs-shell')).toHaveCount(0);
  await expect(studio.getByText('Saved quiz',{exact:true})).toHaveCount(0);
  await expect(studio.locator('[data-action=host-login]')).toBeVisible();
  expect(calls.filter(x=>x.endsWith('/logout'))).toHaveLength(1);
 }finally{await ctx.close()}
});
test('Studio ignores stale private RPC response after another tab signs out',async({browser})=>{
 const ctx=await browser.newContext();
 try{
  let unblock,started;
  const held=new Promise(resolve=>{unblock=resolve});
  const ready=new Promise(resolve=>{started=resolve});
  await ctx.route('http://127.0.0.1:43898/**',async r=>{
   const path=new URL(r.request().url()).pathname;
   if(path.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true}});
   if(path.endsWith('/quiz_teacher')){
    started();await held;
    return r.fulfill({json:{quizzes:[quiz],rooms:[]}}).catch(()=>{});
   }
   if(path.endsWith('/logout'))return r.fulfill({status:204,body:''});
   return r.abort();
  });
  const studio=await ctx.newPage();
  await studio.addInitScript(user=>localStorage.setItem('sb-127-auth-token',JSON.stringify({user,access_token:'fixture-stale',refresh_token:'fixture-stale',expires_at:Math.ceil(Date.now()/1000)+3600})),{id:id(6),is_anonymous:false});
  await studio.goto('/Quiz/#/quiz-studio/quizzes',{waitUntil:'commit'});
  await ready;
  const logout=await ctx.newPage();await logout.goto('/Quiz/#/panel');
  await logout.locator('[data-action=logout]').click();
  await expect(studio.locator('[data-action=host-login]')).toBeVisible();
  unblock();
  await expect(studio.getByText('Saved quiz',{exact:true})).toHaveCount(0);
  await expect(studio.locator('.qs-shell')).toHaveCount(0);
 }finally{await ctx.close()}
});
const massBackup=(n,questions=100)=>({format:'quizoo-studio-local',version:1,quizzes:Array.from({length:n},(_,i)=>({
 id:'mass-'+i,title:'Study '+i,state:'ready',demo:false,updated:'2026-12-26T00:00:00.000Z',
 questions:Array.from({length:questions},(_,q)=>({id:'q'+q,prompt:'Q?',answers:['A','B','C','D'],correct:0,seconds:20}))
}))});
const importFile=async(page,file)=>{
 page.once('dialog',d=>d.accept());
 await page.locator('[data-qs-import]').setInputFiles({name:'mass.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 await expect(page.locator('#view')).not.toHaveAttribute('aria-busy','true',{timeout:45000});
};
test('Studio 250×100 import is all-or-nothing and measured',async({page})=>{
 test.setTimeout(150000);
 await mockSession(page,6,name=>{
  if(name==='me')return {profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true};
  if(name==='teacher')return {quizzes:[],rooms:[]};
 });
 await page.addInitScript(()=>{
  window.__studioQuotaErrors=0;
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   try{return set.call(this,k,v)}catch(error){
    if(String(k).startsWith('quiz-v3-drafts:')||String(k).startsWith('quiz-v3-import:'))window.__studioQuotaErrors++;
    throw error;
   }
  };
 });
 await page.goto('/Quiz/#/quiz-studio/drafts');
 await expect(page.locator('[data-qs-import]')).toBeVisible();
 expect(await page.evaluate(()=>!!navigator.locks&&!!crypto.subtle)).toBe(true);
 const backup=massBackup(250);const bytes=Buffer.byteLength(JSON.stringify(backup));const start=Date.now();
 await importFile(page,backup);
 const count=await page.locator('.qs-row').count();
 const snapshot=await page.evaluate(()=>{
  const keys=Object.keys(localStorage);
  const drafts=keys.filter(k=>k.startsWith('quiz-v3-drafts:'));
  const tx=keys.filter(k=>k.startsWith('quiz-v3-import:')).map(k=>JSON.parse(localStorage.getItem(k)).state);
  return {drafts:drafts.length,tx,quotaErrors:window.__studioQuotaErrors};
 });
 expect([0,250]).toContain(count);
 expect(snapshot.drafts).toBe(count);
 if(!count)expect(snapshot.quotaErrors).toBeGreaterThan(0);
 expect(snapshot.tx).toEqual(count===250?['committed']:[]);
 console.log('Studio boundary',JSON.stringify({quizzes:250,questions:25000,bytes,outcome:count===250?'committed':'capacity rejected',ms:Date.now()-start}));
 if(count===250){
  await importFile(page,backup);
  await expect(page.locator('.qs-row')).toHaveCount(250);
 }
});
test('Studio browser quota fault preserves old drafts and retry has no duplicates',async({page})=>{
 await mockSession(page,6,name=>{
  if(name==='me')return {profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true};
  if(name==='teacher')return {quizzes:[],rooms:[]};
 });
 await page.addInitScript(({owner,question})=>{
  localStorage.setItem('quiz-v3-drafts:'+owner+':00000000-0000-4000-8000-000000000997',JSON.stringify({time:1,data:{title:'Preserved',questions:[question]}}));
 },{owner:id(6),question});
 await page.goto('/Quiz/#/quiz-studio/drafts');
 await expect(page.locator('.qs-row')).toHaveCount(1);
 // Fill only this synthetic origin until Chrome's real quota rejects a write.
 const fill=await page.evaluate(()=>{
  let size=0;
  for(let k=0;k<120;k++){
   try{const next=size+50000;localStorage.setItem('studio-quota-fixture','x'.repeat(next));size=next}catch{return {size,rejected:true}}
  }
  return {size,rejected:false};
 });
 expect(fill.rejected).toBe(true);
 const backup=massBackup(20);
 await importFile(page,backup);
 await expect(page.locator('.qs-row')).toHaveCount(1);
 await expect(page.getByText('Preserved',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('quiz-v3-import:')).length)).toBe(0);
 await page.evaluate(()=>localStorage.removeItem('studio-quota-fixture'));
 await importFile(page,backup);
 await expect(page.locator('.qs-row')).toHaveCount(21);
 await importFile(page,backup);
 await expect(page.locator('.qs-row')).toHaveCount(21);
 console.log('Studio quota recovery',JSON.stringify({filledChars:fill.size,existing:1,imported:20,duplicateCopies:0}));
});
test('Studio compact 320px navigation keeps all touch targets honest',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
 await mockSession(page,6,name=>{
  if(name==='me')return {profile:{name:'Synthetic',avatar:'book'},role:null,canHost:true};
  if(name==='teacher')return {quizzes:[quiz],rooms:[]};
 },'ka');
 await page.goto('/Quiz/#/quiz-studio/home');
 await expect(page.locator('.qs-shell')).toBeVisible();
 await expect(page.locator('.qs-mobile-back')).toBeVisible();
 await expect(page.locator('.qs-side .qs-back')).toBeHidden();
 const measures=await page.evaluate(()=>({
  width:document.documentElement.scrollWidth,
  nav:Math.ceil(document.querySelector('.qs-side').getBoundingClientRect().height),
  small:[...document.querySelectorAll('.qs-side nav a,.qs-mobile-back')].map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})).filter(x=>x.width<44||x.height<44),
  header:(()=>{const rects=[...document.querySelectorAll('#app>header .brand,#app>header .nav-actions summary,#app>header .theme-button,#app>header .profile-shortcut')].map(el=>el.getBoundingClientRect()).filter(x=>x.width&&x.height).sort((a,b)=>a.x-b.x);return rects.flatMap((r,i)=>i&&rects[i-1].right>r.left+1?[i]:[])})()
 }));
 expect(measures.width).toBeLessThanOrEqual(320);
 expect(measures.nav).toBeLessThanOrEqual(82);
 expect(measures.small).toEqual([]);
 expect(measures.header).toEqual([]);
 await page.screenshot({path:'.test-output/studio-home-320.png'});
 console.log('Studio compact nav',JSON.stringify(measures));
});
test('Studio account switch reloads into the new authorized account, never the old drafts',async({browser})=>{
 const ctx=await browser.newContext();
 try{
  await ctx.route('http://127.0.0.1:43898/**',async r=>{
   const u=new URL(r.request().url()),isB=(r.request().headers().authorization||'').includes('fixture-b-token');
   if(u.pathname.endsWith('/quiz_me'))return r.fulfill({json:{profile:{name:isB?'New owner':'Old owner',avatar:'book'},role:null,canHost:true}});
   if(u.pathname.endsWith('/quiz_teacher'))return r.fulfill({json:{quizzes:[{...quiz,id:isB?id(21):id(20),title:isB?'New private quiz':'Old private quiz'}],rooms:[]}});
   if(u.pathname.endsWith('/logout'))return r.fulfill({status:204,body:''});
   if(u.pathname.endsWith('/settings'))return r.fulfill({json:{external:{google:true}}});
   if(u.pathname.endsWith('/authorize'))return r.fulfill({status:302,headers:{location:'http://127.0.0.1:43883/Quiz/?code=fixture-b-code'}});
   if(u.pathname.endsWith('/token'))return r.fulfill({json:{access_token:'fixture-b-token',refresh_token:'fixture-b-refresh',token_type:'bearer',expires_in:3600,user:{id:id(7),is_anonymous:false}}});
   return r.abort();
  });
  const a=await ctx.newPage();
  await a.addInitScript(({owner,other,question})=>{
   if(localStorage.getItem('studio-switch-seeded'))return;
   localStorage.setItem('studio-switch-seeded','1');
   localStorage.setItem('sb-127-auth-token',JSON.stringify({user:{id:owner,is_anonymous:false},access_token:'fixture-a-token',refresh_token:'fixture-a-refresh',expires_at:Math.ceil(Date.now()/1000)+3600}));
   for(const [n,title] of [[owner,'Old private draft'],[other,'New private draft']])localStorage.setItem('quiz-v3-drafts:'+n+':00000000-0000-4000-8000-000000000997',JSON.stringify({time:1,data:{title,questions:[question]}}));
  },{owner:id(6),other:id(7),question});
  await a.goto('/Quiz/#/quiz-studio/home');
  await expect(a.getByText('Old private quiz',{exact:true})).toBeVisible();
  const b=await ctx.newPage();await b.goto('/Quiz/#/panel');
  await b.locator('[data-action=logout]').click();
  await expect(a.locator('[data-action=host-login]')).toBeVisible();
  await b.locator('.qs-home-link').click();
  await b.locator('[data-action=host-login]').click();
  await b.locator('[data-action=google]').click();
  await expect(b.getByText('New private quiz',{exact:true})).toBeVisible();
  await expect(a.getByText('New private quiz',{exact:true})).toBeVisible();
  await expect(a.getByText('Old private quiz',{exact:true})).toHaveCount(0);
  await a.locator('.qs-side nav a[href="#/quiz-studio/drafts"]').click();
  await expect(a.getByText('New private draft',{exact:true})).toBeVisible();
  await expect(a.getByText('Old private draft',{exact:true})).toHaveCount(0);
 }finally{await ctx.close()}
});
