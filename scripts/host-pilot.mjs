// Local rehearsal only. Generate from the reviewed schema, preserving RPC grants and owner predicates.
import {readFileSync,readdirSync} from 'node:fs'
const path=new URL('../supabase/migrations/',import.meta.url)
export const base=readdirSync(path).sort().map(f=>readFileSync(new URL(f,path),'utf8')).join('\n')
const targets=['me','teacher','save','open','advance','close','host_room','feed_allowed','student_room']
const definitions=targets.map(name=>{
 const matches=[...base.matchAll(new RegExp('create (?:or replace )?function public\\.quiz_'+name+'\\([\\s\\S]*?\\$\\$[\\s\\S]*?\\$\\$;','gi'))]
 if(!matches.length) throw Error(name)
 return matches.at(-1)[0].replace(/^create (?:or replace )?function/i,'create or replace function')
})
export const rollback='begin;\n'+definitions.join('\n')+'\ndrop function quiz_private.can_host();\ncommit;'
export const pilot=String.raw`
begin;
create function quiz_private.can_host() returns boolean
language sql stable security invoker set search_path='' as $$
 select auth.uid() is not null and not quiz_private.guest() and exists (
   select 1 from auth.users u where u.id=auth.uid() and u.is_anonymous is false
   and (quiz_private.has_role('teacher') or (
     (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
     and not exists (select 1 from quiz_private.applications a where a.user_id=u.id and a.status='revoked')
   ))
 )
$$;
revoke all on function quiz_private.can_host() from public,anon,authenticated;
`+definitions.map((sql,i)=>{
 const name=targets[i]
 if(name==='student_room')return sql.replace("elsif r.phase = 'finished' then", `elsif r.phase = 'finished' then
    -- Aggregate gap only, never return another participant's identity.
    with scores as (
      select t.id, count(a.choice) filter (where a.correct) as points
      from quiz_private.participants t left join quiz_private.answers a on a.participant_id=t.id
      where t.room_id=room group by t.id
    ), mine as (select points from scores where id=p.id)
    select result || jsonb_build_object('nextGap',min(s.points-m.points))
    into result from scores s cross join mine m where s.points>m.points;`)
 if(name==='me')return sql.replace("jsonb_build_object('profile'", "jsonb_build_object('canHost',quiz_private.can_host(),'profile'")
 if(!sql.includes("quiz_private.has_role('teacher')"))throw Error(name)
 sql=sql.replace("quiz_private.has_role('teacher')",'quiz_private.can_host()')
 if(name==='save')sql=sql.replace('  -- Reconstruct',`  if not quiz_private.has_role('teacher') then
    select jsonb_agg(q - 'source' order by ord) into items
    from jsonb_array_elements(items) with ordinality t(q,ord);
  end if;
  -- Reconstruct`)
 if(name==='open')sql=sql.replace(/  perform 1 from quiz_private.roles[^;]+;\s*if not found then raise exception 'forbidden'; end if;/,`  perform 1 from auth.users where id=auth.uid() for share;
  perform 1 from quiz_private.roles where user_id=auth.uid() for share;
  perform 1 from quiz_private.applications where user_id=auth.uid() for share;
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;`)
 return sql
}).join('\n')+'\ncommit;'
