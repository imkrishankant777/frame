import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

// Real PostgreSQL policy/constraint execution; auth and storage host schemas are
// minimal test fixtures, not a replacement for the hosted Supabase smoke test.
const db = new PGlite();
await db.exec(`
 create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create schema storage;
 create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema public,auth,storage to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated;
 create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
`);
await db.exec(
  await readFile(
    new URL("../supabase/migrations/001_initial.sql", import.meta.url),
    "utf8",
  ),
);
const A = "11111111-1111-4111-8111-111111111111",
  B = "22222222-2222-4222-8222-222222222222";
await db.query(
  `insert into auth.users values ($1,'a@example.com','{"name":"A","username":"user_a"}'),($2,'b@example.com','{"name":"B","username":"user_b"}')`,
  [A, B],
);
assert.equal((await db.query("select * from public.profiles")).rows.length, 2);
async function as(user) {
  await db.exec(
    `reset role; set role authenticated; set request.jwt.claim.sub='${user}';`,
  );
}
async function denied(sql, args = []) {
  let error;
  try {
    await db.query(sql, args);
  } catch (e) {
    error = e;
  }
  assert.ok(error, `Expected denial: ${sql}`);
}
await as(A);
const clientA = (
  await db.query(
    `insert into clients(user_id,name) values($1,'A client') returning id`,
    [A],
  )
).rows[0].id;
const projectA = (
  await db.query(
    `insert into projects(user_id,client_id,name,video_title) values($1,$2,'A project','A video') returning id`,
    [A, clientA],
  )
).rows[0].id;
const versions = [];
for (let i = 1; i <= 3; i++) {
  const image = `${A}/${projectA}/v${i}.png`;
  await db.query(
    `insert into storage.objects(bucket_id,name) values('thumbnails',$1)`,
    [image],
  );
  versions.push(
    (
      await db.query(
        `insert into thumbnail_versions(user_id,project_id,image_path) values($1,$2,$3) returning *`,
        [A, projectA, image],
      )
    ).rows[0],
  );
}
assert.deepEqual(
  versions.map((v) => v.version_number),
  [1, 2, 3],
);
await db.query(`select select_final($1)`, [versions[0].id]);
await db.query(`select select_final($1)`, [versions[2].id]);
assert.equal(
  (
    await db.query(
      `select count(*)::int as n from thumbnail_versions where status='Final'`,
    )
  ).rows[0].n,
  1,
);
await denied(`update thumbnail_versions set status='Final' where id=$1`, [
  versions[1].id,
]);
const revision = (
  await db.query(
    `insert into revisions(user_id,project_id,version_id,feedback,due_date) values($1,$2,$3,'Larger face','2026-10-06') returning *`,
    [A, projectA, versions[2].id],
  )
).rows[0];
assert.equal(revision.revision_number, 1);
const payment = (
  await db.query(
    `insert into payments(user_id,client_id,project_id,amount,currency) values($1,$2,$3,150,'USD') returning *`,
    [A, clientA, projectA],
  )
).rows[0];
await db.query(
  `update payments set status='Paid',paid_date='2026-10-06' where id=$1`,
  [payment.id],
);
await db.query(`update projects set status='Completed' where id=$1`, [
  projectA,
]);
assert.ok(
  (await db.query(`select completed_at from projects where id=$1`, [projectA]))
    .rows[0].completed_at,
);
await db.query(`update clients set archived_at=now() where id=$1`, [clientA]);
assert.equal((await db.query(`select * from payments`)).rows.length, 1);
await denied(`delete from clients where id=$1`, [clientA]);
await denied(`select login_email('user_a')`);
assert.equal(
  (
    await db.query(`delete from storage.objects where name=$1 returning *`, [
      versions[0].image_path,
    ])
  ).rows.length,
  0,
  "referenced image protected",
);
await as(B);
for (const table of [
  "clients",
  "projects",
  "thumbnail_versions",
  "revisions",
  "payments",
])
  assert.equal(
    (await db.query(`select * from ${table}`)).rows.length,
    0,
    `${table} isolated`,
  );
assert.equal((await db.query(`select * from profiles`)).rows.length, 1);
assert.equal((await db.query(`select * from user_settings`)).rows.length, 1);
const clientB = (
  await db.query(
    `insert into clients(user_id,name) values($1,'B client') returning id`,
    [B],
  )
).rows[0].id;
const projectB = (
  await db.query(
    `insert into projects(user_id,client_id,name,video_title) values($1,$2,'B project','B video') returning id`,
    [B, clientB],
  )
).rows[0].id;
await denied(`insert into clients(user_id,name) values($1,'Spoof')`, [A]);
await denied(
  `insert into projects(user_id,client_id,name,video_title) values($1,$2,'Foreign client','Forbidden')`,
  [B, clientA],
);
await denied(
  `insert into payments(user_id,client_id,project_id,amount,currency) values($1,$2,$3,1,'USD')`,
  [B, clientB, projectA],
);
await denied(
  `insert into revisions(user_id,project_id,version_id,feedback) values($1,$2,$3,'Cross owner')`,
  [B, projectB, versions[0].id],
);
await denied(`select select_final($1)`, [versions[0].id]);
await denied(
  `insert into storage.objects(bucket_id,name) values('thumbnails',$1)`,
  [`${A}/${projectA}/attack.png`],
);
await denied(
  `insert into storage.objects(bucket_id,name) values('thumbnails',$1)`,
  [`${B}/${projectA}/attack.png`],
);
assert.equal((await db.query(`select * from storage.objects`)).rows.length, 0);
assert.equal(
  (
    await db.query(`update clients set name='Hacked' where id=$1 returning *`, [
      clientA,
    ])
  ).rows.length,
  0,
);
assert.equal(
  (
    await db.query(`update payments set amount=0 where id=$1 returning *`, [
      payment.id,
    ])
  ).rows.length,
  0,
);
await denied(`delete from payments where id=$1`, [payment.id]);
await db.exec("reset role; set role anon;");
await denied("select * from clients");
await denied(`select login_email('user_a')`);
await db.exec("reset role; set role service_role;");
assert.equal(
  (await db.query(`select login_email('user_a') as email`)).rows[0].email,
  "a@example.com",
);
await db.exec("reset role;");
await denied(
  `insert into auth.users values('33333333-3333-4333-8333-333333333333','c@example.com','{"name":"Duplicate","username":"USER_A"}')`,
);
await as(A);
assert.equal(
  (await db.query(`select name from clients where id=$1`, [clientA])).rows[0]
    .name,
  "A client",
);
assert.equal(
  (
    await db.query(`select amount,status from payments where id=$1`, [
      payment.id,
    ])
  ).rows[0].status,
  "Paid",
);
await db.close();
console.log(
  "PASS: migration, signup trigger, unique usernames, 3 versions, revision, single final, completion, payment, archive history, all-table tenant isolation, ownership spoofing, cross-tenant foreign keys, private storage, and restricted username lookup.",
);
