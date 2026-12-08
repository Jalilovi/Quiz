begin;

-- Project admins can host their own quizzes. Teacher ownership checks still apply.
create or replace function quiz_private.has_role(wanted text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select not quiz_private.guest() and exists (
    select 1 from quiz_private.roles
    where user_id = auth.uid()
    and (role = wanted or (role = 'admin' and wanted = 'teacher'))
  )
$$;

create or replace function public.quiz_open(quiz_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare q quiz_private.quizzes;
declare opened uuid;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  perform 1 from quiz_private.roles where user_id = auth.uid() and role in ('teacher','admin') for share;
  if not found then raise exception 'forbidden'; end if;
  select * into q from quiz_private.quizzes where id = quiz_id and teacher_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  for attempt in 1..20 loop
    insert into quiz_private.rooms(teacher_id,title,pin,questions)
      values(auth.uid(),q.title,lpad(floor(random()*1000000)::text,6,'0'),q.questions)
    on conflict (pin) where phase in ('lobby','question') do nothing returning id into opened;
    if opened is not null then
      insert into public.quiz_room_feed(room_id) values (opened);
      return opened;
    end if;
  end loop;
  raise exception 'pin_unavailable';
end
$$;

create function public.quiz_open_demo(room_title text, lang text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare items jsonb;
declare saved uuid;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  select jsonb_agg(quiz_private.bank_question(b, lang) order by b.id) into items
    from quiz_private.bank b
    where b.id in ('demo-m1','demo-m2','demo-m3','demo-m4','demo-m5')
      and b.kind = 'demo' and b.verified;
  if coalesce(jsonb_array_length(items),0) <> 5 then raise exception 'invalid_quiz'; end if;
  saved := public.quiz_save(null, room_title, items);
  return public.quiz_open(saved);
end
$$;

revoke all on function public.quiz_open_demo(text,text) from public, anon, authenticated;
grant execute on function public.quiz_open_demo(text,text) to authenticated;

commit;
