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
    await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + language + '"]').click();
    await expect(page.getByText(join,{exact:true})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await page.locator('[name=pin]').fill('012345');
    await page.locator('.theme-button').click();
    await expect(page.locator('[name=pin]')).toHaveValue('012345');
    await expect(page.locator('html')).toHaveAttribute('data-theme','light');
    await expect(page.locator('.intro h1')).toHaveText({az:'Öyrən. Yarış. Qazan.',tr:'Öğren. Yarış. Kazan.',ka:'ისწავლე. იასპარეზე. გაიმარჯვე.'}[language]);
    await expect(page.locator('a[href="#/studio"],.v3-entry')).toHaveCount(0);
    await page.locator('.profile-shortcut').click();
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
  await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + 'tr' + '"]').click();
  await expect(page.getByRole('heading', { name:'Öğren. Yarış. Kazan.', exact:true })).toBeVisible();
  await page.getByRole('link', { name:/Oda aç/ }).click();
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

test('email code can be resent, rejected and verified on the site', async ({ page }) => {
  const url = process.env.VITE_SUPABASE_URL;
  test.skip(!url || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_ENABLE_EMAIL_OTP !== 'true',
    'Requires an OTP-enabled browser-test build.');
  let sends = 0;
  await page.route(url + '/auth/v1/otp**', async route => {
    expect(route.request().postDataJSON().email).toBe('student@example.com');
    sends++;
    await route.fulfill({ json:{} });
  });
  await page.route(url + '/auth/v1/verify', async route => {
    const { email, type, token } = route.request().postDataJSON();
    expect({ email,type }).toEqual({ email:'student@example.com',type:'email' });
    if (token !== '012345') {
      await route.fulfill({ status:403, json:{ code:'otp_expired',message:'Token expired' } });
      return;
    }
    await route.fulfill({ json:{
      access_token:'test-access-token', refresh_token:'test-refresh-token', expires_in:3600,
      token_type:'bearer', user:{ id:'00000000-0000-4000-8000-000000000001', email, is_anonymous:false },
    } });
  });
  await page.route(url + '/rest/v1/rpc/quiz_me', route => route.fulfill({ json:{ profile:null } }));
  await page.goto('/Quiz/#/login');
  await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + 'tr' + '"]').click();
  await page.getByRole('button', { name:'E-posta koduyla giriş yap' }).click();
  await page.getByLabel('E-posta', { exact:true }).fill('student@example.com');
  await page.getByRole('button', { name:'Kod gönder', exact:true }).click();
  await expect(page.getByText('student@example.com', { exact:true })).toBeVisible();
  await page.getByLabel('6 haneli kod').fill('019999');
  await page.getByRole('button', { name:'Kodu doğrula' }).click();
  await expect(page.getByText(/Kod hatalı veya süresi dolmuş/)).toBeVisible();
  await page.getByRole('button', { name:'Yeni kod gönder' }).click();
  await expect(page.getByText(/E-postadaki 6 haneli kodu/)).toBeVisible();
  expect(sends).toBe(2);
  await page.getByLabel('6 haneli kod').fill('012345');
  await page.getByRole('button', { name:'Kodu doğrula' }).click();
  await expect(page.getByRole('heading', { name:'Profil',exact:true })).toBeVisible();
});
