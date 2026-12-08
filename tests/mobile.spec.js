import { test, expect } from '@playwright/test';

for (const [language, join, login, password] of [
  ['az','PIN ilə qoşul','Daxil ol','Şifrə'],
  ['tr','PIN ile katıl','Giriş yap','Şifre'],
  ['ka','PIN-ით შესვლა','შესვლა','პაროლი'],
]) {
  test(`phone viewport, themes, GitHub Pages direct links and refresh (${language})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 730 });
    await page.emulateMedia({ colorScheme:'dark', reducedMotion:'reduce' });
    await page.goto('/Quiz/');
    await page.locator('header select').selectOption(language);
    await expect(page.getByRole('heading', { name:join, exact:true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await page.locator('[name=pin]').fill('012345');
    await page.locator('.theme-button').click();
    await expect(page.locator('[name=pin]')).toHaveValue('012345');
    await expect(page.locator('html')).toHaveAttribute('data-theme','light');
    await page.getByRole('link', { name:login, exact:true }).click();
    await expect(page.getByLabel(password, { exact:true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name:login, exact:true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang',language);
    await expect(page.locator('html')).toHaveAttribute('data-theme','light');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}

test('room entry is visible and login offers confirmation and password recovery', async ({ page }) => {
  await page.goto('/Quiz/');
  await page.locator('header select').selectOption('tr');
  await expect(page.getByRole('heading', { name:'Canlı Quiz', exact:true })).toBeVisible();
  await page.getByRole('link', { name:'Oda aç', exact:true }).click();
  await expect(page.getByText('Oda açmak için hesabına giriş yap.')).toBeVisible();
  await page.getByRole('button', { name:'Giriş yap', exact:true }).click();
  await page.getByLabel('E-posta', { exact:true }).fill('student@example.com');
  await page.getByRole('button', { name:'Doğrulama e-postasını yeniden gönder', exact:true }).click();
  await expect(page.getByLabel('E-posta', { exact:true })).toHaveValue('student@example.com');
  await expect(page.getByRole('button', { name:'E-posta gönder', exact:true })).toBeVisible();
  await page.getByRole('button', { name:'Giriş yap', exact:true }).click();
  await page.getByRole('button', { name:'Şifreni mi unuttun?', exact:true }).click();
  await expect(page.getByRole('heading', { name:'Şifreni mi unuttun?', exact:true })).toBeVisible();
});
