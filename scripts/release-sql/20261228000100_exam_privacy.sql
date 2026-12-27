-- Candidate only. Apply after presence migration, retention/notice approval and backup rehearsal.
-- Requires exam flag OFF, no active legacy exam rooms and no legacy exam-event data.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
do $guard$
begin
  perform 1 from quiz_private.rollout_v3 where singleton for update;
  if (select exam from quiz_private.rollout_v3 where singleton) is distinct from false
    or exists(select 1 from quiz_private.rooms where exam_mode and phase in ('lobby','question'))
    or exists(select 1 from quiz_private.exam_events) then
    raise exception 'exam_privacy_requires_disabled_empty_baseline';
  end if;
end
$guard$;

alter table quiz_private.rooms add column exam_notice_version smallint not null default 0 check(exam_notice_version in (0,1));
alter table quiz_private.participants add column exam_notice_version smallint not null default 0 check(exam_notice_version in (0,1));

-- Do not store a raw event timeline. One row per participant, one pending
-- episode; time is needed only until that episode is confirmed or abandoned.
-- Old exam_events table remains empty and inaccessible; no destructive migration.
create table quiz_private.exam_state (
  player uuid primary key references quiz_private.participants on delete cascade,
  strikes smallint not null default 0 check(strikes between 0 and 3),
  locked_position integer check(locked_position>0),
  incident_position integer check(incident_position>0),
  -- Bounded idempotency tokens, never exposed or retained past room end.
  confirmed_episodes uuid[] not null default '{}' check(cardinality(confirmed_episodes)=strikes),
  last_episode uuid,
  pending_episode uuid,
  pending_position integer check(pending_position>0),
  pending_started timestamptz,
  check((pending_episode is null and pending_position is null and pending_started is null)
    or (pending_episode is not null and pending_position is not null and pending_started is not null))
);
alter table quiz_private.exam_state enable row level security;
revoke all on quiz_private.exam_state from public,anon,authenticated,service_role;

-- Return only admission policy after the existing PIN rate limiter.
create function public.quiz_exam_preview(room_pin text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
begin
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  r:=quiz_private.check_pin(room_pin);
  if r.id is null then return jsonb_build_object('valid',false); end if;
  return jsonb_build_object('valid',true,'exam',r.exam_mode,
    'noticeVersion',case when r.exam_mode then r.exam_notice_version end);
end
$$;

-- Explicit acknowledgment is versioned and room-scoped, not a claim of consent.
-- Normal joins keep their existing ABI; old joins must not enter monitored rooms.
create function public.quiz_join_exam(room_pin text,display_name text,icon text,customization jsonb,notice_version integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
declare profile quiz_private.profiles;
begin
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  r:=quiz_private.check_pin(room_pin);
  if r.id is null then return null; end if;
  if not r.exam_mode or r.exam_notice_version<>1 or notice_version is distinct from r.exam_notice_version
    then raise exception 'exam_notice_required'; end if;
  if exists(select 1 from quiz_private.participants where room_id=r.id and user_id=auth.uid()
    and exam_notice_version=r.exam_notice_version) then return r.id; end if;
  if not quiz_private.guest() then
    select * into profile from quiz_private.profiles where user_id=auth.uid();
    if not found then raise exception 'profile_required'; end if;
    display_name:=profile.name;
    icon:=profile.avatar;
    customization:=coalesce(profile.look,'{}');
  end if;
  insert into quiz_private.participants(room_id,user_id,name,avatar,guest,frame,look,exam_notice_version)
    values(r.id,auth.uid(),btrim(display_name),icon,quiz_private.guest(),coalesce(profile.frame,'plain'),
      coalesce(customization,'{}'),r.exam_notice_version)
    on conflict (room_id,user_id) do update set exam_notice_version=excluded.exam_notice_version;
  return r.id;
end
$$;
revoke all on function public.quiz_exam_preview(text),public.quiz_join_exam(text,text,text,jsonb,integer)
  from public,anon,authenticated,service_role;
grant execute on function public.quiz_exam_preview(text),public.quiz_join_exam(text,text,text,jsonb,integer)
  to authenticated;


create or replace function public.quiz_open_exam(quiz_id uuid, timed_mode boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare opened uuid;
begin
  if quiz_id is null or timed_mode is null or not quiz_private.can_open_v3()
    or (select exam from quiz_private.rollout_v3 where singleton for share) is not true
    then raise exception 'forbidden'; end if;
  opened:=case when timed_mode then public.quiz_open_timed_v2(quiz_id,null,null)
               else public.quiz_open(quiz_id) end;
  update quiz_private.rooms set exam_mode=true,exam_notice_version=1 where id=opened and teacher_id=auth.uid()
    and phase='lobby' and position=0;
  if not found then raise exception 'forbidden'; end if;
  return opened;
end
$$;

create or replace function public.quiz_join(room_pin text, display_name text, icon text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare room quiz_private.rooms;
declare profile quiz_private.profiles;
begin
  room := quiz_private.check_pin(room_pin);
  if room.id is null then return null; end if;
  if room.exam_mode then raise exception 'exam_notice_required'; end if;
  if exists (select 1 from quiz_private.participants where room_id = room.id and user_id = auth.uid()) then
    return room.id;
  end if;
  if not quiz_private.guest() then
    select * into profile from quiz_private.profiles where user_id = auth.uid();
    if not found then raise exception 'profile_required'; end if;
    display_name := profile.name;
    icon := profile.avatar;
  end if;
  insert into quiz_private.participants(room_id,user_id,name,avatar,guest,frame,look)
    values(room.id,auth.uid(),btrim(display_name),icon,quiz_private.guest(),coalesce(profile.frame,'plain'),coalesce(profile.look,'{}')) on conflict (room_id,user_id) do nothing;
  return room.id;
end
$$;

-- Room-before-participant lock ordering matches quiz_answer. Client timestamps
-- are never authoritative. Ordinary after-answer visibility is not collected.
create or replace function public.quiz_exam_event(room uuid, question_position integer, episode_id uuid, event_kind text)
returns boolean language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare s quiz_private.exam_state;
declare at_time timestamptz;
declare next_strike integer;
begin
  if not quiz_private.active_v3() or episode_id is null or event_kind is null
     or event_kind not in ('hidden_start','visible_confirm') then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room and exam_mode for share;
  if not found then raise exception 'forbidden'; end if;
  select * into p from quiz_private.participants where room_id=room and user_id=auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  if r.exam_notice_version<>1 or p.exam_notice_version<>r.exam_notice_version
    then raise exception 'exam_notice_required'; end if;
  at_time:=clock_timestamp();
  if r.phase<>'question' or r.position is distinct from question_position or r.starts_at is null
     or r.ends_at is null or at_time<r.starts_at or at_time>=r.ends_at then
    update quiz_private.exam_state set pending_episode=null,pending_position=null,pending_started=null
      where player=p.id and pending_episode=episode_id and pending_position=question_position;
    delete from quiz_private.exam_state where player=p.id and strikes=0 and pending_episode is null;
    return false;
  end if;
  if exists(select 1 from quiz_private.answers where participant_id=p.id and position=r.position) then
    update quiz_private.exam_state set pending_episode=null,pending_position=null,pending_started=null where player=p.id;
    delete from quiz_private.exam_state where player=p.id and strikes=0 and pending_episode is null;
    return false;
  end if;
  select * into s from quiz_private.exam_state where player=p.id;
  if coalesce(s.strikes,0)>=3 then return false; end if;
  if event_kind='hidden_start' then
    if s.pending_episode=episode_id or s.last_episode=episode_id
      or episode_id=any(s.confirmed_episodes) then return false; end if;
    -- A second episode replaces (never confirms) the old pending one.
    insert into quiz_private.exam_state as es(player,pending_episode,pending_position,pending_started)
      values(p.id,episode_id,r.position,at_time)
      on conflict(player) do update set last_episode=coalesce(es.pending_episode,es.last_episode),
        pending_episode=excluded.pending_episode,
        pending_position=excluded.pending_position,pending_started=excluded.pending_started;
    return true;
  end if;
  if s.pending_episode is distinct from episode_id or s.pending_position is distinct from r.position
    then return false; end if;
  update quiz_private.exam_state set last_episode=episode_id,pending_episode=null,pending_position=null,pending_started=null where player=p.id;
  if s.pending_started<r.starts_at or at_time-s.pending_started<interval '3 seconds' then
    return false;
  end if;
  next_strike:=coalesce(s.strikes,0)+1;
  update quiz_private.exam_state set strikes=next_strike,confirmed_episodes=array_append(confirmed_episodes,episode_id),
    locked_position=case when next_strike=2 then r.position else locked_position end,
    incident_position=case when next_strike=3 then r.position else incident_position end
    where player=p.id;
  return true;
end
$$;

create or replace function public.quiz_exam_incidents(room uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not quiz_private.may_drain_v3(room) or not exists(select 1 from quiz_private.rooms
    where id=room and teacher_id=auth.uid() and exam_mode) then raise exception 'forbidden'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('name',p.name,'position',s.incident_position)
    order by s.incident_position,p.id),'[]') from quiz_private.exam_state s
    join quiz_private.participants p on p.id=s.player where p.room_id=room and s.strikes=3);
end
$$;

create or replace function public.quiz_exam_snapshot(room uuid, as_host boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;
declare locked boolean;
declare strikes smallint;
begin
  if as_host is null then raise exception 'forbidden'; end if;
  snapshot:=case when as_host then public.quiz_host_room(room) else public.quiz_student_room(room) end;
  if not exists(select 1 from quiz_private.rooms where id=room and exam_mode) then return snapshot; end if;
  if as_host then return snapshot || jsonb_build_object('exam',true,'incidents',public.quiz_exam_incidents(room)); end if;
  select coalesce(s.strikes,0),coalesce(s.locked_position=(snapshot->>'position')::integer
    and snapshot->>'phase'='question',false) into strikes,locked
    from quiz_private.participants p left join quiz_private.exam_state s on s.player=p.id
    where p.room_id=room and p.user_id=auth.uid();
  if locked then snapshot:=snapshot-'question'; end if;
  return snapshot || jsonb_build_object('exam',true,'strikes',coalesce(strikes,0),'locked',coalesce(locked,false));
end
$$;

-- Purge monitoring state and participant acknowledgments when this room ends.
-- The exam mode config is not player monitoring data. Scores/answers/rooms are
-- preserved. Advancing clears pending timestamps and the prior question lock.
create function quiz_private.exam_privacy_room_transition_v1() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if not new.exam_mode then return new; end if;
  if new.phase in ('finished','closed') then
    delete from quiz_private.exam_state s using quiz_private.participants p where s.player=p.id and p.room_id=new.id;
    update quiz_private.participants set exam_notice_version=0 where room_id=new.id and exam_notice_version<>0;
  elsif new.position is distinct from old.position then
    update quiz_private.exam_state s set pending_episode=null,pending_position=null,pending_started=null,last_episode=null,locked_position=null
      from quiz_private.participants p where s.player=p.id and p.room_id=new.id;
    delete from quiz_private.exam_state s using quiz_private.participants p
      where s.player=p.id and p.room_id=new.id and s.strikes=0 and s.pending_episode is null;
  end if;
  return new;
end
$$;
revoke all on function quiz_private.exam_privacy_room_transition_v1() from public,anon,authenticated,service_role;
create trigger exam_privacy_room_transition_v1 after update of phase,position on quiz_private.rooms
  for each row execute function quiz_private.exam_privacy_room_transition_v1();

-- Operator-only maintenance, not scheduled by this candidate. After explicit
-- approval, call in bounded batches. Proposal: close an abandoned exam room
-- after 24h age AND 1h with no active member; never close fresh/active rooms.
-- Clear expired pending starts even if the host has not advanced the question.
create function quiz_private.cleanup_exam_privacy_v1(batch_limit integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare target quiz_private.rooms;
declare at_time timestamptz:=clock_timestamp();
declare affected integer;
declare closed_count integer:=0;
declare cleared_count integer:=0;
begin
  if batch_limit is null or batch_limit not between 1 and 100 then raise exception 'invalid_limit'; end if;
  for target in select r.* from quiz_private.rooms r where r.exam_mode and r.phase in ('lobby','question') and
    ((r.created_at<at_time-interval '24 hours' and not exists(select 1 from quiz_private.participants p
       where p.room_id=r.id and p.seen_at>=at_time-interval '1 hour'))
    or exists(select 1 from quiz_private.exam_state s join quiz_private.participants p on p.id=s.player
       where p.room_id=r.id and s.pending_episode is not null and
        (r.phase<>'question' or s.pending_position is distinct from r.position
          or r.ends_at is null or r.ends_at<=at_time or s.pending_started<at_time-interval '5 minutes')))
    order by r.created_at,r.id limit batch_limit for update skip locked
  loop
    if target.created_at<at_time-interval '24 hours' and not exists(select 1 from quiz_private.participants p
       where p.room_id=target.id and p.seen_at>=at_time-interval '1 hour') then
      update quiz_private.rooms set phase='closed' where id=target.id;
      update public.quiz_room_feed set revision=revision+1 where room_id=target.id;
      closed_count:=closed_count+1;
    else
      update quiz_private.exam_state s set pending_episode=null,pending_position=null,pending_started=null
        from quiz_private.participants p where p.id=s.player and p.room_id=target.id and s.pending_episode is not null and
        (target.phase<>'question' or s.pending_position is distinct from target.position
          or target.ends_at is null or target.ends_at<=at_time or s.pending_started<at_time-interval '5 minutes');
      get diagnostics affected=row_count;
      cleared_count:=cleared_count+affected;
      delete from quiz_private.exam_state s using quiz_private.participants p where p.id=s.player and p.room_id=target.id
        and s.strikes=0 and s.pending_episode is null;
    end if;
  end loop;
  return jsonb_build_object('roomsClosed',closed_count,'pendingCleared',cleared_count);
end
$$;
revoke all on function quiz_private.cleanup_exam_privacy_v1(integer) from public,anon,authenticated,service_role;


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
  if r.exam_mode and r.phase in ('lobby','question') and
    (r.exam_notice_version<>1 or p.exam_notice_version<>r.exam_notice_version)
    then raise exception 'exam_notice_required'; end if;
  -- Drain any in-flight answer before reading the closed question. Recheck the locked phase.
  if r.score_mode='timed' and r.phase='question' and clock_timestamp()>=r.ends_at then
    select * into r from quiz_private.rooms where id=room for update;
    if r.phase='question' and clock_timestamp()>=r.ends_at then
      -- Room lock is already held; preserve room-before-participant lock ordering.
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
    if clock_timestamp() >= r.starts_at and (r.score_mode='legacy' or result->>'choice' is null)
      and (not r.exam_mode or not exists(select 1 from quiz_private.exam_state s where s.player=p.id and s.locked_position=r.position)) then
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
    perform 1 from quiz_private.participants where id=participant and room_id=room and user_id=auth.uid()
      and (r.phase not in ('lobby','question') or (r.exam_notice_version=1 and exam_notice_version=r.exam_notice_version))
      for update;
    if not found then raise exception 'forbidden'; end if;
  end if;
  received := clock_timestamp();
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  if r.phase <> 'question' or question_position is distinct from r.position or r.starts_at is null
    or r.ends_at is null or received < r.starts_at or received >= r.ends_at then raise exception 'answer_closed'; end if;
  if r.exam_mode and exists(select 1 from quiz_private.exam_state where player=participant
    and locked_position=r.position) then raise exception 'exam_question_locked'; end if;
  right_answer := selected=(r.questions->(r.position-1)->>'correct')::integer;
  insert into quiz_private.answers(participant_id,position,choice,correct,award)
    values(participant,question_position,selected,right_answer,
      case when r.score_mode='timed' and r.score_revision=1 then quiz_private.timed_award_v1(right_answer,r.starts_at,r.ends_at,received)
           when r.score_mode='timed' then quiz_private.timed_award(right_answer,r.starts_at,r.ends_at,received) end)
    on conflict(participant_id,position) do nothing;
  if r.exam_mode then
    update quiz_private.exam_state set pending_episode=null,pending_position=null,pending_started=null where player=participant;
    delete from quiz_private.exam_state where player=participant and strikes=0 and pending_episode is null;
  end if;
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  return saved;
end
$$;

notify pgrst,'reload schema';
commit;
