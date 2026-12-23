begin;
set local lock_timeout = '4s';
alter table quiz_private.profiles
  drop constraint profiles_avatar_check,
  add constraint profiles_avatar_check check (avatar in ('compass','telescope','knight','book','lamp','pen','calculator','eraser','globe')),
  add column frame text not null default 'plain' check (frame in ('plain','amber','aurora','lavender'));
alter table quiz_private.participants
  drop constraint participants_avatar_check,
  add constraint participants_avatar_check check (avatar in ('compass','telescope','knight','book','lamp','pen','calculator','eraser','globe')),
  add column frame text not null default 'plain' check (frame in ('plain','amber','aurora','lavender'));
-- Private schema is accessible via authorized RPCs only. All launch items
-- are included for all users. Never accept an account ID or an asset URL.
create function quiz_private.valid_look(icon text, look jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(look) = 'object'
    and (look - 'fur' - 'eye' - 'gear') = '{}'::jsonb
    and (not (look ? 'fur') or look->>'fur' ~ '^#[0-9a-fA-F]{6}$')
    and (not (look ? 'eye') or look->>'eye' ~ '^#[0-9a-fA-F]{6}$')
    and (not (look ? 'gear') or look->>'gear' in
      ('Glasses','Sunglasses','Headphones','Crown','Tiara','Cap',
        case when icon = 'globe' then 'Beret' else 'Beanie' end))
    and (look = '{}'::jsonb or icon in ('globe','lamp','eraser','calculator','book','pen')),false);
$$;
revoke all on function quiz_private.valid_look(text,jsonb) from public,anon,authenticated;
alter table quiz_private.profiles add column look jsonb
  check (look is null or quiz_private.valid_look(avatar,look));
alter table quiz_private.participants add column look jsonb not null default '{}'
  check (quiz_private.valid_look(avatar,look));

create function public.quiz_save_avatar(display_name text, icon text, avatar_frame text, customization jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() then raise exception 'forbidden'; end if;
  insert into quiz_private.profiles(user_id,name,avatar,frame,look)
    values(auth.uid(),btrim(display_name),icon,avatar_frame,coalesce(customization,'{}'))
    on conflict (user_id) do update set name=excluded.name,avatar=excluded.avatar,
      frame=excluded.frame,look=excluded.look;
  update quiz_private.participants p set avatar=icon,frame=avatar_frame,look=customization
    where p.user_id=auth.uid() and not p.guest and
      exists(select 1 from quiz_private.rooms r where r.id=p.room_id and r.phase in ('lobby','question'));
end
$$;
revoke all on function public.quiz_save_avatar(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.quiz_save_avatar(text,text,text,jsonb) to authenticated;

-- Existing profiles have a null look until first save. Keep the old two-argument API.
create or replace function public.quiz_save_profile(display_name text,icon text)
returns void language sql security definer set search_path = '' as $$
  select public.quiz_save_avatar(display_name,icon,coalesce(
    (select p.frame from quiz_private.profiles p where p.user_id=auth.uid()),'plain'),coalesce(
    (select p.look from quiz_private.profiles p where p.user_id=auth.uid() and p.avatar=icon),'{}'));
$$;

create or replace function public.quiz_join(room_pin text, display_name text, icon text) returns uuid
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
  insert into quiz_private.participants(room_id,user_id,name,avatar,guest,frame,look)
    values(room.id,auth.uid(),btrim(display_name),icon,quiz_private.guest(),coalesce(profile.frame,'plain'),coalesce(profile.look,'{}')) on conflict (room_id,user_id) do nothing;
  return room.id;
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
  if p.frame <> 'plain' or p.look <> '{}'::jsonb then
    result := result || jsonb_build_object('frame',p.frame,'look',p.look);
  end if;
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
    select p.id,p.name,p.avatar,p.guest,p.frame,p.look,count(a.choice) filter (where a.correct) as score,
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

create function public.quiz_join_avatar(room_pin text,display_name text,icon text,customization jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare joined uuid;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  joined := public.quiz_join(room_pin,display_name,icon);
  if joined is not null and quiz_private.guest() then
    update quiz_private.participants p set look=customization
      where p.room_id=joined and p.user_id=auth.uid() and p.guest and p.avatar=icon
      and exists(select 1 from quiz_private.rooms r where r.id=joined and r.phase in ('lobby','question'));
  end if;
  return joined;
end
$$;
revoke all on function public.quiz_join_avatar(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.quiz_join_avatar(text,text,text,jsonb) to authenticated;
commit;
