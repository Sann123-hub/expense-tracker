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

1. **Database** — create a free MongoDB Atlas cluster, allow network access (`0.0.0.0/0`),
   copy the connection string and create a database user.
2. **Backend (Render)** — either apply the included `render.yaml` blueprint or create a Web
   Service with root dir `backend`, build `npm ci`, start `npm start`, health check `/api/health`.
   Env vars: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL=https://<your-frontend-domain>`
   (no trailing slash; several origins can be comma-separated).
3. **Frontend (Vercel)** — root dir `frontend`, build `npm run build`, output `dist`
   (`frontend/vercel.json` already encodes this). Env var:
   `VITE_API_URL=https://<your-backend>.onrender.com/api`.
   On Netlify use build `npm run build`, publish `frontend/dist`, same env var.
4. Redeploy the backend after the frontend URL is known so CORS allows it.
