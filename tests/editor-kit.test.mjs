import test from 'node:test'
import assert from 'node:assert/strict'
import {editHistory,copyQuiz,quizContent} from '../src/editor-kit.js'

test('group typing, undo, redo, real edit branch, and history limits',()=>{
 const item={title:'',questions:[]}
 const h=editHistory(item)
 const write=(title,time)=>h.record({...item,title},0,'title',time)
 write('a',10);write('ab',500);write('abc',1500)
 assert.equal(h.step().draft.title,'ab')
 write('ab',1600);assert.ok(h.redo)
 assert.equal(h.step(true).draft.title,'abc')
 assert.equal(h.step().draft.title,'ab')
 assert.equal(h.step().draft.title,'')
 write('branch',2000);assert.equal(h.redo,false)
 for(let n=0;n<50;n++)write(String(n),3000+n*1000)
 let length=0
 while(h.step())length++
 assert.equal(length,24)
 const big=editHistory({title:'x'.repeat(2000000)})
 big.record({title:'fresh'},0)
 assert.equal(big.undo,false)
})
test('backup and copies include only quiz fields and keep independent question data',()=>{
 const draft={id:'one',teacher_id:'private',title:'x'.repeat(100),questions:[
  {text:'A',correct:2,options:['a','b','c','d'],image:'',explanation:'Note',seconds:25,bonus:true,
   source:{id:'source',kind:'original',user_id:'private'},participant_id:'private'}]}
 const copy=copyQuiz(draft,'Kopya')
 assert.ok(copy.title.endsWith('Kopya')&&copy.title.length<=100)
 assert.equal(copy.id,undefined)
 copy.questions[0].options[0]='new'
 assert.equal(draft.questions[0].options[0],'a')
 const backup=quizContent(draft)
 assert.doesNotMatch(JSON.stringify(backup),/private/)
 assert.equal(backup.questions[0].source.id,'source')
 assert.equal(backup.questions[0].correct,2)
})
