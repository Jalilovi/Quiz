-- Review candidate only. Apply once after 20261223110700, outside automatic migration discovery.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
set local search_path = '';

do $check$
begin
  if not pg_try_advisory_xact_lock(20261226, 1) then raise exception 'release_busy'; end if;
  if to_regprocedure('public.quiz_open_timed_v2(uuid,text,text)') is not null
     or to_regprocedure('public.quiz_join_avatar(text,text,text,jsonb)') is null
     or to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null
     or to_regprocedure('realtime.topic()') is null
     or not (select relrowsecurity from pg_class where oid='realtime.messages'::regclass)
     or exists(select 1 from pg_policy where polrelid='realtime.messages'::regclass)
  then raise exception 'inspect baseline, Realtime RLS and existing policies before rollout'; end if;
  if exists (
    select 1 from unnest(array['quiz_me()','quiz_teacher()','quiz_save(uuid,text,jsonb)','quiz_open(uuid)',
      'quiz_close(uuid)','quiz_feed_allowed(uuid)','quiz_answer(uuid,integer,integer)','quiz_advance(uuid,integer)',
      'quiz_host_room(uuid)','quiz_student_room(uuid)']) sig
    where to_regprocedure('public.'||sig) is null
      or has_function_privilege('anon','public.'||sig,'execute')
      or not has_function_privilege('authenticated','public.'||sig,'execute')
  ) then raise exception 'unexpected legacy RPC signature or grants'; end if;
  if exists(select 1 from pg_proc where pronamespace='public'::regnamespace
    and proname in ('quiz_open_timed','quiz_me','quiz_save','quiz_teacher','quiz_open','quiz_advance',
      'quiz_feed_allowed','quiz_student_room','quiz_host_room','quiz_question_results','quiz_answer','quiz_close')
    group by proname having count(*)>1)
  then raise exception 'unexpected overloaded RPC'; end if;
end
$check$;

create table quiz_private.rollout_v3 (
  singleton boolean primary key default true check(singleton),
  google_hosts boolean not null default false,
  timed boolean not null default false,
  rival boolean not null default false,
  broadcast boolean not null default false
);
revoke all on quiz_private.rollout_v3 from public,anon,authenticated,service_role;
insert into quiz_private.rollout_v3 default values;

create function quiz_private.active_v3() returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=auth.uid() and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<=statement_timestamp()))
$$;

-- A reapplication changes revoked to pending. Keep the denial until admin approval.
alter table quiz_private.applications add column host_revoked_v3 boolean not null default false;
create function quiz_private.keep_revocation_v3() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.host_revoked_v3 := new.status='revoked' or
    (new.status<>'approved' and (old.status='revoked' or old.host_revoked_v3));
  return new;
end
$$;
revoke all on function quiz_private.keep_revocation_v3() from public,anon,authenticated,service_role;
create trigger keep_revocation_v3 before update of status on quiz_private.applications
 for each row execute function quiz_private.keep_revocation_v3();

-- Only provider-controlled identity data. Never trust client-editable user metadata.
create function quiz_private.can_open_v3() returns boolean
language sql stable security invoker set search_path='' as $$
 select quiz_private.active_v3() and not quiz_private.guest() and exists (
   select 1 from auth.users u where u.id=auth.uid() and u.is_anonymous is false
   and (quiz_private.has_role('teacher') or (
     (select google_hosts from quiz_private.rollout_v3 where singleton)
     and u.email_confirmed_at is not null
     and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google'
       and i.identity_data->>'email_verified'='true' and lower(i.identity_data->>'email')=lower(u.email))
     and not exists (select 1 from quiz_private.applications a where a.user_id=u.id and (a.status='revoked' or a.host_revoked_v3))
   ))
 )
$$;

alter table quiz_private.rooms add column pilot_owner_v3 text check(pilot_owner_v3 in ('prior','google'));
-- Optional upgrade of a known pilot. Never infer pilot rights from room ownership alone.
do $upgrade$
begin
  if to_regclass('quiz_private.host_pilot') is not null then
    if (select enabled from quiz_private.host_pilot where singleton) then
      update quiz_private.rooms r set pilot_owner_v3='prior' where phase in ('lobby','question')
        and not exists (select 1 from quiz_private.roles x where x.user_id=r.teacher_id and x.role in ('teacher','admin'))
        and not exists (select 1 from quiz_private.applications a where a.user_id=r.teacher_id and (a.status='revoked' or a.host_revoked_v3))
        and exists (select 1 from auth.users u where u.id=r.teacher_id and u.is_anonymous is false and u.email_confirmed_at is not null);
    end if;
  end if;
end
$upgrade$;
-- Drain existing verified-owner rooms after disable. No new opens via this exception.
create function quiz_private.may_drain_v3(target uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select quiz_private.can_open_v3() or (quiz_private.active_v3() and not quiz_private.guest()
   and exists(select 1 from auth.users u where u.id=auth.uid() and u.is_anonymous is false
     and u.email_confirmed_at is not null
     and exists(select 1 from quiz_private.rooms r where r.teacher_id=u.id
       and (r.id=target or (target is null and r.phase in ('lobby','question')))
       and (r.pilot_owner_v3='prior' or (r.pilot_owner_v3='google' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google'
       and i.identity_data->>'email_verified'='true' and lower(i.identity_data->>'email')=lower(u.email))))))
   and not exists(select 1 from quiz_private.applications a where a.user_id=auth.uid() and (a.status='revoked' or a.host_revoked_v3)))
$$;
create or replace function quiz_private.can_host() returns boolean
language sql stable security invoker set search_path='' as $$
 select quiz_private.may_drain_v3(null)
$$;
revoke all on function quiz_private.may_drain_v3(uuid),quiz_private.active_v3(),quiz_private.can_open_v3(),quiz_private.can_host()
 from public,anon,authenticated,service_role;

create or replace function public.quiz_me() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('canHost',quiz_private.can_host(),'profile',(select to_jsonb(p) - 'user_id' from quiz_private.profiles p where user_id = auth.uid()),
    'role',(select role from quiz_private.roles where user_id = auth.uid() and not quiz_private.guest()),
    'application',(select status from quiz_private.applications where user_id = auth.uid() and not quiz_private.guest()))
$$;
create or replace function public.quiz_teacher() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'quizzes',(select coalesce(jsonb_agg(to_jsonb(q) - 'teacher_id' order by q.updated_at desc),'[]')
      from quiz_private.quizzes q where q.teacher_id = auth.uid()),
    'rooms',(select coalesce(jsonb_agg(to_jsonb(r) - 'teacher_id' order by r.created_at desc),'[]')
      from (select id,title,pin,phase,created_at,teacher_id from quiz_private.rooms
        where teacher_id = auth.uid() order by created_at desc limit 50) r)
  );
end
$$;
create or replace function public.quiz_save(quiz_id uuid, quiz_title text, items jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare saved uuid;
declare prepared jsonb;
begin
  if not quiz_private.can_open_v3() then raise exception 'forbidden'; end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'invalid_quiz'; end if;
  if jsonb_array_length(items) not between 1 and 100
    or exists (select 1 from jsonb_array_elements(items) q where not quiz_private.valid_question(q))
    then raise exception 'invalid_quiz'; end if;
  if not quiz_private.has_role('teacher') then
    select jsonb_agg(q - 'source' order by ord) into items
    from jsonb_array_elements(items) with ordinality t(q,ord);
  end if;
  -- Reconstruct provenance from the bank, even when a browser sends edited metadata.
  select jsonb_agg(
    (e.q - 'source') || jsonb_build_object('source',
      case when b.id is null then jsonb_build_object('kind','original')
      else (original.q->'source') || jsonb_build_object('kind',case
        when (e.q - array['source','seconds']) is distinct from (original.q - array['source','seconds'])
          and b.kind in ('official','adapted') then 'adapted' else b.kind end)
      end) order by e.ord)
  into prepared
  from jsonb_array_elements(items) with ordinality e(q,ord)
  left join quiz_private.bank b on b.id = e.q->'source'->>'id' and b.verified
  left join lateral (select quiz_private.bank_question(b, e.q->'source'->>'language') q) original on b.id is not null;
  if quiz_id is null then
    insert into quiz_private.quizzes(teacher_id,title,questions) values(auth.uid(),btrim(quiz_title),prepared) returning id into saved;
  else
    update quiz_private.quizzes set title = btrim(quiz_title), questions = prepared, updated_at = now()
    where id = quiz_id and teacher_id = auth.uid() returning id into saved;
    if not found then raise exception 'forbidden'; end if;
  end if;
  return saved;
end
$$;
create or replace function public.quiz_open(quiz_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare q quiz_private.quizzes;
declare opened uuid;
begin
  if not quiz_private.can_open_v3() then raise exception 'forbidden'; end if;
  perform 1 from quiz_private.rollout_v3 where singleton for share;
  perform 1 from auth.users where id=auth.uid() for share;
  perform 1 from quiz_private.roles where user_id=auth.uid() for share;
  perform 1 from quiz_private.applications where user_id=auth.uid() for share;
  if not quiz_private.can_open_v3() then raise exception 'forbidden'; end if;
  select * into q from quiz_private.quizzes where id = quiz_id and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  for attempt in 1..20 loop
    insert into quiz_private.rooms(teacher_id,title,pin,questions,pilot_owner_v3)
      values(auth.uid(),q.title,lpad(floor(random()*1000000)::text,6,'0'),q.questions,case when not quiz_private.has_role('teacher') then 'google' end)
    on conflict (pin) where phase in ('lobby','question') do nothing returning id into opened;
    if opened is not null then
      insert into public.quiz_room_feed(room_id) values (opened);
      return opened;
    end if;
  end loop;
  raise exception 'pin_unavailable';
end
$$;
create or replace function public.quiz_close(room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not quiz_private.may_drain_v3(room) then raise exception 'forbidden'; end if;
  update quiz_private.rooms set phase = 'closed' where id = room and teacher_id = auth.uid() and phase in ('lobby','question');
  if not found then raise exception 'room_changed'; end if;
  update public.quiz_room_feed set revision = revision + 1 where room_id = room;
end
$$;
create or replace function public.quiz_feed_allowed(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select quiz_private.active_v3() and (exists (select 1 from quiz_private.rooms where id = room
    and teacher_id = auth.uid() and quiz_private.may_drain_v3(room))
    or exists (select 1 from quiz_private.participants where room_id = room and user_id = auth.uid()))
$$;

alter table quiz_private.rooms add column if not exists score_mode text not null default 'legacy'
  check (score_mode in ('legacy','timed'));
-- Existing rooms keep revision 1. Only open_timed opts a new room into revision 2.
alter table quiz_private.rooms add column if not exists score_revision smallint not null default 1
  check (score_revision in (1,2));
alter table quiz_private.answers add column if not exists award integer check(award between 0 and 1000);

do $shape$
begin
  if exists (
    select 1 from (values ('quiz_private.rooms'::regclass,'score_mode','text'::regtype,true),
      ('quiz_private.rooms'::regclass,'score_revision','smallint'::regtype,true),
      ('quiz_private.answers'::regclass,'award','integer'::regtype,false)) v(tbl,col,typ,required)
    where not exists (select 1 from pg_attribute a where a.attrelid=v.tbl and a.attname=v.col
      and a.atttypid=v.typ and a.attnotnull=v.required and not a.attisdropped)
  ) then raise exception 'unexpected score schema'; end if;
end
$shape$;

create or replace function quiz_private.timed_award_v1(is_right boolean, starts timestamptz, ends timestamptz, received timestamptz)
returns integer language sql immutable strict set search_path='' as $$
  select case
    when not is_right or received < starts or received >= ends then 0
    when received - starts < interval '500 milliseconds' then 1000
    else round(1000 * (1 - extract(epoch from received-starts) /
      (2 * extract(epoch from ends-starts))))::integer
  end
$$;
revoke all on function quiz_private.timed_award_v1(boolean,timestamptz,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create or replace function quiz_private.timed_award(is_right boolean, starts timestamptz, ends timestamptz, received timestamptz)
returns integer language sql immutable strict set search_path='' as $$
  select case
    when not is_right or received < starts or received >= ends then 0
    when received - starts < interval '500 milliseconds' then 1000
    else round(1000 - 550 * extract(epoch from received-starts) /
      extract(epoch from ends-starts))::integer
  end
$$;
revoke all on function quiz_private.timed_award(boolean,timestamptz,timestamptz,timestamptz) from public,anon,authenticated,service_role;

-- Only this transaction can opt a new, still invisible room in. No mode setter.
create or replace function public.quiz_open_timed_v2(quiz_id uuid,room_title text,lang text)
returns uuid language plpgsql security definer set search_path='' as $$
declare opened uuid;
begin
  if (select timed from quiz_private.rollout_v3 where singleton for share) is not true
    or auth.uid() is null or not quiz_private.can_open_v3() then raise exception 'forbidden'; end if;
  if quiz_id is null then
    opened := public.quiz_open_demo(room_title,lang);
  else
    opened := public.quiz_open(quiz_id);
  end if;
  update quiz_private.rooms set score_mode='timed',score_revision=2
    where id=opened and teacher_id=auth.uid() and phase='lobby' and position=0;
  if not found then raise exception 'forbidden'; end if;
  return opened;
end
$$;
-- Preserve the existing PostgREST name and argument names.
create or replace function public.quiz_open_timed(quiz_id uuid,room_title text,lang text)
returns uuid language sql security definer set search_path='' as $$
 select public.quiz_open_timed_v2(quiz_id,room_title,lang)
$$;
revoke all on function public.quiz_open_timed_v2(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.quiz_open_timed_v2(uuid,text,text) to authenticated;
revoke all on function public.quiz_open_timed(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.quiz_open_timed(uuid,text,text) to authenticated;

create or replace function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
declare received timestamptz;
declare right_answer boolean;
begin
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  select id into participant from quiz_private.participants where room_id=room and user_id=auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room for share;
  received := clock_timestamp();
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  if r.phase <> 'question' or question_position is distinct from r.position or r.starts_at is null
    or r.ends_at is null or received < r.starts_at or received >= r.ends_at then raise exception 'answer_closed'; end if;
  right_answer := selected=(r.questions->(r.position-1)->>'correct')::integer;
  insert into quiz_private.answers(participant_id,position,choice,correct,award)
    values(participant,question_position,selected,right_answer,
      case when r.score_mode='timed' and r.score_revision=1 then quiz_private.timed_award_v1(right_answer,r.starts_at,r.ends_at,received)
           when r.score_mode='timed' then quiz_private.timed_award(right_answer,r.starts_at,r.ends_at,received) end)
    on conflict(participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  return saved;
end
$$;

create or replace function quiz_private.closed_through(r quiz_private.rooms, at_time timestamptz)
returns integer language sql immutable set search_path='' as $$
  select case when r.phase in ('finished','closed') or (r.phase='question' and at_time>=r.ends_at)
    then r.position else greatest(0,r.position-1) end
$$;
revoke all on function quiz_private.closed_through(quiz_private.rooms,timestamptz) from public,anon,authenticated,service_role;

create or replace function public.quiz_question_results(room uuid,question_position integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
begin
  if auth.uid() is null or not quiz_private.may_drain_v3(room) then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room and teacher_id=auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  if question_position is null or question_position not between 1 and quiz_private.closed_through(r,clock_timestamp())
    then raise exception 'question_active'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('name',p.name,
      'status',case when a.choice is null then 'blank' when a.correct then 'correct' else 'wrong' end,
      'points',coalesce(a.award,a.correct::integer,0)) order by p.name,p.id),'[]')
    from quiz_private.participants p left join quiz_private.answers a
    on a.participant_id=p.id and a.position=question_position where p.room_id=room);
end
$$;
revoke all on function public.quiz_question_results(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.quiz_question_results(uuid,integer) to authenticated;
create or replace function public.quiz_advance(room uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare start_time timestamptz;
begin
  if not quiz_private.may_drain_v3(room) then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  if r.phase not in ('lobby','question') or expected is distinct from r.position
    or (r.phase = 'question' and clock_timestamp() < r.ends_at + case when r.score_mode='timed' then interval '4 seconds' else interval '0 seconds' end) then raise exception 'room_changed'; end if;
  if r.position = jsonb_array_length(r.questions) then
    update quiz_private.rooms set phase = 'finished' where id = room;
  else
    start_time := clock_timestamp() + case when r.position = 0 then interval '3 seconds' else interval '0 seconds' end;
    update quiz_private.rooms set phase = 'question', position = r.position + 1, starts_at = start_time,
      ends_at = start_time + make_interval(secs => (r.questions->r.position->>'seconds')::integer) where id = room;
  end if;
  update public.quiz_room_feed set revision = revision + 1 where room_id = room;
end
$$;
create or replace function public.quiz_host_room(room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare roster jsonb;
declare captured timestamptz := clock_timestamp();
declare report jsonb := '[]';
begin
  if not quiz_private.may_drain_v3(room) then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  if r.phase='question' and r.score_mode='timed' and captured>=r.ends_at then
    select * into r from quiz_private.rooms where id=room and teacher_id=auth.uid() for update;
    if not found then raise exception 'forbidden'; end if;
    captured := clock_timestamp();
  end if;
  if r.phase='question' and r.score_mode='timed' and captured>=r.ends_at then
    return jsonb_build_object('phase','intermission','scoreVersion',3,'title',r.title,
      'position',r.position,'total',jsonb_array_length(r.questions),'closedThrough',r.position,
      'results',public.quiz_question_results(room,r.position),'serverTime',captured,
      'starts',r.ends_at,'ends',r.ends_at+interval '4 seconds');
  end if;
  if r.phase <> 'finished' then
    select coalesce(jsonb_agg(to_jsonb(s) order by s.name,s.id),'[]') into roster
    from (
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look
      from quiz_private.participants p where p.room_id=room
    ) s;
  else
    select coalesce(jsonb_agg(to_jsonb(s) order by s.rank,s.name,s.id),'[]') into roster
    from (
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look,coalesce(sum(coalesce(a.award,a.correct::integer)),0) as score,
        rank() over(order by coalesce(sum(coalesce(a.award,a.correct::integer)),0) desc) as rank,
        coalesce(bool_or(a.position = r.position),false) as answered
      from quiz_private.participants p left join quiz_private.answers a on a.participant_id = p.id
      where p.room_id = room group by p.id
    ) s;
    select coalesce(jsonb_agg(to_jsonb(s) order by s.wrong desc,s.position),'[]') into report from (
      select ord as position, q->>'text' as text, q->'options' as options, (q->>'correct')::int as correct,
        count(a.choice) filter(where not a.correct) as wrong, count(p.id) - count(a.choice) as blank,
        jsonb_build_array(count(*) filter(where a.choice=0),count(*) filter(where a.choice=1),
          count(*) filter(where a.choice=2),count(*) filter(where a.choice=3)) as counts
      from jsonb_array_elements(r.questions) with ordinality e(q,ord)
      left join quiz_private.participants p on p.room_id = room
      left join quiz_private.answers a on a.participant_id = p.id and a.position = ord
      group by ord,q order by wrong desc,ord limit 3
    ) s;
  end if;
  return jsonb_build_object(
    'closedThrough',quiz_private.closed_through(r,captured),
    'answeredCount',(select count(*) from quiz_private.answers a join quiz_private.participants p
      on p.id=a.participant_id where p.room_id=room and a.position=r.position),
    'scoreVersion',case when r.score_mode='timed' then 3 else 1 end,
    'title',r.title,'pin',r.pin,'phase',r.phase,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',captured,'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;
-- Scope both ranks to completed questions. No other player's data leaves this function.
create or replace function quiz_private.rival_delta(room_id_arg uuid, viewer uuid, through_pos integer)
returns jsonb language sql stable security invoker set search_path='' as $$
  with scores as (
    select p.id, coalesce(sum(a.award),0) as points,
      coalesce(sum(a.award) filter(where a.position<through_pos),0) as previous
    from quiz_private.participants p left join quiz_private.answers a
      on a.participant_id=p.id and a.position<=through_pos
    where p.room_id=room_id_arg group by p.id
  ), standings as (
    select *,rank() over(order by points desc) as place,
      rank() over(order by previous desc) as old_place from scores
  )
  select jsonb_build_object('place',s.place,'totalPoints',s.points,
    'movement',case when through_pos>1 then s.old_place-s.place end,
    'nextGap',(select min(other.points-s.points) from scores other where other.points>s.points))
  from standings s where s.id=viewer
$$;
revoke all on function quiz_private.rival_delta(uuid,uuid,integer) from public,anon,authenticated,service_role;
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
begin
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  select * into p from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room;
  -- Drain any in-flight answer before reading the closed question. Recheck the locked phase.
  if r.score_mode='timed' and r.phase='question' and clock_timestamp()>=r.ends_at then
    select * into r from quiz_private.rooms where id=room for update;
    if r.phase='question' and clock_timestamp()>=r.ends_at then
      return jsonb_build_object('phase','intermission','scoreVersion',3,'position',r.position,
        'total',jsonb_array_length(r.questions),'serverTime',clock_timestamp(),
        'starts',r.ends_at,'ends',r.ends_at+interval '4 seconds',
        'personal',(select jsonb_build_object(
          'status',case when a.choice is null then 'blank' when a.correct then 'correct' else 'wrong' end,
          'points',coalesce(a.award,0),
          'streak',r.position-coalesce((select max(i) from generate_series(1,r.position) as i
            where not exists(select 1 from quiz_private.answers x
              where x.participant_id=p.id and x.position=i and x.correct)),0))
          from (select 1) anchor left join quiz_private.answers a on a.participant_id=p.id and a.position=r.position)) || case when (select rival from quiz_private.rollout_v3 where singleton) then quiz_private.rival_delta(room,p.id,r.position) else '{}'::jsonb end;
    end if;
  end if;
  result := jsonb_build_object('scoreVersion',case when r.score_mode='timed' then 3 else 1 end,'phase',r.phase,'name',p.name,'avatar',p.avatar,'serverTime',clock_timestamp());
  if p.frame <> 'plain' or p.look <> '{}'::jsonb then
    result := result || jsonb_build_object('frame',p.frame,'look',p.look);
  end if;
  if r.phase in ('lobby','question') and p.seen_at < clock_timestamp() - interval '8 seconds' then
    update quiz_private.participants set seen_at = clock_timestamp()
      where id = p.id and seen_at < clock_timestamp() - interval '8 seconds';
  end if;
  if r.phase = 'question' then
    result := result || jsonb_build_object('position',r.position,'total',jsonb_array_length(r.questions),
      'starts',r.starts_at,'ends',r.ends_at,'choice',(select choice from quiz_private.answers
        where participant_id = p.id and position = r.position));
    if clock_timestamp() >= r.starts_at and (r.score_mode='legacy' or result->>'choice' is null) then
      result := result || jsonb_build_object('question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'));
    end if;
  elsif r.phase = 'finished' then
    if (select rival from quiz_private.rollout_v3 where singleton) then
    if r.score_mode='timed' then
      result := result || quiz_private.rival_delta(room,p.id,r.position);
    else
    with scores as (
      select t.id, coalesce(sum(coalesce(a.award,a.correct::integer)),0) as points
      from quiz_private.participants t left join quiz_private.answers a on a.participant_id=t.id
      where t.room_id=room group by t.id
    ), mine as (select points from scores where id=p.id)
    select result || jsonb_build_object('nextGap',min(s.points-m.points))
    into result from scores s cross join mine m where s.points>m.points;
    end if;
    end if;
    result := result || jsonb_build_object('score',(select coalesce(sum(coalesce(award,correct::integer)),0) from quiz_private.answers where participant_id = p.id),
      'total',jsonb_array_length(r.questions),
      'review',(select jsonb_agg(jsonb_build_object('question',quiz_private.visible_question(q), 'correct',q->'correct',
        'explanation',q->'explanation','choice',a.choice,'points',coalesce(a.award,a.correct::integer,0)) order by ord)
        from jsonb_array_elements(r.questions) with ordinality e(q,ord)
        left join quiz_private.answers a on a.participant_id = p.id and a.position = ord));
  end if;
  return result;
end
$$;

grant select on realtime.messages to authenticated;
create function quiz_private.v3_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Notification is a hint: a failed send must not roll back the room revision.
 begin
  if (select broadcast from quiz_private.rollout_v3 where singleton) is not true then return null; end if;
  perform realtime.send(jsonb_build_object('room_id',new.room_id,'revision',new.revision),
    'UPDATE','room:'||new.room_id::text,true);
 exception when others then
  raise warning 'V3 notification failed (SQLSTATE %)', SQLSTATE;
 end;
 return null;
end
$$;
revoke all on function quiz_private.v3_revision() from public,anon,authenticated,service_role;
create trigger v3_revision after update on public.quiz_room_feed
 for each row execute function quiz_private.v3_revision();
create function public.quiz_private_feed_v3(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select (select broadcast from quiz_private.rollout_v3 where singleton) and public.quiz_feed_allowed(room)
$$;
revoke all on function public.quiz_private_feed_v3(uuid) from public,anon,authenticated,service_role;
grant execute on function public.quiz_private_feed_v3(uuid) to authenticated;
create policy v3_private_feed on realtime.messages for select to authenticated
using (extension='broadcast' and topic=(select realtime.topic()) and case when (select realtime.topic()) ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 then public.quiz_private_feed_v3(split_part((select realtime.topic()),':',2)::uuid)
 else false end);
notify pgrst, 'reload schema';
commit;
