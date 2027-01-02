import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studioBuildConfig} from '../scripts/studio-release.mjs';
const key='sb_publishable_synthetic';
const local={QUIZOO_URL:'http://127.0.0.1:43898',QUIZOO_PUBLISHABLE_KEY:key};
const prod='https://eagpicxvkedplvypkpli.supabase.co';
test('standalone config is separate, app-only, public-key and exact-origin constrained',()=>{
 const c=studioBuildConfig(local);
 assert.equal(c.target,'local');
 assert.equal(c.values.VITE_QUIZ_STUDIO,'true');
 assert.equal(c.values.VITE_QUIZ_STUDIO_APP,'true');
 assert.equal(c.values.VITE_QUIZ_STUDIO_CANONICAL_ONLY,'false');
 assert.equal(c.values.VITE_EXAM,'false');
 assert.equal(c.values.VITE_DEVELOPER,'false');
 const s=studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'staging',QUIZOO_URL:'https://fixture.example.invalid'});
 assert.equal(s.target,'staging');
 const p=studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:prod});
 assert.equal(p.target,'production');
 assert.equal(p.values.VITE_QUIZ_STUDIO_CANONICAL_ONLY,'true');
 assert.equal(p.values.VITE_STUDIO_AUTH_READY,'false');
 assert.equal(p.values.VITE_STUDIO_REPORTS,'false');
 assert.throws(()=>studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:prod,VITE_STUDIO_REPORTS:'true',VITE_STUDIO_AUTH_READY:'true'}));
 assert.throws(()=>studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:prod,VITE_STUDIO_REPORTS:'true',QUIZOO_STUDIO_REPORTS_REVIEWED:'true'}));
 assert.equal(studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:prod,VITE_STUDIO_REPORTS:'true',VITE_STUDIO_AUTH_READY:'true',QUIZOO_STUDIO_REPORTS_REVIEWED:'true'}).values.VITE_STUDIO_REPORTS,'true');
 assert.equal(studioBuildConfig({...local,QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:prod,VITE_STUDIO_AUTH_READY:'true'}).values.VITE_STUDIO_AUTH_READY,'true');
 assert.throws(()=>studioBuildConfig({...local,VITE_STUDIO_AUTH_READY:'maybe'}));
 for(const bad of [{QUIZOO_PUBLISHABLE_KEY:'sb_secret_synthetic'},{QUIZOO_URL:'https://site.invalid/'},
  {QUIZOO_URL:'http://localhost:43898'},{QUIZOO_STUDIO_BUILD_TARGET:'staging'},
  {QUIZOO_STUDIO_BUILD_TARGET:'staging',QUIZOO_URL:prod},
  {QUIZOO_STUDIO_BUILD_TARGET:'production',QUIZOO_URL:'https://fixture.example.invalid'}])
  assert.throws(()=>studioBuildConfig({...local,...bad}));
});
