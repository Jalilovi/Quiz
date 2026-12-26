-- Additive after competition_v3. No real identity assignments or client-side allowlist.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
alter table quiz_private.rollout_v3 add column developer boolean not null default false;
create table quiz_private.developer_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 slot smallint not null check(slot in (1,2)),
 active boolean not null default false,
 granted_at timestamptz not null default clock_timestamp(),
 revoked_at timestamptz,
 check(not active or revoked_at is null)
);
create unique index developer_active_slots on quiz_private.developer_admins(slot) where active;
create table quiz_private.developer_audit (
 at_time timestamptz not null default clock_timestamp(),
 actor uuid,
 subject uuid not null,
 action text not null check(action in ('registered','enabled','revoked','removed','close_lobby'))
);
revoke all on quiz_private.developer_admins,quiz_private.developer_audit from public,anon,authenticated,service_role;
alter table quiz_private.developer_admins enable row level security;
alter table quiz_private.developer_audit enable row level security;

-- Operator-only changes. No RPC for assigning, editing or delegating roles.
create function quiz_private.developer_log() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
   insert into quiz_private.developer_audit(actor,subject,action) values(auth.uid(),old.user_id,'removed');
   return old;
 end if;
 if tg_op='UPDATE' and (new.user_id<>old.user_id or new.slot<>old.slot) then raise exception 'immutable_assignment'; end if;
 if tg_op='UPDATE' and new.revoked_at is distinct from old.revoked_at and new.revoked_at is not null then
   new.active:=false;
 end if;
 if new.active then
   new.granted_at:=clock_timestamp();
   new.revoked_at:=null;
 else
   new.revoked_at:=clock_timestamp();
 end if;
 insert into quiz_private.developer_audit(actor,subject,action)
 values(auth.uid(),new.user_id,case when new.active then 'enabled' when tg_op='INSERT' then 'registered' else 'revoked' end);
 return new;
end
$$;
create trigger developer_log before insert or update or delete on quiz_private.developer_admins
 for each row execute function quiz_private.developer_log();

create function quiz_private.can_develop_v3() returns boolean
language sql stable security invoker set search_path='' as $$
 select exists (
  select 1 from quiz_private.developer_admins d join auth.users u on u.id=d.user_id
  where d.user_id=auth.uid() and d.active and d.revoked_at is null
   and (select developer from quiz_private.rollout_v3 where singleton)
   and quiz_private.active_v3() and not quiz_private.guest()
   and u.is_anonymous is false and u.email_confirmed_at is not null
   and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google'
     and i.identity_data->>'email_verified'='true' and lower(i.identity_data->>'email')=lower(u.email))
 )
$$;
revoke all on function quiz_private.can_develop_v3(),quiz_private.developer_log() from public,anon,authenticated,service_role;

create or replace function public.quiz_me() returns jsonb language sql stable security definer set search_path=''
as $$
 select jsonb_build_object('canHost',quiz_private.can_host(),'canDevelop',d.allowed,
   'canAdmin',d.allowed or (quiz_private.active_v3() and quiz_private.has_role('admin')),
   'profile',(select to_jsonb(p)-'user_id' from quiz_private.profiles p where user_id=auth.uid()),
   'role',(select role from quiz_private.roles where user_id=auth.uid() and not quiz_private.guest()),
   'application',(select status from quiz_private.applications where user_id=auth.uid() and not quiz_private.guest()))
 from (select quiz_private.can_develop_v3() as allowed) d
$$;

-- No owner IDs, titles, questions, PINs, rosters or answers. Eight rows per page.
create function public.quiz_management_v1(section text,page_index integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare items jsonb;
declare total bigint;
begin
 if not quiz_private.can_develop_v3() then raise exception 'forbidden'; end if;
 if page_index is null or page_index not between 0 and 10000 or section is null or section not in ('rooms','quizzes')
   then raise exception 'invalid_page'; end if;
 if section='rooms' then
   select count(*) into total from quiz_private.rooms;
   select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc,s.id),'[]') into items from (
     select r.id,r.phase,r.position,jsonb_array_length(r.questions) as size,r.created_at,
       (select count(*) from quiz_private.participants p where p.room_id=r.id) as players
     from quiz_private.rooms r order by r.created_at desc,r.id limit 8 offset 8*page_index
   ) s;
 else
   select count(*) into total from quiz_private.quizzes;
   select coalesce(jsonb_agg(to_jsonb(s) order by s.updated_at desc,s.ref),'[]') into items from (
     select left(q.id::text,8) as ref,jsonb_array_length(q.questions) as size,q.updated_at
     from quiz_private.quizzes q order by q.updated_at desc,q.id limit 8 offset 8*page_index
   ) s;
 end if;
 return jsonb_build_object('section',section,'index',page_index,'more',total>8*(page_index+1) and page_index<10000,
   'items',items,'rooms',(select count(*) from quiz_private.rooms),
   'active',(select count(*) from quiz_private.rooms where phase in ('lobby','question')),
   'quizzes',(select count(*) from quiz_private.quizzes));
end
$$;

-- One bounded action only. A started game cannot be closed by this endpoint.
create function public.quiz_management_close_v1(room uuid,confirmation text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not quiz_private.can_develop_v3() then raise exception 'forbidden'; end if;
 perform 1 from quiz_private.rollout_v3 where singleton for share;
 perform 1 from quiz_private.developer_admins where user_id=auth.uid() for share;
 if not quiz_private.can_develop_v3() then raise exception 'forbidden'; end if;
 if room is null or confirmation is distinct from 'close_lobby:'||room::text then raise exception 'confirmation_required'; end if;
 update quiz_private.rooms set phase='closed' where id=room and phase='lobby' and position=0;
 if not found then raise exception 'room_changed'; end if;
 insert into quiz_private.developer_audit(actor,subject,action) values(auth.uid(),room,'close_lobby');
 update public.quiz_room_feed set revision=revision+1 where room_id=room;
 return true;
end
$$;
revoke all on function public.quiz_management_v1(text,integer),public.quiz_management_close_v1(uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.quiz_management_v1(text,integer),public.quiz_management_close_v1(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
