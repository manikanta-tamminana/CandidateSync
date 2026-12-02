# Browser end-to-end tests (Playwright)

Not part of the app's install; run on demand.

```bash
mkdir -p e2e/shots && cd e2e && npm i && npx playwright install chromium
```

**Local stack (admin, real-time, privacy, pagination)** - needs a MongoDB *replica set* (status updates use a transaction):
1. `mongod --dbpath <tmp> --port 27555 --replSet rs0`, then run `rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27555"}]})`
2. In `server/`: `PORT=5055 MONGO_URI="mongodb://127.0.0.1:27555/cs_e2e?replicaSet=rs0" JWT_SECRET=<any> CLIENT_URL=http://localhost:5177 ADMIN_NAME=E2E ADMIN_EMAIL=admin.e2e@example.com ADMIN_PASSWORD='E2eAdminPass#2026' npm run seed:admin && ... node server.js`
3. In `client/`: `VITE_API_URL=http://localhost:5055 npx vite --port 5177 --strictPort`
4. `node local-stack.e2e.mjs` then `node pagination.e2e.mjs` (the latter expects 23 candidates; seed 12 extras first)

**Production smoke** (`production-smoke.e2e.mjs`) registers ONE disposable `qa.e2e+<timestamp>@example.in` account on the live site. Do not run it casually.
