import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {questionFingerprint,finalizedPracticeLessonLink,finalizedLiveLessonLink,secureLessonHandoff} from '../src/continuity-review.js';
import {continuityVersion,readSezAcContinuity} from '../src/core/v1/continuity.js';
const canonical={
 az:'84-ün dörddə biri neçədir?',
 tr:'84’ün dörtte biri kaçtır?',
 ka:'რამდენია 84-ის მეოთხედი?'
};
function demo(lang='az',changes={}){
 return {text:canonical[lang],options:['18','20','24','21'],source:{id:'demo-m2',kind:'demo',originalLanguage:'az',language:lang},...changes};
}
const reviewed=(question=demo(),correct=3,choice=0)=>({question,correct,choice});
const practice=(item=reviewed(),original=item.question)=>({items:[original],review:[item],position:1});
const base='https://sezac.sezarlabs.com/public/';
const az=base+'?continuity=1&lang=az#/lessons/fractions',ka=base+'?continuity=1&lang=ka#/lessons/fractions',fallback=base+'?continuity=1#/lessons/fractions';
test('exact historically reviewed demo snapshots in all three content languages; canonical AZ/KA route',()=>{
 const migration=readFileSync(new URL('../supabase/migrations/20261208000200_demo_bank.sql',import.meta.url),'utf8');
 assert.ok(migration.includes("('demo-m2','math',6,'numbers','normal','az','84-ün dörddə biri neçədir?',array['18','20','24','21'],3"));
 for(const lang of ['tr','ka'])assert.ok(migration.includes(canonical[lang]));
 for(const language of ['az','tr','ka']){
  const p=practice(reviewed(demo(language)));
  assert.equal(finalizedPracticeLessonLink(p,'az',true),az);
  assert.equal(finalizedPracticeLessonLink(p,'ka',true),ka);
  assert.equal(finalizedPracticeLessonLink(p,'tr',true),fallback);
 }
 assert.equal(continuityVersion,1);assert.deepEqual(readSezAcContinuity(az),{version:1,locale:'az'});
 assert.deepEqual(readSezAcContinuity(ka),{version:1,locale:'ka'});
});
test('practice link rejects stale/forged source ID, edited text/options/correct/locale and mismatched item snapshot',()=>{
 const q=demo();
 for(const altered of [
  {...q,text:'A completely different question'}, {...q,text:q.text+' '},
  {...q,options:['18','21','24','20']}, {...q,options:['18','20','24','22']},
  {...q,source:{...q.source,language:'ka'}}, {...q,source:{...q.source,originalLanguage:'tr'}},
  {...q,source:{...q.source,id:'demo-m1'}}, {...q,source:{...q.source,kind:'official'}},
  {...q,source:{...q.source,id:'forged',topicId:'math.fractions'}},
  {...q,source:Object.create(q.source)}, {...q,source:{id:'demo-m2'}},
 ])assert.equal(finalizedPracticeLessonLink(practice(reviewed(altered)),'az',true),null);
 assert.equal(finalizedPracticeLessonLink(practice(reviewed(q,2,0)),'az',true),null);
 assert.equal(finalizedPracticeLessonLink(practice(reviewed(q),{...q,text:'edited draft'}),'az',true),null);
 assert.notEqual(questionFingerprint(q,3),questionFingerprint({...q,text:q.text+' '},3));
 assert.notEqual(questionFingerprint(q,3),questionFingerprint(q,2));
 // Client topic/URL metadata is ignored, exact historical mapping is authoritative.
 const decorated={...q,source:{...q.source,topicId:'malicious',url:'https://evil.test'}};
 assert.equal(finalizedPracticeLessonLink(practice(reviewed(decorated)),'az',true),az);
});
test('practice route flag, incomplete state, malformed rows, correct/blank answer all fail closed',()=>{
 for(const p of [{...practice(),position:0},{...practice(),position:2},{...practice(),review:[]},{...practice(),review:[null]},practice(reviewed(demo(),3,3)),practice(reviewed(demo(),3,null)),practice(reviewed(demo(),3,-1)),practice(reviewed(demo(),3,'0')),practice(reviewed(demo(),'3',0))])
  assert.equal(finalizedPracticeLessonLink(p,'az',true),null);
 assert.equal(finalizedPracticeLessonLink(practice(),'az',false),null);
 assert.equal(finalizedPracticeLessonLink(practice(),'az'),null);
});
test('actual V3 finished context has no approved real mapping, even exact historical demo or forged metadata',()=>{
 const authored=reviewed({text:'Authored question',options:['A','B','C','D'],source:{id:'approved-looking',kind:'official',originalLanguage:'az',language:'az',topicId:'math.fractions'}},3,0);
 for(const item of [reviewed(),authored,{...authored,topicId:'math.fractions',phase:'closed',outcome:'wrong',questionId:'demo-m2'}]){
  const state={phase:'finished',scoreVersion:3,total:1,review:[item]};
  assert.equal(finalizedLiveLessonLink(state,'az',true),null);
  assert.equal(finalizedLiveLessonLink(state,'az',false),null);
  for(const phase of ['lobby','question','intermission','closed'])assert.equal(finalizedLiveLessonLink({...state,phase},'az',true),null);
 }
 assert.equal(finalizedLiveLessonLink({phase:'finished',scoreVersion:3,total:2,review:[reviewed()]},'az',true),null);
});
test('secure handoff validates strict canonical destination and preserves flag-off pending only for reviewed link',()=>{
 assert.deepEqual(secureLessonHandoff(az,true),{href:az,pending:false});
 assert.deepEqual(secureLessonHandoff(ka,true),{href:ka,pending:false});
 assert.deepEqual(secureLessonHandoff(az,false),{href:null,pending:true});
 assert.deepEqual(secureLessonHandoff(null,true),{href:null,pending:false});
 for(const bad of [
  'https://evil.test/public/?continuity=1&lang=az#/lessons/fractions',
  'https://jalilovi.github.io/SezAc/public/?continuity=1&lang=az#/lessons/fractions',
  base+'?continuity=1&lang=az&room=secret#/lessons/fractions',
  base+'?continuity=1&lang=az&lang=ka#/lessons/fractions',
  base+'?continuity=1&continuity=1#/lessons/fractions',
  base+'?continuity=1&lang=tr#/lessons/fractions',
  base+'?continuity=1&lang=az#/lessons/forged',
  'http://sezac.sezarlabs.com/public/?continuity=1#/lessons/fractions',
  'https://user@sezac.sezarlabs.com/public/?continuity=1#/lessons/fractions',
 ])assert.deepEqual(secureLessonHandoff(bad,true),{href:null,pending:false});
});
test('actual main entry points use finalized helper and no direct source-id lookup; no-referrer handoff',()=>{
 const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 assert.ok(app.includes('finalizedPracticeLessonLink(e, preferences.language, practiceEnabled)'));
 assert.ok(app.includes('lessonHandoffMarkup(finalizedLiveLessonLink(e, preferences.language, v3))'));
 assert.equal(app.includes('findLesson(y.question.source?.id)'),false);
 assert.match(app,/referrerpolicy="no-referrer" rel="noreferrer noopener"/);
});
