-- Review-only rollback proposal for the five lobby migrations:
--   20261228000100_lobby_scene.sql
--   20261228000200_lobby_timing.sql
--   20261228000400_lobby_names_50.sql
--   20261228000500_lobby_customize.sql
--   20261228000600_lobby_reactions.sql
--
-- Never apply automatically. Disable VITE_LOBBY_SCENE and verify DB backup first.
-- Preserves quiz_private.answers.response_ms (nullable, additive, unused by pre-lobby quiz_answer)
-- so recorded timing history is not lost. To wipe it too, run the commented line at the bottom.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';

-- 1. Restore pre-lobby public.quiz_host_room(uuid) from 20261227000100_presence.sql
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
    return jsonb_build_object('phase','intermission','scoreVersion',3,'title',r.title,'pin',r.pin,
      'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),
      'position',r.position,'total',jsonb_array_length(r.questions),'closedThrough',r.position,
      'results',public.quiz_question_results(room,r.position),'serverTime',captured,
      'starts',r.ends_at,'ends',r.ends_at+interval '4 seconds');
  end if;
  if r.phase <> 'finished' then
    select coalesce(jsonb_agg(to_jsonb(s) order by s.name,s.id),'[]') into roster
    from (
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look
      from quiz_private.participants p where p.room_id=room and (r.phase not in ('lobby','question') or p.seen_at >= captured - interval '60 seconds')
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
      on p.id=a.participant_id where p.room_id=room and a.position=r.position and (r.phase not in ('lobby','question') or p.seen_at >= captured - interval '60 seconds')),
    'scoreVersion',case when r.score_mode='timed' then 3 else 1 end,
    'title',r.title,'pin',r.pin,'phase',r.phase,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',captured,'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;

-- 2. Restore pre-lobby public.quiz_student_room(uuid) from 20261227000100_presence.sql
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
  if r.score_mode='timed' and r.phase='question' and clock_timestamp()>=r.ends_at then
    select * into r from quiz_private.rooms where id=room for update;
    if r.phase='question' and clock_timestamp()>=r.ends_at then
      if p.seen_at < clock_timestamp() - interval '8 seconds' then
        update quiz_private.participants set seen_at=clock_timestamp()
          where id=p.id and seen_at < clock_timestamp() - interval '8 seconds';
      end if;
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

-- 3. Restore pre-lobby public.quiz_answer(uuid,integer,integer) from 20261226000200_exam.sql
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
  if r.exam_mode then
    perform 1 from quiz_private.participants where id=participant and room_id=room and user_id=auth.uid() for update;
    if not found then raise exception 'forbidden'; end if;
  end if;
  received := clock_timestamp();
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  if r.phase <> 'question' or question_position is distinct from r.position or r.starts_at is null
    or r.ends_at is null or received < r.starts_at or received >= r.ends_at then raise exception 'answer_closed'; end if;
  if r.exam_mode and exists(select 1 from quiz_private.exam_events where player=participant
    and pos=r.position and locked) then raise exception 'exam_question_locked'; end if;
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

-- 4. Restore pre-lobby public.quiz_save_avatar and public.quiz_join_avatar from 20261223110700_avatar_studio.sql
create or replace function public.quiz_save_avatar(display_name text, icon text, avatar_frame text, customization jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() then raise exception 'forbidden'; end if;
  insert into quiz_private.profiles(user_id,name,avatar,frame,look)
    values(auth.uid(),btrim(display_name),icon,avatar_frame,coalesce(customization,'{}'))
    on conflict (user_id) do update set name=excluded.name,avatar=excluded.avatar,
      frame=excluded.frame,look=excluded.look;
  update quiz_private.participants p set avatar=icon,frame=avatar_frame,look=customization
    where p.user_id=auth.uid() and not p.guest and
      exists(select 1 from quiz_private.rooms r where r.id=p.room_id and r.phase in ('lobby','question'));
end
$$;

create or replace function public.quiz_join_avatar(room_pin text,display_name text,icon text,customization jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare joined uuid;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  joined := public.quiz_join(room_pin,display_name,icon);
  if joined is not null and quiz_private.guest() then
    update quiz_private.participants p set look=customization
      where p.room_id=joined and p.user_id=auth.uid() and p.guest and p.avatar=icon
      and exists(select 1 from quiz_private.rooms r where r.id=joined and r.phase in ('lobby','question'));
  end if;
  return joined;
end
$$;

-- 5. Remove lobby trigger and lobby-only functions (reverse order)
drop trigger if exists clear_lobby_reactions_on_exit on quiz_private.rooms;
drop function if exists quiz_private.clear_lobby_reactions_on_exit();
drop function if exists public.quiz_lobby_react(uuid,text,bigint);
drop function if exists public.quiz_lobby_customize(uuid,text,text,jsonb);
drop function if exists quiz_private.lobby_nickname(text);
drop function if exists public.quiz_join_lobby(text,text,text,jsonb,boolean);
drop function if exists quiz_private.closed_scoreboard_v1(uuid,integer,timestamptz);
drop function if exists quiz_private.host_scoreboard_v1(uuid,integer,integer,timestamptz,boolean);

-- 6. Remove lobby-only constraints and columns (preserves answers.response_ms)
alter table quiz_private.participants drop constraint if exists lobby_reaction_valid;
alter table quiz_private.participants drop constraint if exists lobby_reaction_revision_safe;
alter table quiz_private.participants drop constraint if exists lobby_look_requires_disclosure;
alter table quiz_private.participants drop column if exists lobby_reaction_revision;
alter table quiz_private.participants drop column if exists lobby_reaction_at;
alter table quiz_private.participants drop column if exists lobby_reaction_code;
alter table quiz_private.participants drop column if exists lobby_look_disclosed;
alter table quiz_private.participants drop column if exists lobby_disclosed;
alter table quiz_private.rollout_v3 drop column if exists lobby_reactions;

-- Optional destructive cleanup (ONLY if Studio reports / timing history are also abandoned):
-- alter table quiz_private.answers drop column if exists response_ms;

notify pgrst, 'reload schema';
commit;
