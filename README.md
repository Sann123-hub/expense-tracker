# Authenticated Expense & Budget Tracker (MERN)

Express + MongoDB (Mongoose) API with JWT auth + bcrypt, and a React (Vite) dashboard.

**Features:** register/login, income & expense CRUD, monthly filters, per-category
budgets with progress bars, spending donut, 6-month income/expense trend, CSV export.
Every query is scoped to the logged-in user.

## Local setup

```bash
# Backend — no database account needed
cd backend
npm install
npm run dev:memory        # in-memory MongoDB + API on http://localhost:5000

# Frontend (second terminal)
cd frontend
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```

`npm run dev:memory` starts a disposable in-memory MongoDB, so you can run the app
without Atlas. **Data disappears when that process stops.**

To keep data, use a real database:

```bash
cd backend
cp .env.example .env      # fill MONGO_URI (Atlas or mongodb://127.0.0.1:27017/expense-tracker)
npm run dev
```

`JWT_SECRET` is required in both cases — generate one with
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### Troubleshooting

- `querySrv ECONNREFUSED` — Node's bundled resolver (c-ares) can't reach your configured DNS
  server (VPN or firewall), even when the OS resolver works. The API detects this on startup
  and retries the SRV lookup through `8.8.8.8`/`1.1.1.1`; set `DNS_SERVERS` in `.env` to use
  different resolvers, or to `off` to disable the fallback.
- `bad auth : authentication failed` — the Atlas user/password in `MONGO_URI` is wrong or
  the database user was deleted; reset it in Atlas → Database Access.
- `Cannot reach the API` in the browser — the backend isn't running, or `VITE_API_URL` in
  `frontend/.env` points at the wrong host/port.

## API

| Method | Route | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/register | - | name, email, password |
| POST | /api/auth/login | - | returns `{ token, user }` |
| GET | /api/auth/me | JWT | validates a stored token |
| GET | /api/transactions | JWT | filters: `?month=YYYY-MM&category=&type=&limit=` |
| GET | /api/transactions/summary | JWT | income, expense, balance, expenseByCategory (same filters) |
| GET | /api/transactions/trend | JWT | `?months=6` → `[{ month, income, expense }]` |
| GET | /api/transactions/categories | JWT | user's distinct categories |
| POST | /api/transactions | JWT | type, amount, category, description, date |
| PUT / DELETE | /api/transactions/:id | JWT | only the owner's records |
| GET | /api/budgets | JWT | `?month=YYYY-MM` → limits with `spent`, `remaining`, `pct` |
| PUT | /api/budgets | JWT | upsert `{ month, category, limit }` |
| DELETE | /api/budgets/:id | JWT | only the owner's budget |
| GET | /api/health | - | 200 when the DB connection is up |

Every transaction and budget query is scoped by the logged-in user's id, so users can only
read, edit or delete their own records.

## Deployment

Live: **app** <https://expense-tracker-web-five-eta.vercel.app> ·
**API** <https://expense-tracker-api-gray-psi.vercel.app/api/health>.

1. **Database** — create a free MongoDB Atlas cluster, allow network access (`0.0.0.0/0`),
   copy the connection string and create a database user.
2. **Backend (Vercel)** — deploy the `backend` directory as its own Vercel project. Vercel
   detects the Express app exported from `server.js` and serves it as a single function.
   Env vars: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL=https://<your-frontend-domain>`
   (no trailing slash; several origins can be comma-separated), optional `DNS_SERVERS`.
   When `process.env.VERCEL` is set the server skips `app.listen` and connects per request,
   because a serverless instance is frozen between invocations and must not exit on a
   transient database error.
3. **Frontend (Vercel)** — deploy the `frontend` directory as a separate project. Build
   `npm run build`, output `dist` (`frontend/vercel.json` already encodes this), and set
   `VITE_API_URL=https://<your-api-host>/api` **at build time** — Vite inlines it into the bundle.
4. Redeploy the backend after the frontend URL is known so CORS allows it.
5. **Render alternative** — the included `render.yaml` blueprint (root dir `backend`, health
   check `/api/health`) takes the same env vars if you prefer a long-running server there.
