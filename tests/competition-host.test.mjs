import test from 'node:test'
import assert from 'node:assert/strict'
import { competitionViews } from '../src/competition.js'

const view=competitionViews({
  label:key=>key,
  escapeHtml:value=>String(value).replaceAll('<','&lt;'),
  button:(key,action,kind,extra='')=>`<button data-action="${action}" ${extra}>${key}</button>`,
  card:(content,kind)=>`<section class="${kind}">${content}</section>`
})
test('host closed round keeps question, next and authoritative roster in one layout',()=>{
  const html=view.pause({title:'Room',position:1,total:2,results:[
    {name:'<A',status:'correct',points:100},
    {name:'B',status:'wrong',points:0},
    {name:'C',status:'blank',points:0},
  ]},true,true,'','<p>Question text</p>')
  assert.match(html,/host-room-layout host-closed-layout/)
  assert.match(html,/host-controls[\s\S]*Question text[\s\S]*data-action="advance"[^>]*>next/)
  assert.match(html,/host-roster host-closed-roster[\s\S]*participants/)
  assert.match(html,/&lt;A[\s\S]*data-status="correct"[\s\S]*B[\s\S]*data-status="wrong"[\s\S]*C[\s\S]*data-status="blank"/)
  assert.doesNotMatch(html,/question-results|showRound/)
  const final=view.pause({position:2,total:2,results:[]},false,false,'')
  assert.match(final,/data-action="advance" disabled>finish/)
})
