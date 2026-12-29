-- REVIEW ONLY. Apply after lobby scene 20261228000100, lobby timing 20261228000200
-- and any independently reviewed intervening release. No existing nickname is disclosed;
-- participants must acknowledge the join notice. Only an existing room-bound participant
-- display label, not profile/email/auth metadata, is returned to joined peers.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
alter table quiz_private.participants add column if not exists lobby_disclosed boolean not null default false;
create or replace function public.quiz_join_lobby(room_pin text,display_name text,icon text,customization jsonb,disclose_nickname boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare joined uuid;
begin
  if not quiz_private.active_v3() or disclose_nickname is distinct from true then raise exception 'forbidden'; end if;
  if display_name is null or char_length(btrim(display_name)) not between 1 and 60 then raise exception 'invalid_nickname'; end if;
  if customization is null then
    joined:=public.quiz_join(room_pin,display_name,icon);
  else
    joined:=public.quiz_join_avatar(room_pin,display_name,icon,customization);
  end if;
  if joined is not null then
    -- Replace the internal profile label only with the explicitly entered room nickname.
    update quiz_private.participants set name=btrim(display_name),lobby_disclosed=true
      where room_id=joined and user_id=auth.uid() and not lobby_disclosed;
  end if;
  return joined;
end
$$;
revoke all on function public.quiz_join_lobby(text,text,text,jsonb,boolean) from public,anon;
grant execute on function public.quiz_join_lobby(text,text,text,jsonb,boolean) to authenticated;
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
declare captured timestamptz;
declare lobby_total bigint;
declare lobby_actors jsonb;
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
  -- No auth IDs, account data, looks, scores or question data leave this payload.
  captured := clock_timestamp();
  if r.phase='lobby' or (r.phase='question' and r.position=1 and captured<r.starts_at) then
    select count(*) into lobby_total from quiz_private.participants q
      where q.room_id=room and (q.id=p.id or q.seen_at>=captured-interval '60 seconds');
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.id,'avatar',q.avatar,'self',q.id=p.id,'name',case when q.lobby_disclosed then q.name else null end))
      order by (q.id=p.id) desc,q.id),'[]'::jsonb) into lobby_actors
      from (select x.id,x.avatar,x.name,x.lobby_disclosed from quiz_private.participants x
        where x.room_id=room and (x.id=p.id or x.seen_at>=captured-interval '60 seconds')
        order by (x.id=p.id) desc,x.id limit 50) q;
    result := result || jsonb_build_object('lobbyScene',jsonb_build_object('total',lobby_total,'actors',lobby_actors));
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
commit;
