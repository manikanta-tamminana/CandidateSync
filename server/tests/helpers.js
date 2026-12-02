const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const mongoose = require("mongoose");

const freePort = () =>
  new Promise((resolve) => {
    const s = net.createServer().listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

/** Starts a throwaway local mongod (or uses TEST_MONGO_URI) and connects mongoose. */
async function startDb() {
  process.env.JWT_SECRET = "test-secret";
  process.env.NODE_ENV = "test";
  process.env.AUTH_RATE_LIMIT = "10000";

  let proc, dir;
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-mongo-"));
    const port = await freePort();
    proc = spawn("mongod", ["--dbpath", dir, "--port", String(port), "--bind_ip", "127.0.0.1"], {
      stdio: "ignore",
    });
    uri = `mongodb://127.0.0.1:${port}/candidatesync_test`;
  }

  for (let i = 0; ; i++) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 1000 });
      break;
    } catch (e) {
      if (i > 30) throw e;
    }
  }
  const Candidate = require("../models/Candidate");
  await Candidate.init(); // make sure the unique index exists before tests

  return {
    Candidate,
    async stop() {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
      if (proc) proc.kill();
      if (dir) fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

module.exports = { startDb };
