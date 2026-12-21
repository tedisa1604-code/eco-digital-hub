"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/validators";
import { useT } from "@/i18n/client";

/** What both sides pay and receive, with the live fee settings and the same rounding as a real payment (lib/payments/fees). */
export function FeeCalculator({ clientPct, freelancerPct }: { clientPct: number; freelancerPct: number }) {
  const { t } = useT();
  const [amount, setAmount] = useState("10000");
  const [currency, setCurrency] = useState("ETB");
  const cents = Math.round((Number(amount) || 0) * 100);
  const clientFee = Math.round((cents * clientPct) / 100), freelancerFee = Math.round((cents * freelancerPct) / 100);
  const money = (c: number) => <span dir="ltr" className="tabular-nums">{formatMoney(c / 100, currency)}</span>;
  const row = "flex items-baseline justify-between gap-4";
  return (
    <div className="rounded-2xl bg-white p-5 text-navy sm:p-8">
      <label htmlFor="fee-amount" className="label">{t("contracts.agreed")}</label>
      <div className="flex gap-2" dir="ltr">
        <input id="fee-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 12))}
          className="input h-14 min-w-0 flex-1 text-xl font-semibold" />
        <select aria-label={t("jobs.currency")} value={currency} onChange={(e) => setCurrency(e.target.value)} className="input h-14 w-24 font-semibold"><option>ETB</option><option>USD</option></select>
      </div>
      <dl aria-live="polite" className="mt-6 space-y-3">
        <div className={row}><dt className="text-sm text-slate-600">{t("receipt.clientFee")} ({clientPct}%)</dt><dd>{money(clientFee)}</dd></div>
        <div className={`${row} border-b border-slate-200 pb-4 text-lg font-semibold`}><dt>{t("receipt.totalPaid")}</dt><dd>{money(cents + clientFee)}</dd></div>
        <div className={`${row} pt-1`}><dt className="text-sm text-slate-600">{t("receipt.freelancerFee")} ({freelancerPct}%)</dt><dd>{money(freelancerFee)}</dd></div>
        <div className={`${row} text-lg font-semibold`}><dt>{t("receipt.freelancerGets")}</dt><dd className="text-brand">{money(cents - freelancerFee)}</dd></div>
      </dl>
    </div>
  );
}
