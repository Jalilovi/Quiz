// Run from the repo root with @electric-sql/pglite 0.6.4 installed for tests only.
// Nothing in this test connects to Supabase. Roles and auth claims are fixtures.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const exec = (s) => db.exec(s);
const id = (n) => "00000000-0000-4000-8000-00000000000" + n;
try {
  await exec(`create role anon;create role authenticated;create role service_role;
create schema auth;create table auth.users(id uuid primary key);
insert into auth.users values('${id(1)}'),('${id(2)}'),('${id(3)}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',current_setting('test.guest',true))$$;`);
  for (const f of fs
    .readdirSync("supabase/migrations")
    .filter((f) => f.endsWith("sql"))
    .sort()) {
    await exec(fs.readFileSync("supabase/migrations/" + f, "utf8"));
  }
  const login = (n, guest = false) =>
    exec(
      `reset role;set role authenticated;set test.uid='${id(n)}';set test.guest='${guest}'`,
    );
  const save = (key, look) =>
    exec(
      `select quiz_save_avatar('Alpha','${key}','plain','${JSON.stringify(look)}')`,
    );
  const me = async () =>
    (await db.query("select quiz_me() as x")).rows[0].x.profile;
  await login(1);
  for (const k of ["lamp", "pen", "book", "eraser", "globe", "calculator"]) {
    for (const gear of [
      "Glasses",
      "Sunglasses",
      "Headphones",
      "Cap",
      "Crown",
      "Tiara",
      k === "globe" ? "Beret" : "Beanie",
    ]) {
      await save(k, { gear, fur: "#abcdef", eye: "#ff4400" });
      const x = await me();
      assert.equal(x.avatar, k);
      assert.equal(x.look.gear, gear);
    }
  }
  await save("book", { gear: "Glasses", fur: "#c0ffee" });
  assert.equal((await me()).look.fur, "#c0ffee");
  await assert.rejects(save("book", { gear: "Beret" }), /check constraint/);
  await assert.rejects(save("book", { fur: "red" }), /check constraint/);
  await assert.rejects(save("book", { uid: id(2) }), /check constraint/);
  await login(2);
  assert.equal(await me(), null);
  await assert.rejects(
    exec("select * from quiz_private.profiles"),
    /permission denied/,
  );
  await login(3, true);
  await assert.rejects(save("globe", {}), /forbidden/);
  await exec("reset role;set role anon");
  await assert.rejects(save("globe", {}), /permission denied/);
  await exec(`reset role;insert into quiz_private.roles values ('${id(2)}','teacher');
insert into quiz_private.rooms(id,teacher_id,title,pin,questions) values('${id(4)}','${id(2)}','Demo','123456','[]');`);
  await login(1);
  await exec("select quiz_join('123456',null,null)");
  const room = async (kind) =>
    (await db.query(`select quiz_${kind}_room('${id(4)}') as x`)).rows[0].x;
  assert.equal((await room("student")).look.gear, "Glasses");
  await save("eraser", { gear: "Cap", eye: "#234abc" });
  await assert.rejects(room("host"), /forbidden/);
  await login(3, true);
  await exec(
    `select quiz_join_avatar('123456','Guest','lamp','{"gear":"Crown"}')`,
  );
  assert.equal((await room("student")).look.gear, "Crown");
  await login(2);
  const roster = (await room("host")).roster;
  assert.equal(roster.find((p) => p.avatar === "eraser").look.eye, "#234abc");
  assert.equal(roster.find((p) => p.guest).look.gear, "Crown");
  console.log("Guest, account, room sync passed");
  console.log("Migration and access tests passed");
} catch (e) {
  console.error(e.message, e.detail, e.where);
  process.exitCode = 1;
}
await db.close();
