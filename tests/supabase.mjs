import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
// Run only against a disposable test project; records remain for inspection.
assert.equal(
  process.env.SUPABASE_TEST_PROJECT,
  "1",
  "Set SUPABASE_TEST_PROJECT=1 only for a disposable test project.",
);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert.ok(
  url && key && process.env.SUPABASE_SERVICE_ROLE_KEY,
  "Supabase environment is required.",
);
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const client = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const stamp = Date.now();
const password = `Frame-test-${crypto.randomUUID()}!`;
async function signup(suffix) {
  const s = client();
  const username = `qa_${stamp}_${suffix}`;
  const email = `${username}@example.com`;
  const { data, error } = await s.auth.signUp({
    email,
    password,
    options: { data: { name: `QA ${suffix}`, username } },
  });
  assert.ifError(error);
  assert.ok(data.user);
  const confirmation = await admin.auth.admin.updateUserById(data.user.id, {
    email_confirm: true,
  });
  assert.ifError(confirmation.error);
  const signed = await s.auth.signInWithPassword({ email, password });
  assert.ifError(signed.error);
  return { s, id: data.user.id, email, username };
}
async function insert(s, table, values) {
  const { data, error } = await s.from(table).insert(values).select().single();
  assert.ifError(error);
  return data;
}
const A = await signup("a"),
  B = await signup("b");
const lookup = await admin.rpc("login_email", { login_username: A.username });
assert.ifError(lookup.error);
assert.equal(lookup.data, A.email);
const byUsername = client();
assert.ifError(
  (await byUsername.auth.signInWithPassword({ email: lookup.data, password }))
    .error,
);
assert.ok(
  (await B.s.rpc("login_email", { login_username: A.username })).error,
  "No public username-to-email enumeration",
);
const c = await insert(A.s, "clients", { user_id: A.id, name: "QA client" });
const p = await insert(A.s, "projects", {
  user_id: A.id,
  client_id: c.id,
  name: "QA project",
  video_title: "QA video",
});
const versions = [];
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);
for (let i = 1; i <= 3; i++) {
  const path = `${A.id}/${p.id}/qa-${i}.png`;
  assert.ifError(
    (
      await A.s.storage
        .from("thumbnails")
        .upload(path, png, { contentType: "image/png" })
    ).error,
  );
  versions.push(
    await insert(A.s, "thumbnail_versions", {
      user_id: A.id,
      project_id: p.id,
      image_path: path,
    }),
  );
}
assert.deepEqual(
  versions.map((v) => v.version_number),
  [1, 2, 3],
);
const rev = await insert(A.s, "revisions", {
  user_id: A.id,
  project_id: p.id,
  version_id: versions[1].id,
  feedback: "Make the text larger.",
});
assert.equal(rev.revision_number, 1);
assert.ifError(
  (await A.s.rpc("select_final", { target_id: versions[0].id })).error,
);
assert.ifError(
  (await A.s.rpc("select_final", { target_id: versions[2].id })).error,
);
assert.equal(
  (
    await A.s
      .from("thumbnail_versions")
      .select("*")
      .eq("project_id", p.id)
      .eq("status", "Final")
  ).data.length,
  1,
);
const pay = await insert(A.s, "payments", {
  user_id: A.id,
  client_id: c.id,
  project_id: p.id,
  amount: 200,
  currency: "USD",
});
assert.ifError(
  (
    await A.s
      .from("payments")
      .update({
        status: "Paid",
        paid_date: new Date().toISOString().slice(0, 10),
      })
      .eq("id", pay.id)
  ).error,
);
for (const table of [
  "clients",
  "projects",
  "thumbnail_versions",
  "revisions",
  "payments",
  "profiles",
  "user_settings",
]) {
  const result = await B.s.from(table).select("*").eq("user_id", A.id);
  assert.ifError(result.error);
  assert.equal(result.data.length, 0, `${table} isolation`);
}
assert.equal(
  (
    await B.s
      .from("clients")
      .update({ name: "Intruder" })
      .eq("id", c.id)
      .select()
  ).data.length,
  0,
);
assert.ok(
  (await B.s.from("clients").insert({ user_id: A.id, name: "Spoof" })).error,
);
assert.ok(
  (
    await B.s
      .from("projects")
      .insert({
        user_id: B.id,
        client_id: c.id,
        name: "Cross user",
        video_title: "Blocked",
      })
  ).error,
);
assert.ok((await B.s.rpc("select_final", { target_id: versions[0].id })).error);
assert.ok(
  (
    await B.s.storage
      .from("thumbnails")
      .createSignedUrl(versions[0].image_path, 60)
  ).error,
);
assert.ok(
  (
    await B.s.storage
      .from("thumbnails")
      .upload(`${A.id}/${p.id}/attack.png`, png, { contentType: "image/png" })
  ).error,
);
const resumed = client();
assert.ifError(
  (await resumed.auth.signInWithPassword({ email: A.email, password })).error,
);
assert.equal(
  (await resumed.from("payments").select("status").eq("id", pay.id).single())
    .data.status,
  "Paid",
);
await A.s.auth.signOut();
await B.s.auth.signOut();
await byUsername.auth.signOut();
await resumed.auth.signOut();
console.log(
  "PASS: real signup, email and username credentials, persisted records across fresh sessions, three stored images, revision, final selection, paid payment, and two-user RLS/storage isolation.",
);
console.log(
  "Test users and records intentionally retained in this disposable project. Email delivery and reset-link browser flow still need manual verification.",
);
