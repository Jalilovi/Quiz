import {PGlite} from '@electric-sql/pglite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {base} from '../scripts/host-pilot.mjs'
import {fixture,roles,uid,id,question} from './host-fixture.mjs'
import {infra,release,exam,read} from './release-fixture.mjs'

test('lobby customization: authenticated self-only, valid room nickname/look, immutable game history and lock phase',async()=>{
 const db=new PGlite()
 const admin=s=>db.exec('reset role;'+s)
 const as=(n,guest=n>=10)=>admin(uid(n,guest))
 const get=async(s,args=[])=>(await db.query('select '+s+' as v',args)).rows[0].v
 const rpc=(name,...args)=>get('public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',args)
 // Studio release 00300 lives in a separately reviewed branch and is optional on PR8.
 const studioMigration='20261228000300_studio_report_candidate'
 const hasStudio=existsSync(new URL('../scripts/release-sql/'+studioMigration+'.sql',import.meta.url))
 const studioMeta=hasStudio?",'public.quiz_studio_report(uuid,integer,uuid)'::regprocedure":""
 const meta=async()=>(await db.query("select proname,prosecdef,provolatile,proconfig,proacl,proowner from pg_proc where oid in ('public.quiz_student_room(uuid)'::regprocedure,'public.quiz_save_avatar(text,text,text,jsonb)'::regprocedure,'public.quiz_join_avatar(text,text,text,jsonb)'::regprocedure,'public.quiz_join_lobby(text,text,text,jsonb,boolean)'::regprocedure"+studioMeta+") order by proname")).rows
 const json=x=>JSON.stringify(x)
 const identity=async(room,n)=>{await admin('');return get("(select to_jsonb(p) from quiz_private.participants p where p.room_id=$1 and p.user_id=$2)",[room,id(n)])}
 const profile=async(n)=>{await admin('');return get("(select to_jsonb(p) from quiz_private.profiles p where p.user_id=$1)",[id(n)])}
 const revision=async(room)=>{await admin('');return get("(select revision from public.quiz_room_feed where room_id=$1)",[room])}
 try{
   await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'))
   for(const m of ['20261227000100_presence','20261228000100_lobby_scene','20261228000200_lobby_timing',...(hasStudio?[studioMigration]:[]),'20261228000400_lobby_names_50'])await admin(read(m))
   // Existing unrelated migration function metadata/permissions must remain exact.
   const oldMeta=await meta()
   await admin(read('20261228000500_lobby_customize'))
   await admin(read('20261228000600_lobby_reactions'))
   assert.deepEqual(await meta(),oldMeta)
   const sig="'public.quiz_lobby_customize(uuid,text,text,jsonb)'"
   assert.equal(await get("has_function_privilege('authenticated',"+sig+",'EXECUTE')"),true)
   for(const x of ['anon','service_role'])assert.equal(await get("has_function_privilege('"+x+"',"+sig+",'EXECUTE')"),false)
   assert.equal(await get("has_table_privilege('authenticated','quiz_private.participants','UPDATE')"),false)
   assert.equal(await get("has_table_privilege('authenticated','quiz_private.participants','SELECT')"),false)
   assert.equal(await get("has_function_privilege('authenticated','quiz_private.lobby_nickname(text)','EXECUTE')"),false)

   await admin('update quiz_private.rollout_v3 set timed=true,broadcast=true')
   await as(6);const quiz=await rpc('save',null,'Customization fixture',json([question]))
   const room=await rpc('open_timed',quiz,'Room one','az')
   const pin=(await rpc('host_room',room)).pin
   const room2=await rpc('open_timed',quiz,'Room two','az')
   const pin2=(await rpc('host_room',room2)).pin
   assert.notEqual(room,room2)

   // Google user has profile, but room name/appearance are explicitly separate.
   await as(1,false)
   await rpc('save_avatar','Private Google profile','globe','plain',json({fur:'#123456',gear:'Beret'}))
   const beforeProfile=await profile(1)
   await as(1,false);assert.equal(await rpc('join_lobby',pin,'Public room nickname',null,null,true),room)
   const signed0=await identity(room,1)
   assert.equal(signed0.name,'Public room nickname')
   assert.equal(signed0.avatar,'globe')
   assert.equal(signed0.lobby_look_disclosed,false)
   await as(1,false);let before=await rpc('student_room',room)
   assert.equal(before.look.fur,'#123456')
   assert.ok(!('look' in before.lobbyScene.actors[0]))
   assert.ok(!json(before.lobbyScene).includes('Private Google profile'))

   // Anonymous Supabase sign-in is a real authenticated UID; plain anon role is not.
   await as(10)
   assert.equal(await rpc('join_lobby',pin,'Duplicate','lamp',json({gear:'Cap',fur:'#abcdef'}),true),room)
   const guest0=await identity(room,10)
   await as(11);await rpc('join_lobby',pin,'Duplicate','book',null,true)
   const peer0=await identity(room,11)
   await as(12);await rpc('join',pin,'Old hidden name','pen')
   const old0=await identity(room,12)
   await as(10);await rpc('join_lobby',pin2,'Different room','eraser',null,true)
   const otherRoom0=await identity(room2,10)
   await as(11);let peer=await rpc('student_room',room)
   const actors=peer.lobbyScene.actors
   assert.equal(actors.find(a=>a.id===guest0.id).look.gear,'Cap')
   assert.equal(actors.find(a=>a.id===signed0.id).name,'Public room nickname')
   assert.ok(!('look' in actors.find(a=>a.id===signed0.id)))
   assert.ok(!('name' in actors.find(a=>a.id===old0.id)))
   assert.ok(!('look' in actors.find(a=>a.id===old0.id)))
   assert.equal(actors.filter(a=>a.name==='Duplicate').length,2)

   await as(10);let rev0=await revision(room);await as(10)
   const out=await rpc('lobby_customize',room,'   Nigar   Əli   ','globe',json({gear:'Beret',eye:'#aBc012'}))
   assert.deepEqual(out,{id:guest0.id,name:'Nigar Əli',avatar:'globe',look:{gear:'Beret',eye:'#aBc012'}})
   let rev1=await revision(room)
   assert.equal(Number(rev1),Number(rev0)+1)
   await as(10);assert.deepEqual(await rpc('lobby_customize',room,'Nigar Əli','globe',json({gear:'Beret',eye:'#aBc012'})),out)
   assert.equal(await revision(room),rev1,'no-op must not broadcast')
   const guest1=await identity(room,10)
   for(const key of ['id','user_id','room_id','guest','seen_at','frame'])assert.equal(guest1[key],guest0[key])
   assert.equal(guest1.lobby_disclosed,true);assert.equal(guest1.lobby_look_disclosed,true)
   assert.deepEqual(await identity(room2,10),otherRoom0,'other membership changed')
   assert.deepEqual(await identity(room,11),peer0,'peer membership changed')
   await as(11);peer=await rpc('student_room',room)
   assert.deepEqual(peer.lobbyScene.actors.find(a=>a.id===guest0.id),{id:guest0.id,self:false,name:'Nigar Əli',avatar:'globe',look:{gear:'Beret',eye:'#aBc012'}})
   assert.ok(peer.lobbyScene.actors.every(a=>Object.keys(a).every(k=>['id','self','avatar','name','look'].includes(k))))
   assert.ok(!JSON.stringify(peer.lobbyScene).includes(id(10)))
   assert.ok(!('score' in peer.lobbyScene))

   // Same labels do not merge IDs. Literal markup stays text; frontend must use textContent.
   await as(1,false);const signedOut=await rpc('lobby_customize',room,'Duplicate','pen',json({gear:'Beanie'}))
   assert.equal(signedOut.id,signed0.id);assert.equal(signedOut.name,'Duplicate')
   assert.deepEqual(await profile(1),beforeProfile,'room customization changed account profile')
   await as(1,false);await rpc('save_avatar','New private profile','lamp','amber',json({fur:'#ffeedd'}))
   assert.equal((await identity(room,1)).avatar,'pen','global profile overwrote room snapshot')
   assert.equal((await identity(room,1)).look.gear,'Beanie')
   await as(10);await rpc('join_avatar',pin,'Override','globe',json({gear:'Cap'}))
   assert.equal((await identity(room,10)).look.gear,'Beret','old join avatar RPC overwrote room snapshot')
   await as(10);await rpc('join_lobby',pin,'Override','pen',json({gear:'Cap'}),true)
   assert.equal((await identity(room,10)).name,'Nigar Əli','rejoin altered explicit nickname')
   await as(11);assert.equal((await rpc('student_room',room)).lobbyScene.actors.filter(a=>a.name==='Duplicate').length,2)

   // Validate arguments without partially mutating row/feed or revealing another room.
   for(const name of [null,'',' '.repeat(20),'x'.repeat(61),'tip\nline','hidden\u202eabc','zero\u200bwidth','\u00a0', 'a'.repeat(257)]){
     await as(10);await assert.rejects(rpc('lobby_customize',room,name,'pen','{}'),/invalid_nickname/)
   }
   for(const [icon,look] of [[null,{}],['knight',{}],['evil',{}],['pen',null],['pen',[]],['pen',{gear:'Beret'}],['globe',{gear:'Beanie'}],['lamp',{fur:'javascript:alert(1)'}],['pen',{gear:null}],['pen',{url:'https://example.invalid'}],['pen',{eye:'#1234567'}]]){
     await as(10);await assert.rejects(rpc('lobby_customize',room,'Valid',icon,look===null?null:json(look)),/invalid_avatar/)
   }
   assert.deepEqual(await identity(room,10),guest1)
   await as(11);await assert.rejects(rpc('lobby_customize',room2,'Foreign','pen','{}'),/forbidden/)
   await as(90);await assert.rejects(rpc('lobby_customize',room,'Imposter','pen','{}'),/forbidden/)
   await as(6);await assert.rejects(rpc('lobby_customize',room,'Host impersonation','pen','{}'),/forbidden/)
   await admin("set quiz.uid=''; set role authenticated");await assert.rejects(rpc('lobby_customize',room,'No token','pen','{}'),/forbidden/)
   await admin("set role anon");await assert.rejects(rpc('lobby_customize',room,'Plain anon','pen','{}'),/permission denied/)
   await admin("update auth.users set banned_until=clock_timestamp()+interval '1 day' where id='"+id(11)+"'")
   await as(11);await assert.rejects(rpc('lobby_customize',room,'Banned','pen','{}'),/forbidden/)
   await admin("update auth.users set banned_until=null where id='"+id(11)+"'")

   // Waiting room can explicitly disclose a former hidden identity, but active phase locks edits.
   await as(12);const oldRoomOut=await rpc('lobby_customize',room,'Visible now','book','{}')
   assert.equal(oldRoomOut.id,old0.id)
   await as(14);await rpc('join',pin,'Late legacy','lamp')
   const oldHidden=await identity(room,14)
   await as(6);await rpc('advance',room,0)
   await as(10);await assert.rejects(rpc('lobby_customize',room,'Countdown rename','pen','{}'),/room_changed/)
   await as(14);await rpc('join_lobby',pin,'Changed late','lamp',null,true)
   assert.equal((await identity(room,14)).name,oldHidden.name)
   assert.equal((await identity(room,14)).lobby_disclosed,false)
   // A genuinely new late join remains permitted, with the supplied room label.
   await as(13);await rpc('join_lobby',pin,'New late','pen',null,true)
   const newLate=await identity(room,13)
   assert.equal(newLate.name,'New late');assert.equal(newLate.lobby_disclosed,true)

   await admin("update quiz_private.rooms set starts_at=clock_timestamp()-interval '2 seconds',ends_at=clock_timestamp()+interval '58 seconds' where id='"+room+"'")
   await as(10);assert.equal(await rpc('answer',room,1,0),0)
   await admin('');const recorded=await get("(select to_jsonb(a) from quiz_private.answers a where participant_id=$1)",[guest0.id])
   assert.ok(recorded.award>0&&recorded.response_ms>=2000)
   await as(10);await assert.rejects(rpc('lobby_customize',room,'During question','lamp','{}'),/room_changed/)
   await admin("update quiz_private.rooms set ends_at=clock_timestamp()-interval '5 seconds' where id='"+room+"'")
   await as(6);await rpc('advance',room,1)
   await as(10);await assert.rejects(rpc('lobby_customize',room,'After finish','lamp','{}'),/room_changed/)
   await admin('');assert.deepEqual(await get("(select to_jsonb(a) from quiz_private.answers a where participant_id=$1)",[guest0.id]),recorded)
   assert.equal((await identity(room,10)).name,'Nigar Əli')
   if(hasStudio){
     await as(6);const report=await rpc('studio_report',room,0,guest0.id)
     assert.ok(report)
     await as(10);await assert.rejects(rpc('studio_report',room,0,guest0.id),/forbidden/)
   }
 }finally{await db.close()}
})

