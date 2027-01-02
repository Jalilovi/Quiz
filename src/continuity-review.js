// Product-side reviewed content contract. Core's generic helper is not an authorization/correctness oracle.
import {quizooReviewLessonLink,readSezAcContinuity} from './core/v1/continuity.js';
const own=(obj,key)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.hasOwn(obj,key);
const idx=value=>Number.isInteger(value)&&value>=0&&value<4;
const language=value=>['az','ka','tr','en'].includes(value);
const kind=value=>['official','adapted','original','demo'].includes(value);

// Exact content identity; all tuple components are canonical primitives. No text normalization,
// reorder, topic/URL from question.source, inferred demo IDs or user-supplied registry.
export function questionFingerprint(question,correct){
 if(!own(question,'text')||typeof question.text!=='string'||!own(question,'options')||
  !Array.isArray(question.options)||question.options.length!==4||
  !question.options.every(x=>typeof x==='string')||!idx(correct)||!own(question,'source'))return null;
 const source=question.source;
 if(!['id','kind','originalLanguage','language'].every(k=>own(source,k))||
  typeof source.id!=='string'||!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(source.id)||
  !kind(source.kind)||!language(source.originalLanguage)||!language(source.language))return null;
 return JSON.stringify([source.id,source.kind,source.originalLanguage,source.language,question.text,question.options,correct]);
}
const makeMapping=(id,kind,originalLanguage,locale,text,options,correct,topicId)=>Object.freeze({
 id,topicId,fingerprint:JSON.stringify([id,kind,originalLanguage,locale,text,options,correct])
});
const demoOptions=['18','20','24','21'];
// Historical disabled practice only. Exact canonical localized content from reviewed 20261208000200_demo_bank.sql,
// commit 3ef43b9 and established Core demo-m2 -> math.fractions teaching reference. Explicitly NOT live mappings.
const practiceMappings=Object.freeze([
 makeMapping('demo-m2','demo','az','az','84-ün dörddə biri neçədir?',demoOptions,3,'math.fractions'),
 makeMapping('demo-m2','demo','az','tr','84’ün dörtte biri kaçtır?',demoOptions,3,'math.fractions'),
 makeMapping('demo-m2','demo','az','ka','რამდენია 84-ის მეოთხედი?',demoOptions,3,'math.fractions')
]);
// No real live questions have received a reviewed topic/content mapping. Empty intentionally.
// Add only separately approved exact bank ID/kind/locale/text/options/correct mappings in source control;
// never use player/client or host-authored question topic metadata or reuse the historical practice list.
const liveMappings=Object.freeze([]);

function validReview(item){
 return ['question','correct','choice'].every(k=>own(item,k))&&
  own(item.question,'text')&&typeof item.question.text==='string'&&
  own(item.question,'options')&&Array.isArray(item.question.options)&&item.question.options.length===4&&
  item.question.options.every(x=>typeof x==='string')&&idx(item.correct)&&
  (item.choice===null||idx(item.choice));
}
function isWrong(item){return validReview(item)&&idx(item.choice)&&item.choice!==item.correct}
function reviewedLink(item,locale,mappings){
 if(!isWrong(item))return null;
 const fingerprint=questionFingerprint(item.question,item.correct);
 if(!fingerprint)return null;
 const match=mappings.find(row=>row.fingerprint===fingerprint);
 return match?quizooReviewLessonLink({phase:'closed',outcome:'wrong',questionId:match.id,topicId:match.topicId},locale):null;
}
function completeReview(review,total){
 return Number.isInteger(total)&&total>0&&total<=100&&Array.isArray(review)&&review.length===total&&
  Array.from({length:total},(_,i)=>i).every(i=>Object.hasOwn(review,i)&&validReview(review[i]));
}
// Existing practice route intentionally gated; retain demo only for an exact bank snapshot matched
// against the finished review and authoritative correct answer from the practice_answer RPC.
export function finalizedPracticeLessonLink(practice,locale,practiceEnabled=false){
 if(practiceEnabled!==true||!practice||!Array.isArray(practice.items)||practice.position!==practice.items.length||
  !completeReview(practice.review,practice.items.length))return null;
 for(let i=0;i<practice.review.length;i++){
  const item=practice.review[i];
  if(!isWrong(item))continue;
  const reviewed=questionFingerprint(item.question,item.correct);
  const original=questionFingerprint(practice.items[i],item.correct);
  if(reviewed&&original===reviewed){const link=reviewedLink(item,locale,practiceMappings);if(link)return link}
 }
 return null;
}
// Called only from actual finished V3 student state (and rechecks it here, never question/intermission).
// The full finalized review is required; blank/correct answers and unmapped/modified content fail closed.
export function finalizedLiveLessonLink(state,locale,v3Enabled=false){
 if(v3Enabled!==true||!state||state.phase!=='finished'||state.scoreVersion!==3||
  !completeReview(state.review,state.total))return null;
 for(const item of state.review){const link=reviewedLink(item,locale,liveMappings);if(link)return link}
 return null;
}
export function secureLessonHandoff(link,secureEnabled=false){
 if(typeof link!=='string')return {href:null,pending:false};
 let url;try{url=new URL(link)}catch{return {href:null,pending:false}}
 const arrival=readSezAcContinuity(url);
 if(!arrival||url.origin!=='https://sezac.sezarlabs.com'||url.pathname!=='/public/'||
   (url.searchParams.has('lang')&&arrival.locale===null))return {href:null,pending:false};
 return secureEnabled===true?{href:url.href,pending:false}:{href:null,pending:true};
}
