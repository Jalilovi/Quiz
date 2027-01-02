import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pagesConfig,flags} from '../scripts/pages-release.mjs'

test('Pages absent and empty variables keep legacy, explicit coherent V3 only',()=>{
 for(const input of [{},Object.fromEntries(flags.map(k=>[k,'']))]){
   const config=pagesConfig(input)
   assert.ok(flags.every(key=>config[key]==='false'))
   assert.equal(config.VITE_QUIZ_SCHEMA,'v1')
 }
 const p0={QUIZOO_RELEASE:'v3-p0-1',VITE_QUIZ_V3:'true'}
 assert.equal(pagesConfig(p0).VITE_ARENA_C,'true')
 for(const bad of [
   {VITE_QUIZ_STUDIO_APP:'true'},{QUIZOO_RELEASE:'unknown'},{QUIZOO_RELEASE:'v3-p0-1'},{VITE_QUIZ_V3:'true'},
   {VITE_PRIVATE_ROOM_FEED:'true'},{VITE_EXAM:'TRUE'},
   ...['VITE_DEVELOPER','VITE_EXAM','VITE_RIVAL','VITE_STREAK','VITE_QUIZ_STUDIO','VITE_LOBBY_SCENE','VITE_STUDIO_REPORT_HANDOFF'].map(k=>({...p0,[k]:'true'}))
 ])assert.throws(()=>pagesConfig(bad))
 const full=pagesConfig({QUIZOO_RELEASE:'v3-p1-1',...Object.fromEntries(flags.map(k=>[k,'true']))})
 assert.ok(flags.every(k=>full[k]==='true'))
 assert.equal(full.VITE_SIMPLE_ARENA,'false')
})
