# Eco Digital Hub — Implementation Report (Stages 1 and 2)

Date: 14 December 2026

## 0. Read this first

- **New codebase.** There was no existing site to merge, so this was built from scratch. It is hosted privately at github.com/tedisa1604-code/eco-digital-hub, where automated tests run on every push.
- **Drizzle ORM instead of Prisma.** Prisma needs engine binaries from `binaries.prisma.sh`, and that host is blocked in the build environment, so Prisma could not run or be tested there. Drizzle is pure TypeScript, with typed schemas and SQL migrations, and every query here was run against real PostgreSQL. Switching to Prisma later is possible but would mean rewriting the data layer.
- **Next.js API routes instead of a separate NestJS service.** The spec allows "NestJS or the existing compatible backend". One app means one deployment and one auth system. The REST API is clean and versionable under `/api/*`.
- **Not deployed.** The build environment can't reach any hosting provider. The production build passes, and deployment steps are in `README.md`.

## 1. Completed features

| Area | Status |
|---|---|
| Registration (client or freelancer), email verification, login and logout, forgot and reset password, change password, sign out of all devices, session list | ✅ Done |
| Client profile (type, organization, hiring needs) and freelancer profile (title, bio, skills, experience, education, languages, hourly rate in ETB or USD, availability, categories), avatar upload | ✅ Done |
| Freelancer portfolio with file and image attachments; profile completion percentage | ✅ Done |
| Job posting: every field in the spec, including screening questions and attachments; draft, publish, pause, reopen, close; edit; delete drafts | ✅ Done |
| Find Work: full-text search plus filters for category, budget and currency, experience, duration, fixed or hourly, and client location; sorting and pagination; saved jobs | ✅ Done |
| Find Talent: search by name, title or skill; filters for skill, category, hourly rate, currency and location; sorting and pagination; public profiles with portfolio and reviews | ✅ Done |
| Proposals: submit with cover letter, price, delivery time, screening answers and portfolio items; edit and withdraw while permitted; status tracking (submitted → viewed → shortlisted → interviewing → rejected or withdrawn) | ✅ Done |
| Client hiring tools: proposals pipeline per job, mark as viewed automatically, shortlist, invite to interview, decline, freelancer shortlist, invite freelancers to jobs | ✅ Done |
| In-app notifications plus email (when SMTP is configured) for new proposals, status changes, invitations, account verification, moderation | ✅ Done |
| Client dashboard: Overview, Post a Job, My Jobs, Find Freelancers, Shortlisted, Notifications, Account Settings, Security | ✅ Done |
| Freelancer dashboard: Overview (all eight requested stats), Find Work, My Proposals, Saved Jobs, Portfolio, Notifications, Profile Settings, Security | ✅ Done. Earnings stats show "—" until payments are live |
| Admin dashboard: Overview, User Management (search, filter, suspend, reactivate, deactivate, verify freelancers), Job Management (remove or restore fraudulent jobs), Categories (add, rename, hide), Platform Fees, Reports (CSV export), Security and Audit Logs | ✅ Done |
| Landing page with every requested section; brand colours; responsive layout; mobile menu; accessible markup | ✅ Done |
| Marketplace-style interface (inspired by Upwork, original Eco Digital Hub branding): role-card sign-up then account form; two-step log-in (email → password, "keep me logged in"); top navigation with dropdown menus, message and notification icons and account menu; freelancer "Find work" feed with Best Matches / Most Recent / Saved; 10-step freelancer profile setup with fee preview; client workspace; 5-step job posting with review; "Submit a proposal" page showing service fee and "You'll receive" | ✅ Done |
| Contracts: hire from a proposal; fixed, hourly (weekly hour limit, logged hours) and milestone contracts (amounts must add up); freelancer accepts or declines; client can withdraw an offer; either party can end; job closes automatically when enough freelancers are hired | ✅ Done (stage 2) |
| Work submissions with files; approve or request revision (feedback required); milestone tracking; automatic completion when the last milestone is approved; client completes hourly contracts | ✅ Done (stage 2) |
| Messaging: clients start conversations (freelancers reply, which stops cold spam); job-linked threads; file attachments; timestamps; read receipts; unread counts in the menu; search; live updates every 3 seconds | ✅ Done (stage 2) |
| Reviews: both parties, five ratings plus a comment, once per contract, only after completion; shown on profiles and job pages; the reviewed person can report a review; admin can hide or keep it | ✅ Done (stage 2) |
| Disputes: either party opens one on an ongoing contract (which locks cancellation); admin marks it under review, resolves or closes it, and sets the contract outcome; both parties are notified | ✅ Done (stage 2) |
| Help and support: users open tickets; admins reply and change status; users are notified | ✅ Done (stage 2) |
| Deadline reminders: a protected endpoint (`/api/cron/deadlines`) reminds both parties 2 days before a deadline; call it daily from the host's scheduler | ✅ Done (stage 2) |
| Admin: Contracts, Disputes, Reported Reviews and Support Requests pages; contracts CSV export | ✅ Done (stage 2) |
| Payments (Chapa, Telebirr, SantimPay), verified webhooks, withdrawals, receipts, financial reports | ⏳ Stage 3. Needs your provider credentials. Tables exist. **Nothing is ever marked as paid without a verified provider webhook** |
| Admin UI to promote another user to admin, content management, website settings | ⏳ Stage 3 |
| Excel (.xlsx) exports | Partial. CSV exports open directly in Excel |

The landing page shows no invented content. Featured freelancers, latest jobs and success stories all come from the database, and success stories show only real 5-star reviews.

## 2. Backend functionality

- `src/lib/auth.ts`: bcrypt hashing; database-backed sessions in httpOnly, SameSite=Lax cookies stored as SHA-256 hashes; single-use email-verification and reset tokens (48 hours and 1 hour).
- `src/lib/api.ts`: a wrapper for every route with consistent JSON errors, no stack traces leaked, a same-origin check on every state-changing request, and role and verified-email guards.
- `src/lib/rate-limit.ts`: Postgres-backed limits that work across multiple app instances.
- `src/lib/storage.ts`: uploads checked by file signature (PNG, JPG, WEBP, PDF, ZIP, DOCX, XLSX, PPTX), size limits, random file names, private storage served only through permission-checked routes.
- `src/lib/audit.ts`: audit log and notifications (in-app, plus email when configured).
- Database transactions wrap multi-table writes (registration, job create and edit, profile updates, verification).

## 3. Database structure

38 tables: every entity in the spec, plus `sessions`, `auth_tokens`, `rate_limits`, `shortlists` and `freelancer_categories`. All have primary keys, foreign keys with cascade rules, timestamps, 23 enums, unique constraints (one proposal per freelancer per job, one review per contract per reviewer, case-insensitive email), check constraints (budget ranges, ratings 1–5, fee 0–50%), and indexes on every foreign key and filter column, including a GIN full-text index on jobs. Money uses `numeric(14,2)` with an explicit `ETB`/`USD` currency on every amount. Schema: `src/db/schema.ts`. Migration: `drizzle/0000_init.sql`.

## 4. API endpoints

```
Auth           POST /api/auth/register | login | logout | verify-email | resend-verification
               POST /api/auth/forgot-password | reset-password | change-password
               GET  /api/auth/me      GET|DELETE /api/auth/sessions
Me             GET|PATCH /api/me/account   POST|DELETE /api/me/avatar
               PUT /api/me/client-profile  PUT /api/me/freelancer-profile
               GET|POST /api/me/portfolio  PATCH|DELETE /api/me/portfolio/:id  POST /api/me/portfolio/:id/attachments
Jobs           GET|POST /api/jobs   GET|PATCH|DELETE /api/jobs/:id   POST /api/jobs/:id/status
               POST|DELETE /api/jobs/:id/attachments   POST|DELETE /api/jobs/:id/save   POST /api/jobs/:id/invite
Proposals      GET|POST /api/jobs/:id/proposals   GET|PATCH /api/proposals/:id
               POST /api/proposals/:id/withdraw   GET /api/proposals/mine   POST /api/proposals/:id/hire
Contracts      GET /api/contracts   GET /api/contracts/:id   POST /api/contracts/:id/respond | complete | cancel
               POST /api/contracts/:id/submissions   POST /api/contracts/:id/submissions/:sid
               POST /api/contracts/:id/disputes   POST /api/contracts/:id/reviews   POST /api/reviews/:id/report
Messaging      GET|POST /api/conversations   GET|POST /api/conversations/:id/messages (?after= for live updates)
Support        GET|POST /api/support      Cron: GET /api/cron/deadlines (Bearer CRON_SECRET)
Talent         GET /api/freelancers   GET /api/freelancers/:id   POST|DELETE /api/freelancers/:id/shortlist
Reference      GET /api/categories   GET /api/skills?q=
Notifications  GET|POST /api/notifications
Files          GET /api/files/:kind/:id   (avatar | portfolio | job | submission | message, permission-checked)
Admin          GET /api/admin/users   PATCH /api/admin/users/:id   POST /api/admin/users/:id/verify
               GET /api/admin/jobs    POST /api/admin/jobs/:id
               GET|POST /api/admin/categories   PATCH /api/admin/categories/:id
               PATCH /api/admin/fees/:id   GET /api/admin/audit   GET /api/admin/export/:type
               GET /api/admin/contracts   GET /api/admin/disputes   POST /api/admin/disputes/:id
               GET /api/admin/reviews   POST /api/admin/reviews/:id   GET /api/admin/support   POST /api/admin/support/:id
```

## 5. External integrations

| Integration | Status |
|---|---|
| SMTP email | Code complete. Set the `SMTP_*` variables. Without them, emails are logged, never reported as sent |
| Chapa / Telebirr / SantimPay | **Not integrated.** Credential slots are in `.env.example`. Needs sandbox accounts from each provider |
| File storage | Local disk (`UPLOAD_DIR`). Can be swapped for object storage in one file |
| Error monitoring | Errors are logged to stdout. A Sentry or similar DSN isn't wired yet |

## 6. Security and testing results

- **Automated suite: 61 of 61 passing** (38 journey tests + 23 language tests), run over HTTP against the production build and a real PostgreSQL database (`tests/journeys.test.ts`, `tests/stage2.test.ts`). The suite also runs on GitHub on every push.
  - Stage 2 journey: hire with milestones (bad totals rejected) → job closes automatically → accept → submit with a file → revision (feedback required) → approve → last milestone completes the contract → two-way reviews (duplicates and outsiders blocked) → report → admin hides. Plus: hourly hours within the weekly limit, decline and withdraw offers, dispute → admin resolution, messaging with attachments, read receipts, search and outsider blocking, support replies, cron secret, and every new page by role.
  - Client journey: register → verify → complete profile → post job (validation rejects bad input) → attach file → receive proposal → view → shortlist → interview → invite → shortlist freelancer.
  - Freelancer journey: register → profile, skills, portfolio → search with filters → save job → proposal (screening answers enforced, duplicates blocked) → edit → withdraw → notifications.
  - Admin journey: list and search users → verify freelancer → suspend (sessions revoked, login blocked) → reactivate → remove fraudulent job (hidden publicly, owner still sees it) → categories → fees (range enforced) → CSV export → audit trail checked.
  - Security: unauthenticated access returns 401; wrong role returns 403 or 404; cross-site POST blocked; admin self-registration blocked; duplicate email blocked case-insensitively; login rate limit; bcrypt hash verified; disguised upload rejected (415); security headers present; dashboards redirect when signed out; reset tokens are single use and revoke old sessions; no account enumeration.
  - Every dashboard and public page returns 200 for the right role and redirects for the wrong one.
- Production build (`next build`) and TypeScript strict typecheck pass.
- I checked desktop and mobile layouts in a headless browser, and fixed two layout issues found during the check.
- **Not done:** a formal WCAG 2.2 AA audit with assistive technology, load testing, and a third-party penetration test. All three are recommended before launch.

## 6a. Multilingual support (English, አማርኛ, ትግርኛ)

**Completed**
- Language selector (English / አማርኛ / ትግርኛ) in the public header, mobile menu, sign-in and sign-up screens, dashboard top bar (desktop and mobile drawer), footer, and account settings.
- Choice saved to the user's profile (`users.preferred_language`) when signed in, and in a cookie for visitors. It loads automatically on every device after login, a visitor's choice carries over when they sign up, and switching keeps any typed text on the page.
- Every screen translated: public pages, sign in/up/reset/verify, onboarding wizard, job-post wizard, client and freelancer dashboards, proposals, contracts, messaging, reviews, support, notifications, security, settings, and the full admin area. 1,353 strings per language.
- Server messages translated: all API errors, form validation messages (including messages that contain values), in-app notifications and emails (verify, reset, and all notification emails), each in the recipient's language.
- Fonts: Poppins (English) and Noto Sans Ethiopic (Amharic, Tigrinya), self-hosted, with larger size and line height for Ge'ez script.
- SEO: `<html lang>`, translated page titles and descriptions, and `hreflang` alternates on every page.
- Database: safe additive migration `0002_preferred_language` (new enum and a nullable column; no existing data changed).
- Tests: 23 new tests (translation-file checks, pages in each language, saved preference and login sync, translated errors and validation, notifications in the recipient's language, user content unchanged across languages). **61 of 61 passing.** 84 page checks in a headless browser (desktop 1280px and mobile 390px, all three languages, public and signed-in pages): no horizontal overflow, correct font per language.
- Six local test accounts (English, Amharic, Tigrinya × client and freelancer) were created on the local test database only, not on the live site, so that no fake public profiles appear there.

**Limitations**
- Translations were written by me (an AI), not by a professional translator. A native Amharic and a native Tigrinya speaker should review them before launch, especially legal, payment and marketing text.
- Content written by users (job posts, profiles, messages, reviews) and category names stored in the database stay in the language they were written in.
- Notifications created before this update stay in English.
- Emails are written in the right language but are not sent until an email service (SMTP) is configured.
- Dates use the Gregorian calendar in every language; the Ethiopian calendar is not used.
- Terms of Service and Privacy Policy are still placeholders in all three languages.

## 6b. Stage 3: Ethiopian calendar, Contact, Pricing, Chapa payments

**Completed**
- Ethiopian calendar: Amharic and Tigrinya users see every date in the Ethiopian calendar (e.g. ታኅሣሥ 5፣ 2019 ዓ.ም.), including contract deadlines, milestone due dates, delivery dates, "member since", message times, deadline notifications, and the chosen day under every date picker. English stays Gregorian. Times use the 24-hour clock in Addis Ababa time.
- Contact page (`/contact`): visitors can write without an account; spam protection (hidden honeypot field, 5 messages per hour per address); messages are stored with the writer's language and shown to admins under Support Requests, where admins can reply by email and set a status; admins get an in-app notification.
- Pricing page (`/pricing`): reads the live fees from the admin's Platform Fees settings, so it never shows a fee that isn't applied.
- Chapa payments (code complete, **switched off until keys are added**):
  - The client pays per milestone, or the full amount of a fixed-price contract, through Chapa checkout (cards, Telebirr, CBE Birr and other methods Chapa offers).
  - A payment only counts after the server asks Chapa's verify API and the amount and currency match exactly. The return page, Chapa's callback and the webhook all trigger the same check, and repeats are harmless.
  - Webhooks need a valid Chapa signature, and even then the payload isn't trusted.
  - A paid milestone becomes "Funded", stays funded through revisions, and both sides are notified in their own language. Every confirmed payment is recorded with Chapa's reference.
  - Hourly contracts and automatic payouts to freelancers are not included; transfers to freelancers are done manually by the team.
- Tests: 13 new (74 in total, all passing), including the full payment flow against a fake Chapa server: wrong amounts, bad signatures, double confirmations, and unknown references.

**To switch payments on:** add `CHAPA_SECRET_KEY` (test key first: `CHASECK_TEST-…`) and `CHAPA_WEBHOOK_SECRET` in Render's Environment settings, and set the webhook URL in the Chapa dashboard to `https://eco-digital-hub.onrender.com/api/webhooks/chapa`. Before taking real money, get legal advice on holding client funds; Telebirr and SantimPay direct integrations still need merchant contracts.

## 6c. Stage 4: bank and mobile-money transfers with receipts

**Completed**
- Admins add the business's receiving accounts under **Admin → Payments**: telebirr, CBE Birr, M-PESA and other wallets, or any of 27 Ethiopian banks (names from logo.et's bank list). Each account has the holder name, number, currency, optional instructions and an uploaded logo. Accounts can be hidden at any time.
- Clients pay for a milestone, or a whole fixed-price contract. On the contract page they:
  1. pick one of the listed accounts in the contract's currency (the number has a copy button);
  2. send exactly the amount shown;
  3. enter the transaction number from their receipt and upload a screenshot or PDF of it.
- Nothing is marked paid automatically. The receipt goes to the admin queue with the screenshot shown next to it. The admin must tick "I checked the account" before approving. Approval funds the milestone and tells both sides; rejection sends the client a reason, and they can submit again.
- Safeguards:
  - The same transaction number can't be used twice.
  - An item can't be paid again while a receipt for it is waiting.
  - Receipts are visible only to the paying client and admins.
  - Only images and PDFs are accepted, checked by file content.
  - All actions are recorded in the audit log.
- **Uploads now survive restarts on Render.** On Render, uploaded files are stored in PostgreSQL instead of the temporary disk. This covers receipts, logos, portfolio files, attachments and avatars. Files saved earlier on disk can still be read if they exist.
- Tests: 8 new (82 total, all passing), run with database storage switched on.

**Limitations:** admins check transfers by hand; there is no automatic bank or telebirr confirmation. The free PostgreSQL plan has 1 GB of space, which holds a few thousand receipt screenshots; move to object storage or a paid plan as usage grows.

## 6d. Email verification without an email service

Verification emails can't be sent until an email service (SMTP) is configured, so new users were stuck as "unverified" and clients couldn't post jobs. Verification is now only required when `SMTP_HOST` is set (or `REQUIRE_EMAIL_VERIFICATION=true`). Once an email service is added, it switches back on automatically: anyone who signed up without verifying is asked to verify and can use "Resend link".

## 7. Remaining configuration requirements

1. Repository access to the existing site, for the merge.
2. Production PostgreSQL, a persistent upload volume or bucket, and a domain with HTTPS.
3. SMTP credentials (for example Postmark, SES or Mailgun) and a sender domain with SPF and DKIM.
4. Payment provider merchant accounts and sandbox keys (Chapa, Telebirr, SantimPay), plus legal advice on holding client funds. The spec requires an authorized escrow or custody provider where needed.
5. Terms of Service and Privacy Policy text approved by a lawyer. The current pages are clearly marked placeholders.
6. Error monitoring DSN and a backup schedule (see `README.md` §6).

## 8. Production deployment status

**Ready to deploy, not deployed.** The build, migrations, seed and tests all pass. Deployment needs the infrastructure in §7, items 2 and 3, and the steps in `README.md` §4.
