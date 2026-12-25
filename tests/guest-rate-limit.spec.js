import {test, expect} from '@playwright/test';
for(const [lang,notice] of [
  ['az','Bu şəbəkədən çox sayda yeni qonaq giriş edib.'],
  ['tr','Bu ağdan çok fazla yeni misafir giriş yaptı.'],
  ['ka','ამ ქსელიდან ბევრი ახალი სტუმარი შემოვიდა.'],
]){
  test('anonymous signup limit shows a localized classroom message ('+lang+')', async({page})=>{
    test.skip(!!(process.env.QUIZOO_URL || process.env.VITE_SUPABASE_URL),'Local stub only, never test against a hosted Auth endpoint');
    let requests=0;
    await page.route('http://127.0.0.1:54321/**', async route=>{
      const u=new URL(route.request().url());
      const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
      if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(u.pathname==='/auth/v1/signup' && route.request().method()==='POST'){
        requests++;
        return route.fulfill({status:429,headers,json:{code:'over_request_rate_limit',msg:'Rate limit exceeded',message:'Rate limit exceeded'}});
      }
      return route.abort();
    });
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/Quiz/');
    await page.locator('.language-menu summary').click();
    await page.locator('[data-language="'+lang+'"]').click();
    await page.locator('[name=pin]').fill('012345');
    await page.locator('form[data-form="pin"] button[type=submit]').click();
    await expect(page.locator('#notice')).toContainText(notice);
    await expect(page.locator('[name=pin]')).toBeVisible();
    expect(requests).toBe(1);
  });
}
