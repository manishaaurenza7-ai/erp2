"use client";
import { useEffect, useState } from "react";
import { Field, Modal, useUi } from "./ui";
import { formatMoney } from "@/lib/format";
import { issueNumber, newId, useCollection } from "@/lib/store";
import { PAYABLE, todayISO, type Payment, type SalesDoc } from "@/lib/sales";

export const METHODS = ["Bank transfer", "UPI", "Cash", "Cheque", "Card", "Online gateway", "Other"];

export function paidFor(payments: Payment[], invoiceId: string, excludeId?: string) {
  return payments.filter((p) => p.invoiceId === invoiceId && p.status === "Received" && p.id !== excludeId).reduce((a, p) => a + p.amount, 0);
}

export default function PaymentFormModal({ open, onClose, editing, presetInvoiceId, onSaved }: { open: boolean; onClose: () => void; editing: Payment | null; presetInvoiceId?: string; onSaved?: (p: Payment) => void }) {
  const { items: docs } = useCollection<SalesDoc>("salesdocs");
  const { items: payments, add, update } = useCollection<Payment>("payments");
  const { toast } = useUi();
  const [f, setF] = useState({ invoiceId: "", date: todayISO(), method: "Bank transfer", reference: "", amount: "", status: "Received" as Payment["status"], notes: "" });
  const [errs, setErrs] = useState<string[]>([]);

  const eligible = docs.filter((d) => d.type === "INV" && (PAYABLE.includes(d.status) || d.id === editing?.invoiceId));
  const inv = docs.find((d) => d.id === f.invoiceId);
  const balance = inv ? Math.max(0, inv.total - paidFor(payments, inv.id, editing?.id)) : 0;

  useEffect(() => {
    if (!open) return;
    setErrs([]);
    if (editing) setF({ invoiceId: editing.invoiceId, date: editing.date, method: editing.method, reference: editing.reference, amount: String(editing.amount), status: editing.status, notes: editing.notes });
    else {
      const d = docs.find((x) => x.id === presetInvoiceId);
      const bal = d ? Math.max(0, d.total - paidFor(payments, d.id)) : 0;
      setF({ invoiceId: presetInvoiceId ?? "", date: todayISO(), method: "Bank transfer", reference: "", amount: bal ? String(bal) : "", status: "Received", notes: "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, presetInvoiceId]);

  const pick = (id: string) => {
    const d = docs.find((x) => x.id === id);
    const bal = d ? Math.max(0, d.total - paidFor(payments, d.id, editing?.id)) : 0;
    setF((x) => ({ ...x, invoiceId: id, amount: bal ? String(bal) : "" }));
  };

  const save = () => {
    const e: string[] = [];
    const amt = Number(f.amount);
    if (!inv) e.push("Select an invoice.");
    if (!f.date) e.push("Payment date is required.");
    if (!(amt > 0)) e.push("Amount must be greater than 0.");
    if (inv && f.status === "Received" && amt > balance + 0.005) e.push(`Amount exceeds the outstanding balance of ${formatMoney(balance, inv.currency)}.`);
    if (f.method !== "Cash" && !f.reference.trim() && f.status === "Received") e.push("Enter the transaction / cheque reference.");
    setErrs(e);
    if (e.length || !inv) return;
    if (editing) {
      const next = { ...editing, ...f, amount: amt };
      update(editing.id, next);
      toast("Payment updated.");
      onSaved?.(next);
    } else {
      const p: Payment = { id: newId(), receiptNo: issueNumber("RCT", f.date), invoiceId: inv.id, date: f.date, method: f.method, reference: f.reference.trim(), amount: amt, status: f.status, notes: f.notes, createdAt: Date.now() };
      add(p);
      toast(`Payment recorded. Receipt ${p.receiptNo}.`);
      onSaved?.(p);
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit payment ${editing.receiptNo}` : "Record payment received"}>
      {errs.length > 0 && <ul className="mb-4 list-disc rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-700">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Invoice *" className="sm:col-span-2" hint={eligible.length === 0 ? "No approved invoices yet. Approve a GST invoice first." : undefined}>
          <select className="input" value={f.invoiceId} onChange={(e) => pick(e.target.value)} disabled={!!editing}>
            <option value="">Select invoice…</option>
            {eligible.map((d) => <option key={d.id} value={d.id}>{d.number} — {d.client.name} ({formatMoney(d.total, d.currency)})</option>)}
          </select>
        </Field>
        {inv && <div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">Invoice total {formatMoney(inv.total, inv.currency)} · Outstanding <b>{formatMoney(balance, inv.currency)}</b></div>}
        <Field label="Payment date *"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Amount *"><input type="number" min={0} step="0.01" className="input text-right" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Payment method"><select className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Transaction reference"><input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label="Payment status">
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Payment["status"] })}><option>Received</option><option>Pending</option><option>Failed</option></select>
        </Field>
        <Field label="Notes" className="sm:col-span-2"><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
      <p className="mt-2 text-xs text-slate-400">Only payments with status “Received” reduce the invoice balance.</p>
      <div className="mt-4 flex justify-end gap-2"><button className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>{editing ? "Save changes" : "Record payment"}</button></div>
    </Modal>
  );
}
