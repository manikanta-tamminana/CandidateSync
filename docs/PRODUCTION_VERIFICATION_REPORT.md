# Production Verification Report

Date: 2026-12-02. Original commit under test: `7b0be65`. Final commit: see `git log` (fixes `704b75b`, e2e suite `790e185`, plus this report).

**Overall: READY WITH CAVEATS.** The email-validation fix is live and verified in production. Items marked BLOCKED / NOT VERIFIED below could not be verified from this environment.

## 1. Deployments

| Target | Status | Evidence |
|---|---|---|
| Vercel frontend | PASS | GitHub commit status "Vercel = success" for `7b0be65` and `790e185`. Served bundle changed (`index-Bqy5Usj9.js` -> `index-n9P3FM3S.js`); `/some/deep/route` went 404 -> 200 after the push. The earlier bundle contained the new validation message and `https://candidate-sync-api.onrender.com`, no `localhost`. |
| Render backend | PASS (inferred) | Healthy (`200`). **Deployed commit SHA NOT directly verified**: no Render CLI/API/dashboard access here. Running the new code is proven behaviourally: helmet headers (CSP, HSTS, nosniff, X-Frame-Options), JSON 404 `{"message":"Route not found"}`, 422 on `a@gmail`, 400 on malformed JSON, 422 on NoSQL-operator payload - none of which existed before `7b0be65`. |
| Render logs / env vars | BLOCKED | No dashboard access. MongoDB connectivity inferred from successful production register, login and `/me/history`. |

## 2. Automated tests (final state)
- Server `npm test`: **50 / 50 pass** (email table, direct-API rejection, concurrency, DB-level validation, injection payloads, mass-assignment, login, 401/403, rate limiting 429, expired / wrong-secret / `alg:none` JWTs).
- Client `npm test` (vitest): **17 / 17 pass**. `npm run lint`: clean. `npm run build`: success.
- Browser E2E (Playwright, `e2e/`): local stack **29 / 29** + pagination **7 / 7**; production smoke 20 / 21 at first run (see bugs; the one failure is fixed and re-verified). Production re-check after the fix: 3 / 3.
- `npm audit`: server production deps **0 vulnerabilities** after non-breaking `npm audit fix`; server dev-only `minimatch` (nodemon) moderate remains. Client: `ws` (via `socket.io-client` -> `engine.io-client`) high-severity advisory is a server-side pong-flood DoS in `ws`; browsers use native WebSocket so it is not exploitable in the shipped bundle. The only fix offered is `--force` (breaking), deliberately not applied.

## 3. Production API checks (read-only or rejected requests)
Verified live: `candidate@gmail` -> 422 `errors.email`; malformed JSON -> 400; `{"email":{"$gt":""}}` login -> 422; `/api/candidates` without token -> 401; CORS: `https://evil.example` -> 403, `https://candidate-sync.vercel.app` allowed; security headers present.
Not individually re-run against production (covered by local automated tests instead): the remaining invalid-email variants, length limits, `.co.uk`/plus-address acceptance, duplicate rejection, admin-endpoint 403, expired tokens, rate limiting. Rate limiting was tested only in isolation, deliberately.

## 4. Browser E2E
**Production (disposable account, UI):** invalid emails (`candidate@gmail`, `@example`, bare, `@@`, `..`) rejected inline with no network request; fields preserved; error clears on edit; short-password message; valid registration -> candidate portal showing `Applied`; session survives refresh; logout clears token; wrong password message; login with uppercase email works; no horizontal overflow at 1440/1280/768/390/320 (login page).
**Local isolated stack (replica-set mongod, seeded admin):** admin login/list/search/status filter/history modal/Escape; status update with remarks; duplicate status -> 409; invalid status -> 400; unauthenticated -> 401; candidate -> 403; public registration cannot create admin; no `passwordHash` in responses; **real-time**: candidate A receives status + remarks without refresh, candidate B (second context) receives nothing; persistence after refresh; update received after offline/online reconnect; admin dashboard has no overflow at 1440/768/390/320; keyboard Tab reaches submit.

## 5. Bugs found and fixed
1. **Forged/expired token left the user in the portal** (API 401s, socket error, no sign-out). Now sign-out on authenticated 401 / socket auth failure. Regression: `e2e` + verified live.
2. **Candidate history list didn't refresh on a real-time event** (only the badge changed). Fixed in `CandidateHistory.jsx`.
3. **Admin UI had no pagination** (API pages at 10; candidates beyond the newest 10 were unreachable except by search). Added Previous/Next.
4. **Deep links returned Vercel 404.** Added `client/vercel.json` rewrite.
Two initial local "failures" were test-harness errors (the page shows every stage name, so text matches were false positives), corrected to assert on `.summary-status-text`.

## 6. Not verified / limitations
- **Production admin workflow and production real-time**: BLOCKED - no admin credentials, and genuine candidate data must not be modified. Verified on the isolated local stack with identical code instead.
- Render deployed SHA and logs: see section 1.
- Accessibility: only labels, `aria-invalid`/`role=alert` and Tab order checked; no focus-indicator audit or axe scan. Tablet/mobile screenshots exist only as local test output, not reviewed pixel-by-pixel; layouts were checked for overflow only.
- Email *ownership* verification and password reset are not implemented (no email provider).
- Cold start was not observed (service was warm).

## 7. Test data left in production (not cleaned up - no authorised deletion mechanism)
Disposable candidate accounts named "QA Tester" (job role "QA"), created by this verification: `qa.dbg+1@example.in`, `qa.e2e+1796185253970@example.in`, and one more `qa.e2e+<timestamp>@example.in` from the first, partly failed smoke run. Remove them via the database/admin tooling. No genuine records were modified.

## 8. Artifacts
`docs/verification/*.png` (local/test screenshots only), `e2e/` (scripts + README), `server/tests/`, `client/src/validation/email.test.js`.
