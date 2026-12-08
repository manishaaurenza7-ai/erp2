"use client";
import { useMemo, useState } from "react";
import { ArrowLeft, Columns3, Eye, Plus, RefreshCw, Save, Trash2, UserPlus } from "lucide-react";
import { Field, useUi } from "./ui";
import ColumnManager from "./ColumnManager";
import ClientFormModal from "./ClientForm";
import DocumentPreview from "./DocumentPreview";
import SalesDocView, { num } from "./SalesDocView";
import { StatusBadge } from "./ListTools";
import { amountInWords } from "@/lib/format";
import { CURRENCIES, GSTIN_RE, INDIAN_STATES, stateCode } from "@/lib/gst";
import { can, issueNumber, newId, peekNumber, useCollection, useRole, useSettings, useStored } from "@/lib/store";
import {
  addDays, calcDoc, daysFromTerms, defaultColumns, deriveIntra, emptyClientSnap, newItem, snapFromClient, todayISO, TYPE_INFO,
  type Client, type ColumnCfg, type LineItem, type SalesDoc, type SalesType,
} from "@/lib/sales";

const EMPTY_COLS: ColumnCfg[] | null = null;
const numOf = (v: string) => (v === "" ? 0 : Number(v) || 0);
const show = (n: number) => (n === 0 ? "" : n);

export default function SalesDocEditor({ type, initial, onClose, onSaved }: { type: SalesType; initial: SalesDoc | null; onClose: () => void; onSaved: (d: SalesDoc) => void }) {
  const info = TYPE_INFO[type];
  const { settings: s } = useSettings();
  const [role] = useRole();
  const { toast } = useUi();
  const { items: clients } = useCollection<Client>("clients");
  const { add, update } = useCollection<SalesDoc>("salesdocs");
  const [savedCols, setSavedCols] = useStored<ColumnCfg[] | null>("colcfg:" + type, EMPTY_COLS);
  const [colOpen, setColOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);
  const [persisted, setPersisted] = useState(!!initial);

  const [doc, setDoc] = useState<SalesDoc>(() => {
    if (initial) return structuredClone(initial);
    const today = todayISO();
    return {
      id: newId(), type, number: "", date: today, dueDate: addDays(today, type === "QTN" ? 30 : 15), clientId: "", client: emptyClientSnap(),
      placeOfSupply: "", currency: s.currency, taxMode: s.taxEnabled ? "gst" : "none", intra: true, roundOff: type !== "QTN",
      paymentTerms: "", deliveryTerms: "", notes: "", terms: s.terms,
      items: [newItem({ gstRate: s.defaultGstRate, sac: s.defaultSac })],
      columns: savedCols && savedCols.length ? savedCols : defaultColumns(type),
      adjust: { cgst: 0, sgst: 0, igst: 0, reason: "" }, status: "Draft", approvals: [], convertedTo: [], total: 0, createdAt: Date.now(), updatedAt: Date.now(),
    };
  });
  const set = (p: Partial<SalesDoc>) => setDoc((d) => ({ ...d, ...p }));
  const setItem = (id: string, p: Partial<LineItem>) => setDoc((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }));

  const derived = deriveIntra(s.state, doc.placeOfSupply);
  const intra = derived ?? true;
  const calc = useMemo(() => calcDoc(doc, intra), [doc, intra]);
  const gstOn = doc.taxMode === "gst";
  const cols = doc.columns.filter((c) => c.visible);
  const canAdjust = can(role, "taxAdjust");

  const pickClient = (id: string) => {
    const c = clients.find((x) => x.id === id);
    if (!c) { set({ clientId: "", client: emptyClientSnap() }); return; }
    const days = daysFromTerms(c.paymentTerms);
    set({
      clientId: c.id, client: snapFromClient(c), paymentTerms: c.paymentTerms,
      placeOfSupply: c.country.trim().toLowerCase() === "india" ? c.state : "Other Country",
      ...(type !== "QTN" && days !== null ? { dueDate: addDays(doc.date, days) } : {}),
    });
  };

  const validate = (): string[] => {
    const e: string[] = [];
    if (!doc.clientId) e.push("Select a client.");
    if (!doc.date) e.push("Date is required.");
    if (doc.dueDate && doc.date && doc.dueDate < doc.date) e.push(`${info.dateLabel2} cannot be before the document date.`);
    if (doc.items.length === 0) e.push("Add at least one item.");
    doc.items.forEach((i, k) => {
      if (!i.description.trim() && !i.course.trim()) e.push(`Item ${k + 1}: description or course name is required.`);
      if (!(i.qty > 0)) e.push(`Item ${k + 1}: quantity must be greater than 0.`);
      if (i.rate < 0) e.push(`Item ${k + 1}: rate cannot be negative.`);
      if (gstOn && (i.gstRate < 0 || i.gstRate > 100)) e.push(`Item ${k + 1}: GST rate must be between 0 and 100.`);
    });
    if (doc.client.gstin && !GSTIN_RE.test(doc.client.gstin)) e.push("Client GSTIN format is invalid. Fix it in the client record and refresh client details.");
    if (gstOn && derived === null) e.push(type === "INV" ? "Place of supply is required for GST calculation, and your company state must be set in Company Settings." : "Select the place of supply (and set your company state in Settings) so CGST/SGST/IGST can be decided.");
    if (type === "INV" && gstOn && !s.gstin) e.push("Your company GSTIN is not set in Company Settings (needed on a tax invoice).");
    if (gstOn && (doc.adjust.cgst || doc.adjust.sgst || doc.adjust.igst) && !doc.adjust.reason.trim()) e.push("Enter a reason for the manual tax adjustment.");
    return e;
  };

  const save = (thenPreview = false) => {
    const e = validate();
    setErrs(e);
    if (e.length) { toast("Please fix the highlighted problems.", "error"); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const base: SalesDoc = { ...doc, intra, total: calc.grand, updatedAt: Date.now(), status: doc.status === "Rejected" ? "Draft" : doc.status };
    let saved: SalesDoc;
    if (persisted) { update(doc.id, base); saved = base; toast(`${info.label} ${doc.number} saved.`); }
    else { saved = { ...base, number: issueNumber(type, doc.date) }; add(saved); setPersisted(true); toast(`${info.label} ${saved.number} created as draft.`); }
    setDoc(saved);
    onSaved(saved);
    if (thenPreview) setPreviewOpen(true); else onClose();
  };

  const cellInput = (c: ColumnCfg, it: LineItem, idx: number) => {
    const k = calc.items[idx];
    const ro = "px-2 py-1.5 text-right tabular-nums text-slate-700";
    switch (c.key) {
      case "description": return <textarea className="input min-h-[34px] py-1.5" rows={1} value={it.description} onChange={(e) => setItem(it.id, { description: e.target.value })} />;
      case "course": case "certBody": case "trainingType": case "sac":
        return <input className="input py-1.5" list={c.key === "trainingType" ? "training-types" : undefined} value={it[c.key]} onChange={(e) => setItem(it.id, { [c.key]: e.target.value })} />;
      case "unit": return <input className="input py-1.5" value={it.unit} onChange={(e) => setItem(it.id, { unit: e.target.value })} />;
      case "qty": return <input type="number" min={0} step="any" className="input py-1.5 text-right" value={show(it.qty)} placeholder="0" onChange={(e) => setItem(it.id, { qty: numOf(e.target.value) })} />;
      case "rate": return <input type="number" min={0} step="any" className="input py-1.5 text-right" value={show(it.rate)} placeholder="0" onChange={(e) => setItem(it.id, { rate: numOf(e.target.value) })} />;
      case "discPct": return <input type="number" min={0} max={100} step="any" className="input py-1.5 text-right" value={it.discBy === "pct" ? show(it.discPct) : show(Number(k.discPctEff.toFixed(2)))} placeholder="0" onChange={(e) => setItem(it.id, { discPct: Math.min(100, numOf(e.target.value)), discBy: "pct" })} />;
      case "discAmt": return <input type="number" min={0} step="any" className="input py-1.5 text-right" value={show(k.disc)} placeholder="0" onChange={(e) => setItem(it.id, { discAmt: numOf(e.target.value), discBy: "amt" })} />;
      case "gstRate": return <input type="number" min={0} max={100} step="any" list="gst-rates" className="input py-1.5 text-right" disabled={!gstOn} value={gstOn ? it.gstRate : 0} onChange={(e) => setItem(it.id, { gstRate: numOf(e.target.value) })} />;
      case "cessPct": return <input type="number" min={0} step="any" className="input py-1.5 text-right" disabled={!gstOn} value={show(it.cessPct)} placeholder="0" onChange={(e) => setItem(it.id, { cessPct: numOf(e.target.value) })} />;
      case "taxable": return <div className={ro}>{num(k.taxable, doc.currency)}</div>;
      case "cgst": return <div className={ro}>{num(k.cgst, doc.currency)}</div>;
      case "sgst": return <div className={ro}>{num(k.sgst, doc.currency)}</div>;
      case "igst": return <div className={ro}>{num(k.igst, doc.currency)}</div>;
      case "total": return <div className={`${ro} font-semibold`}>{num(k.total, doc.currency)}</div>;
      default: {
        const v = it.custom?.[c.key] ?? "";
        return <input className={`input py-1.5 ${c.type === "number" ? "text-right" : ""}`} type={c.type === "number" ? "number" : c.type === "date" ? "date" : "text"} value={v}
          onChange={(e) => setItem(it.id, { custom: { ...it.custom, [c.key]: c.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value } })} />;
      }
    }
  };

  const minW: Record<string, number> = { description: 240, course: 160, certBody: 140, trainingType: 130, sac: 90, qty: 70, unit: 70, rate: 100, discPct: 80, discAmt: 100, taxable: 110, gstRate: 80, cessPct: 70, cgst: 100, sgst: 100, igst: 100, total: 120 };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn btn-secondary" onClick={onClose}><ArrowLeft className="h-4 w-4" /> Back</button>
        <h1 className="text-xl font-semibold">{persisted ? `Edit ${info.label}` : `New ${info.label}`}</h1>
        <span className="rounded bg-brand-50 px-2 py-1 font-mono text-xs text-brand-800">{persisted ? doc.number : `${peekNumber(type, doc.date)} (issued on save)`}</span>
        <StatusBadge status={doc.status} />
        <div className="ml-auto flex gap-2">
          <button className="btn btn-secondary" onClick={() => save(true)}><Eye className="h-4 w-4" /> Save &amp; preview</button>
          <button className="btn btn-primary" onClick={() => save(false)}><Save className="h-4 w-4" /> Save as draft</button>
        </div>
      </div>

      {errs.length > 0 && <ul className="mb-4 list-disc rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-700">{errs.map((x) => <li key={x}>{x}</li>)}</ul>}
      {doc.sourceNumber && <div className="mb-4 rounded-lg bg-sky-50 p-3 text-sm text-sky-800">Created from {doc.sourceNumber}.</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-4 p-5 lg:col-span-2">
          <h2 className="font-semibold">Details</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Client *" className="md:col-span-2">
              <div className="flex gap-2">
                <select className="input" value={doc.clientId} onChange={(e) => pickClient(e.target.value)}>
                  <option value="">Select client…</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.clientId})</option>)}
                </select>
                <button className="btn btn-secondary whitespace-nowrap" onClick={() => setClientOpen(true)}><UserPlus className="h-4 w-4" /> New</button>
                {doc.clientId && <button className="btn btn-secondary" title="Re-copy the client's current details into this document" onClick={() => { const c = clients.find((x) => x.id === doc.clientId); if (c) { set({ client: snapFromClient(c) }); toast("Client details refreshed."); } }}><RefreshCw className="h-4 w-4" /></button>}
              </div>
            </Field>
            {doc.clientId && (
              <div className="rounded-lg bg-slate-50 p-3 text-sm md:col-span-2">
                <div className="font-medium">{doc.client.name}</div>
                <div className="whitespace-pre-line text-slate-600">{doc.client.billingAddress || "No billing address"}</div>
                <div className="text-slate-500">{[doc.client.city, doc.client.state, doc.client.pin].filter(Boolean).join(", ")}{doc.client.state && stateCode(doc.client.state) ? ` · State code ${stateCode(doc.client.state)}` : ""}</div>
                <div className="text-slate-500">GSTIN: {doc.client.gstin || "not provided"} · {doc.client.email || "no email"} · {doc.client.phone || "no phone"}</div>
              </div>
            )}
            <Field label="Date *"><input type="date" className="input" value={doc.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            <Field label={info.dateLabel2}><input type="date" className="input" value={doc.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
            <Field label="Currency">
              <select className="input" value={doc.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Tax treatment" hint="Choose 'No GST' for exports, exempt or non-GST supplies.">
              <select className="input" value={doc.taxMode} onChange={(e) => set({ taxMode: e.target.value as "gst" | "none" })}>
                <option value="gst">GST applicable (auto CGST+SGST or IGST)</option>
                <option value="none">No GST on this document</option>
              </select>
            </Field>
            <Field label="Place of supply" hint={gstOn ? (derived === null ? "Required to decide CGST+SGST vs IGST" : derived ? "Same state: CGST + SGST" : "Different state / outside India: IGST") : undefined}>
              <select className="input" value={doc.placeOfSupply} onChange={(e) => set({ placeOfSupply: e.target.value })}>
                <option value="">Select…</option>
                {INDIAN_STATES.map((x) => <option key={x.code} value={x.name}>{x.name} ({x.code})</option>)}
                <option value="Other Country">Other country (outside India)</option>
              </select>
            </Field>
            <Field label="Payment terms"><input className="input" value={doc.paymentTerms} onChange={(e) => set({ paymentTerms: e.target.value })} /></Field>
            <Field label="Delivery terms" className="md:col-span-2"><input className="input" value={doc.deliveryTerms} onChange={(e) => set({ deliveryTerms: e.target.value })} /></Field>
          </div>
        </div>

        <div className="card space-y-1 p-5 text-sm">
          <h2 className="mb-2 font-semibold">Summary</h2>
          {([["Sub-total", calc.gross], ["Discount", -calc.discount], ["Taxable value", calc.taxable]] as [string, number][]).map(([k, v]) => <div key={k} className="flex justify-between"><span className="text-slate-500">{k}</span><span>{num(v, doc.currency)}</span></div>)}
          {gstOn && intra && <><div className="flex justify-between"><span className="text-slate-500">CGST</span><span>{num(calc.cgst + calc.adjCgst, doc.currency)}</span></div><div className="flex justify-between"><span className="text-slate-500">SGST</span><span>{num(calc.sgst + calc.adjSgst, doc.currency)}</span></div></>}
          {gstOn && !intra && <div className="flex justify-between"><span className="text-slate-500">IGST</span><span>{num(calc.igst + calc.adjIgst, doc.currency)}</span></div>}
          {calc.cess > 0 && <div className="flex justify-between"><span className="text-slate-500">Cess</span><span>{num(calc.cess, doc.currency)}</span></div>}
          <label className="flex items-center gap-2 py-1 text-slate-600"><input type="checkbox" checked={doc.roundOff} onChange={(e) => set({ roundOff: e.target.checked })} /> Round off to nearest whole unit {doc.roundOff && <span className="ml-auto">{num(calc.roundOff, doc.currency)}</span>}</label>
          <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Total ({doc.currency})</span><span>{num(calc.grand, doc.currency)}</span></div>
          <p className="pt-1 text-xs text-slate-500">{amountInWords(calc.grand, doc.currency)}</p>
        </div>
      </div>

      <div className="card mt-4 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Items</h2>
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => setColOpen(true)}><Columns3 className="h-4 w-4" /> Columns / custom column</button>
            <button className="btn btn-primary" onClick={() => set({ items: [...doc.items, newItem({ gstRate: s.defaultGstRate, sac: s.defaultSac })] })}><Plus className="h-4 w-4" /> Add item</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr><th className="w-8 px-1 py-2">#</th>{cols.map((c) => <th key={c.key} className="px-1 py-2 font-medium" style={{ minWidth: minW[c.key] ?? 120 }}>{c.label}</th>)}<th className="w-10" /></tr>
            </thead>
            <tbody>
              {doc.items.map((it, idx) => (
                <tr key={it.id} className="border-t align-top">
                  <td className="px-1 py-2 text-slate-400">{idx + 1}</td>
                  {cols.map((c) => <td key={c.key} className="px-1 py-1.5">{cellInput(c, it, idx)}</td>)}
                  <td className="px-1 py-1.5"><button className="btn btn-ghost px-2 text-red-600" aria-label="Remove item" disabled={doc.items.length === 1} onClick={() => set({ items: doc.items.filter((x) => x.id !== it.id) })}><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <datalist id="gst-rates"><option value="0" /><option value="5" /><option value="12" /><option value="18" /><option value="28" /></datalist>
        <datalist id="training-types"><option>Classroom</option><option>Online live</option><option>Self-paced</option><option>Corporate / on-site</option><option>Hybrid</option></datalist>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <Field label="Notes"><textarea className="input min-h-[80px]" value={doc.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
          <Field label="Terms & conditions"><textarea className="input min-h-[120px]" value={doc.terms} onChange={(e) => set({ terms: e.target.value })} /></Field>
        </div>
        {gstOn && (
          <div className="card p-5">
            <h2 className="font-semibold">Manual tax adjustment</h2>
            <p className="mb-3 text-xs text-slate-500">Adds or subtracts an amount from the calculated tax (for example to correct rounding). Admin only; a reason is required and is printed on the document.</p>
            <fieldset disabled={!canAdjust} className="grid grid-cols-3 gap-3">
              {(["cgst", "sgst", "igst"] as const).map((k) => (
                <Field key={k} label={k.toUpperCase()}><input type="number" step="0.01" className="input text-right" value={doc.adjust[k] || ""} placeholder="0.00" onChange={(e) => set({ adjust: { ...doc.adjust, [k]: numOf(e.target.value) } })} /></Field>
              ))}
              <Field label="Reason" className="col-span-3"><input className="input" value={doc.adjust.reason} onChange={(e) => set({ adjust: { ...doc.adjust, reason: e.target.value } })} /></Field>
            </fieldset>
            {!canAdjust && <p className="mt-2 text-xs text-amber-600">Your local role ({role}) cannot adjust tax.</p>}
          </div>
        )}
      </div>

      <ColumnManager open={colOpen} onClose={() => setColOpen(false)} columns={doc.columns} onChange={(columns) => set({ columns })} type={type}
        onSaveDefault={(c) => { setSavedCols(c); toast(`Saved as the default columns for new ${info.plural.toLowerCase()}.`); }} />
      <ClientFormModal open={clientOpen} onClose={() => setClientOpen(false)} editing={null} onSaved={(c) => pickClient2(c)} />
      <DocumentPreview open={previewOpen} onClose={() => setPreviewOpen(false)} onEdit={() => {}} title={`${info.label} ${doc.number}`} fileName={doc.number.replace(/\//g, "-")}>
        <SalesDocView doc={{ ...doc, intra, total: calc.grand }} />
      </DocumentPreview>
    </>
  );

  function pickClient2(c: Client) {
    const days = daysFromTerms(c.paymentTerms);
    set({
      clientId: c.id, client: snapFromClient(c), paymentTerms: c.paymentTerms,
      placeOfSupply: c.country.trim().toLowerCase() === "india" ? c.state : "Other Country",
      ...(type !== "QTN" && days !== null ? { dueDate: addDays(doc.date, days) } : {}),
    });
  }
}
