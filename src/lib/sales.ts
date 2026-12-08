import { round2 } from "./format";
import { stateCode } from "./gst";
import type { Permission } from "./store";

export type SalesType = "QTN" | "PI" | "INV";
export type Status = "Draft" | "Pending approval" | "Approved" | "Rejected" | "Sent" | "Partially paid" | "Paid" | "Overdue" | "Cancelled";
export type ColType = "text" | "number" | "date";

export interface ColumnCfg { key: string; label: string; visible: boolean; custom?: boolean; type?: ColType }

export interface LineItem {
  id: string;
  description: string;
  course: string;
  certBody: string;
  trainingType: string;
  qty: number;
  unit: string;
  rate: number;
  discPct: number;
  discAmt: number;
  discBy: "pct" | "amt";
  gstRate: number;
  sac: string;
  cessPct: number;
  custom: Record<string, string | number>;
}

export interface Client {
  id: string;
  clientId: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  gstin: string;
  pan: string;
  billingAddress: string;
  shippingAddress: string;
  country: string;
  state: string;
  city: string;
  pin: string;
  clientType: string;
  paymentTerms: string;
  notes: string;
  createdAt: number;
}

export interface ClientSnap {
  name: string; contactPerson: string; email: string; phone: string; gstin: string; pan: string;
  billingAddress: string; shippingAddress: string; country: string; state: string; city: string; pin: string;
}

export interface ApprovalEntry { action: "Submitted" | "Approved" | "Rejected" | "Reopened" | "Cancelled" | "Sent"; by: string; date: string; comments: string; reason?: string }

export interface SalesDoc {
  id: string;
  type: SalesType;
  number: string;
  date: string;
  dueDate: string;
  clientId: string;
  client: ClientSnap;
  placeOfSupply: string;
  currency: string;
  taxMode: "gst" | "none";
  intra: boolean;
  roundOff: boolean;
  paymentTerms: string;
  deliveryTerms: string;
  notes: string;
  terms: string;
  items: LineItem[];
  columns: ColumnCfg[];
  adjust: { cgst: number; sgst: number; igst: number; reason: string };
  status: Status;
  approvals: ApprovalEntry[];
  sourceId?: string;
  sourceNumber?: string;
  convertedTo: string[];
  total: number;
  createdAt: number;
  updatedAt: number;
}

export interface Payment {
  id: string;
  receiptNo: string;
  invoiceId: string;
  date: string;
  method: string;
  reference: string;
  amount: number;
  status: "Received" | "Pending" | "Failed";
  notes: string;
  createdAt: number;
}

export const TYPE_INFO: Record<SalesType, { label: string; plural: string; title: string; dateLabel2: string; route: string }> = {
  QTN: { label: "Quotation", plural: "Quotations", title: "QUOTATION", dateLabel2: "Valid until", route: "/quotations" },
  PI: { label: "Proforma Invoice", plural: "Proforma Invoices", title: "PROFORMA INVOICE", dateLabel2: "Due date", route: "/proforma-invoices" },
  INV: { label: "GST Invoice", plural: "GST Invoices", title: "TAX INVOICE", dateLabel2: "Due date", route: "/gst-invoices" },
};

export const STATUSES: Status[] = ["Draft", "Pending approval", "Approved", "Rejected", "Sent", "Partially paid", "Paid", "Overdue", "Cancelled"];

/* ---------- Columns ---------- */
export const BASE_COLUMNS: { key: string; label: string; calc?: boolean }[] = [
  { key: "description", label: "Item description" },
  { key: "course", label: "Course / training" },
  { key: "certBody", label: "Certification body" },
  { key: "trainingType", label: "Training type" },
  { key: "sac", label: "SAC / HSN" },
  { key: "qty", label: "Qty" },
  { key: "unit", label: "Unit" },
  { key: "rate", label: "Rate" },
  { key: "discPct", label: "Disc %" },
  { key: "discAmt", label: "Disc amount" },
  { key: "taxable", label: "Taxable value", calc: true },
  { key: "gstRate", label: "GST %" },
  { key: "cessPct", label: "Cess %" },
  { key: "cgst", label: "CGST", calc: true },
  { key: "sgst", label: "SGST", calc: true },
  { key: "igst", label: "IGST", calc: true },
  { key: "total", label: "Total", calc: true },
];

const VISIBLE: Record<SalesType, string[]> = {
  QTN: ["description", "course", "certBody", "qty", "unit", "rate", "discPct", "gstRate", "total"],
  PI: ["description", "course", "qty", "unit", "rate", "discPct", "taxable", "gstRate", "total"],
  INV: ["description", "sac", "qty", "unit", "rate", "discPct", "taxable", "gstRate", "total"],
};
export function defaultColumns(type: SalesType): ColumnCfg[] {
  return BASE_COLUMNS.map((c) => ({ key: c.key, label: c.label, visible: VISIBLE[type].includes(c.key) }));
}

/* ---------- Items ---------- */
export function newItem(defaults: { gstRate: number; sac: string }): LineItem {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    description: "", course: "", certBody: "", trainingType: "", qty: 1, unit: "Nos", rate: 0,
    discPct: 0, discAmt: 0, discBy: "pct", gstRate: defaults.gstRate, sac: defaults.sac, cessPct: 0, custom: {},
  };
}

export interface ItemCalc { gross: number; disc: number; discPctEff: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number; total: number }

export function calcItem(it: LineItem, gstOn: boolean, intra: boolean): ItemCalc {
  const qty = Math.max(0, it.qty || 0);
  const rate = Math.max(0, it.rate || 0);
  const gross = round2(qty * rate);
  let disc = it.discBy === "amt" ? it.discAmt || 0 : (gross * (it.discPct || 0)) / 100;
  disc = round2(Math.min(Math.max(disc, 0), gross));
  const taxable = round2(gross - disc);
  const r = gstOn ? Math.max(0, it.gstRate || 0) : 0;
  const cgst = gstOn && intra ? round2((taxable * r) / 200) : 0;
  const sgst = cgst;
  const igst = gstOn && !intra ? round2((taxable * r) / 100) : 0;
  const cess = gstOn ? round2((taxable * Math.max(0, it.cessPct || 0)) / 100) : 0;
  return { gross, disc, discPctEff: gross ? (disc / gross) * 100 : 0, taxable, cgst, sgst, igst, cess, total: round2(taxable + cgst + sgst + igst + cess) };
}

export interface RateRow { sac: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number }
export interface DocCalc {
  items: ItemCalc[];
  gross: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number;
  adjCgst: number; adjSgst: number; adjIgst: number; roundOff: number; grand: number;
  rateRows: RateRow[];
}

export function calcDoc(doc: Pick<SalesDoc, "items" | "taxMode" | "roundOff" | "adjust">, intra: boolean): DocCalc {
  const gstOn = doc.taxMode === "gst";
  const items = doc.items.map((i) => calcItem(i, gstOn, intra));
  const sum = (f: (c: ItemCalc) => number) => round2(items.reduce((a, c) => a + f(c), 0));
  const gross = sum((c) => c.gross);
  const discount = sum((c) => c.disc);
  const taxable = sum((c) => c.taxable);
  const cgst = sum((c) => c.cgst);
  const sgst = sum((c) => c.sgst);
  const igst = sum((c) => c.igst);
  const cess = sum((c) => c.cess);
  const adjCgst = gstOn ? round2(doc.adjust?.cgst || 0) : 0;
  const adjSgst = gstOn ? round2(doc.adjust?.sgst || 0) : 0;
  const adjIgst = gstOn ? round2(doc.adjust?.igst || 0) : 0;
  const before = round2(taxable + cgst + sgst + igst + cess + adjCgst + adjSgst + adjIgst);
  const roundOff = doc.roundOff ? round2(Math.round(before) - before) : 0;
  const map = new Map<string, RateRow>();
  doc.items.forEach((it, i) => {
    const c = items[i];
    const rate = gstOn ? it.gstRate || 0 : 0;
    const key = `${it.sac}|${rate}`;
    const row = map.get(key) ?? { sac: it.sac, rate, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0 };
    row.taxable = round2(row.taxable + c.taxable);
    row.cgst = round2(row.cgst + c.cgst);
    row.sgst = round2(row.sgst + c.sgst);
    row.igst = round2(row.igst + c.igst);
    row.cess = round2(row.cess + c.cess);
    map.set(key, row);
  });
  return { items, gross, discount, taxable, cgst, sgst, igst, cess, adjCgst, adjSgst, adjIgst, roundOff, grand: round2(before + roundOff), rateRows: [...map.values()] };
}

/** true = same state (CGST+SGST), false = inter-state / outside India (IGST), null = cannot be determined */
export function deriveIntra(companyState: string, placeOfSupply: string): boolean | null {
  if (!placeOfSupply) return null;
  if (placeOfSupply === "Other Country") return false;
  const c = stateCode(companyState);
  const p = stateCode(placeOfSupply);
  if (!c || !p) return null;
  return c === p;
}

/* ---------- Dates & status ---------- */
export const todayISO = () => new Date().toLocaleDateString("en-CA");
export function addDays(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}
export function daysFromTerms(terms: string): number | null {
  const t = terms.toLowerCase();
  if (/immediate|advance|prepaid|on receipt|due on/.test(t)) return 0;
  const m = t.match(/(\d{1,3})/);
  return m ? Number(m[1]) : null;
}

export function effectiveStatus(doc: SalesDoc, paid: number): Status {
  if (doc.type === "INV" && ["Approved", "Sent", "Partially paid", "Paid", "Overdue"].includes(doc.status)) {
    if (doc.total > 0 && paid >= doc.total - 0.005) return "Paid";
    if (doc.dueDate && doc.dueDate < todayISO() && doc.total - paid > 0.005) return "Overdue";
    if (paid > 0) return "Partially paid";
  }
  return doc.status;
}

export const EDITABLE: Status[] = ["Draft", "Rejected"];
export const PAYABLE: Status[] = ["Approved", "Sent", "Partially paid", "Paid", "Overdue"];

export const STATUS_STYLE: Record<Status, string> = {
  Draft: "bg-slate-100 text-slate-700",
  "Pending approval": "bg-amber-100 text-amber-800",
  Approved: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-100 text-red-700",
  Sent: "bg-sky-100 text-sky-800",
  "Partially paid": "bg-indigo-100 text-indigo-800",
  Paid: "bg-green-100 text-green-800",
  Overdue: "bg-rose-100 text-rose-700",
  Cancelled: "bg-zinc-200 text-zinc-600",
};

export function emptyClientSnap(): ClientSnap {
  return { name: "", contactPerson: "", email: "", phone: "", gstin: "", pan: "", billingAddress: "", shippingAddress: "", country: "India", state: "", city: "", pin: "" };
}
export function snapFromClient(c: Client): ClientSnap {
  return { name: c.name, contactPerson: c.contactPerson, email: c.email, phone: c.phone, gstin: c.gstin, pan: c.pan, billingAddress: c.billingAddress, shippingAddress: c.shippingAddress, country: c.country, state: c.state, city: c.city, pin: c.pin };
}

export function permissionFor(action: "write" | "approve"): Permission { return action; }

/* ---------- Sharing ---------- */
export function waNumber(phone: string, country: string) {
  const d = phone.replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 10 && country.trim().toLowerCase() === "india") return "91" + d;
  return d.replace(/^0+/, "");
}
