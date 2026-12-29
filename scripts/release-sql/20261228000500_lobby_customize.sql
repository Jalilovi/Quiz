-- REVIEW ONLY. Apply after 20261228000400_lobby_names_50 in a separately approved release.
-- Room identities are snapshots, not account identities. No room/caller selectable participant ID.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
alter table quiz_private.participants add column if not exists lobby_look_disclosed boolean not null default false;
alter table quiz_private.participants add constraint lobby_look_requires_disclosure check (not lobby_look_disclosed or lobby_disclosed);

create function quiz_private.lobby_nickname(value text) returns text
language plpgsql immutable set search_path='' as $$
declare clean text;
begin
  -- Prevent multiline/control, bidi and invisible formatting impersonation. Ordinary letters,
  -- Unicode including AZ/KA/TR and emoji, duplicate public labels remain allowed.
  if value is null or char_length(value)>256 or value ~ '[[:cntrl:]]'
    or value ~ U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]' then
    raise exception 'invalid_nickname';
  end if;
  clean:=btrim(regexp_replace(value,'[[:space:] ]+',' ','g'));
  if char_length(clean) not between 1 and 60 then raise exception 'invalid_nickname'; end if;
  return clean;
end
$$;
revoke all on function quiz_private.lobby_nickname(text) from public,anon,authenticated,service_role;

create function public.quiz_lobby_customize(room uuid,nickname text,icon text,customization jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid();
declare member_id uuid;
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare room_name text;
begin
  if actor_id is null or not quiz_private.active_v3() then raise exception 'forbidden'; end if;
  -- Check membership before revealing phase or argument validation; then use room-before-player locks.
  select id into member_id from quiz_private.participants where room_id=room and user_id=actor_id;
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room for share;
  if not found then raise exception 'forbidden'; end if;
  if r.phase<>'lobby' or r.position<>0 then raise exception 'room_changed'; end if;
  select * into p from quiz_private.participants where id=member_id and room_id=room and user_id=actor_id for update;
  if not found then raise exception 'forbidden'; end if;
  room_name:=quiz_private.lobby_nickname(nickname);
  if icon is null or icon not in ('globe','lamp','calculator','eraser','book','pen')
    or customization is null or not quiz_private.valid_look(icon,customization) then raise exception 'invalid_avatar'; end if;
  if p.name is distinct from room_name or p.avatar is distinct from icon or p.look is distinct from customization
    or not p.lobby_disclosed or not p.lobby_look_disclosed then
    update quiz_private.participants set name=room_name,avatar=icon,look=customization,
      lobby_disclosed=true,lobby_look_disclosed=true where id=member_id and room_id=room and user_id=actor_id
      returning * into p;
    -- A room-bound revision is a hint; it contains no player data. Polling still works.
    update public.quiz_room_feed set revision=revision+1 where room_id=room;
  end if;
  return jsonb_build_object('id',p.id,'name',p.name,'avatar',p.avatar,'look',p.look);
end
$$;
revoke all on function public.quiz_lobby_customize(uuid,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.quiz_lobby_customize(uuid,text,text,jsonb) to authenticated;

-- Keep old profile API behavior for legacy/non-disclosed rooms, but never silently mutate
-- room-local chosen identity or expose later account customization in a disclosed lobby.
create or replace function public.quiz_save_avatar(display_name text, icon text, avatar_frame text, customization jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() then raise exception 'forbidden'; end if;
  insert into quiz_private.profiles(user_id,name,avatar,frame,look)
    values(auth.uid(),btrim(display_name),icon,avatar_frame,coalesce(customization,'{}'))
    on conflict (user_id) do update set name=excluded.name,avatar=excluded.avatar,
      frame=excluded.frame,look=excluded.look;
  update quiz_private.participants p set avatar=icon,frame=avatar_frame,look=coalesce(customization,'{}')
    where p.user_id=auth.uid() and not p.guest and not p.lobby_disclosed and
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
      where p.room_id=joined and p.user_id=auth.uid() and p.guest and p.avatar=icon and not p.lobby_disclosed
      and exists(select 1 from quiz_private.rooms r where r.id=joined and r.phase in ('lobby','question'));
  end if;
  return joined;
end
$$;

-- Existing 00400 join wrapper is made explicitly idempotent, preventing late rejoin from
-- bypassing lobby-only edits. A NEW late join is still permitted by check_pin and uses the
-- room nickname supplied on join, never the account's profile name.
create or replace function public.quiz_join_lobby(room_pin text,display_name text,icon text,customization jsonb,disclose_nickname boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid();
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare profile quiz_private.profiles;
declare room_name text;
declare chosen_icon text;
declare chosen_look jsonb;
declare guest_user boolean;
declare changed uuid;
begin
  if actor_id is null or not quiz_private.active_v3() or disclose_nickname is distinct from true then raise exception 'forbidden'; end if;
  room_name:=quiz_private.lobby_nickname(display_name);
  r:=quiz_private.check_pin(room_pin);
  if r.id is null then return null; end if;
  -- check_pin already takes FOR SHARE on the active room, serializing with host start.
  select * into p from quiz_private.participants where room_id=r.id and user_id=actor_id for update;
  if found then
    if r.phase='lobby' and r.position=0 and not p.lobby_disclosed then
      -- Explicitly disclose the label of an older participant only while waiting.
      -- Existing avatar/look stay untouched until a separate room customization.
      update quiz_private.participants set name=room_name,lobby_disclosed=true where id=p.id;
      update public.quiz_room_feed set revision=revision+1 where room_id=r.id;
    end if;
    return r.id;
  end if;
  guest_user:=quiz_private.guest();
  if not guest_user then
    select * into profile from quiz_private.profiles where user_id=actor_id;
    if not found then raise exception 'profile_required'; end if;
  end if;
  if icon is not null and icon not in ('globe','lamp','calculator','eraser','book','pen') then raise exception 'invalid_avatar'; end if;
  chosen_icon:=coalesce(icon,profile.avatar);
  if chosen_icon is null then raise exception 'invalid_avatar'; end if;
  chosen_look:=coalesce(customization,case when chosen_icon=profile.avatar then profile.look else '{}'::jsonb end,'{}'::jsonb);
  if not quiz_private.valid_look(chosen_icon,chosen_look) then raise exception 'invalid_avatar'; end if;
  insert into quiz_private.participants(room_id,user_id,name,avatar,guest,frame,look,lobby_disclosed,lobby_look_disclosed)
    values(r.id,actor_id,room_name,chosen_icon,guest_user,coalesce(profile.frame,'plain'),chosen_look,true,customization is not null)
    on conflict(room_id,user_id) do nothing returning id into changed;
  if changed is not null then update public.quiz_room_feed set revision=revision+1 where room_id=r.id; end if;
  return r.id;
end
$$;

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
  -- Explicit room look only; no auth IDs, account data, profile look, score or question data.
  captured := clock_timestamp();
  if r.phase='lobby' or (r.phase='question' and r.position=1 and captured<r.starts_at) then
    select count(*) into lobby_total from quiz_private.participants q
      where q.room_id=room and (q.id=p.id or q.seen_at>=captured-interval '60 seconds');
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.id,'avatar',q.avatar,'self',q.id=p.id,'name',case when q.lobby_disclosed then q.name else null end,'look',case when q.lobby_disclosed and q.lobby_look_disclosed then q.look else null end))
      order by (q.id=p.id) desc,q.id),'[]'::jsonb) into lobby_actors
      from (select x.id,x.avatar,x.name,x.lobby_disclosed,x.lobby_look_disclosed,x.look from quiz_private.participants x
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
notify pgrst, 'reload schema';
commit;
