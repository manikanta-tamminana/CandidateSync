const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const { startDb } = require("./helpers");

let db;
test.before(async () => { db = await startDb(); });
test.after(() => db.stop());

test("auth endpoints are rate limited (429 after the limit)", async () => {
  process.env.AUTH_RATE_LIMIT = "3";
  const app = require("../app")();
  process.env.AUTH_RATE_LIMIT = "10000";
  const codes = [];
  for (let i = 0; i < 5; i++) {
    codes.push((await request(app).post("/api/auth/login").send({ email: "a@example.com", password: "x" })).status);
  }
  assert.deepEqual(codes.slice(0, 3), [401, 401, 401]);
  assert.deepEqual(codes.slice(3), [429, 429]);
});

test("expired, forged and wrong-secret tokens are rejected with 401", async () => {
  const app = require("../app")();
  const id = "64b000000000000000000001";
  const expired = jwt.sign({ id, role: "admin" }, process.env.JWT_SECRET, { expiresIn: -10 });
  const wrongSecret = jwt.sign({ id, role: "admin" }, "other-secret");
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ id, role: "admin" })).toString("base64url")}.`;
  for (const t of [expired, wrongSecret, none, "garbage"]) {
    const res = await request(app).get("/api/candidates").set("Authorization", `Bearer ${t}`);
    assert.equal(res.status, 401);
  }
});
