-- Both P1 migrations must be installed. Existing exam rooms retain their rules.
begin;
set local lock_timeout='2s';
set local statement_timeout='10s';
update quiz_private.rollout_v3 set exam=false,developer=false where singleton;
commit;
