const test = require("node:test");
const assert = require("node:assert/strict");
const { isValidEmail } = require("../validation/email");

const accept = [
  "candidate@gmail.com",
  "candidate@example.org",
  "candidate@example.in",
  "candidate@example.co.uk",
  "candidate+test@gmail.com",
];
const reject = [
  "candidate@gmail",
  "candidate@example",
  "candidate",
  "candidate@",
  "@gmail.com",
  "candidate@@gmail.com",
  "candidate@gmail..com",
  "candidate@gmail.",
  "candidate@.com",
  "candi date@gmail.com",
  "",
  "   ",
  "a@b.c1",
  "a@[127.0.0.1]",
  "Name <a@b.com>",
  `${"a".repeat(250)}@b.com`,
  null,
  undefined,
  { $gt: "" },
  ["a@b.com"],
];

for (const e of accept) test(`accepts ${e}`, () => assert.equal(isValidEmail(e), true));
for (const e of reject)
  test(`rejects ${JSON.stringify(e)}`, () => assert.equal(isValidEmail(e), false));
