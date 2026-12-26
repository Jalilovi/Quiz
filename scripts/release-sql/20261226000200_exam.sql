-- Requires competition_v3. No change to existing room modes or awards.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
alter table quiz_private.rollout_v3 add column exam boolean not null default false;
alter table quiz_private.rooms add column exam_mode boolean not null default false;
create table quiz_private.exam_events (
  player uuid not null references quiz_private.participants on delete cascade,
  episode uuid not null,
  pos integer not null check(pos>0),
  started timestamptz not null,
  ended timestamptz,
  strike smallint check(strike between 1 and 3),
  locked boolean not null default false,
  primary key(player,episode),
  unique(player,strike)
);
create unique index one_hidden on quiz_private.exam_events(player) where ended is null;
revoke all on quiz_private.exam_events from public,anon,authenticated,service_role;

create function public.quiz_open_exam(quiz_id uuid, timed_mode boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare opened uuid;
begin
  if quiz_id is null or timed_mode is null or not quiz_private.can_open_v3()
    or (select exam from quiz_private.rollout_v3 where singleton for share) is not true
    then raise exception 'forbidden'; end if;
  opened:=case when timed_mode then public.quiz_open_timed_v2(quiz_id,null,null)
               else public.quiz_open(quiz_id) end;
  update quiz_private.rooms set exam_mode=true where id=opened and teacher_id=auth.uid()
    and phase='lobby' and position=0;
  if not found then raise exception 'forbidden'; end if;
  return opened;
end
$$;

-- Participant serialization is shared with quiz_answer. Never use a client clock.
create function public.quiz_exam_event(room uuid, question_position integer, episode_id uuid, event_kind text)
returns boolean language plpgsql security definer set search_path='' as $$
declare r quiz_private.rooms;
declare player_id uuid;
declare at_time timestamptz;
declare began timestamptz;
declare next_strike integer;
begin
  if not quiz_private.active_v3() or episode_id is null or event_kind is null
     or event_kind not in ('hidden_start','visible_confirm') then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room and exam_mode for share;
  if not found then raise exception 'forbidden'; end if;
  select id into player_id from quiz_private.participants where room_id=room and user_id=auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  at_time:=clock_timestamp();
  if r.phase<>'question' or r.position is distinct from question_position or r.starts_at is null
     or r.ends_at is null or at_time<r.starts_at or at_time>=r.ends_at then return false; end if;
  if event_kind='hidden_start' then
    if exists(select 1 from quiz_private.exam_events where player=player_id and episode=episode_id)
      then return false; end if;
    select coalesce(max(strike),0)+1 into next_strike from quiz_private.exam_events where player=player_id;
    if next_strike>3 then return false; end if;
    -- A new tab/episode abandons an unconfirmed start, never confirms it.
    update quiz_private.exam_events set ended=at_time where player=player_id and ended is null;
    insert into quiz_private.exam_events(player,episode,pos,started) values(player_id,episode_id,r.position,at_time);
    return true;
  end if;
  update quiz_private.exam_events set ended=at_time where player=player_id and episode=episode_id
    and pos=r.position and ended is null returning started into began;
  if not found or began<r.starts_at or at_time-began<interval '3 seconds' then return false; end if;
  select coalesce(max(strike),0)+1 into next_strike from quiz_private.exam_events where player=player_id;
  update quiz_private.exam_events set strike=next_strike,locked=(next_strike=2 and not exists(
    select 1 from quiz_private.answers where participant_id=player_id and position=r.position))
    where player=player_id and episode=episode_id;
  return true;
end
$$;

create function public.quiz_exam_incidents(room uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not quiz_private.may_drain_v3(room) or not exists(select 1 from quiz_private.rooms
    where id=room and teacher_id=auth.uid() and exam_mode) then raise exception 'forbidden'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('name',p.name,'position',e.pos)
    order by e.ended,p.id),'[]') from quiz_private.exam_events e
    join quiz_private.participants p on p.id=e.player where p.room_id=room and e.strike=3);
end
$$;

-- Single snapshot request. Original RPCs keep their ABI and remain authoritative.
create function public.quiz_exam_snapshot(room uuid, as_host boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare snapshot jsonb;
begin
  snapshot:=case when as_host then public.quiz_host_room(room) else public.quiz_student_room(room) end;
  if not exists(select 1 from quiz_private.rooms where id=room and exam_mode) then return snapshot; end if;
  if as_host then return snapshot || jsonb_build_object('exam',true,'incidents',public.quiz_exam_incidents(room)); end if;
  return (select snapshot || jsonb_build_object('exam',true,'strikes',coalesce(max(e.strike),0),
    'locked',coalesce(bool_or(e.locked and e.pos=(snapshot->>'position')::integer and snapshot->>'phase'='question'),false))
    from quiz_private.exam_events e join quiz_private.participants p on p.id=e.player
    where p.room_id=room and p.user_id=auth.uid());
end
$$;

revoke all on function public.quiz_open_exam(uuid,boolean),public.quiz_exam_event(uuid,integer,uuid,text),
 public.quiz_exam_incidents(uuid),public.quiz_exam_snapshot(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.quiz_open_exam(uuid,boolean),public.quiz_exam_event(uuid,integer,uuid,text),
 public.quiz_exam_incidents(uuid),public.quiz_exam_snapshot(uuid,boolean) to authenticated;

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

notify pgrst,'reload schema';
commit;
