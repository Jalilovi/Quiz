// Real Auth/PostgREST/Realtime pilot; refuses all remote endpoints.
// Run only against a disposable `supabase start` instance. To exercise 75 new
// guests, local config must allow at least 75 anonymous sign-ins per IP/hour.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { createRoomSyncGate, roomPollDelay, shouldPollRoom } from '../src/room-sync.js';

const { QUIZOO_LOAD_URL: url, QUIZOO_LOAD_PUBLIC_KEY: key,
  QUIZOO_LOAD_TEACHER_EMAIL: email, QUIZOO_LOAD_TEACHER_PASSWORD: password } = process.env;
assert.equal(url, 'http://127.0.0.1:54321', 'Only a disposable local Supabase instance is permitted');
assert(key && email && password, 'Local public key and seeded teacher credentials are required');
const client = () => createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const unwrap = ({data,error}) => {if(error) throw new Error(`${error.code ?? 'request'}: ${error.message}`); return data};
const rpc = async (api,name,args) => unwrap(await api.rpc(`quiz_${name}`,args));
const until = async (predicate,ms,label) => {const end=Date.now()+ms; while(!predicate()) {if(Date.now()>end) throw new Error(`Timeout: ${label}`); await sleep(100);}};
const teacher=client();
unwrap(await teacher.auth.signInWithPassword({email,password}));
const guests=[];
try {
  // Warm authentication separately; the shared-IP join limit must be evaluated
  // against production config before a school event. Never change that config here.
  for(const size of [25,50,75]) {
    while(guests.length<size) {
      const group=Array.from({length:Math.min(5,size-guests.length)},()=>client());
      await Promise.all(group.map(async api=>unwrap(await api.auth.signInAnonymously())));
      guests.push(...group);
    }
    const quiz=await rpc(teacher,'save',{quiz_id:null,quiz_title:`Isolated pilot ${size}`,
      items:Array.from({length:3},(_,i)=>({text:`Synthetic question ${i+1}`,options:['A','B','C','D'],correct:2,seconds:8,explanation:'Synthetic test'}))});
    const room=await rpc(teacher,'open',{quiz_id:quiz});
    const pin=(await rpc(teacher,'host_room',{room})).pin;
    const players=guests.slice(0,size).map((api,i)=>({api,i,gate:createRoomSyncGate(),jitter:Math.floor(i*1000/size),lastSync:0,offset:0,state:null,attempts:new Set(),events:new Set(),answers:[],errors:[],latencies:[],connected:false}));
    const timers=[];
    const allTimes=[];
    const timed=async(p,name,args)=>{const started=performance.now();try{return await rpc(p.api,name,args);}finally{p.latencies.push(performance.now()-started);}};
    let stopped=false;
    const legacyEvents=new Set(); let legacyChannel;
    async function refresh(p,urgent=false) {
      if(stopped || !p.gate.begin(urgent)) return;
      p.lastSync=Date.now(); const sent=p.lastSync;
      try {
        const s=await timed(p,'student_room',{room});
        p.offset=Date.parse(s.serverTime)-(sent+Date.now())/2;
        p.state=s;
        if(s.phase==='question' && s.question && !p.attempts.has(s.position)) {
          p.attempts.add(s.position);
          const dispatch=Date.now();
          try {
            const choice=await timed(p,'answer',{room,question_position:s.position,selected:2});
            assert.equal(choice,2);
            p.answers.push(s.position);
          } catch(e) {
            p.errors.push({position:s.position,error:e.message,serverSnapshot:s.serverTime,starts:s.starts,ends:s.ends,dispatchOffsetMs:dispatch+p.offset-Date.parse(s.ends),observedRttMs:Date.now()-dispatch});
          }
        }
      } catch(e) { p.errors.push({error:e.message,kind:'snapshot'}); }
      finally {const next=p.gate.finish(); if(next && !stopped) void refresh(p);}
    }
    try {
      await Promise.all(players.map(async p=>assert.equal(await rpc(p.api,'join',{room_pin:pin,display_name:`Pilot ${p.i}`,icon:'book'}),room)));
      await Promise.all(players.map(p=>p.api.realtime.setAuth()));
      await Promise.all(players.map(p=>new Promise((resolve,reject)=>{
        const limit=setTimeout(()=>reject(new Error('Realtime subscribe timeout')),20000);
        p.channel=p.api.channel(`room:${room}`,{config:{private:true}}).on('broadcast',{event:'UPDATE'},event=>{
          const row=event?.payload?.record ?? event?.payload?.new ?? event?.new;
          if(row?.room_id!==room || !Number.isFinite(Number(row?.revision))) {p.errors.push({kind:'broadcast',error:'Missing expected room revision'});return;}
          p.events.add(Number(row.revision)); void refresh(p,true);
        }).subscribe(status=>{p.connected=status==='SUBSCRIBED';if(p.connected){clearTimeout(limit);resolve();}else if(['CHANNEL_ERROR','TIMED_OUT'].includes(status)){clearTimeout(limit);reject(new Error(status));}});
      })));
      await new Promise((resolve,reject)=>{
        const limit=setTimeout(()=>reject(new Error('Legacy teacher subscribe timeout')),20000);
        legacyChannel=teacher.channel(`legacy-${room}`).on('postgres_changes',{schema:'public',table:'quiz_room_feed',event:'UPDATE',filter:`room_id=eq.${room}`},e=>legacyEvents.add(Number(e.new.revision))).subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(limit);resolve();}else if(['CHANNEL_ERROR','TIMED_OUT'].includes(status)){clearTimeout(limit);reject(new Error(status));}});
      });
      for(const p of players) { void refresh(p); timers.push(setInterval(()=>{
        const phase=p.state?.phase; if(['finished','closed'].includes(phase))return;
        const delay=roomPollDelay({phase,hasQuestion:!!p.state?.question,connected:p.connected,jitter:p.jitter});
        if(shouldPollRoom({now:Date.now(),lastSync:p.lastSync,delay,ends:p.state?.ends,offset:p.offset,jitter:p.jitter,phase,host:false})) void refresh(p);
      },250)); }
      await until(()=>players.every(p=>p.state?.phase==='lobby'),20000,'initial room snapshots');
      // SUBSCRIBED acknowledges the channel, not necessarily the replication cursor.
      // Model the teacher's brief lobby readiness check before starting question 1.
      await sleep(2500);
      for(let position=0;position<4;position++) {
        await rpc(teacher,'advance',{room,expected:position});
        const s=await rpc(teacher,'host_room',{room});
        if(position<3) await sleep(Math.max(0,Date.parse(s.ends)-Date.parse(s.serverTime)+400));
        else assert.equal(s.phase,'finished');
      }
      await until(()=>players.every(p=>p.state?.phase==='finished'),20000,'final snapshots');
      // A poll may observe the terminal state before the final Realtime event
      // is delivered. Give events a bounded drain window, without forgiving losses.
      await until(()=>players.every(p=>[1,2,3,4].every(rev=>p.events.has(rev))),8000,'Realtime drain').catch(()=>{});
      await until(()=>[1,2,3,4].every(rev=>legacyEvents.has(rev)),8000,'Legacy Postgres Changes drain');
      const host=await rpc(teacher,'host_room',{room});
      for(const p of players) allTimes.push(...p.latencies);
      allTimes.sort((a,b)=>a-b);
      const errors=players.flatMap(p=>p.errors), answerCount=players.reduce((sum,p)=>sum+p.answers.length,0);
      const revisionCounts=[1,2,3,4].map(rev=>players.filter(p=>p.events.has(rev)).length);
      const events=revisionCounts.reduce((sum,count)=>sum+count,0);
      const scoreMismatch=players.filter(p=>p.state.score!==3 || p.state.review.some(r=>r.choice!==2)).length;
      const report={size,legacyEvents:legacyEvents.size,answers:answerCount,expectedAnswers:3*size,events,expectedEvents:4*size,revisionCounts,scoreMismatch,hostScoreMismatch:host.roster.filter(p=>Number(p.score)!==3).length,roster:host.roster.length,p95Ms:Math.round(allTimes[Math.ceil(allTimes.length*.95)-1]),errors};
      console.log(JSON.stringify(report));
      assert.equal(report.answers,3*size,'Lost answer');
      assert.equal(errors.length,0,'RPC errors');
      assert.equal(scoreMismatch,0,'Student persisted score mismatch');
      assert.equal(report.hostScoreMismatch,0,'Host score mismatch');
      assert.equal(report.roster,size,'Roster mismatch');
      assert(events >= Math.ceil(4*size*.99),'Realtime event loss exceeds 1%');
      assert(report.p95Ms<=5000,'RPC p95 above 5s');
    } finally {
      stopped=true; timers.forEach(clearInterval);
      if(legacyChannel) await teacher.removeChannel(legacyChannel);
      await Promise.allSettled(players.filter(p=>p.channel).map(p=>p.api.removeChannel(p.channel)));
    }
  }
} finally {
  await Promise.allSettled([...guests,teacher].map(api=>api.removeAllChannels()));
  // The entire local test DB is discarded by the runner; do not delete users in prod.
}
