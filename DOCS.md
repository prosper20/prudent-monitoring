# Technical Documentation

## Technology stack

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

Business logic lives in small, single-purpose modules rather than in route handlers:

```
apps/api/src/
  routes/        prudent, investor, investee, auth  (role-guarded Express routers)
  controllers/   transactions, reports, recommendations, repayments, dashboards
  services/      publishReport, recordRepayment, evaluateRisk, fetchCommodityPrices
  lib/           access (the access-control layer), dealMetrics, auth, audit, commodities, uploads
  serializers/   deal, report  (shape the JSON the API returns)
  middleware/    requireAuth, requireRole
apps/web/src/
  pages/         Login, Dashboard, Transactions, TransactionDetail, NewTransaction
  components/     dashboard, reports, risk alerts, recommendations, repayments, market price, chart
  auth/          AuthContext (session + role)
```

**Access control** is enforced in one place: `dealsVisibleTo(user)` (ported from Rails'
`DealPolicy::Scope` + `TransactionsFor`). Prudent sees everything; an investor sees only
deals for their investor; an investee only deals for their business. Investors cannot see
each other's data, and an investee cannot revoke an investor's access (access is
contractual). Every `show`/nested route re-checks the record with `canViewDeal`.

**Draft vs published.** Monitoring reports are draft by default and invisible to investors
and investees (`canSeeDrafts`). Publishing (`publishReport`) is the only thing that promotes
a report's verified volume onto the deal, so unverified data never affects verified metrics.
Publishing runs in a Prisma `$transaction` and writes an `AuditLog` entry; the audit trail
records creation, verification and amendments.

**Dynamic calculations.** Outstanding exposure, principal repaid and procurement deviation
are always derived from the underlying records (repayments, volumes) in `dealMetrics` -
never stored.

**Automated risk.** `evaluateRisk` flags a procurement shortfall when the deviation exceeds
the deal's threshold. It is idempotent (no duplicate alerts) and auto-resolves when the
shortfall clears. It runs on report publish and at seed time.

## API overview

Cookie-authenticated; every route is role-guarded. Paths are namespaced per portal.

- `POST /auth/sign_in`, `DELETE /auth/sign_out`, `GET /auth/me`
- `GET /prudent` · `/investor` · `/investee` - portal dashboards
- `GET /{portal}/transactions`, `GET /{portal}/transactions/:id`
- `GET /{portal}/transactions/:id/reports` (published only for investor/investee)
- `GET /{portal}/transactions/:id/price-history`
- Prudent-only writes: `POST /prudent/transactions`, `.../reports`,
  `.../reports/:id/publish`, `.../recommendations`, `.../repayments`, `GET /prudent/parties`

## External data sources

- **API Ninjas Commodity Price API** - live prices for gold, silver, WTI and Brent crude
  (the free plan's coverage), shown with source, currency, unit, 24h change and a
  last-updated timestamp.
- The transaction commodities (sesame, soybeans, lithium) are not covered by the free plan,
  so their prices are **clearly labelled as simulated** (as the brief permits), with a
  deterministic back-filled history for the trend charts.
- `fetchCommodityPrices` degrades gracefully: any API failure or missing key falls back to
  labelled simulated data, and prices older than 24h are flagged as stale.

## Deployment

- **API (Render)** - `render.yaml`: `npm ci` → prisma generate → build; `preDeployCommand`
  runs `prisma migrate deploy`; health check at `/health`. Set `DATABASE_URL`, `FRONTEND_URL`,
  and optionally `COMMODITY_API_KEY` / `CLOUDINARY_URL`; `JWT_SECRET` is generated. Seed once
  from the shell after the first deploy.
- **Web (Vercel)** - `apps/web/vercel.json`: Vite build with SPA rewrites. Set `VITE_API_URL`.
- **Cross-origin** - the API sets CORS `credentials` for the exact `FRONTEND_URL`, and session
  cookies use `SameSite=None; Secure` in production so the Vercel app can call the Render API.

## AI tools used

Built with **Claude Code (Claude Opus)**. It was used to port the domain model, services,
access control and UI from the Rails reference, to design the staged (per-commit) build, to
debug, and to write the tests. All code was reviewed and verified against the brief's
expected figures at each step.

## Actual working hours

_<!-- Fill in your actual hours here, e.g. ~10 hours across the build. -->_

## Key decisions and trade-offs

- **Custom JWT/session auth** instead of a library (the brief suggested Auth.js) - fewer
  moving parts for a small role-based app, and full control over the cross-origin cookie.
- **Model named `Deal`, shown as "Transaction"** - mirrors the Rails decision and avoids
  confusion with Prisma's `$transaction`, while the UI keeps the brief's language.
- **`AuditLog` table** instead of a plugin (Rails used PaperTrail) - a small, explicit trail
  for report lifecycle events.
- **Repayments are records, not a column** - outstanding exposure is recomputed, giving a full
  repayment history for free.
- **Simulated pricing is explicit**, never disguised as live data.
- **Deterministic simulated prices** (hashed by commodity + day) so charts are reproducible.

## Known limitations

- Free API Ninjas plan covers only metals/crude, so the sample commodities use simulated prices.
- Seed resets the database; there is no admin UI for users, and transactions are create-only
  (no edit/delete) after creation.
- No background jobs - commodity prices refresh via the `prices:fetch` script, not a schedule.
- Focused test coverage (metrics, access control, commodity logic); services are verified
  end-to-end manually rather than with DB-backed integration tests.

## To make production-ready

- Scheduled commodity price refresh (cron) and multi-source pricing.
- Full CRUD + edit/soft-delete for transactions, users and organisations, audited.
- DB-backed integration tests for services and broader coverage, gated in CI.
- Email/push notifications for new risk alerts and published reports.
- Rate-limiting, pagination, and observability (error tracking, metrics).
- Code-split the web bundle (Recharts) to reduce initial load.
