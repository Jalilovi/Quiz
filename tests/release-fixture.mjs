import {readFileSync} from 'node:fs'
import {id} from './host-fixture.mjs'
export const read=name=>readFileSync(new URL('../scripts/release-sql/'+name+'.sql',import.meta.url),'utf8')
export const release=read('20261226000100_competition_v3')
export const disable=read('disable-new')
export const infra=`
create role service_role;
alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz, add column email text;
update auth.users set email=id::text||'@example.invalid';
create table auth.identities(user_id uuid,provider text,identity_data jsonb);
insert into auth.identities select id,'google',jsonb_build_object('email',email,'email_verified',true)
 from auth.users where id in ('${id(1)}','${id(3)}','${id(5)}');
create schema realtime;
create table realtime.messages(topic text,extension text);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql as $$select current_setting('test.topic',true)$$;
create function realtime.send(jsonb,text,text,boolean) returns void language plpgsql as $$begin raise exception 'offline';end$$;
`
export const exam=read('20261226000200_exam')
