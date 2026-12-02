# Validation, Security Changes and Testing

## Why `candidate@gmail` was accepted (root cause)

Every layer was too permissive:

| Layer | Before | Now |
|---|---|---|
| Frontend (`Login.jsx`) | Only `<input type="email">`. Browsers accept `a@gmail` as valid (RFC allows dotless hosts). | `noValidate` form, own check via `client/src/validation/email.js` on blur and submit, inline `role="alert"` error, `aria-invalid`. |
| Backend (`authController.register`) | Only `!email` (truthiness) + password length. | `validate(validateRegistration)` middleware (`server/validation/`) runs before the controller. Returns **422** `{ message, errors: { email } }`. |
| Database (`models/Candidate.js`) | `unique`, `lowercase`, `trim`; no format check. | Mongoose `validate` using the same `isValidEmail`; unique index remains the final guard against concurrent duplicates. |

Frontend validation is a usability aid only: curl/Postman skip it. The backend is authoritative; the DB protects integrity.

## Email policy (`server/validation/email.js`)
Uses the maintained `validator` library with `require_tld`, no IP domains, no display names, no UTF-8 local parts, no whitespace, max 254 chars. Any TLD is allowed (`.in`, `.co.uk`, `.org`...). Emails are trimmed and lowercased once, in the validator, for both storage and lookup.

## Other hardening in this change
- Inputs must be strings (blocks NoSQL operator injection like `{"$gt": ""}`); name/role/password length limits (password 8-72, bcrypt limit).
- `app.js` split from `server.js` (testable); `helmet`, 10kb JSON body limit, rate limit on `/api/auth/login|register` (50 / 15 min, `AUTH_RATE_LIMIT` to override), JSON 404 and central error handler (no stack traces in production).

## Running tests
```bash
cd server && npm test   # needs `mongod` on PATH (spawns a throwaway instance) or TEST_MONGO_URI
cd client && npm test && npm run lint && npm run build
```
Server tests cover: the full email table, direct-API rejection (422, no DB record, no token), non-.com domains, duplicates (case-insensitive), 8 concurrent duplicate registrations -> exactly one account, DB-level rejection, injection payloads, mass-assignment of `role`, login, 401/403 on protected routes.

## Not implemented (honest limitations)
- **Email ownership verification** (token/OTP emails, verified state) and **password reset**: no email provider is configured in this project, so they were not built. Syntax validation does not prove the mailbox exists.
- No browser end-to-end tests (Playwright/Cypress); the form was not verified in a real browser in this pass, only via unit tests, lint and build.
- Existing `getAllCandidates`/status routes were reviewed but not changed; the status-update transaction requires a MongoDB replica set (Atlas has one; a plain local `mongod` does not), so it is not covered by the automated tests.
- Pre-existing accounts with malformed emails (if any) are untouched; they would fail validation on the next `save()`.
