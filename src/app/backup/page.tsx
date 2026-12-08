"use client";
import { useRef, useState } from "react";
import { Download, HardDrive, Trash2, Upload } from "lucide-react";
import { PageHeader, useUi } from "@/components/ui";
import { buildBackup, clearAllData, downloadJson, markBackedUp, restoreBackup, validateBackup } from "@/lib/backup";
import { can, useMeta, useRole } from "@/lib/store";
import { formatDate } from "@/lib/format";

export default function BackupPage() {
  const { toast, confirm } = useUi();
  const [role] = useRole();
  const [meta] = useMeta();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const allowed = can(role, "backup");

  const exportNow = async () => {
    const b = await buildBackup();
    downloadJson(b, `aurenza-erp-backup-${new Date().toISOString().slice(0, 10)}.json`);
    markBackedUp();
    toast("Backup downloaded. Keep it somewhere safe.");
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(await f.text());
      const v = validateBackup(parsed);
      if (!v.ok) { toast(v.error, "error"); return; }
      const n = Object.keys(v.backup.data).length;
      const ok = await confirm({
        title: "Restore this backup?",
        message: `Backup from ${formatDate(v.backup.exportedAt)} (${n} data sets).\nThis REPLACES all current data in this browser.`,
        confirmText: "Restore", danger: true,
      });
      if (!ok) return;
      await restoreBackup(v.backup);
      toast("Backup restored.");
    } catch {
      toast("That file could not be read as JSON.", "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: "Clear all data?",
      message: "This permanently deletes all records, settings, numbering counters and uploaded files in this browser. Download a backup first.",
      confirmText: "Delete everything", danger: true, typeToConfirm: "DELETE",
    });
    if (!ok) return;
    await clearAllData();
    toast("All data cleared.");
  };

  return (
    <>
      <PageHeader title="Data Backup" subtitle="Export, import and restore your data" />
      {!allowed && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Your current local role ({role}) cannot use backup tools. Switch to Admin (local setting, not secure).</div>}
      <div className="card mb-4 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <b>Important:</b> all data lives in this browser on this device only. Clearing browser data, using a private window or switching browsers/devices will lose it.
        This is not a shared multi-user system. Take JSON backups regularly.
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <HardDrive className="h-6 w-6 text-brand-600" />
          <h2 className="mt-2 font-semibold">Export backup</h2>
          <p className="mt-1 text-sm text-slate-500">Last backup: {meta.lastBackup ? formatDate(meta.lastBackup) : "never"}</p>
          <button className="btn btn-primary mt-3" disabled={!allowed} onClick={exportNow}><Download className="h-4 w-4" /> Download JSON</button>
        </div>
        <div className="card p-5">
          <Upload className="h-6 w-6 text-brand-600" />
          <h2 className="mt-2 font-semibold">Import / restore</h2>
          <p className="mt-1 text-sm text-slate-500">Validated before use. Replaces current data.</p>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <button className="btn btn-secondary mt-3" disabled={!allowed || busy} onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Choose backup file</button>
        </div>
        <div className="card p-5">
          <Trash2 className="h-6 w-6 text-red-600" />
          <h2 className="mt-2 font-semibold">Clear all data</h2>
          <p className="mt-1 text-sm text-slate-500">Requires typing DELETE to confirm.</p>
          <button className="btn btn-danger mt-3" disabled={!allowed} onClick={clearAll}><Trash2 className="h-4 w-4" /> Clear data</button>
        </div>
      </div>
    </>
  );
}
