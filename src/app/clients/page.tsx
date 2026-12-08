"use client";
import { useMemo, useRef, useState } from "react";
import { Download, Eye, FileDown, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Modal, PageHeader, useUi } from "@/components/ui";
import ClientFormModal, { blankClient, validateClient } from "@/components/ClientForm";
import { EmptyState, Pagination, SearchBox, SortTh, sortRows, StatusBadge, usePaged, type Sort } from "@/components/ListTools";
import { formatDate, formatMoney } from "@/lib/format";
import { parseCsv, toCsv, downloadText } from "@/lib/csv";
import { can, issueSeq, newId, useCollection, useRole, useSettings } from "@/lib/store";
import { effectiveStatus, TYPE_INFO, type Client, type Payment, type SalesDoc } from "@/lib/sales";

const CSV_FIELDS: (keyof Client)[] = ["name", "contactPerson", "email", "phone", "gstin", "pan", "billingAddress", "shippingAddress", "country", "state", "city", "pin", "clientType", "paymentTerms", "notes"];

export default function ClientsPage() {
  const { items, add, remove } = useCollection<Client>("clients");
  const { items: docs } = useCollection<SalesDoc>("salesdocs");
  const { items: payments } = useCollection<Payment>("payments");
  const { settings } = useSettings();
  const [role] = useRole();
  const { toast, confirm } = useUi();
  const canWrite = can(role, "write");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "clientId", dir: "asc" });
  const [form, setForm] = useState<{ open: boolean; editing: Client | null }>({ open: false, editing: null });
  const [view, setView] = useState<Client | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const paidBy = (id: string) => payments.filter((p) => p.invoiceId === id && p.status === "Received").reduce((a, p) => a + p.amount, 0);
  const stats = (cid: string) => {
    const invs = docs.filter((d) => d.clientId === cid && d.type === "INV" && !["Draft", "Pending approval", "Rejected", "Cancelled"].includes(d.status));
    const invoiced = invs.reduce((a, d) => a + d.total, 0);
    const received = invs.reduce((a, d) => a + paidBy(d.id), 0);
    return { invoiced, received, outstanding: invoiced - received };
  };

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const f = items.filter((c) => (!type || c.clientType === type) && (!t || [c.name, c.clientId, c.email, c.phone, c.gstin, c.city, c.contactPerson].some((x) => x.toLowerCase().includes(t))));
    return sortRows(f, sort, (c, k) => (k === "outstanding" ? stats(c.id).outstanding : String((c as unknown as Record<string, unknown>)[k] ?? "")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, q, type, sort, docs, payments]);
  const pg = usePaged(rows);

  const del = async (c: Client) => {
    const used = docs.filter((d) => d.clientId === c.id).length;
    if (used) { toast(`${c.name} has ${used} document(s) and cannot be deleted. Edit the client instead.`, "error"); return; }
    if (await confirm({ title: "Delete client?", message: `${c.name} (${c.clientId}) will be permanently removed.`, confirmText: "Delete", danger: true })) {
      remove(c.id);
      toast("Client deleted.");
    }
  };

  const exportCsv = () => {
    downloadText(toCsv([["clientId", ...CSV_FIELDS], ...items.map((c) => [c.clientId, ...CSV_FIELDS.map((k) => String(c[k] ?? ""))])]), "aurenza-clients.csv");
  };
  const template = () => downloadText(toCsv([CSV_FIELDS as string[], ["Sample Client Pvt Ltd", "Jane Doe", "jane@example.com", "9876543210", "", "", "1 Main Road", "", "India", "Telangana", "Hyderabad", "500001", "Company", "Net 15", ""]]), "aurenza-clients-template.csv");

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const rowsCsv = parseCsv(await f.text());
      if (rowsCsv.length < 2) { toast("The file has no data rows.", "error"); return; }
      const head = rowsCsv[0].map((h) => h.trim());
      if (!head.includes("name")) { toast('The CSV needs a "name" column. Download the template for the layout.', "error"); return; }
      let added = 0;
      const skipped: string[] = [];
      let current = [...items];
      for (const [i, r] of rowsCsv.slice(1).entries()) {
        const rec: Record<string, string> = {};
        head.forEach((h, idx) => (rec[h] = (r[idx] ?? "").trim()));
        const c = { ...blankClient(), ...Object.fromEntries(CSV_FIELDS.map((k) => [k, rec[k] ?? (blankClient() as Record<string, string>)[k] ?? ""])) } as ReturnType<typeof blankClient>;
        c.gstin = c.gstin.toUpperCase();
        c.pan = c.pan.toUpperCase();
        const errs = validateClient(c, current);
        if (errs.length) { skipped.push(`Row ${i + 2}: ${errs[0]}`); continue; }
        const full: Client = { ...c, id: newId(), clientId: issueSeq("client", "CL-"), createdAt: Date.now() };
        add(full);
        current = [...current, full];
        added++;
      }
      toast(`Imported ${added} client(s).${skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 2).join(" | ")}` : ""}`, skipped.length ? "info" : "success");
    } catch {
      toast("Could not read that CSV file.", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const types = [...new Set(items.map((c) => c.clientType))];
  const history = view ? docs.filter((d) => d.clientId === view.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const vp = view ? payments.filter((p) => docs.some((d) => d.id === p.invoiceId && d.clientId === view.id)) : [];

  return (
    <>
      <PageHeader title="Clients" subtitle={`${items.length} client(s)`} actions={
        <>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          <button className="btn btn-secondary" onClick={template}><FileDown className="h-4 w-4" /> CSV template</button>
          <button className="btn btn-secondary" disabled={!canWrite} onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Import</button>
          <button className="btn btn-secondary" disabled={!items.length} onClick={exportCsv}><Download className="h-4 w-4" /> Export</button>
          <button className="btn btn-primary" disabled={!canWrite} onClick={() => setForm({ open: true, editing: null })}><Plus className="h-4 w-4" /> Add client</button>
        </>
      } />
      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, ID, email, GSTIN…" />
          <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>{types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        {items.length === 0 ? (
          <EmptyState title="No clients yet" text="Add your first client, or import a CSV, to start creating quotations and invoices." />
        ) : rows.length === 0 ? (
          <EmptyState title="No matching clients" text="Try a different search or filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500"><tr>
                <SortTh label="ID" k="clientId" sort={sort} setSort={setSort} />
                <SortTh label="Name" k="name" sort={sort} setSort={setSort} />
                <th className="px-4 py-2.5 text-left font-medium">Contact</th>
                <SortTh label="City" k="city" sort={sort} setSort={setSort} />
                <SortTh label="Outstanding" k="outstanding" sort={sort} setSort={setSort} className="text-right" />
                <th className="px-4 py-2.5" />
              </tr></thead>
              <tbody>
                {pg.slice.map((c) => (
                  <tr key={c.id} className="border-t hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs">{c.clientId}</td>
                    <td className="px-4 py-2.5"><div className="font-medium">{c.name}</div><div className="text-xs text-slate-400">{c.clientType}{c.gstin ? ` · ${c.gstin}` : ""}</div></td>
                    <td className="px-4 py-2.5"><div>{c.contactPerson}</div><div className="text-xs text-slate-400">{[c.email, c.phone].filter(Boolean).join(" · ")}</div></td>
                    <td className="px-4 py-2.5">{c.city}</td>
                    <td className="px-4 py-2.5 text-right">{formatMoney(stats(c.id).outstanding, settings.currency)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <button className="btn btn-ghost px-2" title="View" onClick={() => setView(c)}><Eye className="h-4 w-4" /></button>
                      <button className="btn btn-ghost px-2" title="Edit" disabled={!canWrite} onClick={() => setForm({ open: true, editing: c })}><Pencil className="h-4 w-4" /></button>
                      <button className="btn btn-ghost px-2 text-red-600" title="Delete" disabled={!canWrite} onClick={() => del(c)}><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} />
      </div>

      <ClientFormModal open={form.open} editing={form.editing} onClose={() => setForm({ open: false, editing: null })} />

      <Modal open={!!view} onClose={() => setView(null)} title={view ? `${view.name} (${view.clientId})` : ""} wide>
        {view && (
          <div className="space-y-5 text-sm">
            <div className="grid gap-x-8 gap-y-1 md:grid-cols-2">
              {([["Type", view.clientType], ["Contact", view.contactPerson], ["Email", view.email], ["Phone", view.phone], ["GSTIN", view.gstin], ["PAN", view.pan], ["Payment terms", view.paymentTerms], ["Location", [view.city, view.state, view.pin, view.country].filter(Boolean).join(", ")]] as [string, string][]).map(([k, v]) => (
                <div key={k}><span className="text-slate-500">{k}:</span> {v || "—"}</div>
              ))}
              <div className="md:col-span-2"><span className="text-slate-500">Billing address:</span> {view.billingAddress || "—"}</div>
              <div className="md:col-span-2"><span className="text-slate-500">Shipping address:</span> {view.shippingAddress || "Same as billing"}</div>
              {view.notes && <div className="md:col-span-2"><span className="text-slate-500">Notes:</span> {view.notes}</div>}
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              {(["invoiced", "received", "outstanding"] as const).map((k) => (
                <div key={k} className="rounded-lg bg-slate-50 p-3"><div className="text-xs capitalize text-slate-500">{k}</div><div className="font-semibold">{formatMoney(stats(view.id)[k], settings.currency)}</div></div>
              ))}
            </div>
            <div>
              <h4 className="mb-2 font-semibold">Transaction history</h4>
              {history.length === 0 && vp.length === 0 ? <p className="text-slate-500">No documents yet.</p> : (
                <div className="overflow-x-auto"><table className="w-full">
                  <tbody>
                    {history.map((d) => (
                      <tr key={d.id} className="border-t"><td className="py-1.5">{TYPE_INFO[d.type].label}</td><td className="font-mono text-xs">{d.number}</td><td>{formatDate(d.date)}</td><td className="text-right">{formatMoney(d.total, d.currency)}</td><td className="pl-3"><StatusBadge status={effectiveStatus(d, paidBy(d.id))} /></td></tr>
                    ))}
                    {vp.map((p) => (
                      <tr key={p.id} className="border-t"><td className="py-1.5">Payment</td><td className="font-mono text-xs">{p.receiptNo}</td><td>{formatDate(p.date)}</td><td className="text-right">{formatMoney(p.amount, settings.currency)}</td><td className="pl-3 text-xs text-slate-500">{p.method}</td></tr>
                    ))}
                  </tbody>
                </table></div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
