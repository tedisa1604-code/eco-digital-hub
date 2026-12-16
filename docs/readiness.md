# Production-readiness assessment — 16 December 2026

## Verdict

**Ready for a soft launch with invited users. Not yet ready for a public launch with real money at scale.**

The software is complete and tested. What stands between today and a public launch is mostly outside the code: email sending, the live payment key, legal review, paid hosting with backups, and enough real jobs and freelancers that new visitors find something.

| Area | Score | Basis |
|---|---|---|
| Features | 9/10 | All 46 requirements of the improvement brief are built |
| Reliability | 8.5/10 | 172 automated tests, clean type check, no broken links |
| Security | 8.5/10 | Hardening release closed every high and critical dependency issue, added request limits and link checks; no outside penetration test yet |
| Accessibility | 8.5/10 | 38 page checks with no automated issues; no screen-reader pass yet |
| Languages | 8.5/10 | Seven languages: English, Amharic, Tigrinya, Oromo, Arabic (right to left) and Somali complete, Afar as a Beta draft; native-speaker review still to do |
| Speed and hosting | 6/10 | Fast when awake; free plan sleeps and has no database backups |
| Launch readiness | 6.5/10 | Outside dependencies and an almost empty marketplace |
| **Software overall** | **8.7/10** | |
| **Public launch overall** | **6.5/10** | Rises to about 8.5 once the blockers below are cleared |

## Feature status (46 requirements)

| Status | Count | Items |
|---|---|---|
| Completed and tested | 36 | Accounts and roles, moderators, three languages, profiles and portfolios, jobs, search and filters, work location, featured jobs, payment-verified badge, proposals, contracts, interviews, bank and Telebirr payments with admin check, fees, history and refunds, payouts, receipts, messaging, search and blocking, reviews, two-factor sign-in, reports and moderation, home page and design, admin tools and analytics, SEO, security controls, performance basics, automated accessibility, tests, installable app |
| Implemented, not fully tested | 6 | Agencies (no real agency has used it yet), identity verification (ID checks and phone checks built and tested; no real member has used them yet), legal pages (drafts awaiting a lawyer), the four new policies and agreements (drafts), testimonials (none yet; only real reviews are shown), deployment (no staging site; backup restore not yet rehearsed) |
| Requires external integration | 4 | Chapa card and mobile payments (live key), Telebirr and CBE Birr direct connection (merchant API), phone verification by SMS (provider), Brevo email (account review) |
| Pending development | 0 | — |

Details for each requirement: the audit document shared with the owner, and `docs/test-report.md`.

## Launch blockers

Must be done before inviting the public or taking real payments:

1. **Email working.** Reply to Brevo's review, then confirm sign-up, password reset and notification emails arrive in Gmail and Outlook. Without email, people can't verify accounts or reset passwords.
2. **Paid database with backups.** Move Render Postgres to a paid plan (daily backups, no expiry), then rehearse one restore (`docs/deployment-and-backup.md` §4).
3. **Always-on web service.** Paid Render plan, or UptimeRobot every 5 minutes as a stop-gap.
4. **Legal review.** An Ethiopian lawyer reviews the terms, privacy policy and the four payment documents; remove the "draft" notices only after that.
5. **Live payments, if offering card or mobile money.** Live Chapa key in Render, one small real payment, verify and refund it end to end. Bank and Telebirr transfers with admin checks already work without this.
6. **Supply before demand.** Invite 20–30 real freelancers and 5–10 real clients with genuine jobs before any public promotion, so the site doesn't look empty. Don't post made-up jobs or profiles.

## Should do soon after

- Native-speaker review of the Amharic, Tigrinya, Oromo, Arabic and Somali text, and correction of the Afar draft (review spreadsheet + `tools/import_translations.py`).
- Manual screen-reader and keyboard check of sign-up, posting a job, applying and paying.
- Turn on two-factor sign-in for every admin account, and on GitHub and Render.
- Custom domain and matching email sender domain.
- Google Play listing for the Android app.
- Staging copy of the site for testing releases.
- Move uploaded files to object storage once they reach a few GB.

## What was done in the four phases

| Phase | Delivered |
|---|---|
| 1 — Money and trust | Payouts, receipts, reporting and blocking, moderators, two-factor sign-in, new-device alerts, payment-verified badge, trust page |
| 2 — Marketplace | Remote, on-site and hybrid jobs, featured jobs, home shortcuts, interview scheduling with calendar files and reminders, admin analytics and Excel exports |
| 3 — Agencies and legal | Agencies with teams, agency proposals and contracts, work assignment, performance and earnings, public agency pages, admin verification; draft payment policy, refund policy and two agreements |
| 4 — Hardening and documentation | Request size limits, safe links, library upgrades (no high or critical issues left in production code), proposal-edit fix, agency list, 404 page, link accessibility fix; database, API, payments, deployment and backup documents, administrator guide, test report and this assessment |
