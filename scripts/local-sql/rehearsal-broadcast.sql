-- Only in the disposable V3 cluster. No production migration.
begin;
alter table realtime.messages enable row level security;
grant select on realtime.messages to authenticated;
create function quiz_private.v3_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Notification is a hint: a failed send must not roll back the room revision.
 begin
  perform realtime.send(jsonb_build_object('room_id',new.room_id,'revision',new.revision),
    'UPDATE','room:'||new.room_id::text,true);
 exception when others then
  raise warning 'V3 rehearsal notification failed (SQLSTATE %)', SQLSTATE;
 end;
 return null;
end
$$;
revoke all on function quiz_private.v3_revision() from public,anon,authenticated;
create trigger v3_revision after update on public.quiz_room_feed
 for each row execute function quiz_private.v3_revision();
create policy v3_private_feed on realtime.messages for select to authenticated
using (extension='broadcast' and case when (select realtime.topic()) ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 then public.quiz_feed_allowed(split_part((select realtime.topic()),':',2)::uuid)
 else false end);
commit;
