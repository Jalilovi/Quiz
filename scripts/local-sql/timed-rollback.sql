-- Disposable test DB only. Export timed scores before dropping the experimental columns.
begin;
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
drop function public.quiz_question_results(uuid,integer);
drop function public.quiz_open_timed(uuid,text,text);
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
create or replace function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
begin
  select id into participant from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room for share;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  if r.phase <> 'question' or question_position is distinct from r.position
    or clock_timestamp() < r.starts_at or clock_timestamp() >= r.ends_at then raise exception 'answer_closed'; end if;
  insert into quiz_private.answers values(participant,question_position,selected,
    selected = (r.questions->(r.position - 1)->>'correct')::integer)
  on conflict (participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  return saved;
end
$$;
drop function quiz_private.rival_delta(uuid,uuid,integer);
drop function quiz_private.closed_through(quiz_private.rooms,timestamptz);
drop function quiz_private.timed_award_v1(boolean,timestamptz,timestamptz,timestamptz);
alter table quiz_private.rooms drop column score_revision;
drop function quiz_private.timed_award(boolean,timestamptz,timestamptz,timestamptz);
alter table quiz_private.answers drop column award;
alter table quiz_private.rooms drop column score_mode;
commit;
