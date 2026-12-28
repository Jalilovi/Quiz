-- Isolated review candidate. Do not apply until exact OAuth and release gates pass.
-- Owner-only finished rooms; no account identity, raw timestamps, PIN or live answers.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
set local search_path='';
create or replace function public.quiz_studio_report(room uuid, player_offset integer default 0, participant uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r quiz_private.rooms;
declare totals jsonb;
declare players jsonb;
declare questions jsonb;
declare detail jsonb;
declare amount integer;
declare n integer;
begin
  if auth.uid() is null or quiz_private.guest() or not quiz_private.may_drain_v3(room) then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room and teacher_id=auth.uid() and phase='finished';
  if not found then raise exception 'forbidden'; end if;
  select count(*) into amount from quiz_private.participants p where p.room_id=r.id;
  n:=jsonb_array_length(r.questions);
  if player_offset is null or player_offset<0 or player_offset>100000 or mod(player_offset,100)<>0
    or player_offset>greatest(0,amount-1) then raise exception 'invalid_offset'; end if;
  if participant is not null and not exists(select 1 from quiz_private.participants p where p.id=participant and p.room_id=r.id)
    then raise exception 'forbidden'; end if;
  -- A historical record may not have response_ms at all, and V3 timed scoring stores
  -- award, not latency. Do not estimate latency from award. Only measured nonnegative values.
  with scored as (
    select p.id,p.name,
      coalesce(sum(coalesce(a.award,a.correct::integer)),0) score,
      count(a.position) filter(where a.correct) correct,
      count(a.position) filter(where not a.correct) wrong,
      n-count(a.position) blank,
      count(a.position) filter(where a.correct and to_jsonb(a)->'response_ms' is not null and jsonb_typeof(to_jsonb(a)->'response_ms')='number' and (to_jsonb(a)->>'response_ms')::numeric between 0 and 600000) measured,
      avg(case when a.correct and jsonb_typeof(to_jsonb(a)->'response_ms')='number' and (to_jsonb(a)->>'response_ms')::numeric between 0 and 600000 then (to_jsonb(a)->>'response_ms')::numeric end) "averageCorrectMs"
    from quiz_private.participants p
    left join quiz_private.answers a on a.participant_id=p.id and a.position between 1 and n
    where p.room_id=r.id group by p.id,p.name
  ), ranked as (
    select *,rank() over(order by score desc) rank from scored
  )
  select
    (select jsonb_build_object('participants',amount,'correct',coalesce(sum(correct),0),'wrong',coalesce(sum(wrong),0),
      'blank',coalesce(sum(blank),0),'averageScore',avg(score),'measuredCorrect',coalesce(sum(measured),0),
      'averageCorrectMs',sum("averageCorrectMs"*measured)/nullif(sum(measured),0)) from scored),
    (select coalesce(jsonb_agg(to_jsonb(t) order by t.rank,t.name,t.id),'[]') from
      (select * from ranked order by rank,name,id offset player_offset limit 100)t)
  into totals,players;
  select coalesce(jsonb_agg(to_jsonb(s) order by position),'[]') into questions from (
    select item.ord position,item.q->>'text' text,item.q->'options' options,(item.q->>'correct')::int "correctChoice",
      count(a.position) filter(where a.correct) correct,
      count(a.position) filter(where not a.correct) wrong,
      count(p.id)-count(a.position) blank,
      count(a.position) filter(where a.correct and jsonb_typeof(to_jsonb(a)->'response_ms')='number' and (to_jsonb(a)->>'response_ms')::numeric between 0 and 600000) measured,
      avg(case when a.correct and jsonb_typeof(to_jsonb(a)->'response_ms')='number' and (to_jsonb(a)->>'response_ms')::numeric between 0 and 600000 then (to_jsonb(a)->>'response_ms')::numeric end) "averageCorrectMs",
      jsonb_build_array(count(a.choice) filter(where a.choice=0),count(a.choice) filter(where a.choice=1),
        count(a.choice) filter(where a.choice=2),count(a.choice) filter(where a.choice=3)) choices
    from jsonb_array_elements(r.questions) with ordinality item(q,ord)
    left join quiz_private.participants p on p.room_id=r.id
    left join quiz_private.answers a on a.participant_id=p.id and a.position=item.ord
    group by item.ord,item.q)s;
  if participant is not null then
    select jsonb_build_object('id',p.id,'name',p.name,'answers',
      (select coalesce(jsonb_agg(jsonb_build_object('position',item.ord,
        'status',case when a.choice is null then 'blank' when a.correct then 'correct' else 'wrong' end,
        'choice',a.choice,'points',coalesce(a.award,a.correct::integer,0),
        'correctMs',case when a.correct and jsonb_typeof(to_jsonb(a)->'response_ms')='number'
          and (to_jsonb(a)->>'response_ms')::numeric between 0 and 600000 then (to_jsonb(a)->>'response_ms')::numeric end
      ) order by item.ord),'[]')
      from jsonb_array_elements(r.questions) with ordinality item(q,ord)
      left join quiz_private.answers a on a.participant_id=p.id and a.position=item.ord))
    into detail from quiz_private.participants p where p.id=participant and p.room_id=r.id;
  end if;
  return jsonb_build_object('version',1,'phase','finished','title',r.title,'totalQuestions',n,
    'scoreVersion',case when r.score_mode='timed' then 3 else 1 end,
    'summary',totals,'questions',questions,'players',players,'playerOffset',player_offset,'detail',detail);
end
$$;
revoke all on function public.quiz_studio_report(uuid,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.quiz_studio_report(uuid,integer,uuid) to authenticated;
commit;
