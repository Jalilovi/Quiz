import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomSyncGate, roomPollDelay, shouldPollRoom } from '../src/room-sync.js';

test('a feed update during an in-flight snapshot triggers a trailing refresh', () => {
  const gate = createRoomSyncGate();
  assert.equal(gate.begin(), true);
  assert.equal(gate.begin(true), false);
  assert.equal(gate.begin(true), false);
  assert.equal(gate.finish(), true);
  assert.equal(gate.begin(), true);
  assert.equal(gate.finish(), false);
});

test('ordinary timer polling never creates a backlog; new routes have independent gates', () => {
  const gate = createRoomSyncGate();
  assert(gate.begin());
  for (let i = 0; i < 100; i++) assert.equal(gate.begin(), false);
  assert.equal(gate.finish(), false);
  const nextRoute = createRoomSyncGate();
  assert(gate.begin());
  assert.equal(gate.begin(true), false);
  assert(nextRoute.begin());
  assert.equal(gate.finish(), true);
  assert.equal(nextRoute.finish(), false);
});

test('fallback traffic spreads across timer ticks; host timing is unchanged', () => {
  const players = Array.from({length:75}, (_, i) => roomPollDelay({phase:'question',hasQuestion:true,connected:true,jitter:Math.floor(i*1000/75)}));
  assert(players.every(ms => ms >= 4000 && ms < 5000));
  assert.deepEqual([...new Set(players.map(ms => Math.ceil(ms/250)))], [16,17,18,19,20]);
  assert.equal(roomPollDelay({host:true}),1200);
  assert.equal(roomPollDelay({phase:'question',hasQuestion:false,jitter:800}),700);
  assert.equal(roomPollDelay({phase:'lobby',connected:false,jitter:800}),1400);
});


test('lost phase event gets one staggered deadline refresh without hot polling', () => {
  const args = {lastSync: 9000, delay: 4500, ends: new Date(10000).toISOString(), offset:0, jitter:500, host:false, phase:'question'};
  assert.equal(shouldPollRoom({...args, now:10999}), false);
  assert.equal(shouldPollRoom({...args, now:11000}), true);
  assert.equal(shouldPollRoom({...args, now:11001, lastSync:11000}), false);
  assert.equal(shouldPollRoom({...args, now:15500, lastSync:11000}), true);
  assert.equal(shouldPollRoom({...args, now:11000, host:true}), false);
  assert.equal(shouldPollRoom({...args, now:11000, phase:'lobby'}), false);
});
