import { chromium } from "playwright";
const APP = "http://localhost:5177", API = "http://localhost:5055";
const results = []; const rec = (n, ok, d="") => { results.push(ok); console.log(ok ? "PASS" : "FAIL", n, d); };
const t = Date.now();
const A = { name: "Alice E2E", email: `alice.${t}@example.in`, pw: "Str0ngPass!" };
const B = { name: "Bob E2E", email: `bob.${t}@example.co.uk`, pw: "Str0ngPass!" };
const ADMIN = { email: "admin.e2e@example.com", pw: "E2eAdminPass#2026" };

const b = await chromium.launch();
const ctxFor = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 900 } }); return [c, await c.newPage()]; };
const login = async (p, e, pw) => { await p.goto(APP, { waitUntil: "networkidle" }); await p.fill("#login-email", e); await p.fill("#login-password", pw);
  await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForSelector("#login-email", { state: "detached" }); };

// --- Regression: forged token must sign the user out
{ const [c, p] = await ctxFor(); await p.goto(APP);
  await p.evaluate(() => { localStorage.setItem("token","garbage"); localStorage.setItem("user", JSON.stringify({id:"1",name:"X",email:"x@y.co",role:"candidate",currentStatus:"Applied"})); });
  await p.reload({ waitUntil: "networkidle" }); await p.waitForSelector("#login-email", { timeout: 5000 }).catch(()=>{});
  rec("forged token signs user out", (await p.locator("#login-email").count()) === 1);
  rec("storage cleared after forced logout", (await p.evaluate(()=>localStorage.getItem("token"))) === null); await c.close(); }

// --- Register candidates (A via UI, B via UI)
const [ctxA, pA] = await ctxFor(); const [ctxB, pB] = await ctxFor();
for (const [p, u] of [[pA, A], [pB, B]]) {
  await p.goto(APP, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Create a new account" }).click();
  await p.fill("#register-name", u.name); await p.fill("#login-email", u.email); await p.fill("#register-job-role", "Engineer"); await p.fill("#login-password", u.pw);
  await p.getByRole("button", { name: "Sign up" }).click(); await p.waitForSelector("#login-email", { state: "detached" });
}
rec("candidate A registered, sees Applied", /Applied/.test(await pA.textContent("body")));

// duplicate registration in UI
{ const [c, p] = await ctxFor(); await p.goto(APP, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Create a new account" }).click();
  await p.fill("#register-name","Dup"); await p.fill("#login-email", A.email.toUpperCase()); await p.fill("#register-job-role","x"); await p.fill("#login-password",A.pw);
  await p.getByRole("button",{name:"Sign up"}).click(); await p.waitForSelector(".login-error");
  rec("duplicate registration shows error, stays on form", (await p.textContent(".login-error")).includes("already registered") && (await p.locator("#login-email").count())===1); await c.close(); }

// --- Candidate cannot reach admin API
{ const tok = await pA.evaluate(() => localStorage.getItem("token"));
  const r = await fetch(API + "/api/candidates", { headers: { Authorization: "Bearer " + tok } });
  rec("candidate gets 403 on admin API", r.status === 403); }

// --- Admin
const [ctxAdm, pAdm] = await ctxFor(); await login(pAdm, ADMIN.email, ADMIN.pw);
await pAdm.waitForSelector(`text=${A.email}`);
rec("admin sees both candidates", (await pAdm.locator(`text=${B.email}`).count()) > 0);
const card = (email) => pAdm.locator(".candidate-card, article, section", { has: pAdm.locator(`p[title="${email}"]`) }).last();

const toCands = async () => { await pAdm.locator("button.nav-item", { hasText: "Candidates" }).click(); await pAdm.waitForSelector('input[type="search"]'); };
await toCands();
await pAdm.fill('input[type="search"]', `alice.${t}`); await pAdm.waitForTimeout(800);
rec("search filters to Alice only", (await pAdm.locator(`p[title="${A.email}"]`).count())===1 && (await pAdm.locator(`p[title="${B.email}"]`).count())===0);
await pAdm.fill('input[type="search"]', ""); await pAdm.waitForTimeout(800);

// realtime: A and B both on candidate dashboards; admin updates A
const aId = card(A.email);
await aId.locator("select").selectOption("Interview Scheduled");
await aId.locator('input[type="text"]').fill("Panel on Friday 10am");
await aId.getByRole("button", { name: /Save update/ }).click();
await pAdm.waitForSelector(".success-message");
rec("admin status update succeeds", true, await pAdm.locator(".success-message").first().textContent());
await pA.waitForFunction(()=>document.querySelector(".summary-status-text")?.textContent.trim()==="Interview Scheduled",null,{timeout:10000}).then(()=>rec("candidate A receives update live (no refresh)", true)).catch(()=>rec("candidate A receives update live (no refresh)", false));
await pA.waitForSelector("text=Panel on Friday 10am", { timeout: 5000 }).then(()=>rec("remarks visible in A history", true)).catch(()=>rec("remarks visible in A history", false));
await pA.waitForTimeout(1500);
rec("candidate B did NOT receive A's update", (await pB.locator(".summary-status-text").first().textContent()).trim()==="Applied" && (await pB.locator(".candidate-remarks").count())===0);
await pA.screenshot({ path: "shots/local-candidate-live-update.png" });

// persistence
await pA.reload({ waitUntil: "networkidle" }); await pA.waitForFunction(()=>document.querySelector(".summary-status-text")?.textContent.trim()==="Interview Scheduled");
rec("A status persists after refresh", true);
rec("A history after refresh has remarks", (await pA.locator(".candidate-remarks",{hasText:"Panel on Friday 10am"}).count())===1);
await pAdm.reload({ waitUntil: "networkidle" }); await toCands(); await pAdm.waitForSelector(`text=${A.email}`);
rec("admin view shows persisted status", (await card(A.email).textContent()).includes("Interview Scheduled"));

// status filter
await pAdm.locator('select[aria-label="Filter candidates by status"]').selectOption("Interview Scheduled"); await pAdm.waitForTimeout(800);
rec("status filter works", (await pAdm.locator(`p[title="${A.email}"]`).count())===1 && (await pAdm.locator(`p[title="${B.email}"]`).count())===0);
await pAdm.locator('select[aria-label="Filter candidates by status"]').selectOption(""); await pAdm.waitForTimeout(800);

// history modal
await card(A.email).getByRole("button", { name: /History/ }).click();
await pAdm.waitForSelector('[role="dialog"] .timeline-item');
const dlg = await pAdm.locator('[role="dialog"]').textContent();
rec("history modal shows change + remarks", dlg.includes("Interview Scheduled") && dlg.includes("Panel on Friday 10am"));
await pAdm.screenshot({ path: "shots/local-admin-history-modal.png" });
await pAdm.keyboard.press("Escape"); await pAdm.waitForTimeout(300);
rec("Escape closes modal", (await pAdm.locator('[role="dialog"]').count())===0);

// duplicate status update: second admin tab with stale state
{ const tokAdm = await pAdm.evaluate(()=>localStorage.getItem("token"));
  const id = await (await fetch(API+"/api/candidates?search="+encodeURIComponent(A.email),{headers:{Authorization:"Bearer "+tokAdm}})).json().then(d=>d.candidates[0]._id);
  const r = await fetch(`${API}/api/candidates/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tokAdm},body:JSON.stringify({status:"Interview Scheduled"})});
  rec("duplicate status update -> 409", r.status===409);
  const bad = await fetch(`${API}/api/candidates/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tokAdm},body:JSON.stringify({status:"Hacked"})});
  rec("invalid status -> 400", bad.status===400);
  const noauth = await fetch(`${API}/api/candidates/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:"{}"});
  rec("unauthenticated status change -> 401", noauth.status===401);
  const tokA = await pA.evaluate(()=>localStorage.getItem("token"));
  const asCand = await fetch(`${API}/api/candidates/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tokA},body:JSON.stringify({status:"Selected"})});
  rec("candidate cannot change status -> 403", asCand.status===403);
  const regAdmin = await fetch(API+"/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"Evil",email:`evil.${t}@example.com`,password:"Str0ngPass!",jobRole:"x",role:"admin"})}).then(r=>r.json());
  rec("public registration cannot create admin", regAdmin.user?.role==="candidate");
  rec("no passwordHash in any response", !JSON.stringify(regAdmin).includes("passwordHash") && !(JSON.stringify(await (await fetch(API+"/api/candidates",{headers:{Authorization:"Bearer "+tokAdm}})).json()).includes("passwordHash")));
}

// socket reconnection: offline/online
await ctxA.setOffline(true); await pA.waitForTimeout(1500); await ctxA.setOffline(false);
await pAdm.locator("select[aria-label]").first().waitFor();
const cardA = card(A.email); await cardA.locator("select").selectOption("Selected"); await cardA.getByRole("button",{name:/Save update/}).click();
await pAdm.waitForSelector(".success-message");
await pA.waitForFunction(()=>document.querySelector(".summary-status-text")?.textContent.trim()==="Selected",null,{timeout:20000}).then(()=>rec("A receives update after reconnect", true)).catch(()=>rec("A receives update after reconnect", false));

// keyboard: tab order reaches submit on login
{ const [c, p] = await ctxFor(); await p.goto(APP, { waitUntil: "networkidle" });
  await p.focus("#login-email"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
  const focused = await p.evaluate(()=>document.activeElement?.className||document.activeElement?.tagName);
  rec("keyboard Tab reaches submit button", /login-submit/.test(focused), focused); await c.close(); }

// admin responsive
for (const w of [1440, 768, 390, 320]) { await pAdm.setViewportSize({ width: w, height: 900 }); await pAdm.waitForTimeout(300);
  const ov = await pAdm.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  rec(`admin dashboard no overflow @${w}`, ov<=0, `overflow=${ov}`); await pAdm.screenshot({ path: `shots/local-admin-${w}.png` }); }

console.log(`TOTAL ${results.length} PASS ${results.filter(Boolean).length} FAIL ${results.filter(r=>!r).length}`);
await b.close();
