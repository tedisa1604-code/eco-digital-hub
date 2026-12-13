import { pageUser } from "@/lib/session-guard";
export default async function Reports() {
  await pageUser("admin");
  const R = [["users", "Users", "All accounts with role, status and verification"], ["jobs", "Jobs", "All job postings with budget and status"],
    ["proposals", "Proposals", "All proposals with bids and status"], ["contracts", "Contracts", "All contracts with amount, type and status"], ["payments", "Payments", "Payment records (empty until a provider is live)"]];
  return (<div className="max-w-3xl space-y-4">
    <h1 className="text-2xl">Reports and exports</h1>
    <p className="text-sm">Downloads are CSV files that open directly in Excel or Google Sheets. Each export is recorded in the audit log.</p>
    <ul className="grid gap-4 sm:grid-cols-2">{R.map(([k, t, d]) => (
      <li key={k} className="card space-y-3 p-5"><h2 className="text-base">{t}</h2><p className="text-sm">{d}</p>
        <a href={`/api/admin/export/${k}`} className="btn-secondary no-underline">Download CSV</a></li>))}</ul>
  </div>);
}
