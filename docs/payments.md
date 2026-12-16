# Payments, fees, refunds and payouts

Eco Digital Hub records money that moves between clients, freelancers and the platform. **The site never holds or moves money itself.** Card and mobile payments go through Chapa; bank and Telebirr transfers go straight to the platform's accounts and are checked by an admin; payouts and refunds are sent by the team outside the site and then recorded with their reference. There is no escrow, and the site does not promise one.

Code: `src/lib/payments/` (checkout, verification, manual transfers, fees, history), `src/lib/payouts.ts` (balances and withdrawals), routes under `/api/contracts/:id/payments`, `/api/webhooks/chapa`, `/api/admin/payments`, `/api/me/withdrawals` and `/api/admin/withdrawals`.

## 1. What a payment pays for

A payment is always for one contract item:

- **Fixed-price contract without milestones:** one payment for the whole contract.
- **Milestone contract:** one payment per milestone. A paid milestone becomes **funded**.
- **Hourly contracts** are not paid through the site yet.

An item that is already paid, or has a bank receipt waiting for an admin, can't be paid again (`payableItems`).

## 2. Fees

Fees come from the active rows in **Admin › Fees** (`platform_fees`). Defaults: **3% client fee** and **5% freelancer fee**.

For an item of amount *A* (rounded to the cent):

| Figure | Formula | Example, A = ETB 10,000 |
|---|---|---|
| Client pays | A + 3% | ETB 10,300 |
| Freelancer receives | A − 5% | ETB 9,500 |
| Platform keeps | client fee + freelancer fee | ETB 800 |

The quote is stored on the payment (`fee_percent`, `fee_amount`, `freelancer_net`), so later fee changes never alter past payments.

## 3. Paying by card or mobile money (Chapa)

Status: built and tested against a fake Chapa server; **needs the live `CHAPA_SECRET_KEY` in Render** before real use. A key starting `CHASECK_TEST` runs in Chapa's test mode.

1. The client presses **Pay** on the contract. The server creates a `payments` row with status `pending` and a random reference `edh-…`, then asks Chapa for a checkout page.
2. The client pays on Chapa's page and comes back to the contract.
3. The payment is confirmed only after the server asks Chapa's **verify API** and gets `success` **with the exact amount and currency**. This check runs on the return page, on Chapa's callback and on the signed webhook; it is safe to repeat.
4. A mismatch in amount or currency is never marked paid: it is logged and written to the audit log as `payment.mismatch` for an admin to look at.
5. Once confirmed (`markCompleted`), in one database transaction: the payment becomes `completed`, a `charge` row is added to `payment_transactions`, and the milestone becomes `funded`. Both sides get a notification. A second confirmation of the same payment does nothing.

Webhook: `POST /api/webhooks/chapa`, checked with `CHAPA_WEBHOOK_SECRET` (HMAC). Even with a valid signature the payload is not trusted; the server re-checks with the verify API.

## 4. Paying by bank or Telebirr transfer

Status: completed and tested; in use.

1. Admins list the platform's receiving accounts in **Admin › Payments › Accounts** (bank or wallet, account name and number, currency, logo).
2. The client chooses an account, sends the money from their bank or phone, then uploads a **screenshot or PDF of the receipt** and the **transaction number**.
3. The payment is saved as `pending` with provider `manual`. The same transaction number can't be submitted twice for the same account.
4. An admin opens **Admin › Payments**, compares the receipt with the bank or Telebirr statement, and **approves** or **rejects** it with a note. Only approval marks it completed (same `markCompleted` step as above).

Never approve from the screenshot alone: check that the money actually arrived in the account.

## 5. Receipts and history

- Every confirmed payment has a printable receipt at `/receipt/:id`, visible only to the payer, the freelancer and admins.
- Clients and freelancers see their history, totals and a six-month chart on the dashboard; they can download it as CSV.
- Admins can export payments, payouts and disputes as CSV or Excel from **Admin › Reports**.

## 6. Refunds

The site does not send refunds. When a refund is agreed (for example after a dispute):

1. The team sends the money back to the client from the platform's bank or Telebirr account.
2. An admin opens the payment and records the **refund reference** and a reason.
3. The payment becomes `refunded`, a `refund` transaction is added, and a funded milestone goes back to `pending`. Both sides are notified.

Policy text: `/legal/refund-policy` (draft, awaiting legal review). Refunds aim to be sent within 10 working days of the decision.

## 7. Freelancer balances and payouts

A freelancer's money for a payment becomes **available** when the client approves the work: an approved or paid milestone, or a completed fixed-price contract. Until then it shows as **pending**.

`available = released payments − requested, approved and paid withdrawals`, worked out per currency inside a locked transaction so two requests can't overdraw.

1. The freelancer requests a payout in **Dashboard › Payouts** to a bank account or a Telebirr number. Minimum: **ETB 100** or **USD 5**. One open request per currency.
2. The team sends the money outside the site, then an admin chooses **Mark as sent** in **Admin › Payouts** with the transfer reference; the request becomes `paid` and the freelancer is notified. Or the admin **rejects** it with a reason, and the amount becomes available again.

Statuses: `requested → paid`, or `rejected` (the table also allows `approved` for a future two-step review). On the freelancer's own pages the account number is masked; admins see the full details so they can send the money. The aim is to pay within 3 working days of the request.

## 8. Statuses at a glance

| Table | Statuses |
|---|---|
| `payments` | `pending`, `completed`, `failed`, `refunded` |
| `payment_transactions.type` | `charge`, `refund`, `payout`, `fee` |
| `withdrawals` | `requested`, `approved`, `rejected`, `paid` |
| `milestones` | `pending`, `funded`, `submitted`, `approved`, `paid` |

## 9. Rules that must not change

- Nothing is marked paid without Chapa's verified confirmation or an admin's approval after checking the statement.
- Test data never goes into the live database.
- Don't add wording that promises escrow, guaranteed payment or held funds until a licensed arrangement exists.

## 10. Testing

Payment tests run against a fake Chapa server (`tests/stage3.test.ts` for Chapa, `stage5` for bank receipts and refunds, `stage9` for balances and payouts): start the app with `CHAPA_API_BASE=http://localhost:3199/v1 CHAPA_SECRET_KEY=CHASECK_TEST-fake CHAPA_WEBHOOK_SECRET=whsec-test`, then `TEST_CHAPA=1 npx vitest run`. They cover checkout, verify, amount mismatch, repeated webhooks, bank receipts, approval and rejection, refunds, balances and payouts.
