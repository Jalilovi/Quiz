export const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
export const uid=(n,guest=false)=>`set quiz.uid='${id(n)}'; set quiz.guest='${guest}'; set role authenticated;`
export const question={text:'2+2?',options:['4','5','6','7'],correct:0,seconds:60}
export const fixture=`
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,is_anonymous boolean,email_confirmed_at timestamptz,phone_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('quiz.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',current_setting('quiz.guest',true)='true')$$;
insert into auth.users select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
 i=3 or i>9,case when i<>2 then now() end,null from generate_series(1,100)i;
`
export const enableHosts="update quiz_private.host_pilot set enabled=true;"
export const roles=`
insert into quiz_private.roles values ('${id(6)}','teacher'),('${id(7)}','admin');
update auth.users set phone_confirmed_at=now() where id='${id(2)}';
insert into quiz_private.applications(user_id,name,school,status) values ('${id(5)}','Former','School','revoked');
`
