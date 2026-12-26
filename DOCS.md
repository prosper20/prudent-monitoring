# Technical Documentation

![Prudent Monitoring: transaction monitoring and portfolio intelligence](docs/images/hero.png)

> A TypeScript monorepo delivering three role-scoped portals, verified monitoring
> reports, and automated procurement-risk detection.

## Technology stack

![Technology stack](docs/images/stack.png)

- **Monorepo** via npm workspaces: `apps/api` (backend) and `apps/web` (frontend).
- **Backend:** Node.js + **Express** + **TypeScript** (ESM), **Prisma** ORM, PostgreSQL.
- **Frontend:** **React 18** + **TypeScript** + **Vite** + **Tailwind CSS**, React Router,
  react-hook-form + zod for forms, **Recharts** for price charts.
- **Auth:** custom **JWT session** (bcrypt + httpOnly cookie) - no third-party auth library.
- **Validation:** **zod** on every write (client and server).
- **Uploads:** **Multer** - local disk in dev, **Cloudinary** in production.
- **Audit history:** a lightweight `AuditLog` table.
- **Tests:** **Vitest**. **ESLint** + `tsc` for static checks, wired into GitHub Actions CI.
- Deployed on **Vercel** (web) + **Render** (API) + **Neon** (database).

## Architecture

![Request lifecycle](docs/images/architecture.png)

Business logic lives in small, single-purpose modules rather than in route handlers:

```
apps/api/src/
  routes/        prudent, investor, investee, auth  (role-guarded Express routers)
  controllers/   transactions, reports, recommendations, repayments, parties, milestones, dashboards
  services/      publishReport, recordRepayment, evaluateRisk, evaluatePriceRisk, fetchCommodityPrices
  lib/           access (the access-control layer), dealMetrics, auth, audit, commodities, uploads
  serializers/   deal, report  (shape the JSON the API returns)
  middleware/    requireAuth, requireRole
apps/web/src/
  pages/         Login, Dashboard, Transactions, TransactionDetail, NewTransaction, EditTransaction
  components/     dashboard, reports, risk alerts, recommendations, repayments, milestones, economics, market price, chart
  auth/          AuthContext (session + role)
```

![Data model](docs/images/data-model.png)

**Access control** is enforced in one place: `dealsVisibleTo(user)`. Prudent sees everything; an investor sees only
deals for their investor; an investee only deals for their business. Investors cannot see
each other's data, and an investee cannot revoke an investor's access (access is
contractual). Every `show`/nested route re-checks the record with `canViewDeal`.

![Access control and data separation](docs/images/access-control.png)

**Draft vs published.** Monitoring reports are draft by default and invisible to investors
and investees (`canSeeDrafts`). Publishing (`publishReport`) is the only thing that promotes
a report's verified volume onto the deal, so unverified data never affects verified metrics.
Publishing runs in a Prisma `$transaction` and writes an `AuditLog` entry; the audit trail
records creation, verification and amendments.

**Dynamic calculations.** Outstanding exposure, principal repaid, procurement deviation and the
projected economics (unit margin, gross profit and margin %) are always derived from the
underlying records in `dealMetrics`, never stored.

**Automated risk.** Two idempotent engines raise and auto-resolve alerts without manual
intervention. `evaluateRisk` flags a procurement shortfall when the deviation exceeds the deal's
threshold (on report publish and at seed time). `evaluatePriceRisk` flags an adverse commodity
price movement when a commodity's 24h fall exceeds a threshold (on each market-data refresh).
Each keeps a single open alert per deal and resolves it when conditions recover.

![Automated risk detection](docs/images/risk-flow.png)

## API overview

Cookie-authenticated; every route is role-guarded. Paths are namespaced per portal.

- `POST /auth/sign_in`, `DELETE /auth/sign_out`, `GET /auth/me`
- `GET /prudent` · `/investor` · `/investee` - portal dashboards
- `GET /{portal}/transactions`, `GET /{portal}/transactions/:id`
- `GET /{portal}/transactions/:id/reports` (published only for investor/investee)
- `GET /{portal}/transactions/:id/price-history`
- Prudent-only writes:
  - transactions: `POST /prudent/transactions`, `PATCH /prudent/transactions/:id`
  - parties: `GET /prudent/parties`, `POST /prudent/parties/investors`, `POST /prudent/parties/investees`
  - milestones: `POST /prudent/transactions/:id/milestones`, `PATCH .../milestones/:milestoneId`
  - reports: `POST .../reports`, `PATCH .../reports/:reportId`, `POST .../reports/:reportId/publish`
  - `POST .../recommendations`, `POST .../repayments`

## External data sources

- **API Ninjas Commodity Price API** - live prices for gold, silver, WTI and Brent crude on the
  free tier, shown with source, currency, unit, 24h change and a last-updated timestamp.
- **AurumRates** - live, keyless near-real-time prices for **soybeans** (one of the sample
  commodities), added as a second source. `fetchCommodityPrices` routes each commodity to its
  provider and persists one row per commodity per fetch.
- **Sesame** is not exchange-traded and **lithium carbonate** has no free live feed, so both are
  **clearly labelled as simulated** (as the brief permits), with a deterministic back-filled
  history for the trend charts.
- Graceful degradation: any provider failure, timeout or missing key falls back to labelled
  simulated data, and prices older than 24h are flagged as stale.

## Deployment

- **API (Render)** - `render.yaml`: `npm ci` → prisma generate → build; `preDeployCommand`
  runs `prisma migrate deploy`; health check at `/health`. Set `DATABASE_URL`, `FRONTEND_URL`,
  and optionally `COMMODITY_API_KEY`, `AURUM_API_KEY` (not required) and `CLOUDINARY_URL`;
  `JWT_SECRET` is generated. Seed once
  from the shell after the first deploy.
- **Web (Vercel)** - `apps/web/vercel.json`: Vite build with SPA rewrites. Set `VITE_API_URL`.
- **Cross-origin** - the API sets CORS `credentials` for the exact `FRONTEND_URL`, and session
  cookies use `SameSite=None; Secure` in production so the Vercel app can call the Render API.

## AI tools used

I build in **small, reviewable vertical slices** and use AI to speed up each step.

- **Plan first.** Every feature starts as a written plan, which I review and scrutinise
  before any code is written.
- **Slice by slice.** I build one thin slice end to end, starting from the database model and
  working up through the service, controller and API route to the frontend component.
- **Small, reviewed units.** Each piece is kept small enough to read; I review and refine it
  before moving on to the next.
- **AI as an accelerator.** I used **Claude Code (Claude Opus)** to scaffold boilerplate,
  draft components and write the tests, then reviewed and adjusted every change myself.

All code was read, verified and tested manually.

## Actual working hours

**~10 hours** over three days (24 to 26 December 2026):

| Day | Focus | Hours |
| --- | --- | --- |
| 24 Dec | Planning, data model, auth & access control | ~3 |
| 25 Dec | Services, API routes & dashboards | ~3 |
| 26 Dec | Frontend components, polish & deployment | ~4 |
| | **Total** | **~10** |

## Key decisions and trade-offs

- **Custom JWT/session auth** instead of a library (the brief suggested Auth.js) - fewer
  moving parts for a small role-based app, and full control over the cross-origin cookie.
- **Model named `Deal`, shown as "Transaction"** - avoids
  confusion with Prisma's `$transaction`, while the UI keeps the brief's language.
- **`AuditLog` table** - a small, explicit trail
  for report lifecycle events.
- **Repayments are records, not a column** - outstanding exposure is recomputed, giving a full
  repayment history for free.
- **Simulated pricing is explicit**, never disguised as live data.
- **Deterministic simulated prices** (hashed by commodity + day) so charts are reproducible.
- **Soybeans live via AurumRates; sesame and lithium simulated** - only soybeans has a free live
  feed, so the other two are simulated and labelled rather than faked.
- **Milestones track progress** - Prudent moves each milestone through Pending, In progress,
  Achieved or Missed, so investors and investees genuinely monitor progress against the plan.

## Known limitations

- Live pricing covers metals, crude and soybeans; sesame and lithium have no free live feed and
  are simulated (clearly labelled).
- Seed resets the database; there is no admin UI for users, and records can be created and edited
  but not deleted.
- No background jobs - commodity prices and the price-movement engine refresh via the
  `prices:fetch` script, not a schedule; adverse-price-movement alerts run against simulated data
  for the simulated commodities.
- Test coverage focuses on the critical pure logic (metrics, risk decisions, economics, access
  control, commodity logic); the services are otherwise verified end-to-end manually rather than
  with DB-backed integration tests.

## To make production-ready

- Scheduled commodity price refresh (cron) to drive the price-movement engine automatically.
- Soft-delete for transactions and parties, plus a user-management UI, all audited.
- DB-backed integration tests for services and broader coverage, gated in CI.
- Email/push notifications for new risk alerts and published reports.
- Rate-limiting, pagination, and observability (error tracking, metrics).
- Code-split the web bundle (Recharts) to reduce initial load.
