const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const { startDb } = require("./helpers");

let db, app;
const valid = {
  name: "Asha Rao",
  email: "asha@example.in",
  password: "Str0ngPass!",
  jobRole: "Developer",
};

test.before(async () => {
  db = await startDb();
  app = require("../app")();
});
test.after(() => db.stop());
test.beforeEach(() => db.Candidate.deleteMany({}));

const register = (body) => request(app).post("/api/auth/register").send(body);

test("valid registration creates account, hashes password, issues token", async () => {
  const res = await register(valid);
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  const doc = await db.Candidate.findOne({ email: valid.email }).select("+passwordHash");
  assert.ok(doc);
  assert.notEqual(doc.passwordHash, valid.password);
  assert.equal(doc.role, "candidate");
});

test("non-.com domains are accepted", async () => {
  for (const email of ["a@example.co.uk", "b@example.org", "c+x@example.in"]) {
    assert.equal((await register({ ...valid, email })).status, 201);
  }
});

for (const email of ["asha@gmail", "asha@example", "asha", "asha@", "@gmail.com",
  "asha@@gmail.com", "asha@gmail..com", "asha@gmail.", "asha@.com", "as ha@gmail.com", "", "   "]) {
  test(`REGRESSION rejects ${JSON.stringify(email)}: 422, no record, no token`, async () => {
    const res = await register({ ...valid, email });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.email);
    assert.equal(res.body.token, undefined);
    assert.equal(await db.Candidate.countDocuments(), 0);
  });
}

test("rejects non-string / injection payloads", async () => {
  for (const email of [{ $gt: "" }, ["a@b.com"], 123, null]) {
    const res = await register({ ...valid, email });
    assert.equal(res.status, 422);
  }
  assert.equal(await db.Candidate.countDocuments(), 0);
});

test("rejects empty/whitespace fields, short & mismatched-shape passwords", async () => {
  for (const patch of [{ name: "   " }, { jobRole: "" }, { password: "short" },
    { password: "        " }, { password: "x".repeat(73) }, { name: "n".repeat(101) }]) {
    const res = await register({ ...valid, ...patch });
    assert.equal(res.status, 422, JSON.stringify(patch));
  }
  assert.equal((await register({})).status, 422);
  assert.equal(await db.Candidate.countDocuments(), 0);
});

test("cannot self-assign admin role (mass assignment)", async () => {
  const res = await register({ ...valid, role: "admin" });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, "candidate");
});

test("duplicate email (case-insensitive) returns 409", async () => {
  assert.equal((await register(valid)).status, 201);
  assert.equal((await register({ ...valid, email: "ASHA@Example.in" })).status, 409);
  assert.equal(await db.Candidate.countDocuments(), 1);
});

test("concurrent duplicate registrations create exactly one account", async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => register(valid)));
  const statuses = results.map((r) => r.status).sort();
  assert.equal(statuses.filter((s) => s === 201).length, 1);
  assert.ok(statuses.every((s) => s === 201 || s === 409));
  assert.equal(await db.Candidate.countDocuments(), 1);
});

test("database layer rejects invalid email even if the API is bypassed", async () => {
  await assert.rejects(
    db.Candidate.create({ name: "x", email: "bad@gmail", passwordHash: "h", jobRole: "r" }),
    /valid email/,
  );
});

test("malformed JSON returns 400, not a stack trace", async () => {
  const res = await request(app).post("/api/auth/register")
    .set("Content-Type", "application/json").send("{bad");
  assert.equal(res.status, 400);
  assert.equal(res.body.stack, undefined);
});

test("login: existing user can authenticate; bad input rejected", async () => {
  await register(valid);
  const ok = await request(app).post("/api/auth/login")
    .send({ email: " ASHA@example.in ", password: valid.password });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  assert.equal((await request(app).post("/api/auth/login")
    .send({ email: valid.email, password: "wrong" })).status, 401);
  assert.equal((await request(app).post("/api/auth/login")
    .send({ email: "asha@gmail", password: "x" })).status, 422);
  assert.equal((await request(app).post("/api/auth/login")
    .send({ email: { $gt: "" }, password: { $gt: "" } })).status, 422);
});

test("protected routes: 401 without token, 403 for candidate on admin routes, admin allowed", async () => {
  const reg = await register(valid);
  const auth = { Authorization: `Bearer ${reg.body.token}` };

  assert.equal((await request(app).get("/api/auth/me")).status, 401);
  assert.equal((await request(app).get("/api/candidates")).status, 401);
  assert.equal((await request(app).get("/api/auth/me").set(auth)).status, 200);
  assert.equal((await request(app).get("/api/candidates").set(auth)).status, 403);
  assert.equal((await request(app).get("/api/candidates")
    .set({ Authorization: "Bearer garbage" })).status, 401);

  await db.Candidate.create({
    name: "Admin", email: "admin@example.com", role: "admin",
    passwordHash: await bcrypt.hash("AdminPass12345", 4),
  });
  const login = await request(app).post("/api/auth/login")
    .send({ email: "admin@example.com", password: "AdminPass12345" });
  const list = await request(app).get("/api/candidates")
    .set({ Authorization: `Bearer ${login.body.token}` });
  assert.equal(list.status, 200);
  assert.equal(list.body.totalCandidates, 1);
  assert.equal(list.body.candidates[0].passwordHash, undefined);
});
