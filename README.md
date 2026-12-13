# Eco Digital Hub — Freelancing Marketplace

Next.js 15 (App Router) + TypeScript + Tailwind CSS + PostgreSQL + Drizzle ORM.
One deployable app: pages are server-rendered, and the REST API lives under `/api/*` in the same process.

> **Stages 1 and 2 are complete:** accounts, profiles, jobs, proposals, contracts, messaging, reviews, disputes and support. Payments are stage 3. See `IMPLEMENTATION_REPORT.md`.

---

## 1. Requirements

- Node.js 20.11+ (tested on 22)
- PostgreSQL 14+ (tested on 16)
- An SMTP account for verification and reset emails (without one, emails are only written to the server log)
- A persistent disk or volume for uploaded files (`UPLOAD_DIR`)

## 2. Local setup

```bash
npm install
cp .env.example .env            # fill in DATABASE_URL, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:migrate              # creates all tables
npm run db:seed                 # categories, skills, fees, settings, first admin
SEED_DEMO=1 npm run db:seed     # optional: demo client + freelancer (refuses to run in production)
npm run dev                     # http://localhost:3000
```

Demo accounts (only with `SEED_DEMO=1`): `client@demo.test` / `freelancer@demo.test`, password `Demo!Pass2026`.

## 3. Tests

The end-to-end suite runs real HTTP requests against a running server and a real database. It covers the client, freelancer and admin journeys and the security checks.

```bash
npm run build && PORT=3100 npm start &          # in one terminal
set -a; . ./.env; set +a; npm run test:e2e      # needs DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
```

Use a **separate test database**: the suite creates users and jobs.
Type checking: `npm run lint` (`tsc --noEmit`).

## 4. Production deployment

1. Provision PostgreSQL and create a database and user.
2. Set the environment variables listed in `.env.example` on the host. Required: `DATABASE_URL`, `APP_URL` (public https URL), `SESSION_SECRET` (`openssl rand -hex 32`), SMTP settings, `UPLOAD_DIR` on persistent storage, `TRUSTED_PROXY_HOPS` (the number of reverse proxies in front of the app, usually 1).
3. Build and migrate:
   ```bash
   npm ci
   npm run build
   npm run db:migrate
   ADMIN_EMAIL=you@org ADMIN_PASSWORD='long-unique-password' npm run db:seed
   ```
4. Start: `npm start` (port 3000 by default, or set `PORT`). Run it under a process manager (systemd, PM2, Docker) behind HTTPS.
5. Remove `ADMIN_PASSWORD` from the environment after the first seed, then log in and change the password under **Account Security**.
6. Set `CRON_SECRET` (`openssl rand -hex 24`) and schedule a daily request to `GET /api/cron/deadlines` with the header `Authorization: Bearer <CRON_SECRET>` (Render Cron Job, GitHub Actions schedule, or any cron service). This sends contract deadline reminders.

**Hatchable:** if your Hatchable plan provides managed Postgres, file storage and a Node runtime, map them to `DATABASE_URL` and `UPLOAD_DIR`. If file storage is object storage (S3-style) rather than a disk, swap the four functions in `src/lib/storage.ts`; nothing else touches the filesystem.

### Schema changes

Edit `src/db/schema.ts`, then run `npm run db:generate` (it writes a new SQL file to `drizzle/`), review the SQL, commit it, and run `npm run db:migrate` on deploy.

## 5. Admin setup

- The first admin is created by the seed from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Admins can't self-register; the registration API rejects the `admin` role.
- To add another admin, insert a row into `user_roles` (role `admin`) for an existing user and set `users.primary_role = 'admin'`. An admin UI for this is planned for stage 2.
- The admin area is at `/admin`. Every admin action (suspend, verify, remove job, change fees, export) is written to `audit_logs`.

## 6. Backup and recovery

- **Database:** nightly `pg_dump -Fc "$DATABASE_URL" > ecohub-$(date +%F).dump`, kept for 30 days off-server. Most managed Postgres services also offer point-in-time recovery; turn it on.
- **Files:** back up `UPLOAD_DIR` on the same schedule (for example with `rsync` or `restic`). File names are random UUIDs, and the database holds the mapping, so restore both from the same night.
- **Restore:** `pg_restore --clean --no-owner -d "$DATABASE_URL" ecohub-YYYY-MM-DD.dump`, then copy back `UPLOAD_DIR`.
- **Test the restore** on a staging database at least once before launch.

## 7. Security summary

bcrypt (cost 12) password hashing · DB-backed sessions in httpOnly, SameSite=Lax, Secure cookies · role checks on every API route and page · Zod validation on every input · Drizzle parameterised queries · same-origin check on all state-changing requests (CSRF) · Postgres-backed rate limiting (login, registration, reset, uploads, posting) · upload checks by file signature, size limits and private storage served only through permission-checked routes · CSP, HSTS, X-Frame-Options, nosniff headers · CSV-injection-safe exports · audit log · no secrets in client code.

## 8. Project layout

```
src/app/(public)/   landing, find work/talent, job and profile pages, auth pages
src/app/dashboard/  client and freelancer dashboards
src/app/admin/      admin dashboard
src/app/api/        REST API (see IMPLEMENTATION_REPORT.md for the endpoint list)
src/db/             schema, client, seed
src/lib/            auth, validation, search, storage, rate limiting, email, audit
drizzle/            SQL migrations
tests/              end-to-end journey tests
```
