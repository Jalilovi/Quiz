import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('database roles, immutable quiz, guest isolation, timing, score and report', async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
      'select nullif(current_setting(''quiz.uid'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql as
      'select jsonb_build_object(''is_anonymous'',current_setting(''quiz.guest'',true) = ''true'')';
  `);
  try {
    const folder = new URL('../supabase/migrations/', import.meta.url);
    for (const file of (await readdir(folder)).sort()) await db.exec(await readFile(new URL(file, folder), 'utf8'));
    const uid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
    for (let n = 1; n <= 7; n++) await db.query('insert into auth.users values ($1)', [uid(n)]);
    await db.query("insert into quiz_private.roles values ($1,'admin'),($2,'teacher')", [uid(1),uid(6)]);
    async function as(n, guest = false) {
      await db.exec('reset role');
      await db.query("select set_config('quiz.uid',$1,false),set_config('quiz.guest',$2,false)", [n ? uid(n) : '', String(guest)]);
      await db.exec('set role ' + (n ? 'authenticated' : 'anon'));
    }
    async function call(name, ...args) {
      return (await db.query(`select quiz_${name}(${args.map((_, i) => '$' + (i+1)).join(',')}) as result`, args)).rows[0].result;
    }
    const admin = () => db.exec('reset role');
    await as(null);
    const catalog = await call('catalog');
    assert.equal(catalog.length, 12);
    assert(!('question' in catalog[0]));
    const practice = (await call('bank_items', ['demo-m1'], 'tr', false))[0];
    assert(!('correct' in practice));
    assert.equal((await call('practice_answer', 'demo-m1','tr',2)).correct, 2);
    await assert.rejects(call('admin'), /permission denied/);
    await as(2);
    await assert.rejects(call('teacher'), /forbidden/);
    await call('apply','Example Teacher','Example School','school@example.org');
    await assert.rejects(call('review',uid(2),'approved'), /forbidden/);
    await as(1);
    assert.deepEqual((await call('admin')).applications.map(row=>row.status),['pending']);
    await call('review',uid(2),'approved');
    await as(2);
    const items = await call('bank_items',['demo-m1','demo-m2','demo-g1'],'original',true);
    const quiz = await call('save',null,'Pilot',JSON.stringify(items));
    const room = await call('open',quiz);
    const pin = (await call('host_room',room)).pin;
    await as(6);
    await assert.rejects(call('host_room',room), /forbidden/);
    await assert.rejects(call('save',quiz,'Other',JSON.stringify(items)), /forbidden/);
    await as(2);
    await call('save',quiz,'Edited',JSON.stringify([{ ...items[0], correct: 0 }]));
    await as(3);
    await call('save_profile','Same name','book');
    assert.equal(await call('pin',pin),true);
    assert.equal(await call('join',pin,'Spoofed','lamp'),room);
    await as(4,true);
    assert.equal(await call('join',pin,'Same name','compass'),room);
    assert.equal(await call('join',pin,'Replacement','lamp'),room);
    await assert.rejects(call('apply','Visitor','School',''), /forbidden/);
    await assert.rejects(call('bank_items',['demo-m1'],'tr',true), /forbidden/);
    const lobby = await call('student_room',room);
    assert.equal(lobby.name,'Same name');
    assert.equal(lobby.avatar,'compass');
    assert.deepEqual(Object.keys(lobby).sort(), ['avatar','name','phase','serverTime']);
    await assert.rejects(db.exec('select * from quiz_private.participants'), /permission denied/);
    assert.equal((await db.query('select * from quiz_room_feed')).rows.length,1);
    await as(7,true);
    assert.equal((await db.query('select * from quiz_room_feed')).rows.length,0);
    await assert.rejects(call('student_room',room), /forbidden/);
    await assert.rejects(call('answer',room,1,0), /forbidden/);
    await as(5,true);
    await call('join',pin,'Third','pen');
    await as(1);
    const counts = await call('admin');
    assert.deepEqual([counts.rooms,counts.online],[1,3]);
    assert(!('answers' in counts));
    await as(2);
    await call('advance',room,0);
    await assert.rejects(call('advance',room,1), /room_changed/);
    await as(3);
    assert(!('question' in await call('student_room',room)));
    await assert.rejects(call('answer',room,1,2), /answer_closed/);
    await admin();
    await db.query("update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second' where id=$1",[room]);
    await as(3);
    const active = await call('student_room',room);
    assert.equal(active.total,3);
    assert.equal(JSON.stringify(active).includes('"correct"'),false);
    assert.equal(JSON.stringify(active).includes('"explanation"'),false);
    await assert.rejects(call('answer',room,2,2), /answer_closed/);
    await assert.rejects(call('answer',room,1,4), /invalid_choice/);
    assert.equal(await call('answer',room,1,2),2);
    assert.equal(await call('answer',room,1,0),2);
    assert.equal((await call('student_room',room)).choice,2);
    await as(4,true);
    await call('answer',room,1,2);
    async function expire() {
      await admin();
      await db.query("update quiz_private.rooms set ends_at=clock_timestamp()-interval '1 second' where id=$1",[room]);
    }
    await expire();
    await as(5,true);
    await assert.rejects(call('answer',room,1,0), /answer_closed/);
    await as(2);
    await call('advance',room,1);
    await as(3);
    await call('answer',room,2,0);
    await as(4,true);
    await call('answer',room,2,1);
    await expire();
    await as(2);
    await call('advance',room,2);
    await expire();
    await as(2);
    await call('advance',room,3);
    const host = await call('host_room',room);
    assert.deepEqual(host.roster.map(row=>[row.score,row.rank]),[[1,1],[1,1],[0,3]]);
    assert.deepEqual(host.report.map(row=>[row.position,row.wrong,row.blank]),[[2,2,1],[1,0,1],[3,0,3]]);
    assert.deepEqual(host.report[0].counts,[1,1,0,0]);
    await as(3);
    const result = await call('student_room',room);
    assert.equal(result.score,1);
    assert.equal(result.review[0].correct,2);
    assert.equal(result.review[1].choice,0);
    assert.equal(result.review[2].choice,null);
    assert(!('rank' in result));
    await as(1);
    await call('review',uid(2),'revoked');
    await as(2);
    await assert.rejects(call('open',quiz), /forbidden/);
  } finally {
    await db.close();
  }
});
