begin;

-- Quizoo V3 scale hardening (prepared locally after load test LT-20261223T144122Z-3162).
--
-- Goals:
--   1. Preserve answer/room transition atomicity while avoiding obviously early
--      advance lock requests; retain strict server deadlines and scoring.
--   2. Add a Broadcast-based room revision channel (transactional outbox in
--      realtime.messages) that coexists with the existing postgres_changes feed
--      so old cached clients keep working during a rolling deployment.
--   3. Reduce needless participant row writes from presence refreshes while
--      keeping the 25-second "online" window in quiz_admin() accurate.
--
-- Existing RPC signatures, SECURITY DEFINER + search_path settings, grants and
-- return shapes are preserved.

-- 1) Preserve FOR SHARE in quiz_answer: accepted answers and room close/final
--    must serialize. A real isolated concurrency regression reproduced finished
--    scores becoming stale when the room read was unlocked (PR #3).
--    Avoid lock queues from obvious early teacher advance retries by checking
--    the timer before attempting FOR UPDATE, and repeat the authorization and
--    timing checks under the lock. No client-side deadline tolerance.
create or replace function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
declare checked_at timestamptz;
begin
  select id into participant from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room for share;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  checked_at := clock_timestamp();
  if r.phase <> 'question' or question_position is distinct from r.position
    or checked_at < r.starts_at or checked_at >= r.ends_at then raise exception 'answer_closed'; end if;
  insert into quiz_private.answers(participant_id,position,choice,correct)
    values(participant,question_position,selected,
      selected = (r.questions->(r.position - 1)->>'correct')::integer)
  on conflict (participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  return saved;
end
$$;

-- Early requests must not wait for a room lock while the answer window remains open.
create or replace function public.quiz_advance(room uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare start_time timestamptz;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  if r.phase not in ('lobby','question') or expected is distinct from r.position
    or (r.phase = 'question' and clock_timestamp() < r.ends_at) then raise exception 'room_changed'; end if;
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

-- 2) quiz_student_room: refresh presence at most once per 15 seconds instead of
--    every 8 seconds. Polling clients that stay in lobby/question still produce
--    seen_at updates well inside the 25-second online window used by quiz_admin().
create or replace function public.quiz_student_room(room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare p quiz_private.participants;
declare result jsonb;
declare checked_at timestamptz := clock_timestamp();
begin
  select * into p from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room;
  result := jsonb_build_object('phase',r.phase,'name',p.name,'avatar',p.avatar,'serverTime',checked_at);
  if p.frame <> 'plain' or p.look <> '{}'::jsonb then
    result := result || jsonb_build_object('frame',p.frame,'look',p.look);
  end if;
  if r.phase in ('lobby','question') and p.seen_at < checked_at - interval '15 seconds' then
    update quiz_private.participants set seen_at = checked_at
      where id = p.id and seen_at < checked_at - interval '15 seconds';
  end if;
  if r.phase = 'question' then
    result := result || jsonb_build_object('position',r.position,'total',jsonb_array_length(r.questions),
      'starts',r.starts_at,'ends',r.ends_at,'choice',(select choice from quiz_private.answers
        where participant_id = p.id and position = r.position));
    if checked_at >= r.starts_at then
      result := result || jsonb_build_object('question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'));
    end if;
  elsif r.phase = 'finished' then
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

-- 3) Realtime Authorization helper for private room topics: room:<room uuid>.
--    Reuses the same membership rule as the quiz_room_feed RLS policy.
create or replace function public.quiz_feed_topic_allowed(topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare room_id uuid;
begin
  if topic is null or topic !~* '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  room_id := split_part(topic, ':', 2)::uuid;
  return public.quiz_feed_allowed(room_id);
end
$$;
revoke all on function public.quiz_feed_topic_allowed(text) from public,anon,authenticated;
grant execute on function public.quiz_feed_topic_allowed(text) to authenticated;

-- 4) Broadcast room revisions from a trigger. This is additive: the existing
--    supabase_realtime publication and postgres_changes policy remain in place
--    so already-loaded browsers are not broken during rollout. In hosted
--    Supabase the realtime schema/functions are present; local PGlite bundles
--    without them skip this block cleanly.
do $$
begin
  if to_regclass('realtime.messages') is not null
    and to_regprocedure('realtime.broadcast_changes(text,text,text,text,text,record,record,text)') is not null
    and to_regprocedure('realtime.topic()') is not null then
    execute $fn$
      create or replace function quiz_private.broadcast_room_feed() returns trigger
      language plpgsql security definer set search_path = '' as $body$
      begin
        perform realtime.broadcast_changes(
          'room:' || new.room_id::text,
          tg_op,
          tg_op,
          tg_table_name,
          tg_table_schema,
          new,
          old
        );
        return null;
      end
      $body$;
    $fn$;
    execute 'revoke all on function quiz_private.broadcast_room_feed() from public,anon,authenticated';

    execute 'drop trigger if exists broadcast_room_feed on public.quiz_room_feed';
    execute $trg$
      create trigger broadcast_room_feed after update on public.quiz_room_feed
      for each row execute function quiz_private.broadcast_room_feed()
    $trg$;

    execute 'drop policy if exists room_member_broadcast on realtime.messages';
    execute $pol$
      create policy room_member_broadcast on realtime.messages for select to authenticated
      using (public.quiz_feed_topic_allowed((select realtime.topic())))
    $pol$;
  end if;
end
$$;

commit;
