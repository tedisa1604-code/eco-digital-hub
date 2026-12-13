import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { pageUser } from "@/lib/session-guard";
import { loadAccount } from "@/lib/profile";
import { Alert } from "@/components/ui";
import { AccountForm, AvatarUpload, ClientProfileForm } from "@/components/dash/profile-forms";
import type { SP } from "@/lib/params";

export default async function ClientSettings({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("client");
  const [u, [cp]] = await Promise.all([loadAccount(user.id), db.select().from(schema.clientProfiles).where(eq(schema.clientProfiles.userId, user.id))]);
  const welcome = (await searchParams).welcome;
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl">Account settings</h1>
      {welcome && <Alert kind="success">Welcome to Eco Digital Hub! We sent a verification link to {u.email}. Complete your profile below while you wait.</Alert>}
      <section className="card space-y-6 p-6" aria-labelledby="acc-h"><h2 id="acc-h" className="text-lg">Personal details</h2>
        <AvatarUpload name={u.fullName} url={u.avatarUrl} /><AccountForm initial={u} /></section>
      <section className="card p-6" aria-labelledby="cp-h"><h2 id="cp-h" className="mb-4 text-lg">Client profile</h2>
        <ClientProfileForm initial={cp ?? { organization: null, clientType: "individual", hiringNeeds: null }} /></section>
    </div>
  );
}
