-- Forward-only stop. Continue legacy teaching and drain already opened rooms.
begin;
set local lock_timeout='2s';
set local statement_timeout='10s';
update quiz_private.rollout_v3 set google_hosts=false,timed=false,rival=false,broadcast=false where singleton;
notify pgrst, 'reload schema';
commit;
