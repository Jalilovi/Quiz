import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

const legacy = 'https://jalilovi.github.io/Quiz/';
const canonical = 'https://quizoo.sezarlabs.com/';
const cases = [
  [legacy, canonical],
  [legacy + '?pin=012345#/join/012345', canonical + '?pin=012345#/join/012345'],
  [legacy + 'index.html?lang=az#/profile', canonical + '?lang=az#/profile'],
  [legacy + '?next=https://evil.test#//evil.test', canonical + '?next=https://evil.test#//evil.test'],
  [canonical + '#/login', canonical + '#/login'],
  [legacy + '?code=synthetic', legacy + '?code=synthetic'],
  [legacy + '#access_token=synthetic&refresh_token=synthetic&type=signup',
    legacy + '#access_token=synthetic&refresh_token=synthetic&type=signup'],
  [legacy + '#/room/test', canonical + '#/room/test']
];
test('built Pages script navigates in browser while leaving canonical and OAuth callback origins alone', async ({page}) => {
  const build = readFileSync(new URL('../dist-e2e/index.html', import.meta.url), 'utf8');
  const match = build.match(/<script id="legacy-pages-redirect">([\s\S]*?)<\/script>/);
  expect(match).not.toBeNull();
  // Intercept every network request: no live auth, room data or external requests.
  await page.route('**/*', route => route.fulfill({status:200, contentType:'text/html',
    body:'<!doctype html><script>'+match[1]+'</script><p>redirect fixture</p>'}));
  for(const [src,dst] of cases){
    await page.goto('about:blank');
    await page.goto(src, {waitUntil:'domcontentloaded'}).catch(() => {});
    await expect(page).toHaveURL(dst);
    await expect(page.locator('p')).toHaveText('redirect fixture');
  }
});
