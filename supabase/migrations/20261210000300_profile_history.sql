begin;

create function public.quiz_my_history() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(entry) order by created_at desc,id),'[]'::jsonb)
  from (
    select r.id,r.title,r.created_at,r.score_version as "scoreVersion",jsonb_array_length(r.questions) as total,
      case when r.score_version=1 then count(a.position)
        else coalesce(sum(quiz_private.question_weight(r.questions->(a.position-1))),0)*100::numeric
          / nullif(quiz_private.total_weight(r.questions),0) end as score
    from quiz_private.participants p join quiz_private.rooms r on r.id=p.room_id
    left join quiz_private.answers a on a.participant_id=p.id and a.correct
    where p.user_id=auth.uid() and not quiz_private.guest() and r.phase='finished'
    group by r.id
    order by r.created_at desc,r.id
    limit 30
  ) entry;
$$;

revoke all on function public.quiz_my_history() from public, anon, authenticated;
grant execute on function public.quiz_my_history() to authenticated;

commit;
