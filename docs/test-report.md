# Test report — 16 December 2026

Covers the code at the Phase 4 release (commit after `54c1c76`). All checks ran on a local copy of the site with its own database; no test data was written to the live site. Live checks are listed separately and only read pages or sent requests that change nothing.

## 1. Summary

| Check | Result |
|---|---|
| Automated tests | **172 of 172 pass** (13 test files) |
| Type check (`tsc --noEmit`) | No errors |
| Broken internal links (51 public pages crawled) | None |
| Accessibility, public pages (19 pages × English and Amharic, WCAG 2.2 AA rules) | **0 issues** after one fix (below) |
| Accessibility, admin and dashboard pages (19 pages, signed in) | **0 issues** |
| Accessibility, trust upgrade screens (profile, work diary, verification, reviews, ID checks, Trust page; English and Arabic; desktop and phone) | **0 issues**, no sideways scrolling, after one fix |
| Translation files | 2,333 keys in each of English, Amharic, Tigrinya, Oromo, Afar, Arabic and Somali; none missing, empty or left in English |
| Dependency audit, production packages | 0 critical, 0 high, 5 moderate (explained in §3) |
| Live site after release | Health check OK; new pages, limits and validation confirmed (§6) |

## 2. Automated tests

Each test sends real HTTP requests to a running copy of the site and checks the database. Payment tests use a fake Chapa server; push tests use a fake push service.

| File | Tests | Covers |
|---|---|---|
| `journeys.test.ts` | 23 | Sign-up, sign-in, verification, password reset, jobs, proposals, search, role access, security basics |
| `stage2.test.ts` | 15 | Contracts, milestones, deliveries, hourly logs, messaging, reviews, disputes, support |
| `stage3.test.ts` | 21 | Chapa checkout, verification, webhooks, amount mismatches, history, account settings, admin roles, account deletion |
| `stage5.test.ts` | 26 | Bank and Telebirr receipts, admin review, refunds, receipts privacy, uploads, SEO, sharing, email unsubscribe |
| `stage7.test.ts` | 4 | Installable app, offline page, push notifications |
| `stage8.test.ts` | 2 | Invite links, view counts, earnings summaries |
| `stage9.test.ts` | 7 | Payouts, receipts, reports and blocking, moderators, two-factor sign-in, new-device alerts, payment-verified badge |
| `stage10.test.ts` | 4 | Work location filters, featured jobs, interviews, admin analytics and Excel export |
| `stage11.test.ts` | 4 | Agencies, agency proposals and contracts, assignment, legal documents |
| `stage12.test.ts` | 8 | Request size limits, http(s)-only links, translated validation, proposal edits keep answers, agency list, sitemap, "Page not found" |
| `stage13.test.ts` | 12 | Blind reviews, one public reply, private feedback kept from the reviewee, Job Success Score and Top Rated, hourly work diary (rules, weekly limit, timer, sending and revision), phone codes (wrong tries, number change, admin call check), ID checks (pictures only, admin-only viewing, deletion after decision, rejection reason) |
| `i18n.test.ts` | 13 | Page language, saved preference, translated errors and notifications |
| `i18n-keys.test.ts` | 3 | Translation files match and are complete |

How to run: see `docs/deployment-and-backup.md` §5.

## 3. Security

**Covered by automated tests**

- Private APIs refuse signed-out requests; each role sees only its own pages and records (other users can't read or change proposals, contracts, receipts, messages or interviews).
- Cross-site requests that change data are blocked (origin check).
- Failed sign-ins, sign-ups, messages and other actions are rate-limited.
- Passwords are stored only as bcrypt hashes and never returned; reset links are one-time and sign out old sessions.
- Two-factor sign-in: wrong codes refused, recovery codes single-use, secrets encrypted.
- Uploads are checked by file content, not name; audio and video only where allowed; oversized uploads refused before they are read.
- JSON requests over 1 MB are refused, including streamed ones without a size header.
- Links in profiles and portfolios must be http or https (no `javascript:` or `data:` links).
- Chapa webhooks with a bad signature are refused; a valid one is still re-checked with Chapa; a wrong amount is never marked paid.
- Security headers are sent (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy).
- One-click unsubscribe links can't be forged.

**Fixed in this release**

| Finding | Risk | Fix |
|---|---|---|
| No size limit on JSON bodies (a 20 MB sign-in request was read in full) | Memory exhaustion / outage | 1 MB limit for JSON and webhooks; upload size checked from the header first |
| Portfolio and photo links accepted `javascript:` addresses | A stored link could run script when clicked | Only http(s) links accepted, and checked again where shown |
| Email library (nodemailer 6) had 22 known issues, 5 high | Denial of service, mail sent to wrong domain | Upgraded to 10.6.7; delivery tested against a local mail server |
| Validation library (Zod 3) high-severity memory issue | Denial of service | Upgraded to Zod 4.6.7; error messages ported and tested in all languages |
| Next.js bundled an old PostCSS; Excel export used an old unzipper and uuid | File read / zip-slip in build or import paths | Next 15.5.31 with PostCSS 8.5.35; unzipper 0.12.5, uuid 11 pinned |
| Test tools (Vitest 3) critical issue | Development machines only | Vitest 5.1.2 |

**Remaining, accepted for now**

- 5 moderate warnings in production packages, all from `glob` used inside the Excel export's zip library. The issue concerns `ignore` patterns, which this site never passes. It will clear when the Excel library updates.
- 4 more moderate warnings in development-only tools (the database migration tool's old esbuild). They don't ship to the live site.
- The content security policy still allows inline scripts (`'unsafe-inline'`), which Next.js needs without extra set-up. Links are now restricted, which removes the main way this could be abused. Moving to per-request nonces is a later improvement.
- No outside penetration test has been done.

## 4. Languages

- English, Amharic, Tigrinya, Afaan Oromoo, Qafar af (Afar, Beta), Arabic and Somali each have the same 2,333 keys; a test fails if any language misses a key, leaves it empty, changes a `{placeholder}` or still has English text.
- Tests confirm the page language tag, saved language choice across devices, translated validation and error messages, and notifications and emails in the **recipient's** language.
- Legal pages: full English text with short Amharic and Tigrinya summaries, marked as drafts.
- Arabic pages are laid out right to left (`dir="rtl"`); the header fit check and automated accessibility scans pass in Arabic and Somali on public, dashboard and admin pages.
- Not tested: review of the Amharic, Tigrinya, Oromo, Arabic and Somali wording by native speakers. Afar is a first draft shown with a Beta notice; an Afar speaker should correct it using the review spreadsheet, loaded with `tools/import_translations.py`.

## 5. Accessibility

Automated scans with axe-core (WCAG 2.0/2.1/2.2 A and AA rules plus best practice), on a phone-sized screen (390 × 844):

- **Public pages (English and Amharic):** home, jobs list and a job page, freelancers list and a profile, agencies list and an agency page, pricing, sign-in, sign-up, contact, trust and safety, app, about, how it works, categories, terms, privacy, payment policy.
- **Signed in:** admin overview, users, payments, payouts, moderation, reports, agencies, disputes, support, fees, system, jobs; dashboard notifications, security, payments, invite, interviews, messages, contracts.

One issue was found and fixed: brand-coloured links inside sentences and breadcrumbs (for example "Find work" on a job page) were told apart from the text only by colour (contrast 1.47:1). They are now underlined everywhere the pattern appeared (12 page files).

Not yet done: a manual pass with a screen reader (TalkBack or NVDA) and keyboard-only use of the main journeys.

## 6. Live checks after release (read-only)

On https://eco-digital-hub.onrender.com after the hardening release:

- `/api/health`: status ok, database ok.
- `/agencies` loads with the right title; the footer links to it; the sitemap lists it.
- A missing page returns 404 titled "Page not found".
- A 1.1 MB sign-in request is refused with 413; a normal wrong sign-in still returns "Incorrect email or password"; a bad sign-up returns field-by-field messages.
- New legal pages return 200; private pages redirect to sign-in when signed out.

## 7. Not tested, and why

| Area | Why | What's needed |
|---|---|---|
| Real Chapa payments | No live key yet | Live key in Render, then one small real payment and refund |
| Email delivery to real inboxes | Brevo account paused for review | Brevo reply; then sign-up, reset and notification emails to Gmail and Outlook |
| Telebirr and CBE Birr direct connection | Not built; needs merchant API access | Provider accounts |
| Load testing | Free hosting plan would be the limit, not the code | Run once on the paid plan before a marketing push |
| Restore from backup | Needs a second database | Restore a `pg_dump` into a new database once before launch |
| Android app package | Store account not set up | Google Play account; then test on two or three real phones |
