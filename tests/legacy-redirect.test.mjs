import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const match = html.match(/<script id="legacy-pages-redirect">([\s\S]*?)<\/script>/);
assert.ok(match, 'legacy redirect must exist');
assert.ok(match.index < html.indexOf('type="module"'), 'must navigate before the app starts');
function redirect(input, pending = false, storageThrows = false) {
  const location = new URL(input);
  const destinations = [];
  location.replace = value => destinations.push(value);
  const sessionStorage = {getItem: key => {
    assert.equal(key, 'quiz-google-pending');
    if (storageThrows) throw new Error('blocked');
    return pending ? '1' : null;
  }};
  vm.runInNewContext(match[1], {location, URLSearchParams, sessionStorage});
  return destinations;
}
const legacy = 'https://jalilovi.github.io/Quiz/';
const canonical = 'https://quizoo.sezarlabs.com/';
for (const [suffix, expected] of [
  ['', ''], ['#/login', '#/login'], ['?pin=012345#/join/012345', '?pin=012345#/join/012345'],
  ['?ref=%2F%2Fevil.test#/room/demo', '?ref=%2F%2Fevil.test#/room/demo'],
  ['?next=https://evil.test#//evil.test', '?next=https://evil.test#//evil.test']
]) test('canonical destination preserves ' + suffix, () => {
  assert.deepEqual(redirect(legacy + suffix), [canonical + expected]);
});
test('index and unslashed path reach canonical root', () => {
  assert.deepEqual(redirect(legacy + 'index.html?lang=az#/profile'), [canonical + '?lang=az#/profile']);
  assert.deepEqual(redirect(legacy.slice(0, -1)), [canonical]);
});
test('does not navigate on custom origin, local previews, unrelated paths or spoofed hosts', () => {
  for (const url of [canonical, canonical + 'Quiz/', 'http://127.0.0.1:43883/Quiz/',
    'https://jalilovi.github.io/Quizoo/', 'https://jalilovi.github.io/Quiz/studio/',
    'https://jalilovi.github.io.evil.test/Quiz/','https://studio.quizoo.sezarlabs.com/'])
    assert.deepEqual(redirect(url), []);
});
test('origin-bound OAuth and email callbacks remain on old origin', () => {
  for (const suffix of ['?code=synthetic', '?token_hash=synthetic&type=recovery',
    '?error=access_denied', '?error_code=synthetic', '?sb_flow_id=synthetic',
    '#access_token=synthetic&refresh_token=synthetic&type=signup', '#error=access_denied'])
    assert.deepEqual(redirect(legacy + suffix), []);
  assert.deepEqual(redirect(legacy, true), []);
});
test('storage restrictions do not break ordinary migration', () => {
  assert.deepEqual(redirect(legacy + '#/login', false, true), [canonical + '#/login']);
});
