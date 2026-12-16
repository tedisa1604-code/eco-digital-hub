# API reference

Generated from the route files in `src/app/api` by `tools/gen_api.py`; regenerate after adding routes.

All endpoints return JSON. Errors look like `{"error": "message", "details": {...}}` with the message in the caller's language.

Common rules for every endpoint:

- **Sessions:** a signed-in user carries the `edh_session` cookie (httpOnly, Secure, SameSite=Lax). There are no API keys.
- **CSRF:** every POST, PUT, PATCH and DELETE must come from the site's own origin (`Origin` header checked); webhooks are exempt because the provider signs them.
- **Validation:** request bodies are checked with Zod schemas in `src/lib/validators.ts` (named below). A failed check returns **422** with field messages.
- **Size limits:** JSON bodies over 1 MB return **413**; multipart uploads over the media limit (25 MB + 1 MB) return **413** before they are read.
- **Rate limits:** stored in Postgres per user or IP; going over returns **429**. The column shows the count allowed per window.
- **Status codes:** 200/201 success · 400 bad JSON · 401 not signed in · 403 not allowed · 404 not found · 409 conflict with current state · 413 too large · 415 wrong file type · 422 invalid fields · 429 too many requests · 500 server error (details only in the server log).

149 endpoints in 120 routes.

## admin

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/admin/agencies/:id` | roles: admin | inline schema | — |
| GET | `/api/admin/audit` | roles: admin | — | — |
| GET | `/api/admin/backup` | roles: admin | — | — |
| GET | `/api/admin/categories` | roles: admin | — | — |
| POST | `/api/admin/categories` | roles: admin | inline schema | — |
| PATCH | `/api/admin/categories/:id` | roles: admin | inline schema | — |
| PATCH | `/api/admin/contact/:id` | roles: admin | inline schema | — |
| GET | `/api/admin/contracts` | roles: admin | — | — |
| GET | `/api/admin/disputes` | roles: admin | — | — |
| POST | `/api/admin/disputes/:id` | roles: admin | disputeResolveSchema | — |
| GET | `/api/admin/export/:type` | roles: admin | — | — |
| PATCH | `/api/admin/fees/:id` | roles: admin | inline schema | — |
| GET | `/api/admin/id-verifications` | roles: admin | — | — |
| POST | `/api/admin/id-verifications/:id` | roles: admin | idDecisionSchema | — |
| GET | `/api/admin/id-verifications/:id/file/:which` | roles: admin | — | — |
| GET | `/api/admin/jobs` | roles: admin, moderator | — | — |
| POST | `/api/admin/jobs/:id` | roles: admin, moderator | inline schema | — |
| POST | `/api/admin/jobs/:id/feature` | roles: admin | inline schema | — |
| POST | `/api/admin/payment-accounts` | roles: admin | multipart form | — |
| PATCH | `/api/admin/payment-accounts/:id` | roles: admin | multipart form | — |
| POST | `/api/admin/payments/:id/refund` | roles: admin | inline schema | — |
| POST | `/api/admin/payments/:id/review` | roles: admin | inline schema | — |
| GET | `/api/admin/reviews` | roles: admin, moderator | — | — |
| POST | `/api/admin/reviews/:id` | roles: admin, moderator | inline schema | — |
| GET | `/api/admin/support` | roles: admin | — | — |
| POST | `/api/admin/support/:id` | roles: admin | ticketReplySchema | — |
| GET | `/api/admin/users` | roles: admin | — | — |
| PATCH | `/api/admin/users/:id` | roles: admin | inline schema | — |
| POST | `/api/admin/users/:id/phone` | roles: admin | inline schema | — |
| POST | `/api/admin/users/:id/role` | roles: admin | inline schema | — |
| POST | `/api/admin/users/:id/verify` | roles: admin | inline schema | — |
| POST | `/api/admin/users/:id/verify-email` | roles: admin | — | — |
| POST | `/api/admin/withdrawals/:id` | roles: admin | Act | — |

## agencies

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/agencies` | roles: freelancer (verified email) | agencyInput | 5/24 h |
| POST | `/api/agencies/invites/:agencyId` | roles: freelancer | inline schema | — |
| POST | `/api/agencies/leave` | roles: freelancer | — | — |
| DELETE | `/api/agencies/mine` | roles: freelancer | — | — |
| PATCH | `/api/agencies/mine` | roles: freelancer | agencyInput | — |
| POST | `/api/agencies/mine/invites` | roles: freelancer (verified email) | inline schema | 30/24 h |
| POST | `/api/agencies/mine/members/:userId` | roles: freelancer | inline schema | — |

## auth

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/auth/change-password` | signed in | changePasswordSchema | 5/15 min |
| POST | `/api/auth/forgot-password` | public | forgotSchema | 10/1 h; 3/1 h |
| POST | `/api/auth/login` | public | loginSchema | 30/15 min; 8/15 min |
| POST | `/api/auth/login/2fa` | public | inline schema | 30/15 min; 6/15 min |
| POST | `/api/auth/logout` | public | — | — |
| GET | `/api/auth/me` | public | — | — |
| POST | `/api/auth/register` | public | registerSchema | 10/1 h |
| POST | `/api/auth/resend-verification` | public | inline schema | 10/1 h; 3/1 h |
| POST | `/api/auth/reset-password` | public | resetSchema | 10/1 h |
| DELETE | `/api/auth/sessions` | signed in | — | — |
| GET | `/api/auth/sessions` | signed in | — | — |
| POST | `/api/auth/verify-email` | public | inline schema | 20/1 h |

## blocks

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| DELETE | `/api/blocks` | signed in | Input | — |
| POST | `/api/blocks` | signed in | Input | 50/24 h |

## categories

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/categories` | public | — | — |

## contact

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/contact` | public | contactSchema | 5/1 h |

## contracts

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/contracts` | signed in | — | — |
| GET | `/api/contracts/:id` | signed in | — | — |
| POST | `/api/contracts/:id/assign` | roles: freelancer | inline schema | — |
| POST | `/api/contracts/:id/cancel` | signed in | cancelSchema | — |
| POST | `/api/contracts/:id/complete` | roles: client | — | — |
| POST | `/api/contracts/:id/disputes` | signed in | disputeSchema | 5/24 h |
| GET | `/api/contracts/:id/payments` | signed in | — | — |
| POST | `/api/contracts/:id/payments` | roles: client (verified email) | inline schema | 20/1 h |
| POST | `/api/contracts/:id/payments/manual` | roles: client (verified email) | multipart form | 20/1 h |
| POST | `/api/contracts/:id/respond` | roles: freelancer | respondSchema | — |
| POST | `/api/contracts/:id/reviews` | signed in | reviewSchema | — |
| POST | `/api/contracts/:id/submissions` | roles: freelancer | multipart form | 30/1 h |
| POST | `/api/contracts/:id/submissions/:sid` | roles: client | submissionReviewSchema | — |
| GET | `/api/contracts/:id/time` | signed in | — | — |
| POST | `/api/contracts/:id/time` | roles: freelancer | timeEntrySchema | 120/1 h |
| DELETE | `/api/contracts/:id/time/:entryId` | roles: freelancer | — | — |
| PATCH | `/api/contracts/:id/time/:entryId` | roles: freelancer | timeEntryEditSchema | — |
| POST | `/api/contracts/:id/time/timer` | roles: freelancer | timerSchema | — |

## conversations

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/conversations` | signed in | — | — |
| POST | `/api/conversations` | roles: client (verified email) | startConversationSchema | 40/24 h |
| GET | `/api/conversations/:id/messages` | signed in | — | — |
| POST | `/api/conversations/:id/messages` | signed in | multipart form | 120/1 h |

## cron

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/cron/deadlines` | cron secret | — | — |

## email

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/email/unsubscribe` | public | — | — |
| POST | `/api/email/unsubscribe` | public | — | — |

## files

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/files/:kind/:id` | public | — | — |

## freelancers

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/freelancers` | public | — | — |
| GET | `/api/freelancers/:id` | public | — | — |
| DELETE | `/api/freelancers/:id/shortlist` | roles: client | — | — |
| POST | `/api/freelancers/:id/shortlist` | roles: client | — | — |

## health

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/health` | public | — | — |

## interviews

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/interviews/:id` | signed in | Input | — |
| GET | `/api/interviews/:id/ics` | signed in | — | — |

## jobs

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/jobs` | public | — | — |
| POST | `/api/jobs` | roles: client | jobSchema | 20/24 h |
| DELETE | `/api/jobs/:id` | roles: client | — | — |
| GET | `/api/jobs/:id` | public | — | — |
| PATCH | `/api/jobs/:id` | roles: client (verified email) | jobSchema | — |
| DELETE | `/api/jobs/:id/attachments` | roles: client | — | — |
| POST | `/api/jobs/:id/attachments` | roles: client (verified email) | multipart form | 30/1 h |
| POST | `/api/jobs/:id/invite` | roles: client (verified email) | inline schema | 50/24 h |
| GET | `/api/jobs/:id/proposals` | roles: client, admin | — | — |
| POST | `/api/jobs/:id/proposals` | roles: freelancer (verified email) | proposalSchema | 40/24 h |
| DELETE | `/api/jobs/:id/save` | roles: freelancer | — | — |
| POST | `/api/jobs/:id/save` | roles: freelancer | — | — |
| POST | `/api/jobs/:id/status` | roles: client (verified email) | jobStatusSchema | — |

## me

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/me/2fa` | signed in | — | — |
| POST | `/api/me/2fa` | signed in | Act | 20/1 h |
| GET | `/api/me/account` | signed in | — | — |
| PATCH | `/api/me/account` | signed in | accountSchema | — |
| DELETE | `/api/me/avatar` | signed in | — | — |
| POST | `/api/me/avatar` | signed in | multipart form | 30/1 h |
| PUT | `/api/me/client-profile` | roles: client | clientProfileSchema | — |
| POST | `/api/me/delete` | signed in | inline schema | 5/1 h |
| POST | `/api/me/email-prefs` | signed in | inline schema | — |
| GET | `/api/me/export` | signed in | — | 5/1 h |
| PUT | `/api/me/freelancer-profile` | roles: freelancer | freelancerProfileSchema | — |
| GET | `/api/me/id-verification` | signed in | — | — |
| POST | `/api/me/id-verification` | signed in | multipart form | 5/24 h |
| PATCH | `/api/me/language` | public | inline schema | — |
| GET | `/api/me/payments` | signed in | — | — |
| POST | `/api/me/phone/send` | signed in | phoneStartSchema | 5/1 h; 3/1 h |
| POST | `/api/me/phone/verify` | signed in | phoneCodeSchema | — |
| GET | `/api/me/portfolio` | roles: freelancer | — | — |
| POST | `/api/me/portfolio` | roles: freelancer | portfolioSchema | — |
| DELETE | `/api/me/portfolio/:id` | roles: freelancer | — | — |
| PATCH | `/api/me/portfolio/:id` | roles: freelancer | portfolioSchema | — |
| POST | `/api/me/portfolio/:id/attachments` | roles: freelancer | multipart form | 30/1 h |
| GET | `/api/me/withdrawals` | roles: freelancer | — | — |
| POST | `/api/me/withdrawals` | roles: freelancer (verified email) | Req | 10/24 h |

## moderation

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/moderation/reports/:id` | roles: admin, moderator | Input | — |

## notifications

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/notifications` | signed in | — | — |
| POST | `/api/notifications` | signed in | inline schema | — |

## payment-accounts

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/payment-accounts/:id/logo` | public | — | — |

## payments

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/payments/:id/proof` | signed in | — | — |

## proposals

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/proposals/:id` | signed in | — | — |
| PATCH | `/api/proposals/:id` | signed in | proposalEditSchema, clientProposalActionSchema | — |
| POST | `/api/proposals/:id/hire` | roles: client (verified email) | hireSchema | — |
| POST | `/api/proposals/:id/interviews` | roles: client (verified email) | Input | 30/1 h |
| POST | `/api/proposals/:id/withdraw` | roles: freelancer | — | — |
| GET | `/api/proposals/mine` | roles: freelancer | — | — |

## push

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| DELETE | `/api/push` | signed in | inline schema | — |
| GET | `/api/push` | public | — | — |
| POST | `/api/push` | signed in | Sub | 20/1 h |

## reports

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/reports` | signed in | Input | 20/24 h |

## reviews

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/reviews/:id/reply` | signed in | reviewReplySchema | 20/1 h |
| POST | `/api/reviews/:id/report` | signed in | reportSchema | — |

## skills

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/skills` | public | — | — |

## support

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| GET | `/api/support` | signed in | — | — |
| POST | `/api/support` | signed in | ticketSchema | 10/24 h |

## webhooks

| Method | Path | Who can call | Input | Rate limit |
|---|---|---|---|---|
| POST | `/api/webhooks/brevo` | provider (signed) | — | — |
| POST | `/api/webhooks/chapa` | provider (signed) | — | — |
| GET | `/api/webhooks/chapa/callback` | provider (signed) | — | — |
