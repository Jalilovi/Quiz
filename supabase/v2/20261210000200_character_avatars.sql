begin;

-- Keep all historical avatar keys valid while offering the six new characters.
alter table quiz_private.profiles drop constraint profiles_avatar_check,
  add constraint profiles_avatar_check check (avatar in ('compass','telescope','pen','lamp','knight','book','eraser','calculator','globe'));
alter table quiz_private.participants drop constraint participants_avatar_check,
  add constraint participants_avatar_check check (avatar in ('compass','telescope','pen','lamp','knight','book','eraser','calculator','globe'));

commit;
