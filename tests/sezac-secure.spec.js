import {test, expect} from '@playwright/test';
for (const malformed of [false,true]) test('verified SezAc handoff goes only to HTTPS with no referrer'+(malformed?' (unreviewed metadata)':''),async({page})=>{
  test.skip(process.env.VITE_SEZAC_SECURE!=='true' || !!(process.env.QUIZOO_URL || process.env.VITE_SUPABASE_URL),'Secure-state local mocked API build only');
  // Local browser build has no DB service. Mock only the three public practice RPCs.
  const source={id:'demo-m2',subject:'math',grade:6,topic:'numbers',difficulty:'normal',kind:'demo',language:'az',languages:['az','tr','ka']};
  // bank_question returns the bank's originalLanguage plus the actual localized language.
  // The malformed case retains the outdated fixture to verify fail-closed behavior.
  const question={source:malformed?source:{...source,originalLanguage:'az',language:'tr'},text:'84’ün dörtte biri kaçtır?',options:['18','20','24','21'],seconds:20};
  await page.route('http://127.0.0.1:54321/**',async route=>{
    const u=new URL(route.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(u.pathname==='/rest/v1/rpc/quiz_catalog')return route.fulfill({headers,json:[source]});
    if(u.pathname==='/rest/v1/rpc/quiz_bank_items'){
      expect(route.request().postDataJSON().lang).toBe('tr');
      return route.fulfill({headers,json:[question]});
    }
    if(u.pathname==='/rest/v1/rpc/quiz_practice_answer')return route.fulfill({headers,json:{correct:3,explanation:'84 ÷ 4 = 21.'}});
    return route.abort();
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/Quiz/#/practice');
  if (process.env.VITE_QUIZ_V3 === 'true' && process.env.VITE_PRACTICE !== 'true') {
    await expect(page.locator('[name=pin]')).toBeVisible();
    await expect(page.locator('a[href="#/practice"]')).toHaveCount(0);
    await expect(page.locator('a[href*="sezac.sezarlabs.com/public/"]')).toHaveCount(0);
    return;
  }
  await page.locator('.language-menu summary').click();
  await page.locator('[data-language="tr"]').click();
  await page.locator('[name=subject]').selectOption('math');
  await page.locator('[name=contentLanguage]').selectOption('tr');
  await page.locator('[name=grade]').selectOption('6');
  await expect(page.locator('[data-pick="demo-m2"]')).toBeChecked();
  await page.locator('[data-action="catalog-continue"]').click();
  await page.locator('[data-action="practice-answer"][data-id="0"]').click();
  await page.locator('[data-action="practice-next"]').click();
  await expect(page.locator('.score')).toHaveText('0 / 100');
  if(malformed){
    await expect(page.getByText('Ders bağlantısı geçici olarak kapalı.',{exact:false})).toHaveCount(0);
    await expect(page.locator('a[href*="SezAc"],a[href*="sezac.sezarlabs.com"]')).toHaveCount(0);
    return;
  }
  const link=page.locator('a[href^="https://sezac.sezarlabs.com/public/"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
  await expect(link).toHaveAttribute('href','https://sezac.sezarlabs.com/public/?continuity=1#/lessons/fractions');
  await expect(page.locator('a[href*="jalilovi.github.io/SezAc"]')).toHaveCount(0);
  await page.route('https://sezac.sezarlabs.com/public/**',async route=>{
    const request=route.request();
    expect(request.method()).toBe('GET');
    expect(await request.headerValue('referer')).toBeNull();
    expect(await request.headerValue('authorization')).toBeNull();
    expect(await request.headerValue('cookie')).toBeNull();
    await route.fulfill({status:200,contentType:'text/html',body:'<h1>SezAc verified HTTPS route</h1>'});
  });
  await link.click();
  await expect(page.getByRole('heading',{name:'SezAc verified HTTPS route'})).toBeVisible();
  await expect(page).toHaveURL('https://sezac.sezarlabs.com/public/?continuity=1#/lessons/fractions');
});
