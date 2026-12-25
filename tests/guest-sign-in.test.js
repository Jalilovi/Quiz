import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isGuestSignInRateLimited } from '../src/guest-sign-in.js';
test('new guest rate limits are distinguished from invalid PIN and network errors', () => {
  for (const e of [{status:429}, {status:'429'}, {code:'over_request_rate_limit'}, {code:'over_anon_sign_in_rate_limit'}]) assert.equal(isGuestSignInRateLimited(e), true);
  for (const e of [null, undefined, {status:401}, {code:'invalid_pin'}, {code:'over_email_send_rate_limit'}, new Error('network')]) assert.equal(isGuestSignInRateLimited(e), false);
});
test('anonymous sign-in limit is shown in the PIN flow, with localized guidance', () => {
  const source=readFileSync(new URL('../src/app.js', import.meta.url),'utf8');
  assert.match(source,/isGuestSignInRateLimited\(error\)\)\s*\{\s*notifyUser\("guestRateLimit"\);\s*return;/);
  assert.match(source,/guestRateLimit:\s*\[\s*"[^"]+",\s*"[^"]+",\s*"[^"]+"/);
});
