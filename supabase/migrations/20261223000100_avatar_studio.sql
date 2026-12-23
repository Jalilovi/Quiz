begin;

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
alter table quiz_private.profiles add column look jsonb not null default '{}'
  check (quiz_private.valid_look(avatar,look));
alter table quiz_private.participants add column look jsonb not null default '{}'
  check (quiz_private.valid_look(avatar,look));

create function public.quiz_save_avatar(display_name text, icon text, avatar_frame text, customization jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or quiz_private.guest() then raise exception 'forbidden'; end if;
  insert into quiz_private.profiles(user_id,name,avatar,frame,look)
    values(auth.uid(),btrim(display_name),icon,avatar_frame,customization)
    on conflict (user_id) do update set name=excluded.name,avatar=excluded.avatar,
      frame=excluded.frame,look=excluded.look;
  update quiz_private.participants p set avatar=icon,frame=avatar_frame,look=customization
    where p.user_id=auth.uid() and not p.guest and
      exists(select 1 from quiz_private.rooms r where r.id=p.room_id and r.phase in ('lobby','question'));
end
$$;
revoke all on function public.quiz_save_avatar(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.quiz_save_avatar(text,text,text,jsonb) to authenticated;

-- Legacy clients retain matching looks when editing only the name or frame.
create or replace function public.quiz_save_profile(display_name text,icon text,avatar_frame text)
returns void language sql security definer set search_path = '' as $$
  select public.quiz_save_avatar(display_name,icon,avatar_frame,coalesce(
    (select p.look from quiz_private.profiles p where p.user_id=auth.uid() and p.avatar=icon),'{}'));
$$;
create or replace function public.quiz_save_profile(display_name text,icon text)
returns void language sql security definer set search_path = '' as $$
  select public.quiz_save_profile(display_name,icon,coalesce(
    (select p.frame from quiz_private.profiles p where p.user_id=auth.uid()),'plain'));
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
  result := jsonb_build_object('phase',r.phase,'name',p.name,'avatar',p.avatar,'look',p.look,'serverTime',clock_timestamp());
  if p.frame <> 'plain' then
    result := result || jsonb_build_object('frame',p.frame);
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
      select p.id,p.name,p.avatar,p.guest,p.frame,p.look,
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
