import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'

test('00600 lobby reactions: flag-off, self-only, CAS, expiry, privacy, reconnect, phase and old APIs',async()=>{
 const db=new PGlite();let checks=0
 const eq=(a,b)=>{assert.deepEqual(a,b);checks++}
 const ok=(a)=>{assert.ok(a);checks++}
 const no=async(p,pattern)=>{await assert.rejects(p,pattern);checks++}
 const admin=s=>db.exec('reset role;'+s)
 const as=(n,guest=n>=10)=>admin(uid(n,guest))
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v
 const rpc=(n,...args)=>get('public.quiz_'+n+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 const json=x=>JSON.stringify(x)
 const own=async(room,n)=>{await admin('');return get('(select to_jsonb(p) from quiz_private.participants p where room_id=$1 and user_id=$2)',[room,id(n)])}
 const rev=async(room)=>{await admin('');return get('(select revision from public.quiz_room_feed where room_id=$1)',[room])}
 const fields=['quiz_save','quiz_save_avatar','quiz_join_lobby','quiz_lobby_customize','quiz_answer','quiz_advance','quiz_close','quiz_host_room','quiz_feed_allowed']
 const defs=async()=>{await admin('');return (await db.query("select proname,pg_get_functiondef(oid) as def,proacl from pg_proc where pronamespace='public'::regnamespace and proname=any($1::text[]) order by proname,oid",[fields])).rows}
 const studentMeta=async()=>{await admin('');return (await db.query("select proacl,prosecdef,provolatile,proconfig,proowner from pg_proc where oid='public.quiz_student_room(uuid)'::regprocedure")).rows}
 try{
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'))
  for(const m of ['20261227000100_presence','20261228000100_lobby_scene','20261228000200_lobby_timing','20261228000400_lobby_names_50','20261228000500_lobby_customize'])await admin(read(m))
  const before=await defs(),studentBefore=await studentMeta()
  await admin(read('20261228000600_lobby_reactions'))
  eq(await defs(),before);eq(await studentMeta(),studentBefore)
  eq(await get('(select lobby_reactions from quiz_private.rollout_v3 where singleton)'),false)
  const signature="'public.quiz_lobby_react(uuid,text,bigint)'"
  eq(await get("has_function_privilege('authenticated',"+signature+",'EXECUTE')"),true)
  for(const role of ['anon','service_role'])eq(await get("has_function_privilege('"+role+"',"+signature+",'EXECUTE')"),false)
  eq(await get("has_table_privilege('authenticated','quiz_private.participants','SELECT')"),false)
  eq(await get("has_table_privilege('authenticated','quiz_private.participants','UPDATE')"),false)
  eq(await get("has_function_privilege('authenticated','quiz_private.clear_lobby_reactions_on_exit()','EXECUTE')"),false)
  await admin('update quiz_private.rollout_v3 set timed=true,broadcast=true')
  await as(6);const quiz=await rpc('save',null,'Reaction fixture',json([question]))
  const room=await rpc('open_timed',quiz,'Room one','az'),pin=(await rpc('host_room',room)).pin
  const room2=await rpc('open_timed',quiz,'Room two','az'),pin2=(await rpc('host_room',room2)).pin
  await as(10);await rpc('join_lobby',pin,'Public ten','lamp','{}',true)
  await as(11);await rpc('join_lobby',pin,'Public eleven','book','{}',true)
  await as(12);await rpc('join',pin,'Undisclosed','pen')
  await as(10);await rpc('join_lobby',pin2,'Other label','eraser','{}',true)
  await as(13);await rpc('join_lobby',pin2,'Other peer','book','{}',true)
  const first=await own(room,10),peer=await own(room,11),other=await own(room2,10)
  await as(10);let s=await rpc('student_room',room)
  ok(!('reactionRevision' in s.lobbyScene));ok(!('reactionsEnabled' in s.lobbyScene))
  const flagOffRev=await rev(room)
  await as(10);await no(rpc('lobby_react',room,'wave',0),/forbidden/)
  eq(await rev(room),flagOffRev)
  await admin('update quiz_private.rollout_v3 set lobby_reactions=true')
  await as(10);s=await rpc('student_room',room)
  eq(s.lobbyScene.reactionsEnabled,true);eq(s.lobbyScene.reactionRevision,0)
  const actor=s.lobbyScene.actors.find(x=>x.id===first.id);ok(!('reaction' in actor))
  await as(12);s=await rpc('student_room',room);eq(s.lobbyScene.reactionsEnabled,false);ok(!('reactionRevision' in s.lobbyScene))
  await no(rpc('lobby_react',room,'wave',0),/forbidden/)
  await as(13);await no(rpc('lobby_react',room,'wave',0),/forbidden/)
  await as(6);await no(rpc('lobby_react',room,'wave',0),/forbidden/)
  await as(10);await no(rpc('lobby_react',room,'free text',0),/invalid_reaction/)
  await no(rpc('lobby_react',room,'💣',0),/invalid_reaction/)
  await no(rpc('lobby_react',room,null,0),/invalid_reaction/)
  await no(rpc('lobby_react',room,'wave',null),/reaction_stale/)
  await no(rpc('lobby_react',room,'wave',-1),/reaction_stale/)
  await no(rpc('lobby_react',room,'wave',9007199254740991),/reaction_stale/)
  // Caller cannot select peer participant: no overload accepting fourth argument.
  await no(rpc('lobby_react',room,'wave',0,peer.id),/does not exist/)
  await admin("update auth.users set banned_until=clock_timestamp()+interval '1 day' where id='"+id(11)+"'")
  await as(11);await no(rpc('lobby_react',room,'wave',0),/forbidden/)
  await admin("update auth.users set banned_until=null where id='"+id(11)+"'")
  const beforeRev=await rev(room)
  await as(10);const result=await rpc('lobby_react',room,'wave',0)
  eq(Object.keys(result).sort(),['code','expiresAt','revision']);eq(result.code,'wave');eq(result.revision,1)
  const reactionRow=await own(room,10)
  eq(Date.parse(result.expiresAt)-Date.parse(reactionRow.lobby_reaction_at),3000)
  eq(reactionRow.lobby_reaction_code,'wave');eq(reactionRow.lobby_reaction_revision,1)
  eq(reactionRow.name,first.name);eq(reactionRow.avatar,first.avatar);eq(reactionRow.look,first.look)
  eq((await own(room,11)).lobby_reaction_revision,0);eq((await own(room2,10)).lobby_reaction_revision,0)
  eq(await rev(room),Number(beforeRev)+1)
  await as(11);s=await rpc('student_room',room)
  const seen=s.lobbyScene.actors.find(x=>x.id===first.id)
  eq(seen.reaction,{code:'wave',expiresAt:result.expiresAt})
  ok(!('reactionRevision' in seen));ok(!json(s.lobbyScene).includes(id(10)))
  eq(s.lobbyScene.reactionRevision,0)
  await as(13);s=await rpc('student_room',room2)
  ok(!s.lobbyScene.actors.some(x=>x.reaction));ok(!s.lobbyScene.actors.some(x=>x.id===first.id))
  await as(10);await no(rpc('lobby_react',room,'wave',0),/reaction_stale/)
  await no(rpc('lobby_react',room,'heart',1),/reaction_rate_limited/)
  eq(await rev(room),Number(beforeRev)+1)
  // Synthetic clock shift proves expiry without sleeps. Old CAS still rejected after expiry.
  await admin("update quiz_private.participants set lobby_reaction_at=clock_timestamp()-interval '4 seconds' where id='"+first.id+"'")
  await as(11);s=await rpc('student_room',room);ok(!('reaction' in s.lobbyScene.actors.find(x=>x.id===first.id)))
  await as(10);await no(rpc('lobby_react',room,'wave',0),/reaction_stale/)
  eq(await rpc('join_lobby',pin,'Public ten','lamp','{}',true),room)
  s=await rpc('student_room',room);eq(s.lobbyScene.reactionRevision,1)
  const next=await rpc('lobby_react',room,'fire',1);eq(next.revision,2)
  // Presence stale participant cannot react before server refresh.
  await admin("update quiz_private.participants set seen_at=clock_timestamp()-interval '61 seconds',lobby_reaction_at=clock_timestamp()-interval '4 seconds' where id='"+first.id+"'")
  await as(10);await no(rpc('lobby_react',room,'clap',2),/forbidden/)
  s=await rpc('student_room',room);eq(s.lobbyScene.reactionsEnabled,true);eq(s.lobbyScene.reactionRevision,2)
  const fresh=await rpc('lobby_react',room,'clap',2);eq(fresh.revision,3)
  // Existing customization remains independent of reactions.
  const custom=await rpc('lobby_customize',room,'New Public ten','pen','{}');eq(custom.name,'New Public ten')
  eq((await own(room,10)).lobby_reaction_revision,3)
  // Disable flag hides active reactions and rejects new writes.
  await admin('update quiz_private.rollout_v3 set lobby_reactions=false')
  await as(11);s=await rpc('student_room',room);ok(!('reaction' in s.lobbyScene.actors.find(x=>x.id===first.id)));ok(!('reactionRevision' in s.lobbyScene))
  await no(rpc('lobby_react',room,'wow',0),/forbidden/)
  await admin('update quiz_private.rollout_v3 set lobby_reactions=true')
  // Host starts; reaction write is forbidden in countdown/question and stored payload clears.
  await as(6);await rpc('advance',room,0)
  await as(10);await no(rpc('lobby_react',room,'heart',3),/room_changed/)
  s=await rpc('student_room',room);if(s.lobbyScene){ok(!('reactionRevision' in s.lobbyScene));ok(!s.lobbyScene.actors.some(x=>x.reaction))}
  const cleared=await own(room,10);eq(cleared.lobby_reaction_code,null);eq(cleared.lobby_reaction_at,null);eq(cleared.lobby_reaction_revision,3)
  await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second',ends_at=clock_timestamp()+interval '60 seconds' where id='"+room+"'")
  await as(10);eq(await rpc('answer',room,1,0),0)
  await admin('');const recorded=await get("(select to_jsonb(a) from quiz_private.answers a where participant_id=$1)",[first.id])
  await as(10);await no(rpc('lobby_react',room,'wave',3),/room_changed/)
  await admin('');eq(await get("(select to_jsonb(a) from quiz_private.answers a where participant_id=$1)",[first.id]),recorded)
  // All six finite codes are accepted after authoritative 3s interval; no cross-room bleed.
  let expected=0
  for(const code of ['wave','heart','laugh','wow','clap','fire']){
    await as(10);const sent=await rpc('lobby_react',room2,code,expected);expected++
    eq(sent.code,code);eq(sent.revision,expected)
    await as(13);const scene=(await rpc('student_room',room2)).lobbyScene
    eq(scene.actors.find(x=>x.id===other.id).reaction.code,code)
    if(expected<6)await admin("update quiz_private.participants set lobby_reaction_at=clock_timestamp()-interval '4 seconds' where id='"+other.id+"'")
  }
  await as(6);await rpc('close',room2)
  const closed=await own(room2,10);eq(closed.lobby_reaction_code,null);eq(closed.lobby_reaction_at,null);eq(closed.lobby_reaction_revision,6)
  await as(10);await no(rpc('lobby_react',room2,'heart',0),/room_changed/)
  console.log('REACTION_ASSERTIONS='+checks)
 }finally{await db.close()}
})

