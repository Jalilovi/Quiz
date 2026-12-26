import {test} from 'node:test'
import assert from 'node:assert/strict'
import {finishedStats} from '../src/result-stats.js'
import {playFinal} from './results-fixture.mjs'

const enabled={streak:true,rival:true}
test('no premature results, invented gaps or incomplete streaks',()=>{
  const item={choice:0,correct:0}
  const data={phase:'finished',total:1,review:[item],nextGap:2}
  assert.deepEqual(finishedStats(data),{})
  for(const phase of ['lobby','question','closed',undefined])
    assert.deepEqual(finishedStats({...data,phase},enabled),{})
  for(const review of [undefined,[],null,{},[item,item]])
    assert.deepEqual(finishedStats({...data,review},enabled),{gap:2})
  for(const nextGap of [undefined,null,0,-1,'2',1.5,NaN])
    assert.deepEqual(finishedStats({...data,nextGap},enabled),{streak:1})
  for(const invalid of [null,{choice:null,correct:null},{choice:1,correct:0},{choice:4,correct:4}]){
    const review=[item,invalid,item,item]
    assert.deepEqual(finishedStats({...data,total:4,review},{streak:true}),{streak:2})
  }
})
test('real RPC tie, first, middle, last, deadline, anonymous gap, reconnect',async()=>{
  const {lobby,host,active,submitted,podium,results,resumed,disabled}=await playFinal()
  for(const room of [lobby,host]){
    assert.deepEqual(room.roster.map(p=>p.name),['Aylin','Bora','Tuna','Ziya'])
    assert.ok(room.roster.every(p=>!('rank' in p) && !('score' in p)))
  }
  for(const response of [active,submitted,host]){
    for(const key of ['nextGap','correct','review','score']) assert.ok(!JSON.stringify(response).includes('"'+key+'"'))
  }
  assert.deepEqual(podium.roster.map(x=>x.rank),[1,1,3,4])
  assert.deepEqual(results.map(x=>x.score),[6,6,4,0])
  assert.deepEqual(results.map(x=>finishedStats(x,enabled)),[{streak:6},{streak:6},{streak:2,gap:2},{streak:0,gap:4}])
  assert.equal(results[2].review[3].choice,null)
  assert.deepEqual(resumed.review,results[2].review)
  assert.deepEqual(finishedStats(resumed,enabled),{streak:2,gap:2})
  assert.ok(!('nextGap' in disabled))
  assert.ok(!JSON.stringify(resumed).match(/Tuna|Ziya|Bora|roster/))
})
