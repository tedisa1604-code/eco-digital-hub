import "server-only";
import { and, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, randomToken } from "@/lib/auth";
import { HttpError } from "@/lib/api";

const s = schema;
/** Everything the platform holds about one person, as plain JSON (no password or session secrets). */
export async function exportUserData(userId: string) {
  const [u] = await db.select({ id: s.users.id, email: s.users.email, fullName: s.users.fullName, phone: s.users.phone, country: s.users.country, city: s.users.city,
    region: s.users.region, address: s.users.address, gender: s.users.gender, dateOfBirth: s.users.dateOfBirth, primaryRole: s.users.primaryRole,
    preferredLanguage: s.users.preferredLanguage, emailVerifiedAt: s.users.emailVerifiedAt, termsAcceptedAt: s.users.termsAcceptedAt,
    lastLoginAt: s.users.lastLoginAt, createdAt: s.users.createdAt }).from(s.users).where(eq(s.users.id, userId));
  const contracts = await db.select().from(s.contracts).where(or(eq(s.contracts.clientId, userId), eq(s.contracts.freelancerId, userId)));
  const cIds = contracts.map((c) => c.id);
  const convs = await db.select().from(s.conversations).where(or(eq(s.conversations.clientId, userId), eq(s.conversations.freelancerId, userId)));
  const [clientProfile, freelancerProfile, portfolio, jobs, proposals, sent, reviewsWritten, reviewsReceived, payments, notifications, tickets, roles, sessions] = await Promise.all([
    db.select().from(s.clientProfiles).where(eq(s.clientProfiles.userId, userId)),
    db.select().from(s.freelancerProfiles).where(eq(s.freelancerProfiles.userId, userId)),
    db.select().from(s.portfolios).where(eq(s.portfolios.freelancerId, userId)),
    db.select().from(s.jobs).where(eq(s.jobs.clientId, userId)),
    db.select().from(s.proposals).where(eq(s.proposals.freelancerId, userId)),
    convs.length ? db.select().from(s.messages).where(inArray(s.messages.conversationId, convs.map((c) => c.id))) : [],
    db.select().from(s.reviews).where(eq(s.reviews.reviewerId, userId)),
    db.select().from(s.reviews).where(eq(s.reviews.revieweeId, userId)),
    cIds.length ? db.select({ id: s.payments.id, contractId: s.payments.contractId, amount: s.payments.amount, currency: s.payments.currency, status: s.payments.status,
      provider: s.payments.provider, reference: s.payments.payerReference, feeAmount: s.payments.feeAmount, freelancerNet: s.payments.freelancerNet,
      createdAt: s.payments.createdAt, verifiedAt: s.payments.verifiedAt, refundedAt: s.payments.refundedAt }).from(s.payments).where(inArray(s.payments.contractId, cIds)) : [],
    db.select().from(s.notifications).where(eq(s.notifications.userId, userId)),
    db.select().from(s.supportTickets).where(eq(s.supportTickets.userId, userId)),
    db.select({ role: s.userRoles.role, grantedAt: s.userRoles.grantedAt }).from(s.userRoles).where(eq(s.userRoles.userId, userId)),
    db.select({ createdAt: s.sessions.createdAt, ip: s.sessions.ip, userAgent: s.sessions.userAgent, expiresAt: s.sessions.expiresAt }).from(s.sessions).where(eq(s.sessions.userId, userId)),
  ]);
  return { exportedAt: new Date().toISOString(), account: u, roles, clientProfile: clientProfile[0] ?? null, freelancerProfile: freelancerProfile[0] ?? null,
    services: await db.select().from(s.services).where(eq(s.services.freelancerId, userId)),
    portfolio, jobs, proposals, contracts, conversations: convs, messages: sent, reviewsWritten, reviewsReceived, payments, notifications, supportTickets: tickets, signedInDevices: sessions };
}

const BUSY = ["pending_acceptance", "active", "submitted_for_review", "revision_requested", "disputed"] as const;

/**
 * Deletes an account the way the Privacy Policy describes: personal details are erased and the person can no longer sign in,
 * while contracts, payments, invoices and reviews stay (anonymised) because the other party and the law need them.
 */
export async function deleteAccount(userId: string) {
  const busy = await db.select({ id: s.contracts.id }).from(s.contracts)
    .where(and(or(eq(s.contracts.clientId, userId), eq(s.contracts.freelancerId, userId)), inArray(s.contracts.status, [...BUSY]))).limit(1);
  if (busy.length) throw new HttpError(409, "Finish or cancel your active contracts before deleting your account");
  const pay = await db.select({ id: s.payments.id }).from(s.payments).where(and(eq(s.payments.payerId, userId), eq(s.payments.status, "pending"))).limit(1);
  if (pay.length) throw new HttpError(409, "You have a payment waiting for review. Please wait until it is checked");
  const roles = await db.select().from(s.userRoles).where(and(eq(s.userRoles.userId, userId), eq(s.userRoles.role, "admin")));
  if (roles.length) throw new HttpError(409, "Administrator accounts can't be deleted here");

  const unusable = await hashPassword(randomToken());
  await db.transaction(async (tx) => {
    await tx.update(s.users).set({ email: `deleted-${userId}@deleted.invalid`, fullName: "Deleted user", phone: null, city: null, region: null, address: null,
      gender: null, dateOfBirth: null, avatarUrl: null, passwordHash: unusable, status: "deactivated", emailVerifiedAt: null, deletedAt: new Date() }).where(eq(s.users.id, userId));
    await tx.update(s.freelancerProfiles).set({ title: null, bio: null, experience: null, education: null, certifications: null, portfolioUrl: null, linkedinUrl: null,
      otherLinks: [], serviceDescription: null, searchVisible: false }).where(eq(s.freelancerProfiles.userId, userId));
    await tx.update(s.clientProfiles).set({ organization: null, hiringNeeds: null, website: null, description: null, contactPerson: null }).where(eq(s.clientProfiles.userId, userId));
    await tx.update(s.jobs).set({ status: "closed" }).where(and(eq(s.jobs.clientId, userId), inArray(s.jobs.status, ["draft", "open", "paused"])));
    await tx.update(s.proposals).set({ status: "withdrawn" }).where(and(eq(s.proposals.freelancerId, userId), inArray(s.proposals.status, ["submitted", "viewed", "shortlisted", "interviewing"])));
    await tx.delete(s.portfolios).where(eq(s.portfolios.freelancerId, userId));
    await tx.delete(s.services).where(eq(s.services.freelancerId, userId));
    await tx.delete(s.savedJobs).where(eq(s.savedJobs.userId, userId));
    await tx.delete(s.freelancerSkills).where(eq(s.freelancerSkills.userId, userId));
    await tx.delete(s.notifications).where(eq(s.notifications.userId, userId));
    await tx.delete(s.authTokens).where(eq(s.authTokens.userId, userId));
    await tx.delete(s.sessions).where(eq(s.sessions.userId, userId));
  });
}
