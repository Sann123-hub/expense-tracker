# Task Submission — Authenticated Expense & Budget Tracker (Full-Stack)

Paste the section below into **"Written response & implementation summary"**.

- **Live project / deployment URL:** https://expense-tracker-web-five-eta.vercel.app
- **API (health check):** https://expense-tracker-api-gray-psi.vercel.app/api/health
- **GitHub repo or PR link:** https://github.com/Sann123-hub/expense-tracker

---

## Written response & implementation summary

I built a full-stack expense and budget tracker on the MERN stack: an Express 4 + Mongoose 8
REST API with JWT authentication and bcrypt password hashing, and a React 18 + Vite 5
dashboard. Data is stored in MongoDB Atlas.

**Approach.** I started from the data model, because the security requirements all live
there: every `Transaction` and `Budget` document carries the owning `user` ObjectId, and the
ownership filter is part of every query rather than a post-fetch check (`findOneAndUpdate`
matches on `{ _id, user: req.userId }`, so a request for someone else's record returns 404,
not a leak). Passwords are hashed with bcrypt, and the API issues short-lived JWTs that the
client sends as a `Bearer` token.

Beyond the required CRUD, the app is called a *budget* tracker, so I implemented budgets
properly: per-category monthly limits with live `spent`, `remaining` and `pct` computed by
aggregation, rendered as progress bars that turn red on overspend. I also added a
dependency-free SVG donut for the spending breakdown, a 6-month income/expense trend chart,
and CSV export.

**Engineering decisions.** I avoided a chart library — the two visualisations are a few dozen
lines of SVG/CSS, which keeps the bundle at ~158 kB and leaves no version churn. I added a
`dev:memory` script that boots a disposable in-memory MongoDB, so a reviewer can run the
whole stack with zero database setup. Month filtering is done in UTC on both ends so a
record can't drift into a neighbouring month.

**Challenges resolved.**
- *Async errors crashing the API.* Express 4 does not catch rejections from async handlers, so
  a malformed `:id` could take down the process. Every route is now wrapped in an
  `asyncHandler`, and a single error handler maps `CastError`, validation failures and
  duplicate keys to 4xx instead of leaking a 500.
- *Unvalidated input.* Transactions and budgets now validate type, amount, category and date
  server-side, returning readable messages, and transaction ids are checked before querying.
- *Session handling.* The client originally called `localStorage.clear()` on a 401, wiping
  unrelated data; it now clears only its own keys, and the app verifies a stored token via
  `GET /api/auth/me` before rendering the dashboard.
- *A date bug.* `toISOString()` was returning yesterday's date for users east of UTC before
  05:30, so the "today" default is now computed from local calendar fields.
- *SRV lookups failing.* `npm run dev` died with `querySrv ECONNREFUSED` although the OS
  resolver worked fine — Node's bundled c-ares resolver was being refused by the machine's DNS
  server. The server now detects that failure at startup and retries the SRV lookup against
  explicit resolvers (`DNS_SERVERS`, default `8.8.8.8,1.1.1.1`), so a `mongodb+srv://` URI
  connects without touching system DNS settings.
- *Mobile layout.* The 6-month chart overflowed at 390 px; I reproduced it, fixed the column
  sizing, and re-measured until `scrollWidth === clientWidth`.

**How to test.**
1. `cd backend && npm install && npm run dev:memory` — API on `http://localhost:5000`
   (no database needed; use `npm run dev` with `MONGO_URI` for persistence).
2. `cd frontend && npm install && npm run dev` — open `http://localhost:5173`.
3. Sign up, add an income and a few expenses, then set a budget for a category you have
   already spent on — the bar should show the percentage and go red when over.
4. Test isolation: register a second account in a private window and confirm it sees an empty
   dashboard. Requests with no token or a tampered token return 401.

**Deployment.** Both tiers run on Vercel. The API is the Express app served as a single
serverless function with `MONGO_URI`/`JWT_SECRET` in project env vars, and the SPA is a
static Vite build with `VITE_API_URL` pointing at it. CORS is a strict allow-list: the
deployed frontend origin is accepted and any other origin gets 403, which I confirmed against
the live URLs. One deployment-specific bug had to be fixed: the server originally connected
to MongoDB at boot and called `process.exit(1)` on failure, which kills a serverless function
and left `/api/health` returning 503 — it now connects lazily per request with a cached
promise and retries on the next request instead of exiting.

**Known limitations.** There is no automated test suite yet — verification so far is through
the API and browser flows. `npm run dev:memory` remains available for reviewers without
MongoDB access, but it stores data in memory, so it resets on restart.
