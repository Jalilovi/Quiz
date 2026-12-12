begin;

-- Existing room snapshots keep their original raw-count scoring.
alter table quiz_private.rooms add column score_version smallint not null default 1
  check (score_version in (1,2));
alter table quiz_private.rooms alter column score_version set default 2;
alter table quiz_private.answers add column response_ms integer check (response_ms >= 0);

create function quiz_private.question_weight(q jsonb) returns integer
language sql immutable set search_path = ''
as $$ select case when q->'bonus' = 'true'::jsonb then 2 else 1 end $$;

create function quiz_private.total_weight(items jsonb) returns bigint
language sql immutable set search_path = ''
as $$ select sum(quiz_private.question_weight(q)) from jsonb_array_elements(items) q $$;

create or replace function quiz_private.valid_question(q jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(q) is distinct from 'object'
    or jsonb_typeof(q->'text') is distinct from 'string'
    or char_length(btrim(q->>'text')) not between 1 and 4000
    or jsonb_typeof(q->'options') is distinct from 'array'
    or (q ? 'bonus' and jsonb_typeof(q->'bonus') <> 'boolean')
    or jsonb_typeof(q->'correct') is distinct from 'number'
    or jsonb_typeof(q->'seconds') is distinct from 'number'
    or q->>'correct' !~ '^[0-3]$'
    or q->>'seconds' !~ '^[0-9]{1,3}$'
    or (q->>'seconds')::integer not between 5 and 600
    or char_length(coalesce(q->>'explanation','')) > 2000
    or char_length(coalesce(q->>'image','')) > 2000
    or (coalesce(q->>'image','') <> '' and q->>'image' !~ '^https://[^[:space:]]+$')
  then return false;
  end if;
  return jsonb_array_length(q->'options') = 4 and not exists (
    select 1 from jsonb_array_elements(q->'options') o
    where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 1000
  );
end
$$;

create or replace function quiz_private.visible_question(q jsonb) returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_build_object('text', q->'text', 'options', q->'options',
    'image', q->'image', 'source', q->'source', 'bonus', coalesce(q->'bonus' = 'true'::jsonb,false))
$$;

create or replace function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
declare received timestamptz;
begin
  select id into participant from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room for share;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  received := clock_timestamp();
  if r.phase <> 'question' or question_position is distinct from r.position
    or received < r.starts_at or received >= r.ends_at then raise exception 'answer_closed'; end if;
  insert into quiz_private.answers(participant_id,position,choice,correct,response_ms)
  values(participant,question_position,selected,
    selected = (r.questions->(r.position - 1)->>'correct')::integer,
    floor(extract(epoch from received-r.starts_at)*1000)::integer)
  on conflict (participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  return saved;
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
    result := result || jsonb_build_object('scoreVersion',r.score_version,'score',(select case when r.score_version = 1 then count(*)::numeric
        else coalesce(sum(quiz_private.question_weight(r.questions->(position-1))),0)*100::numeric
          / nullif(quiz_private.total_weight(r.questions),0) end
        from quiz_private.answers where participant_id = p.id and correct),
      'total',jsonb_array_length(r.questions),
      'review',(select jsonb_agg(jsonb_build_object('question',quiz_private.visible_question(q), 'correct',q->'correct',
        'explanation',q->'explanation','choice',a.choice) order by ord)
        from jsonb_array_elements(r.questions) with ordinality e(q,ord)
        left join quiz_private.answers a on a.participant_id = p.id and a.position = ord));
  end if;
  return result;
end
$$;

create or replace function public.quiz_host_room(room uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare roster jsonb;
declare report jsonb := '[]';
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.rank,s.name,s.id),'[]') into roster
  from (
    select stats.*, rank() over(order by earned desc, tie_ms) as rank,
      case when r.score_version = 1 then earned::numeric
        else earned*100::numeric/nullif(quiz_private.total_weight(r.questions),0) end as score
    from (
      select p.id,p.name,p.avatar,p.guest,
        p.seen_at >= now()-interval '25 seconds' as connected,
        coalesce(sum(case when a.correct then
          case when r.score_version=1 then 1 else quiz_private.question_weight(r.questions->(a.position-1)) end
          else 0 end),0) as earned,
        case when r.score_version=2 then coalesce(sum(a.response_ms) filter(where a.correct),0) else 0 end as tie_ms,
        coalesce(bool_or(a.position=r.position),false) as answered,
        max(a.choice) filter(where a.position=r.position) as "currentChoice",
        bool_or(a.correct) filter(where a.position=r.position) as "currentCorrect",
        max(a.response_ms) filter(where a.position=r.position) as "responseMs"
      from quiz_private.participants p left join quiz_private.answers a on a.participant_id=p.id
      where p.room_id=room group by p.id
    ) stats
  ) s;
  if r.phase = 'finished' then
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
  return jsonb_build_object('title',r.title,'pin',r.pin,'phase',r.phase,'scoreVersion',r.score_version,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',now(),'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;

revoke all on function quiz_private.question_weight(jsonb), quiz_private.total_weight(jsonb)
  from public, anon, authenticated;

commit;
