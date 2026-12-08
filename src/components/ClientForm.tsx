"use client";
import { useEffect, useState } from "react";
import { Field, Modal, useUi } from "./ui";
import { EMAIL_RE, GSTIN_RE, INDIAN_STATES, PAN_RE } from "@/lib/gst";
import { issueSeq, newId, useCollection, useSettings } from "@/lib/store";
import type { Client } from "@/lib/sales";

export const CLIENT_TYPES = ["Individual", "Company", "Corporate", "Institution", "Government", "Partner / Reseller"];

export function blankClient(): Omit<Client, "id" | "clientId" | "createdAt"> {
  return { name: "", contactPerson: "", email: "", phone: "", gstin: "", pan: "", billingAddress: "", shippingAddress: "", country: "India", state: "", city: "", pin: "", clientType: "Company", paymentTerms: "Net 15", notes: "" };
}

export function validateClient(c: Omit<Client, "id" | "clientId" | "createdAt">, others: Client[], selfId?: string): string[] {
  const e: string[] = [];
  if (!c.name.trim()) e.push("Name is required.");
  if (c.email && !EMAIL_RE.test(c.email)) e.push("Email format is invalid.");
  if (c.gstin && !GSTIN_RE.test(c.gstin)) e.push("GSTIN format is invalid (15 characters).");
  if (c.pan && !PAN_RE.test(c.pan)) e.push("PAN format is invalid (e.g. ABCDE1234F).");
  if (c.country.trim().toLowerCase() === "india" && c.pin && !/^[1-9][0-9]{5}$/.test(c.pin)) e.push("PIN code must be 6 digits.");
  if (c.phone && c.phone.replace(/\D/g, "").length < 7) e.push("Phone number looks too short.");
  if (c.gstin && others.some((o) => o.id !== selfId && o.gstin === c.gstin)) e.push("Another client already uses this GSTIN.");
  return e;
}

export default function ClientFormModal({ open, onClose, editing, onSaved }: { open: boolean; onClose: () => void; editing: Client | null; onSaved?: (c: Client) => void }) {
  const { items, add, update } = useCollection<Client>("clients");
  const { settings } = useSettings();
  const { toast } = useUi();
  const [f, setF] = useState(blankClient());
  const [errs, setErrs] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setErrs([]);
      setF(editing ? { ...blankClient(), ...editing } : { ...blankClient(), country: settings.country });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const india = f.country.trim().toLowerCase() === "india";

  const save = () => {
    const clean = { ...f, name: f.name.trim(), gstin: f.gstin.trim().toUpperCase(), pan: f.pan.trim().toUpperCase() };
    const e = validateClient(clean, items, editing?.id);
    setErrs(e);
    if (e.length) return;
    if (editing) {
      const next = { ...editing, ...clean };
      update(editing.id, next);
      toast("Client updated.");
      onSaved?.(next);
    } else {
      const c: Client = { ...clean, id: newId(), clientId: issueSeq("client", "CL-"), createdAt: Date.now() };
      add(c);
      toast(`Client ${c.clientId} added.`);
      onSaved?.(c);
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit client ${editing.clientId}` : "Add client"} wide>
      {errs.length > 0 && <ul className="mb-4 list-disc rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-700">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Individual / company name *"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></Field>
        <Field label="Client type">
          <select className="input" value={f.clientType} onChange={(e) => set({ clientType: e.target.value })}>{CLIENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </Field>
        <Field label="Contact person"><input className="input" value={f.contactPerson} onChange={(e) => set({ contactPerson: e.target.value })} /></Field>
        <Field label="Email"><input className="input" value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
        <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="Payment terms">
          <input className="input" list="pay-terms" value={f.paymentTerms} onChange={(e) => set({ paymentTerms: e.target.value })} />
          <datalist id="pay-terms"><option>Advance</option><option>Immediate</option><option>Net 7</option><option>Net 15</option><option>Net 30</option><option>Net 45</option></datalist>
        </Field>
        <Field label="GSTIN"><input className="input uppercase" value={f.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} /></Field>
        <Field label="PAN"><input className="input uppercase" value={f.pan} onChange={(e) => set({ pan: e.target.value.toUpperCase() })} /></Field>
        <Field label="Billing address" className="md:col-span-1"><textarea className="input min-h-[70px]" value={f.billingAddress} onChange={(e) => set({ billingAddress: e.target.value })} /></Field>
        <Field label="Shipping address" hint="Leave empty if same as billing">
          <textarea className="input min-h-[70px]" value={f.shippingAddress} onChange={(e) => set({ shippingAddress: e.target.value })} />
        </Field>
        <Field label="Country"><input className="input" value={f.country} onChange={(e) => set({ country: e.target.value })} /></Field>
        <Field label="State">
          {india ? (
            <select className="input" value={f.state} onChange={(e) => set({ state: e.target.value })}>
              <option value="">Select state</option>
              {INDIAN_STATES.map((s) => <option key={s.code} value={s.name}>{s.name} ({s.code})</option>)}
            </select>
          ) : <input className="input" value={f.state} onChange={(e) => set({ state: e.target.value })} />}
        </Field>
        <Field label="City"><input className="input" value={f.city} onChange={(e) => set({ city: e.target.value })} /></Field>
        <Field label="PIN code"><input className="input" value={f.pin} onChange={(e) => set({ pin: e.target.value })} /></Field>
        <Field label="Notes" className="md:col-span-2"><textarea className="input min-h-[60px]" value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save}>{editing ? "Save changes" : "Add client"}</button>
      </div>
    </Modal>
  );
}
