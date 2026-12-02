import { chromium } from "playwright";
const URL = "https://candidate-sync.vercel.app";
const stamp = Date.now();
const email = `qa.e2e+${stamp}@example.in`;
const results = [];
const rec = (n, ok, d = "") => { results.push({ n, ok }); console.log(ok ? "PASS" : "FAIL", n, d); };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errs = [], failed = [];
page.on("console", m => m.type() === "error" && errs.push(m.text()));
page.on("pageerror", e => errs.push(String(e)));
page.on("requestfailed", r => failed.push(r.url()));
const apiCalls = [];
page.on("request", r => r.url().includes("onrender") && apiCalls.push(r.method() + " " + r.url()));

await page.goto(URL, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Create a new account" }).click();

// invalid emails
for (const bad of ["candidate@gmail", "candidate@example", "candidate", "candidate@@gmail.com", "candidate@gmail..com"]) {
  await page.fill("#register-name", "QA Tester");
  await page.fill("#login-email", bad);
  await page.fill("#register-job-role", "QA");
  await page.fill("#login-password", "Str0ngPass!");
  const before = apiCalls.length;
  await page.getByRole("button", { name: "Sign up" }).click();
  const msg = await page.locator("#login-email-error").textContent().catch(() => null);
  rec(`UI rejects ${bad}`, msg?.includes("valid email") && apiCalls.length === before && page.url().startsWith(URL) && await page.locator("#login-email").getAttribute("aria-invalid") === "true");
}
rec("other fields preserved after failure", (await page.inputValue("#register-name")) === "QA Tester" && (await page.inputValue("#register-job-role")) === "QA");
await page.screenshot({ path: "shots/prod-invalid-email.png" });

// correction clears error
await page.fill("#login-email", "x@y.co");
rec("error clears on edit", (await page.locator("#login-email-error").count()) === 0);

// short password
await page.fill("#login-email", email);
await page.fill("#login-password", "short");
await page.getByRole("button", { name: "Sign up" }).click();
rec("short password rejected", (await page.locator(".login-error").textContent().catch(()=>"")).includes("8 characters"));

// register valid
await page.fill("#login-password", "Str0ngPass!");
await page.getByRole("button", { name: "Sign up" }).click();
await page.waitForSelector("#login-email", { state: "detached", timeout: 60000 }).catch(() => {});
const body = await page.textContent("body");
rec("registration lands in candidate portal with status Applied", body.includes("Applied") && !(await page.locator("#login-email").count()));
await page.screenshot({ path: "shots/prod-candidate-portal.png" });
const tok = await page.evaluate(() => localStorage.getItem("token"));
rec("token stored", !!tok);

// refresh keeps session
await page.reload({ waitUntil: "networkidle" });
rec("session restored after refresh", !(await page.locator("#login-email").count()));

// logout
const logout = page.getByRole("button", { name: /log ?out|sign ?out/i });
await logout.first().click();
await page.waitForSelector("#login-email");
rec("logout returns to login", true);
rec("token cleared", (await page.evaluate(() => localStorage.getItem("token"))) === null);

// wrong password
await page.fill("#login-email", email);
await page.fill("#login-password", "WrongPass123");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForSelector(".login-error");
rec("wrong password shows error", (await page.textContent(".login-error")).includes("Invalid email or password"));

// right login (uppercase email normalization)
await page.fill("#login-email", email.toUpperCase());
await page.fill("#login-password", "Str0ngPass!");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForSelector("#login-email", { state: "detached", timeout: 60000 });
rec("login with uppercase email works", true);

// invalid/forged token
await page.evaluate(() => localStorage.setItem("token", "garbage"));
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const state = { login: await page.locator("#login-email").count(), body: (await page.textContent("body")).slice(0, 200) };
console.log("forged-token state:", JSON.stringify(state));

// direct navigation
const r = await page.goto(URL + "/some/deep/route", { waitUntil: "networkidle" });
rec("deep link does not 404", r.status() === 200, String(r.status()));

// responsive on login page
await ctx.clearCookies(); await page.evaluate(() => localStorage.clear());
for (const w of [1440, 1280, 768, 390, 320]) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto(URL, { waitUntil: "networkidle" });
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  rec(`no horizontal overflow @${w}`, ov <= 0, `overflow=${ov}`);
  await page.screenshot({ path: `shots/prod-login-${w}.png` });
}
console.log("console errors:", JSON.stringify(errs));
console.log("failed requests:", JSON.stringify(failed));
console.log("test account:", email);
console.log(`TOTAL ${results.length} PASS ${results.filter(r=>r.ok).length} FAIL ${results.filter(r=>!r.ok).length}`);
await b.close();
