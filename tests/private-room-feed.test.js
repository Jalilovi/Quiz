import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivateRoomSubscriber} from '../src/private-room-feed.js';

function fake() {
  const channels=[], removes=[];
  let defer=false;
  return {channels, removes, getChannels:()=>channels,
    deferred(){defer=true},
    channel(topic,config){
      assert.deepEqual(config,{config:{private:true}});
      const existing=channels.find(c=>c.topic==='realtime:'+topic);
      if(existing)return existing;
      const c={topic:'realtime:'+topic,on(type,filter,handler){assert.equal(type,'broadcast');assert.deepEqual(filter,{event:'UPDATE'});this.emit=handler;return this},subscribe(cb){this.status=cb;return this}};
      channels.push(c); return c;
    },
    removeChannel(c){
      removes.push(c);
      const finish=()=>{const i=channels.indexOf(c);if(i>=0)channels.splice(i,1)};
      if(defer)return new Promise(resolve=>{c.finish=()=>{finish();resolve('ok')}});
      finish();return Promise.resolve('ok');
    }
  };
}
const room='0186a651-8b0d-4dc7-abc0-5388d9f48d18', other='00000000-0000-4000-8000-000000000022';
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('private hints only invalidate RPC, malformed/cross-room/duplicate/out-of-order dropped',async()=>{
 const client=fake(), subscribe=createPrivateRoomSubscriber(client), seen=[];
 const stop=subscribe(room.toUpperCase(),()=>seen.push('rpc'),ok=>seen.push(ok));
 const ch=client.channels[0];
 assert.equal(ch.topic,'realtime:room:'+room);
 ch.status('SUBSCRIBED');
 assert.deepEqual(seen,[true,'rpc']);
 for(const value of [null,{}, {payload:null},{payload:{room_id:other,revision:2}}, {payload:{room_id:room,revision:null}}, {payload:{room_id:room,revision:'2x'}},{payload:{room_id:room,revision:-1}},{payload:{room_id:room,revision:Infinity}}])ch.emit(value);
 assert.deepEqual(seen,[true,'rpc']);
 const emit=revision=>ch.emit({payload:{room_id:room,revision}});
 emit(4);emit(4);emit(3);emit('5');emit(7);emit(6);
 assert.deepEqual(seen,[true,'rpc','rpc','rpc','rpc']);
 ch.status('CHANNEL_ERROR');ch.status('TIMED_OUT');
 assert.deepEqual(seen.slice(-3),[false,'rpc',false]);
 ch.status('SUBSCRIBED');emit(7);emit(8);
 assert.deepEqual(seen.slice(-3),[true,'rpc','rpc']);
 stop();stop(); const count=seen.length;
 ch.status('SUBSCRIBED');emit(9);
 await flush(); assert.equal(seen.length,count);assert.deepEqual(client.removes,[ch]);
});

test('same topic route changes wait for cleanup and stale generations cannot refresh',async()=>{
 const client=fake(), subscribe=createPrivateRoomSubscriber(client), seen=[];
 client.deferred();
 const stopFirst=subscribe(room,()=>seen.push('first'),()=>{}), first=client.channels[0];
 stopFirst();
 const stopSecond=subscribe(room,()=>seen.push('second'),()=>{});
 assert.equal(client.channels.length,1);
 await flush(); first.emit({payload:{room_id:room,revision:3}});first.status('SUBSCRIBED');
 assert.deepEqual(seen,[]);first.finish();await flush();
 const second=client.channels[0];assert.notEqual(second,first);
 second.status('SUBSCRIBED');assert.deepEqual(seen,['second']);
 first.emit({payload:{room_id:room,revision:4}});assert.deepEqual(seen,['second']);
 stopSecond();await flush();second.finish();await flush();assert.equal(client.channels.length,0);
});

test('failed teardown or setup does not reuse a stale channel; polling stays available',async()=>{
 const client=fake(), subscribe=createPrivateRoomSubscriber(client), seen=[];
 client.removeChannel=async()=>{throw Error('transport failure')};
 const first=subscribe(room,()=>seen.push('first'),()=>{});first();await flush();
 const stale=client.channels[0]; subscribe(room,()=>seen.push('second'),()=>{});
 stale.status('SUBSCRIBED');stale.emit({payload:{room_id:room,revision:2}});
 assert.deepEqual(seen,[]);assert.equal(client.channels.length,1);
 const failed=createPrivateRoomSubscriber({...client,getChannels:()=>[],channel(){throw Error('local failure')}});
 failed(other,()=>seen.push('bad'),ok=>seen.push(ok)); assert.deepEqual(seen,[false]);
});
