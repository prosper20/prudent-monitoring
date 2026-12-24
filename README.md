# Prudent Monitoring (TypeScript)

Transaction monitoring and portfolio intelligence platform with three role-based portals:
**Prudent** (internal team), **Investor**, and **Investee**. Prudent records transactions on
behalf of investees; those records are compulsorily shared with the authorised investor.

TypeScript re-implementation of the original Rails app. **React + Vite + Tailwind** frontend,
**Express + Prisma** API, **PostgreSQL** (Neon). Frontend deploys on Vercel, API on Render.

> Full setup, test credentials, architecture and decisions land in later commits
> (`README.md` + `DOCS.md`).

## Local development (quick start)

```bash
docker compose up -d          # local Postgres on :5433
npm install
cp .env.example .env
npm run dev                   # API on :4000, web on :5173
```
