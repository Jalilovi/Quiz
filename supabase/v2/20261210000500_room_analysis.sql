begin;

create function public.quiz_room_analysis(room uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare r quiz_private.rooms;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id=room and teacher_id=auth.uid() and phase='finished';
  if not found then raise exception 'forbidden'; end if;

  return jsonb_build_object(
    'questions', (
      select coalesce(jsonb_agg(to_jsonb(results) order by position),'[]')
      from (
        select item.ord as position,item.q->>'text' as text,
          count(a.choice) filter(where a.correct) as correct,
          count(a.choice) filter(where not a.correct) as wrong,
          count(p.id)-count(a.choice) as blank,
          avg(a.response_ms) as "averageMs",
          jsonb_build_array(count(*) filter(where a.choice=0),count(*) filter(where a.choice=1),
            count(*) filter(where a.choice=2),count(*) filter(where a.choice=3)) as choices
        from jsonb_array_elements(r.questions) with ordinality item(q,ord)
        left join quiz_private.participants p on p.room_id=r.id
        left join quiz_private.answers a on a.participant_id=p.id and a.position=item.ord
        group by item.ord,item.q
      ) results
    ),
    'people', (
      select coalesce(jsonb_agg(to_jsonb(person) order by person.id),'[]')
      from (
        select p.id,avg(a.response_ms) as "averageMs",count(a.position) as answered
        from quiz_private.participants p
        left join quiz_private.answers a on a.participant_id=p.id
        where p.room_id=r.id group by p.id
      ) person
    )
  );
end
$$;

revoke all on function public.quiz_room_analysis(uuid) from public, anon, authenticated;
grant execute on function public.quiz_room_analysis(uuid) to authenticated;

commit;
