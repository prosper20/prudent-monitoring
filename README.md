# Prudent Monitoring

Transaction monitoring and portfolio intelligence platform with three role-based
portals: **Prudent** (internal team), **Investor**, and **Investee**. Prudent records
transactions on behalf of investees; those records are compulsorily shared with the
authorised investor.

A TypeScript rewrite of the original Rails application - same domain, access-control
rules, dynamic calculations and seed figures, on a React + Express + Prisma stack.

See [DOCS.md](DOCS.md) for the architecture and technical decisions.

## Requirements

- Node.js 20+
- Docker (for local PostgreSQL), or a Postgres/Neon connection string

## Getting started

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Configure environment
cp .env.example .env

# 3. Install dependencies (npm workspaces: apps/api + apps/web)
npm install

# 4. Create, migrate and seed the database
npm run prisma:migrate --workspace=@prudent/api
npm run seed --workspace=@prudent/api

# 5. Run both apps (API on :4000, web on :5173)
npm run dev
```

Visit http://localhost:5173.

### Environment variables

Copy `.env.example` to `.env` (git-ignored) to configure:

- `DATABASE_URL` - local Docker Postgres by default, or a Neon connection string.
- `JWT_SECRET` - secret used to sign session JWTs (use a long random string in production).
- `FRONTEND_URL` - the web app origin, for CORS and cookies.
- `COMMODITY_API_KEY` - [API Ninjas](https://api-ninjas.com) key for live commodity prices.
  Without it, prices are clearly-labelled simulated data.
- `CLOUDINARY_URL` - Cloudinary credentials for persistent evidence uploads. Without it,
  uploads use local disk.
- `VITE_API_URL` - base URL of the API the web app calls.

## Test credentials

All accounts use the password `password`.

| Role     | Email                       | Sees                                    |
|----------|-----------------------------|-----------------------------------------|
| Prudent  | `admin@prudent.test`        | All transactions                        |
| Investor | `investor.a@prudent.test`   | Alpha (Sesame) + Horizon (Soybeans)     |
| Investor | `investor.b@prudent.test`   | Meridian (Lithium)                      |
| Investee | `alpha@prudent.test`        | Alpha Commodities only                  |
| Investee | `horizon@prudent.test`      | Horizon Trading only                    |
| Investee | `meridian@prudent.test`     | Meridian Minerals only                  |

The two investor accounts demonstrate strict data separation.

## Scripts

Run from the repo root:

```bash
npm run dev          # run API + web together
npm run dev:api      # API only (tsx watch)
npm run dev:web      # web only (vite)
npm run typecheck    # tsc --noEmit for both apps
npm run lint         # eslint
npm run test         # vitest (API)
npm run ci           # typecheck + lint + test
npm run build        # build both apps

# API workspace
npm run seed --workspace=@prudent/api          # reset + seed the database
npm run prices:fetch --workspace=@prudent/api  # fetch current commodity prices
```

## Tests

```bash
npm run test
```

## Deployment

- **API** → Render via `render.yaml` (migrations run on deploy; seed once from the shell).
- **Web** → Vercel via `apps/web/vercel.json` (set `VITE_API_URL` to the API URL).
- **Database** → Neon (or any Postgres) via `DATABASE_URL`.

See [DOCS.md](DOCS.md#deployment) for details.
