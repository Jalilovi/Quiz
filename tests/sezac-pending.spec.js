import {test, expect} from '@playwright/test';
test('pending SezAc certificate does not redirect students to insecure HTTP',async({page})=>{
  test.skip(process.env.VITE_SEZAC_SECURE==='true','Pending-state build only');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/Quiz/#/practice');
  await page.locator('.language-menu summary').click();
  await page.locator('[data-language="tr"]').click();
  await page.locator('[name=subject]').selectOption('math');
  await page.locator('[name=grade]').selectOption('6');
  await expect(page.locator('[data-pick="demo-m2"]')).toBeChecked();
  await page.locator('[data-pick="demo-m1"]').uncheck();
  await page.locator('[data-action="catalog-continue"]').click();
  await page.locator('[data-action="practice-answer"][data-id="0"]').click();
  await page.locator('[data-action="practice-next"]').click();
  await expect(page.locator('.score')).toHaveText('0 / 100');
  await expect(page.getByText("Ders bağlantısı geçici olarak kapalı.",{exact:false})).toBeVisible();
  await expect(page.locator('a[href*="SezAc"],a[href*="sezac.sezarlabs.com"]')).toHaveCount(0);
});
