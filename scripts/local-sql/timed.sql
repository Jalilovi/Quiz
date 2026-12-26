-- Local-only candidate, applied AFTER pilot.sql on a disposable database.
begin;
alter table quiz_private.rooms add column score_mode text not null default 'legacy'
  check (score_mode in ('legacy','timed'));
-- Existing rooms keep revision 1. Only open_timed opts a new room into revision 2.
alter table quiz_private.rooms add column score_revision smallint not null default 1
  check (score_revision in (1,2));
alter table quiz_private.answers add column award integer check(award between 0 and 1000);

create function quiz_private.timed_award_v1(is_right boolean, starts timestamptz, ends timestamptz, received timestamptz)
returns integer language sql immutable strict set search_path='' as $$
  select case
    when not is_right or received < starts or received >= ends then 0
    when received - starts < interval '500 milliseconds' then 1000
    else round(1000 * (1 - extract(epoch from received-starts) /
      (2 * extract(epoch from ends-starts))))::integer
  end
$$;
revoke all on function quiz_private.timed_award_v1(boolean,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;

create function quiz_private.timed_award(is_right boolean, starts timestamptz, ends timestamptz, received timestamptz)
returns integer language sql immutable strict set search_path='' as $$
  select case
    when not is_right or received < starts or received >= ends then 0
    when received - starts < interval '500 milliseconds' then 1000
    else round(1000 - 550 * extract(epoch from received-starts) /
      extract(epoch from ends-starts))::integer
  end
$$;
revoke all on function quiz_private.timed_award(boolean,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;

-- Only this transaction can opt a new, still invisible room in. No mode setter.
create function public.quiz_open_timed(quiz_id uuid,room_title text,lang text)
returns uuid language plpgsql security definer set search_path='' as $$
declare opened uuid;
begin
  if current_setting('quiz.timed',true) is distinct from 'on'
    or auth.uid() is null or not quiz_private.can_host() then raise exception 'forbidden'; end if;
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
revoke all on function public.quiz_open_timed(uuid,text,text) from public,anon,authenticated;
grant execute on function public.quiz_open_timed(uuid,text,text) to authenticated;

create or replace function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
declare received timestamptz;
declare right_answer boolean;
begin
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

create function quiz_private.closed_through(r quiz_private.rooms, at_time timestamptz)
returns integer language sql immutable set search_path='' as $$
  select case when r.phase in ('finished','closed') or (r.phase='question' and at_time>=r.ends_at)
    then r.position else greatest(0,r.position-1) end
$$;
revoke all on function quiz_private.closed_through(quiz_private.rooms,timestamptz) from public,anon,authenticated;

create function public.quiz_question_results(room uuid,question_position integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
begin
  if auth.uid() is null or not quiz_private.can_host() then raise exception 'forbidden'; end if;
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
revoke all on function public.quiz_question_results(uuid,integer) from public,anon,authenticated;
grant execute on function public.quiz_question_results(uuid,integer) to authenticated;
create or replace function public.quiz_advance(room uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare start_time timestamptz;
begin
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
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
  if not quiz_private.can_host() then raise exception 'forbidden'; end if;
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
create function quiz_private.rival_delta(room_id_arg uuid, viewer uuid, through_pos integer)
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
revoke all on function quiz_private.rival_delta(uuid,uuid,integer) from public,anon,authenticated;
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
begin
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
          from (select 1) anchor left join quiz_private.answers a on a.participant_id=p.id and a.position=r.position)) || case when current_setting('quiz.rival',true)='on' then quiz_private.rival_delta(room,p.id,r.position) else '{}'::jsonb end;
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
    -- This switch is only set in the isolated rehearsal. Never return a rival identity.
    if current_setting('quiz.rival',true) = 'on' then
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
commit;
