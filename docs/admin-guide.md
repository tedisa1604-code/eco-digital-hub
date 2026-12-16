# Administrator guide

For the people who run Eco Digital Hub day to day. Sign in at the site and choose **Admin** (or go to `/admin`). Every admin action is recorded in **Security & Audit Logs** with who did it and when.

## Your own account first

- Turn on **two-factor sign-in**: **Account Security → Two-factor sign-in**, scan the code with an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis) and keep the 10 recovery codes somewhere safe and offline. Every admin should do this.
- Use a long password used nowhere else. You'll get an email and notification when your account signs in on a new device.
- Never share an admin account. Give each person their own (see "Roles" below).

## Daily checks (10 minutes)

| Where | What to do |
|---|---|
| **Overview** | Look at new sign-ups, open jobs and anything flagged |
| **Payments** | Check each bank/Telebirr receipt waiting for review (below) |
| **Payouts** | Send new payout requests and mark them as sent, or reject them |
| **Moderation** | Handle new reports about users, jobs and messages |
| **Disputes** | Respond to new disputes |
| **Support Requests** | Answer tickets and contact-form messages |

## Payments: approving a bank or Telebirr receipt

1. Open **Payments**. Each waiting item shows the client, the contract, the amount, the account they say they paid into, the transaction number and the receipt image.
2. Open the **real** bank or Telebirr statement for that account and find the transaction number and amount.
3. Only if the money is there, with the same amount: **Approve**. The milestone becomes funded and both sides are told.
4. If it's missing, wrong or the receipt looks edited: **Reject** with a short reason the client will see.

Never approve from the screenshot alone. A payment approved by mistake has to be refunded by hand.

**Receiving accounts:** under **Payments → Accounts** you add, edit or switch off the bank and wallet accounts clients can pay into. Switch an account off rather than deleting it, so old payments still show where they went.

**Refunds:** when a refund is agreed, send the money back from the platform's account first, then open the payment and record the refund reference and the reason. See `docs/payments.md`.

## Payouts to freelancers

1. **Payouts** lists requests. The freelancer's available balance has already been checked.
2. Send the money from the platform's bank or Telebirr account to the details shown.
3. Choose **Mark as sent** and enter the transfer reference. The freelancer is notified.
4. If something is wrong (for example the account name doesn't match the freelancer), choose **Reject** with a reason instead; the amount goes back to their available balance.

Aim: within 3 working days of the request. Minimum payout ETB 100 or USD 5.

## Users

**User Management** lets you search by name or email and:

- **Verify** a freelancer or client after checking their documents (shows the verified badge).
- **Suspend** an account that breaks the rules; they're signed out and can't sign in. Set them back to active to undo.
- **Confirm email** for someone who can't receive the verification email.
- **Roles:** make someone a **Moderator** (handles reports, jobs and reviews only) or an **Admin** (everything). Give the smallest role that does the job, and remove it when they stop helping.

## Jobs, reviews and moderation

- **Job Management:** remove a job that breaks the rules (spam, scams, illegal work, contact details to get around the platform). The client sees the reason. **Feature** a good job for 3–30 days to show it first.
- **Reported Reviews:** hide a review that is abusive or off-topic; don't hide one just because it's negative.
- **Moderation:** each report shows what was reported and why. Choose an action (warn, remove content, suspend) or dismiss it, and add a note. The decision is recorded.

## Disputes

Read both sides and the contract messages and deliveries in **Disputes**, ask for anything missing, then resolve with a written decision. If money goes back to the client, record the refund as above. Policy: `/legal/disputes`.

## Agencies

**Agencies** lists every agency with its owner and team size. **Verify** one after checking it's a real team (for example a business licence or work samples). Renaming an agency removes its verified badge until you check it again.

## Fees and categories

- **Platform Fees:** currently 3% (client) and 5% (freelancer). A change applies only to new payments. Update the Pricing page text and the legal pages if you change the rates.
- **Categories:** add, rename or hide categories and their skills. Hide rather than delete a category that jobs already use.

## Reports, exports and backups

- **Reports & Exports:** monthly charts and CSV or Excel downloads of users, jobs, contracts, payments, payouts and disputes. Exports contain personal data: store them privately and delete them when done.
- **System:** health of the database, email and payments set-up, plus **Download backup (JSON)**. Download one weekly while the database is on the free plan, and keep it somewhere private. See `docs/deployment-and-backup.md` for full backups.

## Things only the owner can do (outside the site)

- Reply to Brevo when they review the sending account; without Brevo, emails don't go out.
- Add the live Chapa key in Render, and keep the Chapa dashboard login safe.
- Get the legal pages reviewed by an Ethiopian lawyer before removing the "draft" notices.
- Upgrade the Render plan or set up UptimeRobot so the site doesn't sleep.
- Keep the GitHub and Render accounts protected with two-factor sign-in.

## If something goes wrong

| Problem | First step |
|---|---|
| Site won't load | Wait 60 seconds (it may be waking up), then check Render → Logs |
| Emails not arriving | Admin › System shows email status; check Brevo's dashboard for blocks or a paused account |
| A payment says paid but the money isn't there | Don't pay out. Check the audit log for who approved it, then contact the client |
| An admin account may be compromised | Suspend it from another admin account, change its password, and check Security & Audit Logs |
| A bad release | Render → Events → Rollback to the previous deploy |
