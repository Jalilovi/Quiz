import test from 'node:test';import assert from 'node:assert/strict';
import {liteLobbyMarkup} from '../src/lobby-lite.js';
import {placeLobbyLabels} from '../src/lobby-3d.js';
const species=['globe','lamp','calculator','eraser','book','pen'];
const actors=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Player '+i,avatar:species[i%6],self:i===0}));
test('lightweight cast is real roster, existing assets only, no eager src or canvas',()=>{
 for(const n of [0,1,3,6,12,13,50]){const html=liteLobbyMarkup(actors(n),false);assert.equal((html.match(/data-lite-actor=/g)||[]).length,n);assert.equal((html.match(/ data-self/g)||[]).length,n?1:0);assert.equal((html.match(/data-lite-src=/g)||[]).length,n);assert.doesNotMatch(html,/<canvas|\ssrc=|\.glb/);assert.equal((html.match(/(?:body|face)\.webp/g)||[]).length,n);assert.match(html,n>12?/data-lite-density="dense"/:/data-lite-density="sparse"/);}
 const unsafe=liteLobbyMarkup([{...actors(1)[0],name:'<img onerror=x>'}],false);assert.doesNotMatch(unsafe,/<img onerror/);assert.match(unsafe,/&lt;img/);
});
test('sparse mobile lateral lanes separate crowded names without changing actor positions',()=>{
 const labels=[{id:'a',x:48,y:230,w:45,h:12,priority:0,depth:.8},{id:'b',x:48,y:228,w:45,h:12,priority:0,depth:.9},{id:'c',x:56,y:213,w:45,h:12,priority:0,depth:.7}];
 const heads=labels.map(l=>({id:l.id,x:l.x,y:l.y+4,w:10,h:15}));
 const before=JSON.stringify(labels),p=placeLobbyLabels(labels,heads,320,568,true);assert.equal(JSON.stringify(labels),before);assert.equal(p.placed.filter(x=>x.result).length,3);assert.ok(p.placed.some(x=>x.result.x!==x.label.x));
 for(const {result:r} of p.placed)assert.ok(Math.abs(r.x-r.anchorX)<=53&&r.x-r.w/2>=2&&r.x+r.w/2<=318);
 for(let i=0;i<p.occupied.length;i++)for(let j=i+1;j<p.occupied.length;j++){const a=p.occupied[i],b=p.occupied[j];assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2)}
});
