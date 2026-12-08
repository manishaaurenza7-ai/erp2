"use client";
import { useMemo, useState } from "react";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader, useUi } from "@/components/ui";
import PaymentFormModal, { METHODS } from "@/components/PaymentForm";
import DocumentPreview from "@/components/DocumentPreview";
import { DocFrame, SignatureBlock } from "@/components/Letterhead";
import { EmptyState, Pagination, SearchBox, SortTh, sortRows, usePaged, type Sort } from "@/components/ListTools";
import { amountInWords, formatDate, formatMoney } from "@/lib/format";
import { can, useCollection, useRole, useSettings } from "@/lib/store";
import type { Payment, SalesDoc } from "@/lib/sales";

const badge: Record<Payment["status"], string> = { Received: "bg-green-100 text-green-800", Pending: "bg-amber-100 text-amber-800", Failed: "bg-red-100 text-red-700" };

export default function PaymentsReceived() {
  const { items, remove } = useCollection<Payment>("payments");
  const { items: docs } = useCollection<SalesDoc>("salesdocs");
  const { settings: s } = useSettings();
  const [role] = useRole();
  const { toast, confirm } = useUi();
  const canWrite = can(role, "write");
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "date", dir: "desc" });
  const [form, setForm] = useState<{ open: boolean; editing: Payment | null }>({ open: false, editing: null });
  const [rcpt, setRcpt] = useState<Payment | null>(null);
  const inv = (id: string) => docs.find((d) => d.id === id);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const f = items.filter((p) => {
      const d = inv(p.invoiceId);
      return (!method || p.method === method) && (!from || p.date >= from) && (!to || p.date <= to) &&
        (!t || [p.receiptNo, p.reference, d?.number ?? "", d?.client.name ?? ""].some((x) => x.toLowerCase().includes(t)));
    });
    return sortRows(f, sort, (p, k) => (k === "amount" ? p.amount : k === "client" ? inv(p.invoiceId)?.client.name ?? "" : k === "invoice" ? inv(p.invoiceId)?.number ?? "" : String((p as unknown as Record<string, unknown>)[k] ?? "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, docs, q, method, from, to, sort]);
  const pg = usePaged(rows);
  const received = items.filter((p) => p.status === "Received");
  const total = received.reduce((a, p) => a + p.amount, 0);
  const month = new Date().toLocaleDateString("en-CA").slice(0, 7);
  const thisMonth = received.filter((p) => p.date.startsWith(month)).reduce((a, p) => a + p.amount, 0);

  const del = async (p: Payment) => {
    if (await confirm({ title: "Delete payment?", message: `Receipt ${p.receiptNo} will be removed and the invoice balance will increase by ${formatMoney(p.amount, s.currency)}.`, confirmText: "Delete", danger: true })) {
      remove(p.id);
      toast("Payment deleted.");
    }
  };
  const d = rcpt ? inv(rcpt.invoiceId) : undefined;
  const cur = d?.currency ?? s.currency;
  const after = d && rcpt ? d.total - items.filter((p) => p.invoiceId === d.id && p.status === "Received" && p.createdAt <= rcpt.createdAt).reduce((a, p) => a + p.amount, 0) : 0;

  return (
    <>
      <PageHeader title="Payments Received" subtitle="Payments against GST invoices. Balances update automatically." actions={<button className="btn btn-primary" disabled={!canWrite} onClick={() => setForm({ open: true, editing: null })}><Plus className="h-4 w-4" /> Record payment</button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[["Total received", total], ["Received this month", thisMonth]].map(([k, v]) => <div key={k as string} className="card p-4"><div className="text-xs text-slate-500">{k}</div><div className="text-lg font-semibold">{formatMoney(v as number, s.currency)}</div></div>)}
        <div className="card p-4"><div className="text-xs text-slate-500">Payments recorded</div><div className="text-lg font-semibold">{items.length}</div></div>
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <SearchBox value={q} onChange={setQ} placeholder="Search receipt, invoice, client, reference…" />
          <select className="input w-auto" value={method} onChange={(e) => setMethod(e.target.value)}><option value="">All methods</option>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          <label className="flex items-center gap-1 text-xs text-slate-500">From <input type="date" className="input w-auto py-1.5" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="flex items-center gap-1 text-xs text-slate-500">To <input type="date" className="input w-auto py-1.5" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {items.length === 0 ? <EmptyState title="No payments yet" text="Record a payment against an approved GST invoice. You can also do this from the invoice's actions menu." /> :
          rows.length === 0 ? <EmptyState title="No matching payments" text="Try changing the filters." /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr>
              <SortTh label="Receipt" k="receiptNo" sort={sort} setSort={setSort} /><SortTh label="Date" k="date" sort={sort} setSort={setSort} />
              <SortTh label="Invoice" k="invoice" sort={sort} setSort={setSort} /><SortTh label="Client" k="client" sort={sort} setSort={setSort} />
              <th className="px-4 py-2.5 text-left font-medium">Method / ref.</th><SortTh label="Amount" k="amount" sort={sort} setSort={setSort} className="text-right" />
              <th className="px-4 py-2.5 text-left font-medium">Status</th><th className="px-4 py-2.5" />
            </tr></thead>
            <tbody>{pg.slice.map((p) => (
              <tr key={p.id} className="border-t hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono text-xs">{p.receiptNo}</td><td className="px-4 py-2.5">{formatDate(p.date)}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{inv(p.invoiceId)?.number ?? "(deleted)"}</td><td className="px-4 py-2.5">{inv(p.invoiceId)?.client.name}</td>
                <td className="px-4 py-2.5">{p.method}<div className="text-xs text-slate-400">{p.reference}</div></td>
                <td className="px-4 py-2.5 text-right">{formatMoney(p.amount, inv(p.invoiceId)?.currency ?? s.currency)}</td>
                <td className="px-4 py-2.5"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[p.status]}`}>{p.status}</span></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right">
                  <button className="btn btn-ghost px-2" title="Receipt" onClick={() => setRcpt(p)}><Eye className="h-4 w-4" /></button>
                  <button className="btn btn-ghost px-2" title="Edit" disabled={!canWrite} onClick={() => setForm({ open: true, editing: p })}><Pencil className="h-4 w-4" /></button>
                  <button className="btn btn-ghost px-2 text-red-600" title="Delete" disabled={!canWrite} onClick={() => del(p)}><Trash2 className="h-4 w-4" /></button>
                </td></tr>))}</tbody>
          </table></div>)}
        <Pagination {...pg} />
      </div>
      <PaymentFormModal open={form.open} editing={form.editing} onClose={() => setForm({ open: false, editing: null })} />
      <DocumentPreview open={!!rcpt} onClose={() => setRcpt(null)} title={`Receipt ${rcpt?.receiptNo ?? ""}`} fileName={(rcpt?.receiptNo ?? "receipt").replace(/\//g, "-")}>
        {rcpt && d && (
          <DocFrame title="PAYMENT RECEIPT" subtitle={rcpt.receiptNo}>
            <div style={{ fontSize: 12, lineHeight: 1.8 }}>
              <div><b>Date:</b> {formatDate(rcpt.date)}</div>
              <div><b>Received from:</b> {d.client.name}</div>
              <div><b>Against invoice:</b> {d.number} dated {formatDate(d.date)} (total {formatMoney(d.total, cur)})</div>
              <div><b>Payment method:</b> {rcpt.method}{rcpt.reference ? ` · Ref: ${rcpt.reference}` : ""}</div>
              <div><b>Status:</b> {rcpt.status}</div>
              <div style={{ margin: "14px 0", padding: "12px 16px", background: "#faf3fb", border: "1px solid #e4bfe9", borderRadius: 6 }}>
                <div style={{ fontSize: 11, color: "#64748b" }}>Amount received</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#5c0760" }}>{formatMoney(rcpt.amount, cur)}</div>
                <div style={{ fontSize: 11 }}>{amountInWords(rcpt.amount, cur)}</div>
              </div>
              {rcpt.status === "Received" && <div><b>Balance on invoice after this payment:</b> {formatMoney(Math.max(0, after), cur)}</div>}
              {rcpt.notes && <div><b>Notes:</b> {rcpt.notes}</div>}
            </div>
            <div style={{ marginTop: 50 }}><SignatureBlock label="Received by" /></div>
          </DocFrame>)}
      </DocumentPreview>
    </>
  );
}
