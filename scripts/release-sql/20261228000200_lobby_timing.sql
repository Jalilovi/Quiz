-- Review only: additive response_ms and owner live closed-points scoreboard. Studio report is separately owned.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
alter table quiz_private.answers add column if not exists response_ms integer check(response_ms>=0);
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
  insert into quiz_private.answers(participant_id,position,choice,correct,award,response_ms)
    values(participant,question_position,selected,right_answer,
      case when r.score_mode='timed' and r.score_revision=1 then quiz_private.timed_award_v1(right_answer,r.starts_at,r.ends_at,received)
           when r.score_mode='timed' then quiz_private.timed_award(right_answer,r.starts_at,r.ends_at,received) end,
      floor(extract(epoch from (received-r.starts_at))*1000)::integer)
    on conflict(participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id=participant and position=question_position;
  return saved;
end
$$;

create or replace function quiz_private.host_scoreboard_v1(target_room uuid, active_position integer, closed_through integer, captured timestamptz, only_active boolean)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(s) order by s."totalPoints" desc,s.name,s.id),'[]'::jsonb) from (
    select p.id,p.name,
      coalesce(sum(coalesce(a.award,a.correct::integer)) filter(where a.position<=closed_through),0) as "totalPoints",
      coalesce(bool_or(a.position=active_position),false) as answered
    from quiz_private.participants p left join quiz_private.answers a on a.participant_id=p.id
    where p.room_id=target_room and p.seen_at>=captured-interval '60 seconds' and only_active
    group by p.id
    union all
    select p.id,p.name,
      coalesce(sum(coalesce(a.award,a.correct::integer)) filter(where a.position<=closed_through),0) as "totalPoints",
      coalesce(bool_or(a.position=active_position),false) as answered
    from quiz_private.participants p left join quiz_private.answers a on a.participant_id=p.id
    where p.room_id=target_room and not only_active group by p.id
  ) s
$$;
revoke all on function quiz_private.host_scoreboard_v1(uuid,integer,integer,timestamptz,boolean) from public,anon,authenticated,service_role;

-- On a closed round the existing public results remain exactly compatible.
-- Enrich only the already owner-gated scoreboard; never send selected choices in active rounds.
create or replace function quiz_private.closed_scoreboard_v1(target_room uuid, active_position integer, captured timestamptz)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s) order by s."totalPoints" desc,s.name,s.id),'[]'::jsonb)
 from (select p.id,p.name,
    coalesce(sum(coalesce(a.award,a.correct::integer)) filter(where a.position<=active_position),0) as "totalPoints",
    case when count(a.choice) filter(where a.position=active_position)=0 then 'blank'
         when bool_or(a.correct) filter(where a.position=active_position) then 'correct' else 'wrong' end as status,
    coalesce(max(coalesce(a.award,a.correct::integer)) filter(where a.position=active_position),0) as points,
    max(a.response_ms) filter(where a.position=active_position) as "responseMs"
  from quiz_private.participants p left join quiz_private.answers a on a.participant_id=p.id
  where p.room_id=target_room group by p.id) s
$$;
revoke all on function quiz_private.closed_scoreboard_v1(uuid,integer,timestamptz) from public,anon,authenticated,service_role;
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
      'results',public.quiz_question_results(room,r.position),
      'scoreboard',quiz_private.closed_scoreboard_v1(room,r.position,captured),'serverTime',captured,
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
    'scoreboard',case when r.phase='question' then quiz_private.host_scoreboard_v1(room,r.position,quiz_private.closed_through(r,captured),captured,true) else null end,
    'answeredCount',(select count(*) from quiz_private.answers a join quiz_private.participants p
      on p.id=a.participant_id where p.room_id=room and a.position=r.position and (r.phase not in ('lobby','question') or p.seen_at >= captured - interval '60 seconds')),
    'scoreVersion',case when r.score_mode='timed' then 3 else 1 end,
    'title',r.title,'pin',r.pin,'phase',r.phase,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',captured,'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;

commit;
