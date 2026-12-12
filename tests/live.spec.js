import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { createClient } from '@supabase/supabase-js';
import { test, expect } from '@playwright/test';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, QUIZ_E2E_ADMIN_EMAIL: adminEmail,
  QUIZ_E2E_ADMIN_PASSWORD: adminPassword } = process.env;

test.skip(!url || !key || !adminEmail || !adminPassword, 'Requires an isolated Supabase test project and a bootstrapped admin.');

test('teacher, account student, guest and 30 near-simultaneous submissions', async ({ browser }) => {
  const contexts = await Promise.all(Array.from({ length:4 }, () => browser.newContext({
    viewport: { width: 390, height: 800 },
  })));
  const [teacher, student, guest, admin] = await Promise.all(contexts.map(ctx => ctx.newPage()));
  const tag = randomUUID().slice(0, 8);
  const password = 'Quiz-pilot-83924!';
  const register = async (page, address, name) => {
    await page.goto('/Quiz/#/login');
    await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + 'tr' + '"]').click();
    await page.getByRole('button', { name:'Kayıt ol', exact:true }).click();
    await page.locator('[name=email]').fill(address);
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name:'Kayıt ol', exact:true }).click();
    await page.getByLabel('Görünen ad').fill(name);
    await page.getByRole('button', { name:'Kaydet', exact:true }).click();
    await expect(page.getByRole('heading', { name:'Öğretmen başvurusu' })).toBeVisible();
  };
  const join = async (page,pin) => {
    await page.goto('/Quiz/');
    await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + 'tr' + '"]').click();
    await page.locator('[name=pin]').fill(pin);
    await page.getByRole('button', { name:'Devam et' }).click();
  };
  try {
    await register(teacher,`teacher-${tag}@quiz.example.com`, 'Pilot Teacher');
    await teacher.locator('[name=name]').fill('Pilot Teacher ' + tag);
    await teacher.locator('[name=school]').fill('Pilot School');
    await teacher.getByRole('button', { name:'Kaydet', exact:true }).click();
    await expect(teacher.getByText('Beklemede', { exact:true })).toBeVisible();

    await admin.goto('/Quiz/#/login');
    await admin.locator('.language-menu summary').click();
    await admin.locator('[data-language="' + 'tr' + '"]').click();
    await admin.locator('[name=email]').fill(adminEmail);
    await admin.locator('[name=password]').fill(adminPassword);
    await admin.getByRole('button', { name:'Giriş yap', exact:true }).click();
    await expect(admin.getByRole('listitem').filter({ hasText:'Pilot Teacher ' + tag })).toBeVisible();
    await admin.getByRole('listitem').filter({ hasText:'Pilot Teacher ' + tag }).getByRole('button',{name:'Onayla'}).click();
    await teacher.reload();
    await teacher.getByRole('button', {name:'Yeni quiz'}).click();
    await teacher.locator('[name=title]').fill('Pilot ' + tag);
    await teacher.locator('[name=text]').fill('7 × 8 kaç eder?');
    for (const [index, answer] of ['48','54','56','64'].entries()) await teacher.locator(`[name=option-${index}]`).fill(answer);
    await teacher.locator('[name=correct]').selectOption('2');
    await teacher.locator('[name=seconds]').fill('12');
    await teacher.getByRole('button', { name:'Kaydet', exact:true }).click();
    await expect(teacher.getByText('Kaydedildi.')).toBeVisible();
    await teacher.goto('/Quiz/#/panel');
    await teacher.getByRole('listitem').filter({ hasText:'Pilot ' + tag }).getByRole('button',{name:'Oda aç'}).click();
    const pin = await teacher.locator('.pin-display').innerText();
    const room = teacher.url().split('/').at(-1);

    await register(student,`student-${tag}@quiz.example.com`,'Account Student');
    await join(student,pin);
    await expect(student.getByText('Öğretmenin quizi başlatması bekleniyor…')).toBeVisible();
    await join(guest,pin);
    await guest.getByLabel('Görünen ad').fill('Guest Student');
    await guest.getByRole('button', { name:'PIN ile katıl', exact:true }).click();
    await expect(guest.getByText('Öğretmenin quizi başlatması bekleniyor…')).toBeVisible();
    await expect(guest.getByText('Account Student')).toHaveCount(0);
    await expect(student.getByText('Guest Student')).toHaveCount(0);
    await expect(teacher.getByText('Guest Student')).toBeVisible();
    await expect(teacher.getByText('Account Student')).toBeVisible();
    await guest.reload();
    await expect(guest.getByText('Guest Student')).toBeVisible();

    const load = await Promise.all(Array.from({ length: 30 }, async (_, index) => {
      const api = createClient(url, key, { auth:{ persistSession:false, autoRefreshToken:false } });
      const auth = await api.auth.signInAnonymously();
      expect(auth.error).toBeNull();
      const joined = await api.rpc('quiz_join', { room_pin:pin, display_name:'Load ' + index, icon:'book' });
      expect(joined.error).toBeNull();
      expect(joined.data).toBe(room);
      return api;
    }));
    await teacher.getByRole('button', {name:'Başlat',exact:true}).click();
    await expect(guest.locator('.choice')).toHaveCount(4);
    const started = performance.now();
    const answers = await Promise.all(load.map(api => api.rpc('quiz_answer', { room, question_position:1, selected:2 })));
    const elapsed = performance.now() - started;
    expect(answers.every(response => !response.error && response.data === 2)).toBeTruthy();
    console.log(`Thirty API submissions completed in ${Math.round(elapsed)} ms (local test backend).`);

    await student.getByRole('button', { name:'C 56' }).click();
    await guest.getByRole('button', { name:'C 56' }).click();
    await expect(guest.getByText('Cevabın alındı')).toBeVisible();
    await expect(guest.getByText('Doğru cevap')).toHaveCount(0);
    await contexts[2].setOffline(true);
    await expect(guest.getByText('Cevabın alındı')).toBeVisible();
    await contexts[2].setOffline(false);
    await guest.reload();
    await expect(guest.getByRole('button', { name:'C 56' })).toHaveAttribute('aria-pressed','true');
    await guest.locator('.theme-button').click();
    await expect(guest.getByText('Cevabın alındı')).toBeVisible();
    const duplicate = await load[0].rpc('quiz_answer', { room, question_position:1, selected:0 });
    expect(duplicate.data).toBe(2);
    await teacher.getByRole('button', {name:'Bitir',exact:true}).click({ timeout: 22000 });
    await expect(teacher.getByRole('heading', {name:'En çok yanlış yapılan 3 soru'})).toBeVisible();
    await teacher.locator('[data-report] summary').first().click();
    await expect(teacher.getByText('Boş · 0')).toBeVisible();
    await expect(guest.locator('.score').filter({hasText:'1 / 1'})).toBeVisible();
    await expect(guest.getByText('Sıra 1')).toHaveCount(0);
    await expect(teacher.getByText('Sıra 1 · Puan 1')).toHaveCount(32);
  } finally {
    await Promise.allSettled(contexts.map(ctx => ctx.close()));
  }
});

test('practice from a translated demo and OAuth cancellation on the Pages path', async ({ page }) => {
  await page.goto('/Quiz/?error=access_denied&error_code=access_denied');
  await page.locator('.language-menu summary').click();
    await page.locator('[data-language="' + 'tr' + '"]').click();
  await expect(page.getByText('Giriş tamamlanmadı. Tekrar dene.')).toBeVisible();
  await expect(page).toHaveURL(/\/Quiz\/#\/login$/);
  await page.goto('/Quiz/#/practice');
  await page.locator('[name=subject]').selectOption('math');
  await page.locator('[name=grade]').selectOption('6');
  await page.locator('[name=contentLanguage]').selectOption('tr');
  await page.getByRole('checkbox', { name:/84’ün dörtte biri kaçtır\?/ }).uncheck();
  await page.getByRole('button', {name:'Devam et', exact:true}).click();
  await page.getByRole('button', {name:'A 48', exact:true}).click();
  await expect(page.getByText('Yanlış · 56')).toBeVisible();
  await expect(page.locator('details.explanation')).not.toHaveAttribute('open');
  await page.getByText('Açıklama', { exact:true }).click();
  await expect(page.getByText('7 × 8 = 56.')).toBeVisible();
  await page.getByRole('button', {name:'Bitir', exact:true}).click();
  await expect(page.locator('.score').filter({hasText:'0 / 100'})).toBeVisible();
  await expect(page.getByText('Doğru cevap · 56')).toBeVisible();
});
