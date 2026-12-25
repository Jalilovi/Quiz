import { expect, test } from '@playwright/test';

const lessonBase = 'https://sezac.sezarlabs.com/public/';
const preview = process.env.SEZAC_PREVIEW_URL;

test.skip(!preview || process.env.VITE_SEZAC_SECURE !== 'true', 'Requires an isolated SezAc static preview and explicit secure handoff build.');

async function finishFractionPractice(page, answer, language) {
  await page.goto('/Quiz/#/practice');
  await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + language + '"]').click();
  await page.locator('[name=subject]').selectOption('math');
  await page.locator('[name=grade]').selectOption('6');
  await expect(page.locator('[data-pick="demo-m2"]')).toBeChecked();
  await page.locator('[data-pick="demo-m1"]').uncheck();
  await page.locator('[data-action="catalog-continue"]').click();
  await page.locator(`[data-action="practice-answer"][data-id="${answer}"]`).click();
  await page.locator('[data-action="practice-next"]').click();
}

for (const scenario of [
  { name:'desktop', viewport:{ width:1440, height:900 }, locale:'az', heading:'Kəsrlər' },
  { name:'mobile', viewport:{ width:360, height:730 }, locale:'ka', heading:'წილადები' },
]) {
  test.describe(scenario.name, () => {
    test.use({ viewport:scenario.viewport, hasTouch:scenario.name === 'mobile' });

    test('wrong answer opens the anonymous SezAc lesson with a minimal URL', async ({ page }) => {
      const destinationRequests = [];
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.route(lessonBase + '**', async route => {
        const request = route.request();
        const target = new URL(request.url());
        destinationRequests.push(target);
        expect(request.method()).toBe('GET');
        expect(request.postData()).toBeNull();
        if (request.isNavigationRequest()) expect(await request.headerValue('referer')).toBeNull();
        for (const header of ['authorization','cookie']) {
          expect(await request.headerValue(header)).toBeNull();
        }
        const file = target.pathname.slice(new URL(lessonBase).pathname.length);
        const response = await route.fetch({ url:new URL(file, preview).href });
        expect(response.ok()).toBeTruthy();
        await route.fulfill({ response });
      });
      await finishFractionPractice(page, 0, scenario.locale);
      await expect(page.locator('.score')).toHaveText('0 / 100');
      const link = page.locator('a[href^="' + lessonBase + '"]');
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
      await expect(link).toHaveAttribute('href', lessonBase + '?continuity=1&lang=' + scenario.locale + '#/lessons/fractions');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(scenario.viewport.width);

      await link.click();
      await expect(page.getByRole('heading', { name:scenario.heading, exact:true })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang',scenario.locale);
      await expect(page).toHaveURL(lessonBase + '#/lessons/fractions');
      expect([...destinationRequests[0].searchParams]).toEqual([['continuity','1'],['lang',scenario.locale]]);
      expect(destinationRequests.slice(1).every(url => !url.search)).toBeTruthy();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(scenario.viewport.width);
      expect(await page.evaluate(() => localStorage.getItem('sezac-language'))).toBeNull();
      await page.reload();
      await expect(page.getByRole('heading', { name:'Kəsrlər', exact:true })).toBeVisible();
      expect(pageErrors).toEqual([]);
    });
  });
}

test('correct answers retain the normal result with no lesson suggestion', async ({ page }) => {
  await finishFractionPractice(page, 3, 'tr');
  await expect(page.locator('.score')).toHaveText('100 / 100');
  await expect(page.locator('a[href^="' + lessonBase + '"]')).toHaveCount(0);
  await page.locator('[data-action="practice-reset"]').click();
  await expect(page.locator('[name=subject]')).toBeVisible();
});
