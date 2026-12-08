import { useCallback, useSyncExternalStore } from "react";
import type { CompanySettings, Meta, Role } from "./types";

const PREFIX = "aurenza-erp:";
export const SESSION_KEYS = ["role", "meta"];

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: Record<string, unknown> = {};

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function readRaw<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function snapshot<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  if (!(key in cache)) cache[key] = readRaw(key, fallback);
  return cache[key] as T;
}

/** Writes a value. Returns false if the browser refused (e.g. quota exceeded). */
export function writeKey<T>(key: string, value: T): boolean {
  cache[key] = value;
  let ok = true;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    ok = false;
    window.dispatchEvent(new CustomEvent("aurenza-storage-error"));
  }
  if (!SESSION_KEYS.includes(key)) {
    const meta = snapshot<Meta>("meta", { lastModified: 0, lastBackup: 0 });
    const next = { ...meta, lastModified: Date.now() };
    cache["meta"] = next;
    try {
      window.localStorage.setItem(PREFIX + "meta", JSON.stringify(next));
    } catch {}
  }
  emit();
  return ok;
}

export function useStored<T>(key: string, fallback: T) {
  const get = useCallback(() => snapshot(key, fallback), [key, fallback]);
  const getServer = useCallback(() => fallback, [fallback]);
  const value = useSyncExternalStore(subscribe, get, getServer);
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      const prev = snapshot(key, fallback);
      const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
      return writeKey(key, next);
    },
    [key, fallback]
  );
  return [value, set] as const;
}

/* ---------- Company settings ---------- */

export const DEFAULT_TERMS =
  "1. Payment is due within the period stated on this document.\n2. Fees once paid are non-refundable unless stated otherwise in writing.\n3. Course dates and delivery are subject to confirmation.\n4. All disputes are subject to the jurisdiction of the courts at the company's registered city.";

export const DEFAULT_SETTINGS: CompanySettings = {
  companyName: "Aurenza Academy",
  registeredName: "",
  address: "",
  country: "India",
  state: "",
  city: "",
  pin: "",
  gstin: "",
  pan: "",
  cin: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  bankName: "",
  accountHolder: "",
  accountNumber: "",
  ifsc: "",
  bankBranch: "",
  paymentInstructions: "",
  currency: "INR",
  defaultGstRate: 18,
  defaultSac: "999293",
  taxEnabled: true,
  documentFooter: "This is a computer-generated document.",
  terms: DEFAULT_TERMS,
  numberPrefix: "AUR",
  logoWidth: 180,
  logoAlign: "left",
  logoOffsetY: 0,
};

export function useSettings() {
  const [stored, set] = useStored<CompanySettings>("settings", DEFAULT_SETTINGS);
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  const update = (patch: Partial<CompanySettings>) => set({ ...settings, ...patch });
  return { settings, update, replace: set };
}

/* ---------- Role (local, NOT secure) ---------- */

const ROLE_FALLBACK: Role = "Admin";
export function useRole() {
  return useStored<Role>("role", ROLE_FALLBACK);
}

export type Permission = "settings" | "write" | "approve" | "backup" | "taxAdjust";
const MATRIX: Record<Permission, Role[]> = {
  settings: ["Admin"],
  write: ["Admin", "Accountant"],
  approve: ["Admin", "Approver"],
  backup: ["Admin"],
  taxAdjust: ["Admin"],
};
export function can(role: Role, p: Permission) {
  return MATRIX[p].includes(role);
}

/* ---------- Generic collections (used by later modules) ---------- */

const EMPTY: never[] = [];
export function useCollection<T extends { id: string }>(name: string) {
  const [items, set] = useStored<T[]>("col:" + name, EMPTY as unknown as T[]);
  const add = (item: T) => set((p) => [...p, item]);
  const update = (id: string, patch: Partial<T>) =>
    set((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = (id: string) => set((p) => p.filter((x) => x.id !== id));
  return { items, add, update, remove, replaceAll: set };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- Document numbering ---------- */

export type Counters = Record<string, Record<string, number>>;
const EMPTY_COUNTERS: Counters = {};
const EMPTY_REG: Record<string, true> = {};

/** Indian financial year (April–March) label, e.g. 2026-27 */
export function fiscalYear(d: Date | string = new Date()) {
  const dt = typeof d === "string" ? new Date(d) : d;
  const y = dt.getMonth() >= 3 ? dt.getFullYear() : dt.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}

export function formatDocNumber(prefix: string, type: string, fy: string, n: number) {
  return `${prefix}/${type}/${fy}/${String(n).padStart(4, "0")}`;
}

export function peekNumber(type: string, date: Date | string = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...snapshot<CompanySettings>("settings", DEFAULT_SETTINGS) };
  const counters = snapshot<Counters>("counters", EMPTY_COUNTERS);
  const reg = snapshot<Record<string, true>>("numbers", EMPTY_REG);
  const fy = fiscalYear(date);
  let n = (counters[type]?.[fy] ?? 0) + 1;
  while (reg[formatDocNumber(s.numberPrefix, type, fy, n)]) n++;
  return formatDocNumber(s.numberPrefix, type, fy, n);
}

/** Issues the next number and records it so it can never be issued twice. */
export function issueNumber(type: string, date: Date | string = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...snapshot<CompanySettings>("settings", DEFAULT_SETTINGS) };
  const counters = snapshot<Counters>("counters", EMPTY_COUNTERS);
  const reg = snapshot<Record<string, true>>("numbers", EMPTY_REG);
  const fy = fiscalYear(date);
  let n = (counters[type]?.[fy] ?? 0) + 1;
  let num = formatDocNumber(s.numberPrefix, type, fy, n);
  while (reg[num]) {
    n++;
    num = formatDocNumber(s.numberPrefix, type, fy, n);
  }
  writeKey("counters", { ...counters, [type]: { ...(counters[type] ?? {}), [fy]: n } });
  writeKey("numbers", { ...reg, [num]: true });
  return num;
}

export function isNumberAvailable(num: string) {
  return !snapshot<Record<string, true>>("numbers", EMPTY_REG)[num];
}

export function registerNumber(num: string) {
  const reg = snapshot<Record<string, true>>("numbers", EMPTY_REG);
  if (reg[num]) return false;
  writeKey("numbers", { ...reg, [num]: true });
  return true;
}

export function setNextNumber(type: string, fy: string, next: number) {
  const counters = snapshot<Counters>("counters", EMPTY_COUNTERS);
  writeKey("counters", { ...counters, [type]: { ...(counters[type] ?? {}), [fy]: Math.max(0, next - 1) } });
}

export function useNumbering() {
  const [counters] = useStored<Counters>("counters", EMPTY_COUNTERS);
  const [registry] = useStored<Record<string, true>>("numbers", EMPTY_REG);
  return { counters, registry };
}

/** Simple sequential IDs such as CL-0001. */
export function issueSeq(name: string, prefix: string, pad = 4) {
  const n = snapshot<number>("seq:" + name, 0) + 1;
  writeKey("seq:" + name, n);
  return prefix + String(n).padStart(pad, "0");
}

/* ---------- Meta / backup state ---------- */

const META_FALLBACK: Meta = { lastModified: 0, lastBackup: 0 };
export function useMeta() {
  return useStored<Meta>("meta", META_FALLBACK);
}

export function resetCache() {
  cache = {};
  emit();
}

export function allStorageKeys() {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
  }
  return keys;
}
export function rawGet(key: string) {
  return readRaw<unknown>(key, null);
}
export function rawRemove(key: string) {
  window.localStorage.removeItem(PREFIX + key);
}
