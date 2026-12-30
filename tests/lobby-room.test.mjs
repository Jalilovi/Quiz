import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lobbyModel,lobbyRoom,hostTelevision,safeLobbyReaction} from '../src/lobby-room.js';
const make=n=>Array.from({length:n},(_,i)=>({id:'p'+String(i).padStart(3,'0'),avatar:['globe','lamp','calculator','eraser','book','pen'][i%6],name:'Duplicate'}));
test('actual players, stable ID, three seats; 50 cap and honest overflow',()=>{
 for(const n of [0,1,3,4,40,50,51,75]) {
  const state={roster:make(n),phase:'lobby'};
  const m=lobbyModel(state,true);
  assert.equal(m.visible.length,Math.min(n,50));
  assert.equal(m.total,n);
  assert.equal(m.overflow,Math.max(0,n-50));
  const html=lobbyRoom(state,null,{host:true,label:k=>k,roomId:'safe'});
  assert.equal((html.match(/data-lobby-actor=/g)||[]).length,Math.min(n,50));
  assert.equal((html.match(/class="lobby-actor lobby-seated/g)||[]).length,Math.min(n,3));
  assert.equal((html.match(/class="lobby-actor lobby-walker/g)||[]).length,Math.max(0,Math.min(n,50)-3));
  assert.doesNotMatch(html,/data-cue|user_id|email|glb|canvas/);
  assert.equal((html.match(/data-model=/g)||[]).length,Math.min(n,50));
 }
 const peers=make(51); peers[50].self=true;
 const state={avatar:'pen',name:'<img onerror=x>',lobbyScene:{total:51,actors:peers.slice(1)},phase:'lobby'};
 const m=lobbyModel(state);
 assert.equal(m.visible[0].id,'p050');assert.equal(m.overflow,1);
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
 const render=values=>hostTelevision({phase:'intermission',scoreboard:[{...row,...values}]},null,k=>k);
 for(const values of [{status:'blank'},{responseMs:null},{responseMs:-1},{responseMs:Infinity}])
   assert.doesNotMatch(render(values),/\d+\.\d+ s|Infinity s/);
 assert.match(render({responseMs:0}),/0\.00 s/);
 assert.doesNotMatch(render({points:null}),/\+—/);
});

test('public nickname is escaped and actor identity remains distinct',()=>{
 const rows=[{id:'a',avatar:'kairo',name:'<img onerror=x>',self:true},{id:'b',avatar:'velis',name:'<img onerror=x>'}];
 const h=lobbyRoom({phase:'lobby',lobbyScene:{total:2,actors:rows}},null,{label:k=>k,roomId:'safe'});
 assert.match(h,/data-model="kairo"/);assert.match(h,/data-model="velis"/);
 assert.match(h,/data-nickname="&lt;img onerror=x&gt;"/);
 assert.doesNotMatch(h,/<img onerror=x>/);
 assert.equal((h.match(/data-lobby-actor=/g)||[]).length,2);
});

test('reaction rendering is finite, same-lobby gated and expired/malformed never displayed',()=>{
 const now=Date.now(),good={code:'heart',expiresAt:new Date(now+2800).toISOString()};assert.equal(safeLobbyReaction(good,now).code,'heart');assert.equal(safeLobbyReaction(good,now).eventExpiry,Date.parse(good.expiresAt));assert.equal(safeLobbyReaction(good,now+400).eventExpiry,Date.parse(good.expiresAt),'poll clock projection must not change event identity');assert.equal(safeLobbyReaction({...good,code:'<script>'},now),null);assert.equal(safeLobbyReaction({...good,expiresAt:new Date(now-1).toISOString()},now),null);
 const actors=[{id:'actual',avatar:'globe',self:true,reaction:good},{id:'peer',avatar:'lamp',reaction:{...good,code:'x'}}],state={phase:'lobby',lobbyScene:{total:2,actors,reactionsEnabled:true,reactionRevision:0}};
 let html=lobbyRoom(state,null,{label:k=>k,serverNow:now});assert.match(html,/data-lobby-reactions/);assert.match(html,/<summary aria-label="roomReactions" title="roomReactions"><svg class="lobby-reaction-icon"[^>]*aria-hidden="true" focusable="false"/);assert.doesNotMatch(html,/<summary[^>]*>💬<\/summary>/);assert.equal((html.match(/data-reaction-code=/g)||[]).length,1);assert.equal((html.match(/data-action="lobby-react"/g)||[]).length,6);const lite=html.match(/<template data-lite-room-template>[\s\S]*?<\/template>/)?.[0]??"";assert.equal((lite.match(/data-lite-reaction-deadline=/g)||[]).length,1);assert.match(lite,/data-reaction-icon="heart"/);assert.equal((html.replace(lite,"").match(/data-reaction-icon=/g)||[]).length,6);assert.doesNotMatch(html,/👋|❤️|😂|😮|👏|🔥|💬/);
 html=lobbyRoom({...state,lobbyScene:{...state.lobbyScene,reactionsEnabled:false}},null,{label:k=>k,serverNow:now});assert.doesNotMatch(html,/data-lobby-reactions|data-reaction-code|data-lite-reaction-deadline/);
 html=lobbyRoom({...state,phase:'question'},{countdown:true,count:1,countdownMs:500},{label:k=>k,serverNow:now});assert.doesNotMatch(html,/data-lobby-reactions|data-reaction-code|data-lite-reaction-deadline/);
});
