import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base,pilot,timed} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question,enableHosts} from './host-fixture.mjs'

const read=name=>readFileSync(new URL('../scripts/release-sql/'+name+'.sql',import.meta.url),'utf8')
const release=read('20261226000100_competition_v3')
const disable=read('disable-new')
const infra=`
create role service_role;
alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz, add column email text;
update auth.users set email=id::text||'@example.invalid';
create table auth.identities(user_id uuid,provider text,identity_data jsonb);
insert into auth.identities select id,'google',jsonb_build_object('email',email,'email_verified',true)
 from auth.users where id in ('${id(1)}','${id(3)}','${id(5)}');
create schema realtime;
create table realtime.messages(topic text,extension text);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql as $$select current_setting('test.topic',true)$$;
create function realtime.send(jsonb,text,text,boolean) returns void language plpgsql as $$begin raise exception 'offline';end$$;
`
for(const prior of [false,true])test('release upgrade: '+(prior?'revision 1 pilot':'active V2'),async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=n=>admin(uid(n,n>=10||n===3))
 const get=async(s,args=[])=>(await db.query('select '+s+' as x',args)).rows[0].x
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 const save=()=>rpc('save',null,'Synthetic',JSON.stringify([question,question]))
 const clock=(room,start,end)=>admin(`update quiz_private.rooms set starts_at=now()+interval '${start} seconds',
 ends_at=now()+interval '${end} seconds' where id='${room}'`)
 try{
  await db.exec(fixture+infra+base+roles+(prior?pilot+enableHosts+timed+"set quiz.timed='on';":''))
  const host=prior?4:6
  await as(host)
  const q=await save(),old=prior?await rpc('open_timed',q,null,null):await rpc('open',q)
  if(prior)await admin(`update quiz_private.rooms set score_revision=1 where id='${old}'`)
  await as(host)
  const pin=(await rpc('host_room',old)).pin
  await as(10);await rpc('join',pin,'One','lamp')
  await as(host);await rpc('advance',old,0)
  await clock(old,-10,10);await as(10);await rpc('answer',old,1,0)
  await admin('')
  const snapshot=()=>get(`(select jsonb_agg(to_jsonb(a)-'award') from quiz_private.answers a)`)
  const before=await snapshot()
  await db.exec('create policy broad on realtime.messages for select using(true)')
  await assert.rejects(db.exec(release),/inspect baseline/)
  await db.exec('rollback;drop policy broad on realtime.messages;'+release)
  assert.deepEqual(await snapshot(),before)
  assert.equal(await get(`(select score_revision from quiz_private.rooms where id='${old}')`),1)
  assert.equal(await get("has_function_privilege('anon','public.quiz_open_timed_v2(uuid,text,text)','execute')"),false)
  assert.equal(await get("has_function_privilege('authenticated','quiz_private.can_open_v3()','execute')"),false)
  assert.equal(await get("has_table_privilege('authenticated','quiz_private.rollout_v3','update')"),false)
  await as(host)
  assert.equal((await rpc('host_room',old)).phase,'question')
  await assert.rejects(rpc('open_timed',q,null,null),/forbidden/)
  await clock(old,-30,-10);await as(host);await rpc('advance',old,1)
  await clock(old,-10,10);await as(10);await rpc('answer',old,2,0)
  await clock(old,-30,-10);await as(host);await rpc('advance',old,2)
  await as(10)
  const legacy=await rpc('student_room',old)
  if(prior)assert.ok(legacy.score>=1480 && legacy.score<=1500)
  else assert.equal(legacy.score,2)
  await as(1);assert.equal((await rpc('me')).canHost,false)
  await admin('update quiz_private.rollout_v3 set google_hosts=true,timed=true,broadcast=true,rival=true')
  for(const n of [2,3,5,11]){await as(n);await assert.rejects(save(),/forbidden/)}
  await as(1)
  const quiz=await save(),room=await rpc('open_timed_v2',quiz,null,null)
  const lobby=await rpc('host_room',room)
  await as(11);await rpc('join',lobby.pin,'Two','lamp')
  assert.equal(await rpc('private_feed_v3',room),true)
  await assert.rejects(rpc('host_room',room),/forbidden/)
  await as(6);await assert.rejects(rpc('question_results',room,1),/forbidden/)
  assert.equal(await rpc('private_feed_v3',room),false)
  await as(1);await rpc('advance',room,0)
  await assert.rejects(rpc('advance',room,0),/room_changed/)
  await assert.rejects(rpc('question_results',room,1),/question_active/)
  await as(11);await assert.rejects(rpc('answer',room,1,0),/answer_closed/)
  await clock(room,-10,10);await as(11)
  await assert.rejects(rpc('answer',room,2,0),/answer_closed/)
  assert.equal(await rpc('answer',room,1,0),0)
  assert.equal(await rpc('answer',room,1,2),0)
  const waiting=await rpc('student_room',room)
  for(const key of ['personal','question','score','review','nextGap'])assert.ok(!(key in waiting))
  await admin(`update auth.users set banned_until=now()+interval '1 day' where id='${id(11)}'`)
  await as(11);assert.equal(await rpc('private_feed_v3',room),false)
  await assert.rejects(rpc('student_room',room),/forbidden/)
  await admin(`update auth.users set banned_until=null;insert into quiz_private.applications(user_id,name,school,status) values ('${id(1)}','Owner','School','revoked')`)
  await as(1);assert.equal(await rpc('private_feed_v3',room),false)
  await assert.rejects(rpc('host_room',room),/forbidden/)
  await rpc('apply','Owner','School',null)
  assert.equal((await rpc('me')).canHost,false)
  await assert.rejects(rpc('host_room',room),/forbidden/)
  await admin(`delete from quiz_private.applications where user_id='${id(1)}';`+disable+disable)
  await as(1);await assert.rejects(rpc('open',quiz),/forbidden/)
  await assert.rejects(rpc('open_timed',quiz,null,null),/forbidden/)
  assert.equal(await rpc('private_feed_v3',room),false)
  assert.equal(await rpc('feed_allowed',room),true)
  await admin(`update auth.identities set provider='removed' where user_id='${id(1)}'`)
  await as(1);await assert.rejects(rpc('host_room',room),/forbidden/)
  await admin(`update auth.identities set provider='google' where user_id='${id(1)}'`)
  await clock(room,-30,-10);await as(1);await rpc('advance',room,1)
  await clock(room,-30,-10);await as(11)
  await assert.rejects(rpc('answer',room,2,0),/answer_closed/)
  await as(1);await rpc('advance',room,2)
  const final=await rpc('host_room',room)
  assert.ok(final.roster[0].score>=710 && final.roster[0].score<=725)
  await as(11);assert.equal((await rpc('student_room',room)).score,final.roster[0].score)
  await as(6);assert.ok(await rpc('open',await save()))
 }finally{await db.close()}
})
