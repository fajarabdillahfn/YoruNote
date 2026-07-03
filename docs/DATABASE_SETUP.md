# Database Setup

Date: 2026-07-03

## Recommendation

Use **Neon Postgres through the Vercel Marketplace**.

Why this path:

- The app is targeting Vercel.
- Vercel Postgres is no longer offered for new projects; Vercel now connects Postgres providers through Marketplace integrations.
- Neon's Vercel-managed integration provisions Postgres and injects the database environment variables into the Vercel project.
- Neon can create Preview database branches for safer schema testing.

## Current Repo State

Already configured:

- Prisma schema: `prisma/schema.prisma`
- Initial migration: `prisma/migrations/20260703060100_initial_production_schema/migration.sql`
- Prisma config: `prisma.config.ts`
- Generated client command: `npm run db:generate`
- Migration commands:
  - `npm run db:migrate`
  - `npm run db:deploy`
- Seed command:
  - `npm run db:seed`
- Runtime DB client:
  - `src/lib/db.ts`

Not done yet:

- A cloud Postgres database has not been created.
- Vercel has not been connected to this local repo.
- Database env vars are not available locally.
- Migrations have not been applied to a real database.
- Seed data has not been inserted into a real database.

## Required Vercel/Neon Setup

1. Push this repo to GitHub or GitLab.
2. Import the repo into Vercel as a Next.js project.
3. In Vercel, open the project.
4. Go to **Storage**.
5. Click **Connect Database**.
6. Choose **Neon Postgres** from the Marketplace.
7. Use the Vercel-managed integration.
8. Enable Preview Branching if available.
9. Choose a region close to the app's expected users.
10. Finish creation and connect it to the YoruNote project.

Expected env vars from Neon/Vercel:

- `DATABASE_URL`
- `DATABASE_URL_UNPOOLED`
- `PGHOST`
- `PGHOST_UNPOOLED`
- `PGUSER`
- `PGDATABASE`
- `PGPASSWORD`

Optional Prisma/Vercel naming:

- `DIRECT_URL`

This repo's Prisma config uses the first available value in this order for migrations:

1. `DIRECT_URL`
2. `DATABASE_URL_UNPOOLED`
3. `DATABASE_URL`

The app runtime uses `DATABASE_URL`.

## Pull Env Vars Locally

After the Vercel project and Neon database exist:

```bash
npm i -g vercel@latest
vercel login
vercel link
vercel env pull .env.local
```

Do not commit `.env.local`.

## Apply Schema And Seed

After `.env.local` contains `DATABASE_URL`:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

For a local development database, use:

```bash
npm run db:migrate
npm run db:seed
```

## Verify

```bash
npx prisma validate
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## Production Notes

- Keep `DATABASE_URL` in Vercel Preview and Production.
- Use `DATABASE_URL_UNPOOLED` or `DIRECT_URL` for migrations when available.
- Do not expose database credentials in client code.
- Do not commit local env files.
- Seeded lyrics still need copyright/source review before public launch.
