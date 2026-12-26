begin;
-- Only an operator in the isolated database may grant the pilot capability.
create table quiz_private.host_pilot (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
revoke all on quiz_private.host_pilot from public, anon, authenticated;
insert into quiz_private.host_pilot default values;
create function quiz_private.can_host() returns boolean
language sql stable security invoker set search_path='' as $$
 select auth.uid() is not null and not quiz_private.guest() and exists (
   select 1 from auth.users u where u.id=auth.uid() and u.is_anonymous is false
   and (quiz_private.has_role('teacher') or (
     exists (select 1 from quiz_private.host_pilot where enabled)
     and u.email_confirmed_at is not null
     and not exists (select 1 from quiz_private.applications a where a.user_id=u.id and a.status='revoked')
   ))
 )
$$;
revoke all on function quiz_private.can_host() from public,anon,authenticated;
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
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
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
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  perform 1 from auth.users where id=auth.uid() for share;
  perform 1 from quiz_private.roles where user_id=auth.uid() for share;
  perform 1 from quiz_private.applications where user_id=auth.uid() for share;
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  select * into q from quiz_private.quizzes where id = quiz_id and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  for attempt in 1..20 loop
    insert into quiz_private.rooms(teacher_id,title,pin,questions)
      values(auth.uid(),q.title,lpad(floor(random()*1000000)::text,6,'0'),q.questions)
    on conflict (pin) where phase in ('lobby','question') do nothing returning id into opened;
    if opened is not null then
      insert into public.quiz_room_feed(room_id) values (opened);
      return opened;
    end if;
  end loop;
  raise exception 'pin_unavailable';
end
$$;
create or replace function public.quiz_advance(room uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare start_time timestamptz;
begin
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  if r.phase not in ('lobby','question') or expected is distinct from r.position
    or (r.phase = 'question' and clock_timestamp() < r.ends_at) then raise exception 'room_changed'; end if;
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
create or replace function public.quiz_close(room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  update quiz_private.rooms set phase = 'closed' where id = room and teacher_id = auth.uid() and phase in ('lobby','question');
  if not found then raise exception 'room_changed'; end if;
  update public.quiz_room_feed set revision = revision + 1 where room_id = room;
end
$$;
create or replace function public.quiz_host_room(room uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare roster jsonb;
declare report jsonb := '[]';
begin
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  if r.phase <> 'finished' then
    select coalesce(jsonb_agg(to_jsonb(s) order by s.name,s.id),'[]') into roster
    from (
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look,
        exists(select 1 from quiz_private.answers a where a.participant_id=p.id and a.position=r.position) as answered
      from quiz_private.participants p where p.room_id=room
    ) s;
  else
    select coalesce(jsonb_agg(to_jsonb(s) order by s.rank,s.name,s.id),'[]') into roster
    from (
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look,count(a.choice) filter (where a.correct) as score,
        rank() over(order by count(a.choice) filter (where a.correct) desc) as rank,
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
  return jsonb_build_object('title',r.title,'pin',r.pin,'phase',r.phase,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',now(),'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;
create or replace function public.quiz_feed_allowed(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from quiz_private.rooms where id = room
    and teacher_id = auth.uid() and quiz_private.can_host())
    or exists (select 1 from quiz_private.participants where room_id = room and user_id = auth.uid())
$$;
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
begin
  select * into p from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room;
  result := jsonb_build_object('phase',r.phase,'name',p.name,'avatar',p.avatar,'serverTime',clock_timestamp());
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
    if clock_timestamp() >= r.starts_at then
      result := result || jsonb_build_object('question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'));
    end if;
  elsif r.phase = 'finished' then
    -- This switch is only set in the isolated rehearsal. Never return a rival identity.
    if current_setting('quiz.rival',true) = 'on' then
    with scores as (
      select t.id, count(a.choice) filter (where a.correct) as points
      from quiz_private.participants t left join quiz_private.answers a on a.participant_id=t.id
      where t.room_id=room group by t.id
    ), mine as (select points from scores where id=p.id)
    select result || jsonb_build_object('nextGap',min(s.points-m.points))
    into result from scores s cross join mine m where s.points>m.points;
    end if;
    result := result || jsonb_build_object('score',(select count(*) from quiz_private.answers where participant_id = p.id and correct),
      'total',jsonb_array_length(r.questions),
      'review',(select jsonb_agg(jsonb_build_object('question',quiz_private.visible_question(q), 'correct',q->'correct',
        'explanation',q->'explanation','choice',a.choice) order by ord)
        from jsonb_array_elements(r.questions) with ordinality e(q,ord)
        left join quiz_private.answers a on a.participant_id = p.id and a.position = ord));
  end if;
  return result;
end
$$;
commit;
