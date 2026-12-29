import test from 'node:test';
import assert from 'node:assert/strict';
import {lobbyFrameBudget} from '../src/lobby-3d.js';
function sequence(gaps,low=false){let s={samples:[],severeGaps:0},tier=low,transitions=[];for(const gap of gaps){s=lobbyFrameBudget(tier,s.severeGaps,s.samples,gap);if(s.tier){transitions.push(s.tier);if(s.tier==='low')tier=true;if(s.tier==='static')break;}}return {transitions,s};}
test('normal tier first lowers quality after three severe frames',()=>{assert.deepEqual(sequence([180,190,200]).transitions,['low']);assert.deepEqual(sequence([180,190,200,170,180,190]).transitions,['low','static']);});
test('low memory and persistently weak hardware still stop animation promptly',()=>{assert.deepEqual(sequence([190,190,190],true).transitions,['static']);assert.deepEqual(sequence([98,98,98,98,98,98],true).transitions,['static']);});
test('healthy performance recovers without disabling motion after a short startup burst',()=>{assert.deepEqual(sequence([170,170,170,34,34,34,34,34,34,34]).transitions,['low']);assert.deepEqual(sequence([34,35,34,33,32,33,35,30]).transitions,[]);});
test('normal sustained but sub-severe gaps lower quality without direct static',()=>{assert.deepEqual(sequence([62,63,65,66,67,68]).transitions,['low']);});
