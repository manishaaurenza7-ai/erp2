"use client";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useLogo } from "@/lib/logo";
import { peekNumber, useMeta, useSettings } from "@/lib/store";
import { DOC_TYPE_LABELS, type DocType } from "@/lib/types";

export default function Dashboard() {
  const { settings: s } = useSettings();
  const { custom } = useLogo();
  const [meta] = useMeta();
  const checks = [
    { ok: !!(s.registeredName || s.companyName), label: "Company name", href: "/settings" },
    { ok: !!s.address && !!s.city && !!s.state, label: "Registered address", href: "/settings" },
    { ok: !!s.gstin, label: "GSTIN", href: "/settings" },
    { ok: !!s.bankName && !!s.accountNumber, label: "Bank details", href: "/settings" },
    { ok: custom, label: "Company logo uploaded (default logo in use otherwise)", href: "/settings" },
    { ok: meta.lastBackup > 0, label: "First JSON backup taken", href: "/backup" },
  ];
  const types: DocType[] = ["QTN", "PI", "INV", "PO", "VB"];
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Aurenza Academy ERP — Phase 1 foundation" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-semibold">Setup checklist</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                {c.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-slate-300" />}
                <span className={c.ok ? "text-slate-500" : ""}>{c.label}</span>
                {!c.ok && <Link href={c.href} className="ml-auto text-brand-700 underline">Complete</Link>}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold">Next document numbers</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {types.map((t) => (
              <li key={t} className="flex justify-between"><span className="text-slate-500">{DOC_TYPE_LABELS[t]}</span><span className="font-mono">{peekNumber(t)}</span></li>
            ))}
          </ul>
        </div>
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold">Sales, purchase and tax figures</h2>
          <p className="mt-1 text-sm text-slate-500">
            There is no transaction data yet, so no figures are shown. The full dashboard (sales, invoices, outstanding, GST, charts and date filters) is built in Phase 4
            and will calculate only from saved records.
          </p>
        </div>
      </div>
    </>
  );
}
