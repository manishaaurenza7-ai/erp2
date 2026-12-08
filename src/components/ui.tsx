"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/* ---------- Toasts ---------- */
type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; message: string }
interface ConfirmOpts { title: string; message: string; confirmText?: string; danger?: boolean; typeToConfirm?: string }
interface Ctx {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
}
const UiCtx = createContext<Ctx>({ toast: () => {}, confirm: async () => false });
export const useUi = () => useContext(UiCtx);

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState("");
  const idRef = useRef(0);

  const toast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const confirm = useCallback(
    (o: ConfirmOpts) =>
      new Promise<boolean>((resolve) => {
        setTyped("");
        setDlg({ ...o, resolve });
      }),
    []
  );
  useEffect(() => {
    const h = () => toast("Browser storage is full or blocked. Export a backup and free up space.", "error");
    window.addEventListener("aurenza-storage-error", h);
    return () => window.removeEventListener("aurenza-storage-error", h);
  }, [toast]);

  const close = (v: boolean) => {
    dlg?.resolve(v);
    setDlg(null);
  };
  const blocked = !!dlg?.typeToConfirm && typed !== dlg.typeToConfirm;

  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2 print:hidden">
        {toasts.map((t) => (
          <div key={t.id} className="flex items-start gap-2 rounded-lg border bg-white p-3 text-sm shadow-lg">
            {t.kind === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
            {t.kind === "error" && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
            {t.kind === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
            <span className="flex-1">{t.message}</span>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss"><X className="h-4 w-4 text-slate-400" /></button>
          </div>
        ))}
      </div>
      {dlg && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4 print:hidden">
          <div className="card w-full max-w-md p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className={`mt-0.5 h-5 w-5 ${dlg.danger ? "text-red-600" : "text-amber-500"}`} />
              <div>
                <h3 className="font-semibold">{dlg.title}</h3>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{dlg.message}</p>
              </div>
            </div>
            {dlg.typeToConfirm && (
              <div className="mt-3">
                <label className="label">Type {dlg.typeToConfirm} to confirm</label>
                <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn btn-secondary" onClick={() => close(false)}>Cancel</button>
              <button className={`btn ${dlg.danger ? "btn-danger" : "btn-primary"}`} disabled={blocked} onClick={() => close(true)}>
                {dlg.confirmText ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </UiCtx.Provider>
  );
}

/* ---------- Layout helpers ---------- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, hint, warn, children, className = "" }: { label: string; hint?: string; warn?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {warn ? <p className="mt-1 text-xs text-amber-600">{warn}</p> : hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/40 p-4 print:hidden">
      <div className={`card my-8 w-full ${wide ? "max-w-4xl" : "max-w-lg"}`}>
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-slate-500" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
