import { idbAll, idbClear, idbPut } from "./idb";
import { allStorageKeys, rawGet, rawRemove, resetCache, SESSION_KEYS, writeKey } from "./store";
import { notifyLogoChanged } from "./logo";

export const BACKUP_APP = "aurenza-erp";
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
  files: Record<string, string>;
}

export async function buildBackup(): Promise<BackupFile> {
  const data: Record<string, unknown> = {};
  for (const k of allStorageKeys()) if (!SESSION_KEYS.includes(k)) data[k] = rawGet(k);
  let files: Record<string, string> = {};
  try { files = await idbAll(); } catch {}
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data, files };
}

export function validateBackup(x: unknown): { ok: true; backup: BackupFile } | { ok: false; error: string } {
  if (!x || typeof x !== "object") return { ok: false, error: "File is not a valid backup." };
  const b = x as Partial<BackupFile>;
  if (b.app !== BACKUP_APP) return { ok: false, error: "This file was not created by Aurenza ERP." };
  if (typeof b.version !== "number" || b.version > BACKUP_VERSION) return { ok: false, error: "Backup version is not supported by this app version." };
  if (!b.data || typeof b.data !== "object" || Array.isArray(b.data)) return { ok: false, error: "Backup data section is missing or corrupt." };
  for (const [k, v] of Object.entries(b.data)) {
    if (k.startsWith("col:") && !Array.isArray(v)) return { ok: false, error: `Collection "${k}" is corrupt.` };
  }
  if (b.data.settings && typeof b.data.settings !== "object") return { ok: false, error: "Company settings are corrupt." };
  if (b.files && typeof b.files !== "object") return { ok: false, error: "Files section is corrupt." };
  return { ok: true, backup: { ...(b as BackupFile), files: b.files ?? {} } };
}

function wipeLocal() {
  for (const k of allStorageKeys()) if (!SESSION_KEYS.includes(k)) rawRemove(k);
}

export async function restoreBackup(b: BackupFile) {
  wipeLocal();
  await idbClear();
  resetCache();
  for (const [k, v] of Object.entries(b.data)) writeKey(k, v);
  for (const [k, v] of Object.entries(b.files)) await idbPut(k, v);
  notifyLogoChanged();
  writeKey("meta", { lastModified: Date.now(), lastBackup: Date.now() });
}

export async function clearAllData() {
  wipeLocal();
  await idbClear();
  resetCache();
  notifyLogoChanged();
}

export function markBackedUp() {
  const meta = rawGet("meta") as { lastModified: number; lastBackup: number } | null;
  writeKey("meta", { lastModified: meta?.lastModified ?? 0, lastBackup: Date.now() });
}

export function downloadJson(obj: unknown, name: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
