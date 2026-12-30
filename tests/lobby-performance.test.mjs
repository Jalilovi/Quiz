import test from 'node:test';
import assert from 'node:assert/strict';
import {lobbyFrameBudget,catastrophicLobbyGap,useStaticLobbyCountdown} from '../src/lobby-3d.js';
function sequence(gaps,low=false){let s={samples:[],severeGaps:0},tier=low,transitions=[];for(const gap of gaps){s=lobbyFrameBudget(tier,s.severeGaps,s.samples,gap);if(s.tier){transitions.push(s.tier);if(s.tier==='low')tier=true;if(s.tier==='static')break;}}return {transitions,s};}
test('normal tier first lowers quality after three severe frames',()=>{assert.deepEqual(sequence([180,190,200]).transitions,['low']);assert.deepEqual(sequence([180,190,200,170,180,190]).transitions,['low','static']);});
test('low memory and persistently weak hardware still stop animation promptly',()=>{assert.deepEqual(sequence([190,190,190],true).transitions,['static']);assert.deepEqual(sequence([98,98,98,98,98,98],true).transitions,['static']);});
test('healthy performance recovers without disabling motion after a short startup burst',()=>{assert.deepEqual(sequence([170,170,170,34,34,34,34,34,34,34]).transitions,['low']);assert.deepEqual(sequence([34,35,34,33,32,33,35,30]).transitions,[]);});
test('normal sustained but sub-severe gaps lower quality without direct static',()=>{assert.deepEqual(sequence([62,63,65,66,67,68]).transitions,['low']);});

test("two consecutive catastrophic frames trigger emergency only; healthy gaps reset",()=>{assert.equal(catastrophicLobbyGap(0,701),1);assert.equal(catastrophicLobbyGap(1,1000),2);assert.equal(catastrophicLobbyGap(1,34),0);assert.equal(catastrophicLobbyGap(0,700),0);assert.equal(catastrophicLobbyGap(0,190),0);});

test("static room countdown selects DOM without forcing animated/host modes",()=>{assert.equal(useStaticLobbyCountdown("room",3,true),true);assert.equal(useStaticLobbyCountdown("room",null,true),false);assert.equal(useStaticLobbyCountdown("room",3,false),false);assert.equal(useStaticLobbyCountdown("host",3,true),false);});

test('ellipse steering remains continuous at both ends of every walking turn',async()=>{
 const {walkHeading}=await import('../src/lobby-3d.js')
 for(let i=0;i<50;i++){
  const rest=i*.37
  let last=rest
  for(let k=0;k<=1000;k++){
   const phase=k/1000,u=Math.min(1,phase/.1,(1-phase)/.12)
   const angle=walkHeading(phase*8.5*1.3+i*1.71,rest,phase,u*u*(3-2*u))
   assert.ok(Math.abs(Math.atan2(Math.sin(angle-last),Math.cos(angle-last)))<.09)
   last=angle
  }
  assert.equal(last,rest)
 }
})

test('room cadence requires sustained frames and keeps low mobile capped',async()=>{
 const {roomFrameInterval}=await import('../src/lobby-3d.js')
 for(const mobile of [true,false]){
  assert.equal(roomFrameInterval(mobile,false,23),32)
  assert.equal(roomFrameInterval(mobile,false,24),16)
  assert.equal(roomFrameInterval(mobile,true,0),mobile?42:32)
  assert.equal(roomFrameInterval(mobile,true,24),mobile?32:16)
 }
})
