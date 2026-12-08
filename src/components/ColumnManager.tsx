"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Modal } from "./ui";
import { defaultColumns, type ColType, type ColumnCfg, type SalesType } from "@/lib/sales";

export default function ColumnManager({ open, onClose, columns, onChange, type, onSaveDefault }: {
  open: boolean; onClose: () => void; columns: ColumnCfg[]; onChange: (c: ColumnCfg[]) => void; type: SalesType; onSaveDefault: (c: ColumnCfg[]) => void;
}) {
  const [name, setName] = useState("");
  const [ctype, setCtype] = useState<ColType>("text");
  const [err, setErr] = useState("");

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= columns.length) return;
    const c = [...columns];
    [c[i], c[j]] = [c[j], c[i]];
    onChange(c);
  };
  const patch = (i: number, p: Partial<ColumnCfg>) => onChange(columns.map((c, k) => (k === i ? { ...c, ...p } : c)));
  const addCustom = () => {
    const n = name.trim();
    if (!n) { setErr("Enter a column name."); return; }
    if (columns.some((c) => c.label.toLowerCase() === n.toLowerCase())) { setErr("A column with this name already exists."); return; }
    setErr("");
    onChange([...columns, { key: "c:" + Date.now().toString(36), label: n, visible: true, custom: true, type: ctype }]);
    setName("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Manage columns" wide>
      <p className="mb-3 text-sm text-slate-500">Show or hide columns, rename them, change their order, or add your own. Calculated columns (taxable value, CGST, SGST, IGST, total) update automatically.</p>
      <div className="divide-y rounded-lg border">
        {columns.map((c, i) => (
          <div key={c.key} className="flex items-center gap-2 px-3 py-2">
            <input type="checkbox" checked={c.visible} onChange={(e) => patch(i, { visible: e.target.checked })} aria-label={`Show ${c.label}`} />
            <input className="input py-1" value={c.label} onChange={(e) => patch(i, { label: e.target.value })} />
            {c.custom && <span className="rounded bg-brand-100 px-2 py-0.5 text-xs text-brand-800">{c.type}</span>}
            <button className="btn btn-ghost px-1.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
            <button className="btn btn-ghost px-1.5" onClick={() => move(i, 1)} disabled={i === columns.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
            {c.custom ? (
              <button className="btn btn-ghost px-1.5 text-red-600" onClick={() => onChange(columns.filter((_, k) => k !== i))} aria-label="Remove column"><Trash2 className="h-4 w-4" /></button>
            ) : <span className="w-8" />}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3">
        <div className="min-w-[160px] flex-1"><label className="label">New custom column name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustom()} /></div>
        <div><label className="label">Data type</label>
          <select className="input" value={ctype} onChange={(e) => setCtype(e.target.value as ColType)}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option></select>
        </div>
        <button className="btn btn-primary" onClick={addCustom}><Plus className="h-4 w-4" /> Add column</button>
        {err && <p className="w-full text-xs text-red-600">{err}</p>}
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button className="btn btn-secondary" onClick={() => onChange(defaultColumns(type))}>Reset to standard columns</button>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={() => onSaveDefault(columns)}>Use as default for new documents</button>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  );
}
