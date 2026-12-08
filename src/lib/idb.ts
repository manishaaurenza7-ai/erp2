const DB = "aurenza-erp-files";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export const idbGet = (k: string) => tx<string | undefined>("readonly", (s) => s.get(k));
export const idbPut = (k: string, v: string) => tx("readwrite", (s) => s.put(v, k));
export const idbDel = (k: string) => tx("readwrite", (s) => s.delete(k));
export const idbClear = () => tx("readwrite", (s) => s.clear());
export async function idbAll(): Promise<Record<string, string>> {
  const keys = (await tx<IDBValidKey[]>("readonly", (s) => s.getAllKeys())) as string[];
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = await idbGet(k);
    if (v) out[k] = v;
  }
  return out;
}
