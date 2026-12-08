"use client";
import { useMemo, useState } from "react";
import { Copy, Eye, MoreHorizontal, Pencil, Plus, Trash2, Mail, MessageCircle, Printer, Download } from "lucide-react";
import { Modal, PageHeader, useUi } from "./ui";
import SalesDocEditor from "./SalesDocEditor";
import SalesDocView from "./SalesDocView";
import DocumentPreview from "./DocumentPreview";
import PaymentFormModal, { paidFor } from "./PaymentForm";
import { EmptyState, Pagination, SearchBox, SortTh, sortRows, StatusBadge, usePaged, type Sort } from "./ListTools";
import { formatDate, formatMoney } from "@/lib/format";
import { can, issueNumber, newId, useCollection, useRole, useSettings, useStored } from "@/lib/store";
import { addDays, EDITABLE, effectiveStatus, PAYABLE, STATUSES, TYPE_INFO, todayISO, waNumber, type ApprovalEntry, type Payment, type SalesDoc, type SalesType, type Status } from "@/lib/sales";

type Dlg = { kind: "submit" | "approve" | "reject" | "cancel" | "sent"; doc: SalesDoc } | null;

export default function SalesDocModule({ type }: { type: SalesType }) {
  const info = TYPE_INFO[type];
  const lc = type === "INV" ? "GST invoice" : info.label.toLowerCase();
  const { items: all, add, update, remove } = useCollection<SalesDoc>("salesdocs");
  const { items: payments } = useCollection<Payment>("payments");
  const { settings: s } = useSettings();
  const [role] = useRole();
  const { toast, confirm } = useUi();
  const [userName, setUserName] = useStored<string>("userName", "");
  const canWrite = can(role, "write");
  const canApprove = can(role, "approve");

  const [mode, setMode] = useState<"list" | "edit">("list");
  const [editing, setEditing] = useState<SalesDoc | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "number", dir: "desc" });
  const [actionId, setActionId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; auto: "print" | "pdf" | null } | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [by, setBy] = useState("");
  const [comments, setComments] = useState("");
  const [reason, setReason] = useState("");

  const docs = useMemo(() => all.filter((d) => d.type === type), [all, type]);
  const paid = (d: SalesDoc) => paidFor(payments, d.id);
  const eff = (d: SalesDoc) => effectiveStatus(d, paid(d));
  const get = (id: string | null) => all.find((d) => d.id === id) ?? null;

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const f = docs.filter((d) => (!status || eff(d) === status) && (!from || d.date >= from) && (!to || d.date <= to) && (!t || d.number.toLowerCase().includes(t) || d.client.name.toLowerCase().includes(t)));
    return sortRows(f, sort, (d, k) => (k === "total" ? d.total : k === "client" ? d.client.name : k === "status" ? eff(d) : String((d as unknown as Record<string, unknown>)[k] ?? "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docs, payments, q, status, from, to, sort]);
  const pg = usePaged(rows);

  const openNew = () => { setEditing(null); setMode("edit"); };
  const openEdit = (d: SalesDoc) => { setActionId(null); setEditing(d); setMode("edit"); };

  const log = (d: SalesDoc, entry: Omit<ApprovalEntry, "date">, patch: Partial<SalesDoc>) =>
    update(d.id, { ...patch, approvals: [...d.approvals, { ...entry, date: new Date().toISOString() }], updatedAt: Date.now() });

  const duplicate = (d: SalesDoc) => {
    const copy: SalesDoc = { ...structuredClone(d), id: newId(), number: issueNumber(type, todayISO()), date: todayISO(), dueDate: addDays(todayISO(), type === "QTN" ? 30 : 15), status: "Draft", approvals: [], convertedTo: [], sourceId: undefined, sourceNumber: undefined, createdAt: Date.now(), updatedAt: Date.now() };
    copy.items = copy.items.map((i) => ({ ...i, id: newId() }));
    add(copy);
    setActionId(null);
    toast(`Duplicated as ${copy.number}.`);
  };

  const convert = async (d: SalesDoc, target: SalesType) => {
    if (d.convertedTo.length && !(await confirm({ title: "Already converted", message: `${d.number} was already converted to ${d.convertedTo.join(", ")}. Create another?`, confirmText: "Create another" }))) return;
    const today = todayISO();
    const copy: SalesDoc = {
      ...structuredClone(d), id: newId(), type: target, number: issueNumber(target, today), date: today, dueDate: addDays(today, 15), status: "Draft", approvals: [], convertedTo: [],
      sourceId: d.id, sourceNumber: d.number, roundOff: true, createdAt: Date.now(), updatedAt: Date.now(),
    };
    copy.items = copy.items.map((i) => ({ ...i, id: newId() }));
    add(copy);
    update(d.id, { convertedTo: [...d.convertedTo, copy.number] });
    setActionId(null);
    toast(`${TYPE_INFO[target].label} ${copy.number} created as a draft. Find it under ${TYPE_INFO[target].plural}.`);
  };

  const del = async (d: SalesDoc) => {
    if (paid(d) > 0 || payments.some((p) => p.invoiceId === d.id)) { toast("This invoice has payments recorded. Delete the payments first, or cancel the invoice.", "error"); return; }
    if (await confirm({ title: `Delete ${info.label}?`, message: `${d.number} will be deleted. The number is retired and will not be reused.`, confirmText: "Delete", danger: true })) {
      remove(d.id);
      setActionId(null);
      toast("Deleted.");
    }
  };

  const reopen = async (d: SalesDoc) => {
    if (type === "INV") { toast("Issued invoices cannot be edited. Cancel it and issue a new one.", "error"); return; }
    if (await confirm({ title: "Reopen as draft?", message: "Approval will be cleared and the document must be approved again.", confirmText: "Reopen" })) {
      log(d, { action: "Reopened", by: userName || role, comments: "" }, { status: "Draft" });
      toast("Reopened as draft.");
    }
  };

  const submitDlg = () => {
    if (!dlg) return;
    const d = dlg.doc;
    const name = by.trim();
    if (!name) { toast("Enter your name.", "error"); return; }
    setUserName(name);
    if (dlg.kind === "submit") log(d, { action: "Submitted", by: name, comments }, { status: "Pending approval" });
    if (dlg.kind === "approve") log(d, { action: "Approved", by: name, comments }, { status: "Approved" });
    if (dlg.kind === "reject") { if (!reason.trim()) { toast("A rejection reason is required.", "error"); return; } log(d, { action: "Rejected", by: name, comments, reason }, { status: "Rejected" }); }
    if (dlg.kind === "sent") log(d, { action: "Sent", by: name, comments }, { status: "Sent" });
    if (dlg.kind === "cancel") {
      if (!reason.trim()) { toast("Enter a reason for cancelling.", "error"); return; }
      log(d, { action: "Cancelled", by: name, comments, reason }, { status: "Cancelled" });
    }
    toast(`${d.number}: ${dlg.kind === "submit" ? "submitted for approval" : dlg.kind === "approve" ? "approved" : dlg.kind === "reject" ? "rejected" : dlg.kind === "sent" ? "marked as sent" : "cancelled"}.`);
    setDlg(null);
  };
  const openDlg = (kind: NonNullable<Dlg>["kind"], doc: SalesDoc) => { setBy(userName); setComments(""); setReason(""); setActionId(null); setDlg({ kind, doc }); };

  const message = (d: SalesDoc) => {
    const bal = type === "INV" ? d.total - paid(d) : d.total;
    return `${info.label} ${d.number}\nDate: ${formatDate(d.date)}${d.dueDate ? `\n${info.dateLabel2}: ${formatDate(d.dueDate)}` : ""}\nAmount: ${formatMoney(type === "INV" ? bal : d.total, d.currency)}${type === "INV" ? " (balance due)" : ""}\n\nFrom ${s.registeredName || s.companyName}${s.phone ? `, ${s.phone}` : ""}`;
  };
  const email = (d: SalesDoc) => {
    if (!d.client.email) { toast("This client has no email address. Add one to the client record.", "error"); return; }
    const subject = `${info.label} ${d.number} from ${s.companyName}`;
    const body = `Dear ${d.client.contactPerson || d.client.name},\n\nPlease find ${lc} ${d.number} for ${formatMoney(d.total, d.currency)}.\n\n${message(d)}\n\n(Please attach the PDF you downloaded from the preview.)\n\nRegards,\n${s.contactPerson || s.companyName}`;
    window.location.href = `mailto:${encodeURIComponent(d.client.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    toast("Your email app was opened. Nothing is sent until you press Send there; attach the downloaded PDF yourself.", "info");
  };
  const whatsapp = (d: SalesDoc) => {
    const n = waNumber(d.client.phone, d.client.country);
    if (!n) { toast("This client has no phone number. Add one to the client record.", "error"); return; }
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(message(d))}`, "_blank", "noopener");
    toast("WhatsApp was opened with a drafted message. Send it there and attach the downloaded PDF yourself.", "info");
  };

  if (mode === "edit") {
    return <SalesDocEditor type={type} initial={editing} onClose={() => setMode("list")} onSaved={(d) => setEditing(d)} />;
  }

  const a = get(actionId);
  const pv = get(preview?.id ?? null);
  const aEff = a ? eff(a) : null;
  const isDraftish = a ? EDITABLE.includes(a.status) : false;
  const btn = "btn btn-secondary justify-start";

  return (
    <>
      <PageHeader title={info.plural} subtitle={`${docs.length} document(s)`} actions={<button className="btn btn-primary" disabled={!canWrite} onClick={openNew}><Plus className="h-4 w-4" /> New {lc}</button>} />
      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <SearchBox value={q} onChange={setQ} placeholder="Search number or client…" />
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
          <label className="flex items-center gap-1 text-xs text-slate-500">From <input type="date" className="input w-auto py-1.5" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="flex items-center gap-1 text-xs text-slate-500">To <input type="date" className="input w-auto py-1.5" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {docs.length === 0 ? <EmptyState title={`No ${info.plural.toLowerCase().replace("gst","GST")} yet`} text={`Create your first ${lc}. You need at least one client first.`} action={<button className="btn btn-primary" disabled={!canWrite} onClick={openNew}><Plus className="h-4 w-4" /> New {lc}</button>} /> :
          rows.length === 0 ? <EmptyState title="No matching documents" text="Try changing the filters." /> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr>
              <SortTh label="Number" k="number" sort={sort} setSort={setSort} /><SortTh label="Date" k="date" sort={sort} setSort={setSort} />
              <SortTh label="Client" k="client" sort={sort} setSort={setSort} /><SortTh label="Total" k="total" sort={sort} setSort={setSort} className="text-right" />
              {type === "INV" && <th className="px-4 py-2.5 text-right font-medium">Balance</th>}
              <SortTh label="Status" k="status" sort={sort} setSort={setSort} /><th className="px-4 py-2.5" />
            </tr></thead>
            <tbody>{pg.slice.map((d) => (
              <tr key={d.id} className="border-t hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono text-xs">{d.number}</td><td className="px-4 py-2.5">{formatDate(d.date)}</td>
                <td className="px-4 py-2.5">{d.client.name}</td><td className="px-4 py-2.5 text-right">{formatMoney(d.total, d.currency)}</td>
                {type === "INV" && <td className="px-4 py-2.5 text-right">{PAYABLE.includes(d.status) ? formatMoney(Math.max(0, d.total - paid(d)), d.currency) : "—"}</td>}
                <td className="px-4 py-2.5"><StatusBadge status={eff(d)} /></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right">
                  <button className="btn btn-ghost px-2" title="Preview" onClick={() => setPreview({ id: d.id, auto: null })}><Eye className="h-4 w-4" /></button>
                  <button className="btn btn-ghost px-2" title="Edit" disabled={!canWrite || !EDITABLE.includes(d.status)} onClick={() => openEdit(d)}><Pencil className="h-4 w-4" /></button>
                  <button className="btn btn-ghost px-2" title="All actions" onClick={() => setActionId(d.id)}><MoreHorizontal className="h-4 w-4" /></button>
                </td></tr>))}</tbody>
          </table></div>)}
        <Pagination {...pg} />
      </div>

      <Modal open={!!a} onClose={() => setActionId(null)} title={a ? `${a.number} · ${a.client.name}` : ""} wide>
        {a && aEff && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-sm"><StatusBadge status={aEff} /><span>{formatMoney(a.total, a.currency)}</span>
              {type === "INV" && PAYABLE.includes(a.status) && <span className="text-slate-500">Paid {formatMoney(paid(a), a.currency)} · Balance {formatMoney(Math.max(0, a.total - paid(a)), a.currency)}</span>}
              {a.convertedTo.length > 0 && <span className="text-slate-500">Converted to {a.convertedTo.join(", ")}</span>}</div>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              <button className={btn} onClick={() => { setPreview({ id: a.id, auto: null }); setActionId(null); }}><Eye className="h-4 w-4" /> Preview</button>
              <button className={btn} onClick={() => { setPreview({ id: a.id, auto: "print" }); setActionId(null); }}><Printer className="h-4 w-4" /> Print</button>
              <button className={btn} onClick={() => { setPreview({ id: a.id, auto: "pdf" }); setActionId(null); }}><Download className="h-4 w-4" /> Download PDF</button>
              <button className={btn} onClick={() => email(a)}><Mail className="h-4 w-4" /> Send by email</button>
              <button className={btn} onClick={() => whatsapp(a)}><MessageCircle className="h-4 w-4" /> Share by WhatsApp</button>
              <button className={btn} disabled={!canWrite} onClick={() => duplicate(a)}><Copy className="h-4 w-4" /> Duplicate</button>
              <button className={btn} disabled={!canWrite || !isDraftish} onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /> Edit</button>
              {isDraftish && <button className={btn} disabled={!canWrite} onClick={() => openDlg("submit", a)}>Submit for approval</button>}
              {a.status === "Pending approval" && <><button className={btn} disabled={!canApprove} onClick={() => openDlg("approve", a)}>Approve</button><button className={btn} disabled={!canApprove} onClick={() => openDlg("reject", a)}>Reject</button></>}
              {a.status === "Approved" && <button className={btn} disabled={!canWrite} onClick={() => openDlg("sent", a)}>Mark as sent</button>}
              {(a.status === "Pending approval" || ((a.status === "Approved" || a.status === "Sent") && type !== "INV")) && <button className={btn} disabled={!canWrite} onClick={() => { reopen(a); setActionId(null); }}>Reopen as draft</button>}
              {type === "QTN" && ["Approved", "Sent"].includes(a.status) && <button className={btn} disabled={!canWrite} onClick={() => convert(a, "PI")}>Convert to proforma invoice</button>}
              {type !== "INV" && ["Approved", "Sent"].includes(a.status) && <button className={btn} disabled={!canWrite} onClick={() => convert(a, "INV")}>Convert to GST invoice</button>}
              {type === "INV" && PAYABLE.includes(a.status) && aEff !== "Paid" && <button className={btn} disabled={!canWrite} onClick={() => { setPayFor(a.id); setActionId(null); }}>Record payment</button>}
              {!["Cancelled", "Paid"].includes(aEff) && a.status !== "Draft" && <button className={btn} disabled={!canWrite || (type === "INV" && paid(a) > 0)} onClick={() => openDlg("cancel", a)}>Cancel document</button>}
              {["Draft", "Rejected", "Cancelled"].includes(a.status) && <button className="btn btn-danger justify-start" disabled={!canWrite} onClick={() => del(a)}><Trash2 className="h-4 w-4" /> Delete</button>}
            </div>
            {a.status === "Draft" && type === "INV" && <p className="text-xs text-slate-500">A GST invoice must be approved before payments can be recorded. Once approved it can no longer be edited.</p>}
            {a.approvals.length > 0 && (
              <div><h4 className="mb-1 text-sm font-semibold">Approval history</h4>
                <ul className="space-y-1 text-sm">{a.approvals.map((x, i) => <li key={i} className="text-slate-600"><b>{x.action}</b> by {x.by} on {new Date(x.date).toLocaleString()}{x.comments ? ` — ${x.comments}` : ""}{x.reason ? ` (Reason: ${x.reason})` : ""}</li>)}</ul></div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!dlg} onClose={() => setDlg(null)} title={dlg ? `${({ submit: "Submit for approval", approve: "Approve", reject: "Reject", cancel: "Cancel document", sent: "Mark as sent" })[dlg.kind]} · ${dlg.doc.number}` : ""}>
        <div className="space-y-3">
          <div><label className="label">Your name *</label><input className="input" value={by} onChange={(e) => setBy(e.target.value)} autoFocus /></div>
          {(dlg?.kind === "reject" || dlg?.kind === "cancel") && <div><label className="label">{dlg.kind === "reject" ? "Rejection reason *" : "Cancellation reason *"}</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
          <div><label className="label">Comments</label><textarea className="input" value={comments} onChange={(e) => setComments(e.target.value)} /></div>
          {dlg?.kind === "sent" && <p className="text-xs text-slate-500">This only records that you sent it. The app cannot confirm delivery of email or WhatsApp.</p>}
          <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setDlg(null)}>Back</button><button className={`btn ${dlg?.kind === "reject" || dlg?.kind === "cancel" ? "btn-danger" : "btn-primary"}`} onClick={submitDlg}>Confirm</button></div>
        </div>
      </Modal>

      <DocumentPreview open={!!pv} onClose={() => setPreview(null)} autoAction={preview?.auto} title={pv ? `${info.label} ${pv.number}` : ""} fileName={pv ? pv.number.replace(/\//g, "-") : "document"}
        onEdit={pv && canWrite && EDITABLE.includes(pv.status) ? () => openEdit(pv) : undefined}>
        {pv && <SalesDocView doc={pv} paid={paid(pv)} />}
      </DocumentPreview>
      <PaymentFormModal open={!!payFor} onClose={() => setPayFor(null)} editing={null} presetInvoiceId={payFor ?? undefined} />
    </>
  );
}
