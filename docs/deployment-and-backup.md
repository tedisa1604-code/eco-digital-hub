# Deployment, configuration and backup

The live site runs on **Render** (free web service `eco-digital-hub`, Node 22) with a **Render PostgreSQL** database. Code lives in GitHub at `tedisa1604-code/eco-digital-hub`; the `main` branch is what Render deploys.

## 1. How a release works

1. Change the code locally, run the checks (section 5), commit to `main` and push to GitHub. CI (`.github/workflows/ci.yml`) then type-checks, migrates a fresh database, seeds and builds.
2. In Render, open the service and choose **Manual Deploy → Clear build cache & deploy**. Use the cache-clearing option: an ordinary deploy has served an old build before.
3. Render runs the build command `npm ci && npm run build`, then the start command:
   `node scripts/migrate.mjs && npx tsx src/db/seed.ts && npx next start -p $PORT`
   - `migrate.mjs` applies any new SQL files in `drizzle/` (each runs once, in order).
   - The seed is safe to repeat: it only adds missing categories, skills, fees and settings, and creates the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` only if that account doesn't exist yet (an existing password is never changed). It never adds demo data in production.
4. Wait for "Your service is live" (about 4–5 minutes), then check: `/api/health` returns `{"status":"ok","database":"ok"}`, the home page loads, and any page you changed works.

### Rolling back

In Render, open **Events**, pick the last good deploy and choose **Rollback**. Migrations are only ever additive (new tables and columns), so the older code keeps working with the newer database. If a migration must be undone, write a new migration that reverses it; never edit an applied one.

## 2. Environment variables (Render → Environment)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Render Postgres internal URL |
| `APP_URL` | yes | `https://ecodigitalhub.com`; used in emails, links, payment return pages and the keep-awake visit |
| `CANONICAL_HOST` | yes, with the domain | `ecodigitalhub.com`. Pages opened at the old `eco-digital-hub.onrender.com` address move permanently to it (API calls such as webhooks and health checks are not moved) |
| `SESSION_SECRET` | yes | 32+ random characters. Also protects two-factor secrets; **changing it signs everyone out and breaks existing two-factor setups** |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first deploy | First admin. Remove `ADMIN_PASSWORD` after the first start |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | for email | Brevo SMTP. Without them emails are only written to the log |
| `BREVO_WEBHOOK_KEY` | optional | 16+ characters; lets Brevo report bounces to `/api/webhooks/brevo?key=…` |
| `CHAPA_SECRET_KEY` | for card/mobile payments | Live key from Chapa. A `CHASECK_TEST…` key runs in test mode |
| `CHAPA_WEBHOOK_SECRET` | with Chapa | Secret set in Chapa's webhook settings |
| `CRON_SECRET` | recommended | Protects the on-demand reminder trigger `/api/cron/deadlines` |
| `STORAGE_DRIVER` | no | `db` on Render (the default there): uploads are stored in the database because the free plan has no disk |
| `MAX_UPLOAD_MB`, `MAX_MEDIA_MB` | no | Upload limits, default 10 MB for documents and 25 MB for portfolio media |
| `TRUSTED_PROXY_HOPS` | yes | `1` on Render; used to read the visitor's real IP for rate limits |
| `PREVIEW_MODE` | no | Must be `false` on the live site |
| `SMS_PROVIDER` | for phone checks | `twilio` or `africastalking`. Without it, phone checks by text message are off and admins confirm numbers by calling (Users page) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | with Twilio | Twilio account and the sending number |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | with Africa's Talking | Account, API key and (optional) approved sender name |
| `KEEP_AWAKE` | no | `off` stops the server visiting itself every 10 minutes |

Never commit `.env`, and never paste these values into issues, chats or documents. Rotate a secret in Render, then redeploy.

## 3. Scheduled jobs

| Job | Where | What it does |
|---|---|---|
| Keep awake | The server itself (`src/instrumentation.ts`), every 10 minutes, plus GitHub Actions `keep-alive.yml` as a backup | While running on Render, the server visits its own `/api/health` through its public address, so Render never sees it idle and visitors don't get Render's "waking up" page. Turn off with the environment variable `KEEP_AWAKE=off`. It only fails to help after a Render restart that happens while nobody visits |
| Reminders | Run in the background by `/api/health` at most once an hour (so the keep-awake ping drives them). `GET /api/cron/deadlines` with `Authorization: Bearer <CRON_SECRET>` runs them on demand | Contract deadline and interview reminders |

A fully guaranteed fix is a paid Render plan (about US$7/month) or an outside monitor such as UptimeRobot pinging `/api/health` every 5 minutes.

### Database on Neon

When `NEON_DATABASE_URL` is set, the site uses that database instead of `DATABASE_URL`. The first start copies everything over and checks it (`scripts/move-database.mjs`, which also explains how to go back). Neon's free plan has 1 GB and 100 compute hours a month, so the keep-awake visit uses `/api/ping`, which doesn't touch the database, and pauses from midnight to 6 am Ethiopian time (Render's free plan has 750 server hours a month for all sites in the workspace). Don't point outside monitors at `/api/health` every few minutes: it keeps the database running.

## 4. Backups

There are three layers. Use at least the first two before launch.

**a. Render's own database backups.** Paid Render Postgres plans keep daily backups with point-in-time recovery. The free database plan has none and expires after a limited period, so **move to a paid database before real users and money arrive.**

**b. A full `pg_dump` you keep yourself (weekly, and before any risky change).** This is the only backup that includes uploaded files, because on Render they live in the `stored_files` table.

```bash
# The "External Database URL" is on the database's page in Render.
pg_dump -Fc "$EXTERNAL_DATABASE_URL" > ecohub-$(date +%F).dump
```

Keep copies off Render (for example an encrypted drive and a cloud folder) for at least 30 days.

**c. Admin › System › Download backup.** A JSON file of every table except sessions, sign-in tokens, rate limits and uploaded files. Password hashes are left out, so restored users would need "Forgot password". It is a readable safety copy, not a full restore.

### Restoring

```bash
pg_restore --clean --if-exists --no-owner -d "$TARGET_DATABASE_URL" ecohub-YYYY-MM-DD.dump
```

Restore into a **new** database first, point a test copy of the app at it, check it, and only then switch `DATABASE_URL`. Test a restore at least once before launch.

## 5. Checks before every release

```bash
service postgresql start                  # local database
set -a; . ./.env; set +a
npm run db:migrate
npm run lint                              # type check
npm run build
PORT=3100 APP_URL=http://localhost:3100 STORAGE_DRIVER=db \
  CHAPA_API_BASE=http://localhost:3199/v1 CHAPA_SECRET_KEY=CHASECK_TEST-fake CHAPA_WEBHOOK_SECRET=whsec-test npm start &
psql "$DATABASE_URL" -qc "delete from rate_limits"
TEST_PUSH=1 TEST_CHAPA=1 TEST_STORAGE_DB=1 npx vitest run
npm audit --omit=dev                      # no high or critical issues in production packages
```

Use a separate local or staging database for tests: they create users, jobs and payments. **Never run the test suite against the live database.**

## 6. Schema changes

1. Edit `src/db/schema.ts`.
2. `npm run db:generate` writes a new numbered SQL file in `drizzle/`. Read it: it should only add tables, columns or indexes. Renames and drops need a two-step plan (add the new thing, move the data, remove the old one in a later release).
3. Take a `pg_dump` of the live database before deploying.
4. Deploy; the migration runs on start.
5. Regenerate the reference: `DATABASE_URL=… python3 tools/gen_db.py` (against a local copy).

## 7. Custom domain: ecodigitalhub.com

- Registered on 17 December 2026 through Yegara (registrar: Cosmotown). Yegara's client area (my.yegara.com) only edits name servers, so DNS is hosted on Cloudflare's free plan: name servers `delilah.ns.cloudflare.com` and `stanley.ns.cloudflare.com` are set at Yegara, and the records are edited in the Cloudflare dashboard (account tedisa1604@gmail.com).
- DNS records (both **DNS only**, grey cloud, so Render keeps issuing the certificate): `A @ → 216.24.57.1` and `CNAME www → eco-digital-hub.onrender.com`. In Render (**Settings → Custom Domains**) both names are added; `www` forwards to the bare domain. Render issues the HTTPS certificate itself once the records are visible.
- After the certificate shows as issued: set `APP_URL=https://ecodigitalhub.com` and `CANONICAL_HOST=ecodigitalhub.com`, then redeploy.
- Webhooks registered at Chapa and Brevo can keep using the `onrender.com` address: API calls there are never redirected.
- Members signed in on the old address sign in once more on the new one (sign-in cookies belong to one address).
- Email at the domain: Cloudflare Email Routing forwards `tedros@`, `info@` and `support@ecodigitalhub.com` to tedisa1604@gmail.com (receive only; Cloudflare added its MX, SPF and DKIM records). A DMARC record (`_dmarc`: `v=DMARC1; p=quarantine; adkim=r; aspf=r`) tells other mail services to treat forged mail from the domain as spam. To send as these addresses, authenticate the domain in Brevo and add it in Gmail under *Send mail as*.
- Still to do: Brevo sender authentication for the domain; the Android app (PWABuilder) rebuilt for the new address.

## 8. Known limits of the current setup

- Free web service: sleeps after 15 idle minutes (first visit can take about 50 seconds).
- Free database: no backups, size and time limits.
- No separate staging site: releases are tested locally, then go straight to the live site.
- Uploaded files are in the database, which makes it grow faster; move to object storage (for example Cloudflare R2) once uploads reach a few GB. Only `src/lib/storage.ts` needs to change.
