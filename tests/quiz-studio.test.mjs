import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseStudioBackup,studioImportFingerprint,normalizeStudioTab,studioImportLimit} from '../src/quiz-studio.js';
import {draftShelf} from '../src/drafts.js';
const quiz=(title='Old study')=>({id:'untrusted-quiz-id',title,state:'ready',demo:false,updated:'2026-12-27T00:00:00.000Z',questions:[{id:'untrusted-question-id',prompt:'Question?',answers:['A','B','C','D'],correct:1,seconds:20}]});
const doc=(...quizzes)=>JSON.stringify({format:'quizoo-studio-local',version:1,quizzes});
test('Foundation backup creates local draft content without trusting IDs or readiness',()=>{
 const [draft]=parseStudioBackup(doc(quiz()));
 assert.deepEqual(draft,{title:'Old study',questions:[{text:'Question?',options:['A','B','C','D'],correct:1,seconds:20,image:'',explanation:''}]});
 assert.equal(Object.hasOwn(draft,'id'),false);
 assert.equal(normalizeStudioTab('sessions'),'sessions');
 assert.equal(normalizeStudioTab('javascript:alert(1)'),'home');
});
test('Rejects malformed, overlong, duplicate, invalid-correct and incomplete ready data',()=>{
 for(const bad of [
  'not json', ' '.repeat(studioImportLimit+1), doc({...quiz(),title:'x'.repeat(101)}),
  doc(quiz(),quiz()),doc({...quiz(),owner:'privileged'}),
  doc({...quiz(),questions:[{...quiz().questions[0],correct:4}]}),
  doc({...quiz(),questions:[{...quiz().questions[0],prompt:''}]}),
  doc({...quiz(),questions:[{...quiz().questions[0],seconds:181}]}),
  doc({...quiz(),questions:[{...quiz().questions[0],source:{id:'fake'}}]})
 ])assert.throws(()=>parseStudioBackup(bad));
 assert.equal(parseStudioBackup(doc({...quiz(''),state:'draft',questions:[{...quiz().questions[0],prompt:'',answers:['','','','']}]}))[0].title,'');
});
function memoryStore(){
 const store={};
 let quota=Infinity,used=0;
 Object.defineProperties(store,{
  getItem:{value:k=>Object.hasOwn(store,k)?store[k]:null},
  setItem:{value:(k,v)=>{
   const next=String(v);const delta=next.length-(store[k]?.length||0);
   if(used+delta>quota)throw Error('quota');
   used+=delta;store[k]=next;
  }},
  removeItem:{value:k=>{if(Object.hasOwn(store,k)){used-=store[k].length;delete store[k]}}},
  quota:{value:n=>quota=n}
 });
 return store;
}
const fakeId=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('Interrupted import is invisible, retry cleans only its own records, and committed retry deduplicates',async()=>{
 const previous=globalThis.localStorage,previousSession=globalThis.sessionStorage;
 const storage=memoryStore();
 globalThis.localStorage=storage;globalThis.sessionStorage=memoryStore();
 try{
  const own=draftShelf('owner'),other=draftShelf('other');
  const [draft]=parseStudioBackup(doc(quiz('first')));
  const ownOld=own.write(own.fresh(),{...draft,title:'old'});
  const otherOld=other.write(other.fresh(),{...draft,title:'private other'});
  const token=fakeId(90),pendingId=fakeId(91);
  const fp=await studioImportFingerprint([draft]);
  storage.setItem('quiz-v3-import:owner:'+token,JSON.stringify({version:1,token,fingerprint:fp,ids:[pendingId],state:'pending'}));
  storage.setItem('quiz-v3-drafts:owner:'+pendingId,JSON.stringify({time:1,data:draft,importToken:token}));
  assert.deepEqual(own.list().entries.map(x=>x.data.title),['old']);
  assert.equal(own.read(pendingId),null);
  const result=await own.importBatch([draft],{fingerprint:fp});
  assert.deepEqual(result,{count:1,duplicate:false});
  assert.equal(storage.getItem('quiz-v3-drafts:owner:'+pendingId),null);
  assert.equal(storage.getItem('quiz-v3-import:owner:'+token),null);
  assert.equal(own.list().entries.length,2);
  assert.deepEqual(await own.importBatch([draft],{fingerprint:fp}),{count:0,duplicate:true});
  assert.equal(own.list().entries.length,2);
  assert.equal(own.read(ownOld.id).data.title,'old');
  assert.equal(other.read(otherOld.id).data.title,'private other');
  const copied=own.list().entries.find(x=>x.data.title==='first');
  const updated=own.write(copied,{...copied.data,title:'first edited'});
  assert.equal(own.read(updated.id).data.title,'first edited');
 }finally{globalThis.localStorage=previous;globalThis.sessionStorage=previousSession}
});
test('Storage quota failure, cancellation between batches and retry preserve existing content',async()=>{
 const previous=globalThis.localStorage,previousSession=globalThis.sessionStorage;
 const storage=memoryStore();globalThis.localStorage=storage;globalThis.sessionStorage=memoryStore();
 try{
  const shelf=draftShelf('owner'),[base]=parseStudioBackup(doc(quiz('seed')));
  const ownOld=shelf.write(shelf.fresh(),base);
  const items=Array.from({length:11},(_,i)=>({...base,title:'import '+i}));
  const fingerprint=await studioImportFingerprint(items);
  storage.quota(2100); // enough for manifest and some records, not the full batch
  await assert.rejects(shelf.importBatch(items,{fingerprint}),/quota/);
  assert.equal(shelf.list().entries.length,1);
  assert.equal(shelf.read(ownOld.id).data.title,'seed');
  assert.equal(Object.keys(storage).filter(k=>k.startsWith('quiz-v3-import:owner:')).length,0);
  storage.quota(Infinity);let current=true;
  await assert.rejects(shelf.importBatch(items,{fingerprint,isCurrent:()=>current,yieldControl:()=>{current=false;return Promise.resolve()}}),/canceled/);
  assert.equal(shelf.list().entries.length,1);
  assert.equal(Object.keys(storage).filter(k=>k.startsWith('quiz-v3-import:owner:')).length,0);
  assert.equal((await shelf.importBatch(items,{fingerprint})).count,11);
  assert.equal(shelf.list().entries.length,12);
 }finally{globalThis.localStorage=previous;globalThis.sessionStorage=previousSession}
});
test('Native Quizoo backup preserves editable fields and only trusted lookup references',()=>{
 const native={format:'quizoo-quiz',version:1,title:'Native',questions:[{
  text:'$1+2$',options:['1','2','3','4'],correct:2,seconds:600,image:'https://example.invalid/figure.png',explanation:'Solution',bonus:true,
  source:{id:'official-2026-q1',kind:'official',url:'https://example.invalid/booklet.pdf',year:2026,variant:null,number:'1',language:'az',originalLanguage:'ka'}
 }]};
 const [draft]=parseStudioBackup(JSON.stringify(native));
 assert.deepEqual(draft,{title:'Native',questions:[{text:'$1+2$',options:['1','2','3','4'],correct:2,seconds:600,image:'https://example.invalid/figure.png',explanation:'Solution',bonus:true,source:{id:'official-2026-q1',language:'az'}}]});
 const edit=q=>({...native,questions:[{...native.questions[0],...q}]});
 for(const bad of [
  {...native,id:'some-owner-quiz-id'},
  {...native,owner:'another-owner'},
  edit({image:'javascript:alert(1)'}),
  edit({image:'https://user:pass@example.invalid/'}),
  edit({source:{id:'not legal',kind:'official'}}),
  edit({source:{id:'official-2026-q1',kind:'official',url:'javascript:alert(1)'}}),
  edit({source:{kind:'official'}}),
  edit({seconds:601}),edit({correct:4}),edit({bonus:'true'}),edit({extra:'bad'})
 ])assert.throws(()=>parseStudioBackup(JSON.stringify(bad)));
 assert.equal(parseStudioBackup(JSON.stringify(edit({seconds:'',image:null,explanation:null,source:{kind:'original'}})))[0].questions[0].seconds,'');
});
