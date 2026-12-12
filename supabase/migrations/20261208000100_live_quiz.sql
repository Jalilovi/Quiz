begin;

create schema quiz_private;
revoke all on schema quiz_private from public;

create table quiz_private.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  avatar text not null check (avatar in ('compass','telescope','pen','lamp','knight','book'))
);

create table quiz_private.roles (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('teacher','admin'))
);

create table quiz_private.applications (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  school text not null check (char_length(school) between 1 and 150),
  email text check (char_length(email) <= 254),
  status text not null default 'pending' check (status in ('pending','approved','rejected','revoked')),
  updated_at timestamptz not null default now()
);

create table quiz_private.bank (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  subject text not null check (subject in ('math','georgian','english')),
  grade integer not null check (grade between 1 and 12),
  topic text not null check (char_length(topic) between 1 and 100),
  difficulty text not null check (difficulty in ('easy','normal','hard')),
  kind text not null check (kind in ('official','adapted','original','demo')),
  year integer check (year between 1900 and 2100),
  variant text,
  number text,
  source_url text,
  answer_key_url text,
  reuse_note text,
  verified boolean not null default false,
  language text not null check (language in ('az','tr','ka','en')),
  question jsonb not null,
  translations jsonb not null default '{}',
  check (source_url is null or source_url ~ '^https://[^[:space:]]+$'),
  check (answer_key_url is null or answer_key_url ~ '^https://[^[:space:]]+$'),
  check (kind not in ('official','adapted') or (source_url is not null and year is not null and nullif(btrim(number),'') is not null)),
  check (kind <> 'official' or (answer_key_url is not null and nullif(btrim(reuse_note),'') is not null))
);

create table quiz_private.quizzes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  questions jsonb not null,
  updated_at timestamptz not null default now()
);

create table quiz_private.rooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users on delete cascade,
  title text not null,
  pin text not null check (pin ~ '^[0-9]{6}$'),
  questions jsonb not null,
  phase text not null default 'lobby' check (phase in ('lobby','question','finished','closed')),
  position integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index rooms_active_pin on quiz_private.rooms(pin) where phase in ('lobby','question');
create index rooms_teacher on quiz_private.rooms(teacher_id, created_at desc);

create table quiz_private.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references quiz_private.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  avatar text not null check (avatar in ('compass','telescope','pen','lamp','knight','book')),
  guest boolean not null,
  seen_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table quiz_private.answers (
  participant_id uuid not null references quiz_private.participants on delete cascade,
  position integer not null check (position > 0),
  choice integer not null check (choice between 0 and 3),
  correct boolean not null,
  primary key (participant_id, position)
);

create table quiz_private.pin_attempts (
  user_id uuid primary key references auth.users on delete cascade,
  since timestamptz not null,
  count integer not null
);

-- This feed contains only a room ID and revision. All quiz data is fetched through role-specific RPCs.
create table public.quiz_room_feed (
  room_id uuid primary key references quiz_private.rooms on delete cascade,
  revision bigint not null default 0
);
alter table public.quiz_room_feed enable row level security;
revoke all on public.quiz_room_feed from public, anon, authenticated;
grant select on public.quiz_room_feed to authenticated;

create function quiz_private.guest() returns boolean language sql stable set search_path = ''
as $$ select coalesce((auth.jwt()->>'is_anonymous')::boolean, false) $$;

create function quiz_private.has_role(wanted text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select not quiz_private.guest() and exists (
    select 1 from quiz_private.roles where user_id = auth.uid() and role = wanted
  )
$$;

create function public.quiz_feed_allowed(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from quiz_private.rooms where id = room
    and teacher_id = auth.uid() and quiz_private.has_role('teacher'))
    or exists (select 1 from quiz_private.participants where room_id = room and user_id = auth.uid())
$$;

create policy room_member_feed on public.quiz_room_feed for select to authenticated
using (public.quiz_feed_allowed(room_id));

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  alter publication supabase_realtime add table public.quiz_room_feed;
end
$$;

create function quiz_private.valid_question(q jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(q) is distinct from 'object'
    or jsonb_typeof(q->'text') is distinct from 'string'
    or char_length(btrim(q->>'text')) not between 1 and 4000
    or jsonb_typeof(q->'options') is distinct from 'array'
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
alter table quiz_private.bank add check (quiz_private.valid_question(question));

create function quiz_private.visible_question(q jsonb) returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_build_object('text', q->'text', 'options', q->'options',
    'image', q->'image', 'source', q->'source')
$$;

create function quiz_private.bank_question(b quiz_private.bank, lang text) returns jsonb
language sql stable set search_path = ''
as $$
  select (case when lang <> b.language and quiz_private.valid_question(b.translations->lang)
    then b.translations->lang else b.question end) || jsonb_build_object('source',
      jsonb_build_object('id', b.id, 'kind', b.kind, 'url', b.source_url, 'year', b.year,
        'variant', b.variant, 'number', b.number, 'originalLanguage', b.language,
        'language', case when lang <> b.language and quiz_private.valid_question(b.translations->lang)
          then lang else b.language end))
$$;

create function public.quiz_me() returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('profile',(select to_jsonb(p) - 'user_id' from quiz_private.profiles p where user_id = auth.uid()),
    'role',(select role from quiz_private.roles where user_id = auth.uid() and not quiz_private.guest()),
    'application',(select status from quiz_private.applications where user_id = auth.uid() and not quiz_private.guest()))
$$;

create function public.quiz_save_profile(display_name text, icon text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() then raise exception 'forbidden'; end if;
  insert into quiz_private.profiles(user_id,name,avatar) values(auth.uid(),btrim(display_name),icon)
  on conflict (user_id) do update set name = excluded.name, avatar = excluded.avatar;
end
$$;

create function public.quiz_apply(full_name text, school_name text, school_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() or quiz_private.has_role('teacher') or quiz_private.has_role('admin')
    then raise exception 'forbidden'; end if;
  if nullif(btrim(school_email),'') is not null and btrim(school_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    then raise exception 'invalid_email'; end if;
  insert into quiz_private.applications(user_id,name,school,email)
  values(auth.uid(),btrim(full_name),btrim(school_name),nullif(btrim(school_email),''))
  on conflict (user_id) do update set name = excluded.name, school = excluded.school, email = excluded.email,
    status = 'pending', updated_at = now()
  where quiz_private.applications.status in ('pending','rejected','revoked');
end
$$;

create function public.quiz_review(applicant uuid, decision text) returns void
language plpgsql security definer set search_path = '' as $$
declare prior text;
begin
  if not quiz_private.has_role('admin') then raise exception 'forbidden'; end if;
  select status into prior from quiz_private.applications where user_id = applicant for update;
  if not found or decision is null
    or not ((prior = 'pending' and decision in ('approved','rejected')) or (prior = 'approved' and decision = 'revoked'))
    then raise exception 'invalid_decision'; end if;
  if decision = 'approved' then
    insert into quiz_private.roles values (applicant,'teacher') on conflict (user_id) do nothing;
  elsif decision = 'revoked' then
    delete from quiz_private.roles where user_id = applicant and role = 'teacher';
    with closed as (
      update quiz_private.rooms set phase = 'closed'
      where teacher_id = applicant and phase in ('lobby','question') returning id
    )
    update public.quiz_room_feed set revision = revision + 1 where room_id in (select id from closed);
  end if;
  update quiz_private.applications set status = decision, updated_at = now() where user_id = applicant;
end
$$;

create function public.quiz_admin() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not quiz_private.has_role('admin') then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'applications',(select coalesce(jsonb_agg(to_jsonb(a) order by a.updated_at desc),'[]') from quiz_private.applications a),
    'rooms',(select count(*) from quiz_private.rooms where phase in ('lobby','question')),
    'online',(select count(*) from quiz_private.participants p join quiz_private.rooms r on r.id = p.room_id
      where r.phase in ('lobby','question') and p.seen_at >= now() - interval '25 seconds')
  );
end
$$;

create function public.quiz_catalog() returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(b) - array['question','translations','answer_key_url','reuse_note','verified']
    order by b.subject,b.year,b.variant,b.number,b.id),'[]')
  from quiz_private.bank b where verified
$$;

create function public.quiz_bank_items(ids text[], lang text, teacher boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if teacher and not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  if cardinality(ids) > 100 then raise exception 'invalid_quiz'; end if;
  return (select coalesce(jsonb_agg(case when teacher then q else quiz_private.visible_question(q) end order by i.ord),'[]')
    from unnest(ids) with ordinality i(id,ord) join quiz_private.bank b on b.id = i.id and b.verified
    cross join lateral (select quiz_private.bank_question(b,lang) q) item);
end
$$;

create function public.quiz_practice_answer(item_id text, lang text, choice integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q jsonb;
begin
  if choice is null or choice not between 0 and 3 then raise exception 'invalid_choice'; end if;
  select quiz_private.bank_question(b,lang) into q from quiz_private.bank b where id = item_id and verified;
  if not found then raise exception 'question_missing'; end if;
  return jsonb_build_object('correct',q->'correct','explanation',q->'explanation');
end
$$;

create function public.quiz_teacher() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'quizzes',(select coalesce(jsonb_agg(to_jsonb(q) - 'teacher_id' order by q.updated_at desc),'[]')
      from quiz_private.quizzes q where q.teacher_id = auth.uid()),
    'rooms',(select coalesce(jsonb_agg(to_jsonb(r) - 'teacher_id' order by r.created_at desc),'[]')
      from (select id,title,pin,phase,created_at,teacher_id from quiz_private.rooms
        where teacher_id = auth.uid() order by created_at desc limit 50) r)
  );
end
$$;

create function public.quiz_save(quiz_id uuid, quiz_title text, items jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare saved uuid;
declare prepared jsonb;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'invalid_quiz'; end if;
  if jsonb_array_length(items) not between 1 and 100
    or exists (select 1 from jsonb_array_elements(items) q where not quiz_private.valid_question(q))
    then raise exception 'invalid_quiz'; end if;
  -- Reconstruct provenance from the bank, even when a browser sends edited metadata.
  select jsonb_agg(
    (e.q - 'source') || jsonb_build_object('source',
      case when b.id is null then jsonb_build_object('kind','original')
      else (original.q->'source') || jsonb_build_object('kind',case
        when (e.q - array['source','seconds']) is distinct from (original.q - array['source','seconds'])
          and b.kind in ('official','adapted') then 'adapted' else b.kind end)
      end) order by e.ord)
  into prepared
  from jsonb_array_elements(items) with ordinality e(q,ord)
  left join quiz_private.bank b on b.id = e.q->'source'->>'id' and b.verified
  left join lateral (select quiz_private.bank_question(b, e.q->'source'->>'language') q) original on b.id is not null;
  if quiz_id is null then
    insert into quiz_private.quizzes(teacher_id,title,questions) values(auth.uid(),btrim(quiz_title),prepared) returning id into saved;
  else
    update quiz_private.quizzes set title = btrim(quiz_title), questions = prepared, updated_at = now()
    where id = quiz_id and teacher_id = auth.uid() returning id into saved;
    if not found then raise exception 'forbidden'; end if;
  end if;
  return saved;
end
$$;

create function public.quiz_open(quiz_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare q quiz_private.quizzes;
declare opened uuid;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  perform 1 from quiz_private.roles where user_id = auth.uid() and role = 'teacher' for share;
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

create function quiz_private.check_pin(room_pin text) returns quiz_private.rooms
language plpgsql security definer set search_path = '' as $$
declare attempts integer;
declare found_room quiz_private.rooms;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  insert into quiz_private.pin_attempts as a values(auth.uid(),clock_timestamp(),1)
  on conflict (user_id) do update set
    count = case when a.since < clock_timestamp() - interval '1 minute' then 1 else least(a.count + 1, 21) end,
    since = case when a.since < clock_timestamp() - interval '1 minute' then clock_timestamp() else a.since end
  returning count into attempts;
  if attempts <= 20 and room_pin ~ '^[0-9]{6}$' then
    select * into found_room from quiz_private.rooms where pin = room_pin and phase in ('lobby','question')
      for share;
  end if;
  return found_room;
end
$$;

create function public.quiz_pin(room_pin text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare room quiz_private.rooms;
begin
  room := quiz_private.check_pin(room_pin);
  return room.id is not null;
end
$$;

create function public.quiz_join(room_pin text, display_name text, icon text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare room quiz_private.rooms;
declare profile quiz_private.profiles;
begin
  room := quiz_private.check_pin(room_pin);
  if room.id is null then return null; end if;
  if exists (select 1 from quiz_private.participants where room_id = room.id and user_id = auth.uid()) then
    return room.id;
  end if;
  if not quiz_private.guest() then
    select * into profile from quiz_private.profiles where user_id = auth.uid();
    if not found then raise exception 'profile_required'; end if;
    display_name := profile.name;
    icon := profile.avatar;
  end if;
  insert into quiz_private.participants(room_id,user_id,name,avatar,guest)
    values(room.id,auth.uid(),btrim(display_name),icon,quiz_private.guest()) on conflict (room_id,user_id) do nothing;
  return room.id;
end
$$;

create function public.quiz_advance(room uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare start_time timestamptz;
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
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

create function public.quiz_close(room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not quiz_private.has_role('teacher') then raise exception 'forbidden'; end if;
  update quiz_private.rooms set phase = 'closed' where id = room and teacher_id = auth.uid() and phase in ('lobby','question');
  if not found then raise exception 'room_changed'; end if;
  update public.quiz_room_feed set revision = revision + 1 where room_id = room;
end
$$;

create function public.quiz_answer(room uuid, question_position integer, selected integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare r quiz_private.rooms;
declare participant uuid;
declare saved integer;
begin
  select id into participant from quiz_private.participants where room_id = room and user_id = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  select * into r from quiz_private.rooms where id = room for share;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  if found then return saved; end if;
  if selected is null or selected not between 0 and 3 then raise exception 'invalid_choice'; end if;
  if r.phase <> 'question' or question_position is distinct from r.position
    or clock_timestamp() < r.starts_at or clock_timestamp() >= r.ends_at then raise exception 'answer_closed'; end if;
  insert into quiz_private.answers values(participant,question_position,selected,
    selected = (r.questions->(r.position - 1)->>'correct')::integer)
  on conflict (participant_id,position) do nothing;
  select choice into saved from quiz_private.answers where participant_id = participant and position = question_position;
  return saved;
end
$$;

create function public.quiz_student_room(room uuid) returns jsonb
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

create function public.quiz_host_room(room uuid) returns jsonb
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
    select p.id,p.name,p.avatar,p.guest,count(a.choice) filter (where a.correct) as score,
      rank() over(order by count(a.choice) filter (where a.correct) desc) as rank,
      coalesce(bool_or(a.position = r.position),false) as answered
    from quiz_private.participants p left join quiz_private.answers a on a.participant_id = p.id
    where p.room_id = room group by p.id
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
  return jsonb_build_object('title',r.title,'pin',r.pin,'phase',r.phase,'position',r.position,
    'starts',r.starts_at,'ends',r.ends_at,'serverTime',now(),'total',jsonb_array_length(r.questions),
    'question',quiz_private.visible_question((r.questions->(r.position-1)) #- '{source,id}'),'roster',roster,'report',report);
end
$$;

-- Supabase may apply default function grants. Replace them with an explicit allowlist.
do $$
declare call record;
begin
  for call in select p.oid::regprocedure as signature, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and left(p.proname,5) = 'quiz_') or n.nspname = 'quiz_private'
  loop
    execute format('revoke all on function %s from public, anon, authenticated',call.signature);
    if call.nspname = 'public' then
      execute format('grant execute on function %s to authenticated',call.signature);
    end if;
  end loop;
end
$$;
grant execute on function public.quiz_catalog(), public.quiz_bank_items(text[],text,boolean), public.quiz_practice_answer(text,text,integer) to anon;

commit;
