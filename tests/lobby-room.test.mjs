import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lobbyModel,lobbyRoom,hostTelevision} from '../src/lobby-room.js';
const make=n=>Array.from({length:n},(_,i)=>({id:'p'+String(i).padStart(3,'0'),avatar:['globe','lamp','calculator','eraser','book','pen'][i%6],name:'Duplicate'}));
test('actual players, stable ID, three seats; 40 cap and honest overflow',()=>{
 for(const n of [0,1,3,4,40,41,75]) {
  const state={roster:make(n),phase:'lobby'};
  const m=lobbyModel(state,true);
  assert.equal(m.visible.length,Math.min(n,40));
  assert.equal(m.total,n);
  assert.equal(m.overflow,Math.max(0,n-40));
  const html=lobbyRoom(state,null,{host:true,label:k=>k,roomId:'safe'});
  assert.equal((html.match(/data-lobby-actor=/g)||[]).length,Math.min(n,40));
  assert.equal((html.match(/class="lobby-actor lobby-seated/g)||[]).length,Math.min(n,3));
  assert.equal((html.match(/class="lobby-actor lobby-walker/g)||[]).length,Math.max(0,Math.min(n,40)-3));
  assert.doesNotMatch(html,/data-cue|data-look|glb|canvas|Duplicate/);
 }
 const peers=make(41); peers[40].self=true;
 const state={avatar:'pen',name:'<img onerror=x>',lobbyScene:{total:41,actors:peers.slice(1)},phase:'lobby'};
 const m=lobbyModel(state);
 assert.equal(m.visible[0].id,'p040');assert.equal(m.overflow,1);
 assert.match(lobbyRoom(state,null,{label:k=>k}),/&lt;img onerror=x&gt;/);
 assert.equal(lobbyModel({avatar:'book'}).total,null);
 assert.equal(lobbyModel({avatar:'book'}).visible[0].self,true);
 const before=lobbyModel({roster:make(4)},true);
 const after=lobbyModel({roster:make(4).filter(p=>p.id!=='p001')},true);
 assert.equal(after.total,3);assert.equal(before.visible[0].id,after.visible[0].id);
 assert.equal(lobbyModel({roster:[...make(3),make(3)[0]]},true).total,3);
});
test('static snow and start only when actual countdown',()=>{
 const s={phase:'lobby',roster:make(3)};
 assert.match(lobbyRoom(s,null,{host:true,label:k=>k}),/lobby-snow/);
 const h=lobbyRoom({...s,phase:'question'}, {countdown:true,count:2},{host:true,label:k=>k});
 assert.match(h,/lobby-tv-count[^>]*><span>2<\/span>/);
 assert.doesNotMatch(h,/lobby-snow/);
});

test('host TV never shows stale active-round correctness or response time',()=>{
 const row={id:'x',name:'Same',totalPoints:20,answered:true,status:'correct',responseMs:2400,points:800};
 const html=hostTelevision({phase:'question',scoreboard:[row]},null,k=>k);
 assert.doesNotMatch(html,/data-status=|2\.40 s|\+800/);
 const closed=hostTelevision({phase:'intermission',scoreboard:[row]},null,k=>k);
 assert.match(closed,/data-status="correct"/);
 assert.match(closed,/2\.40 s/);
});
