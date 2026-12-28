-- REVIEW ONLY. Apply after exact 20261228000500_lobby_customize.
-- Default OFF; no production flags modified, no peer/auth identity or reaction history table.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';

alter table quiz_private.rollout_v3 add column lobby_reactions boolean not null default false;
alter table quiz_private.participants
  add column lobby_reaction_code text,
  add column lobby_reaction_at timestamptz,
  add column lobby_reaction_revision bigint not null default 0;
alter table quiz_private.participants
  add constraint lobby_reaction_revision_safe check (lobby_reaction_revision between 0 and 9007199254740991),
  add constraint lobby_reaction_valid check (
    (lobby_reaction_code is null and lobby_reaction_at is null)
    or (lobby_reaction_code is not null and lobby_reaction_at is not null
        and lobby_reaction_code in ('wave','heart','laugh','wow','clap','fire')
        and lobby_reaction_revision>0 and lobby_disclosed)
  );

-- Replay-resistant CAS: caller supplies only the server-issued own revision; no peer ID
-- or client clock/emoji content. Reconnect refreshes same participant's revision.
create function public.quiz_lobby_react(room uuid,code text,expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid();
declare member_id uuid;
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare enabled boolean;
declare captured timestamptz;
begin
  if actor_id is null or not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  select id into member_id from quiz_private.participants where room_id=room and user_id=actor_id;
  if not found then raise exception 'forbidden'; end if;
  -- Feature and identity lock before room; then room-before-participant as 00500 and host start.
  select lobby_reactions into enabled from quiz_private.rollout_v3 where singleton for share;
  if enabled is distinct from true then raise exception 'forbidden'; end if;
  perform 1 from auth.users where id=actor_id for share;
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room for share;
  if not found then raise exception 'forbidden'; end if;
  if r.phase<>'lobby' or r.position<>0 then raise exception 'room_changed'; end if;
  select * into p from quiz_private.participants where id=member_id and room_id=room and user_id=actor_id for update;
  if not found then raise exception 'forbidden'; end if;
  captured:=clock_timestamp();
  if not p.lobby_disclosed or p.seen_at<captured-interval '60 seconds' then raise exception 'forbidden'; end if;
  if code is null or code not in ('wave','heart','laugh','wow','clap','fire') then raise exception 'invalid_reaction'; end if;
  if expected_revision is distinct from p.lobby_reaction_revision
    or p.lobby_reaction_revision>=9007199254740991 then raise exception 'reaction_stale'; end if;
  if p.lobby_reaction_at is not null and p.lobby_reaction_at>captured-interval '3 seconds' then
    raise exception 'reaction_rate_limited';
  end if;
  update quiz_private.participants set lobby_reaction_code=code,lobby_reaction_at=captured,
    lobby_reaction_revision=lobby_reaction_revision+1
    where id=member_id and room_id=room and user_id=actor_id
    returning * into p;
  -- Existing same-room revision hint, never emoji/identity in Realtime feed.
  update public.quiz_room_feed set revision=revision+1 where room_id=room;
  return jsonb_build_object('code',p.lobby_reaction_code,'expiresAt',captured+interval '3 seconds',
    'revision',p.lobby_reaction_revision);
end
$$;
revoke all on function public.quiz_lobby_react(uuid,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.quiz_lobby_react(uuid,text,bigint) to authenticated;

-- Do not retain reaction payload beyond exiting lobby; only monotonically increasing
-- revision remains for deduplication. Room deletion cascades through existing participant FK.
create function quiz_private.clear_lobby_reactions_on_exit() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.phase='lobby' and new.phase<>'lobby' then
    update quiz_private.participants set lobby_reaction_code=null,lobby_reaction_at=null
      where room_id=new.id and lobby_reaction_code is not null;
  end if;
  return new;
end
$$;
revoke all on function quiz_private.clear_lobby_reactions_on_exit() from public,anon,authenticated,service_role;
create trigger clear_lobby_reactions_on_exit after update of phase on quiz_private.rooms
for each row execute function quiz_private.clear_lobby_reactions_on_exit();

-- Exact 00500 student_room function, with additive reaction projection only.
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
declare captured timestamptz;
declare lobby_total bigint;
declare lobby_actors jsonb;
declare reaction_scene boolean;
declare reaction_revision bigint;
declare reaction_self_enabled boolean;
begin
  if not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  select * into p from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room;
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
  -- Only joined users in this room reach this point. The public display nickname
  -- is included only for a participant who explicitly acknowledged disclosure.
  -- Explicit room look only; no auth IDs, account data, profile look, score or question data.
  captured := clock_timestamp();
  if r.phase='lobby' or (r.phase='question' and r.position=1 and captured<r.starts_at) then
    select count(*) into lobby_total from quiz_private.participants q
      where q.room_id=room and (q.id=p.id or q.seen_at>=captured-interval '60 seconds');
    reaction_scene:=r.phase='lobby' and r.position=0
      and coalesce((select lobby_reactions from quiz_private.rollout_v3 where singleton),false)
      and exists(select 1 from quiz_private.rooms live where live.id=room and live.phase='lobby' and live.position=0);
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.id,'avatar',q.avatar,'self',q.id=p.id,'name',case when q.lobby_disclosed then q.name else null end,'look',case when q.lobby_disclosed and q.lobby_look_disclosed then q.look else null end,
      'reaction',case when reaction_scene and q.lobby_disclosed and q.lobby_reaction_code is not null
        and q.lobby_reaction_at<=captured and q.lobby_reaction_at>captured-interval '3 seconds'
        and coalesce((select lobby_reactions from quiz_private.rollout_v3 where singleton),false)
        and exists(select 1 from quiz_private.rooms live where live.id=room and live.phase='lobby' and live.position=0)
      then jsonb_build_object('code',q.lobby_reaction_code,'expiresAt',q.lobby_reaction_at+interval '3 seconds') else null end))
      order by (q.id=p.id) desc,q.id),'[]'::jsonb) into lobby_actors
      from (select x.id,x.avatar,x.name,x.lobby_disclosed,x.lobby_look_disclosed,x.look,x.lobby_reaction_code,x.lobby_reaction_at from quiz_private.participants x
        where x.room_id=room and (x.id=p.id or x.seen_at>=captured-interval '60 seconds')
        order by (x.id=p.id) desc,x.id limit 50) q;
    -- Keep exact old flag-OFF shape. A self-only revision can never appear on a peer actor.
    if reaction_scene then
      select x.lobby_reaction_revision,x.lobby_disclosed and x.seen_at>=captured-interval '60 seconds'
        into reaction_revision,reaction_self_enabled from quiz_private.participants x
        where x.id=p.id and x.room_id=room and x.user_id=auth.uid()
          and exists(select 1 from quiz_private.rooms live where live.id=room and live.phase='lobby' and live.position=0)
          and coalesce((select lobby_reactions from quiz_private.rollout_v3 where singleton),false);
      result := result || jsonb_build_object('lobbyScene',jsonb_strip_nulls(jsonb_build_object('total',lobby_total,'actors',lobby_actors,
        'reactionsEnabled',coalesce(reaction_self_enabled,false),'reactionRevision',case when reaction_self_enabled then reaction_revision else null end)));
    else
      result := result || jsonb_build_object('lobbyScene',jsonb_build_object('total',lobby_total,'actors',lobby_actors));
    end if;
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

notify pgrst, 'reload schema';
commit;

