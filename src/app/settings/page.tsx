"use client";
import { useRef, useState } from "react";
import { Eye, ImageUp, RotateCcw } from "lucide-react";
import { Field, PageHeader, useUi } from "@/components/ui";
import DocumentPreview from "@/components/DocumentPreview";
import SamplePreview from "@/components/SamplePreview";
import { resetLogo, saveLogo, useLogo } from "@/lib/logo";
import { can, fiscalYear, formatDocNumber, setNextNumber, useNumbering, useRole, useSettings } from "@/lib/store";
import { CURRENCIES, EMAIL_RE, GSTIN_RE, IFSC_RE, INDIAN_STATES, PAN_RE, stateCode } from "@/lib/gst";
import { DOC_TYPE_LABELS, type CompanySettings, type DocType } from "@/lib/types";

const TABS = ["Company", "Logo", "Tax", "Bank", "Documents", "Numbering"] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const { settings: s, update } = useSettings();
  const [role] = useRole();
  const { toast, confirm } = useUi();
  const { logo, custom } = useLogo();
  const [tab, setTab] = useState<Tab>("Company");
  const [preview, setPreview] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { counters } = useNumbering();
  const editable = can(role, "settings");
  const fy = fiscalYear();

  const text = (k: keyof CompanySettings, label: string, extra: { warn?: string; className?: string; area?: boolean; hint?: string } = {}) => (
    <Field label={label} warn={extra.warn} hint={extra.hint} className={extra.className}>
      {extra.area ? (
        <textarea className="input min-h-[90px]" value={String(s[k])} onChange={(e) => update({ [k]: e.target.value })} />
      ) : (
        <input className="input" value={String(s[k])} onChange={(e) => update({ [k]: e.target.value })} />
      )}
    </Field>
  );

  const upper = (k: keyof CompanySettings, label: string, re: RegExp, msg: string, extra: { hint?: string } = {}) => (
    <Field label={label} hint={extra.hint} warn={s[k] && !re.test(String(s[k])) ? msg : undefined}>
      <input className="input uppercase" value={String(s[k])} onChange={(e) => update({ [k]: e.target.value.toUpperCase().trim() })} />
    </Field>
  );

  const onLogo = async (f?: File) => {
    if (!f) return;
    try {
      await saveLogo(f);
      toast("Logo updated.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Logo upload failed.", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const gstState = stateCode(s.state);
  const gstinMismatch = s.gstin && GSTIN_RE.test(s.gstin) && gstState && s.gstin.slice(0, 2) !== gstState;

  return (
    <>
      <PageHeader title="Company Settings" subtitle="Changes save automatically and appear on every document"
        actions={<button className="btn btn-secondary" onClick={() => setPreview(true)}><Eye className="h-4 w-4" /> Preview document</button>} />
      {!editable && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Read-only: your current local role ({role}) cannot edit settings. Roles are a local convenience, not secure authentication.</div>}
      <div className="mb-4 flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t ? "border-brand-700 font-medium text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{t}</button>
        ))}
      </div>

      <fieldset disabled={!editable} className="card p-5">
        {tab === "Company" && (
          <div className="grid gap-4 md:grid-cols-2">
            {text("companyName", "Company name")}
            {text("registeredName", "Registered business name", { hint: "Shown on documents if filled" })}
            {text("address", "Registered address", { area: true, className: "md:col-span-2" })}
            <Field label="Country"><input className="input" value={s.country} onChange={(e) => update({ country: e.target.value })} /></Field>
            <Field label="State" hint={gstState ? `GST state code ${gstState}` : undefined}>
              {s.country.trim().toLowerCase() === "india" ? (
                <select className="input" value={s.state} onChange={(e) => update({ state: e.target.value })}>
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((x) => <option key={x.code} value={x.name}>{x.name} ({x.code})</option>)}
                </select>
              ) : <input className="input" value={s.state} onChange={(e) => update({ state: e.target.value })} />}
            </Field>
            {text("city", "City")}
            {text("pin", "PIN / postal code", { warn: s.country.trim().toLowerCase() === "india" && s.pin && !/^[1-9][0-9]{5}$/.test(s.pin) ? "Indian PIN codes have 6 digits." : undefined })}
            {upper("gstin", "GSTIN", GSTIN_RE, "GSTIN format looks invalid (15 characters).")}
            {upper("pan", "PAN", PAN_RE, "PAN format looks invalid (e.g. ABCDE1234F).")}
            {text("cin", "CIN (if applicable)")}
            {text("contactPerson", "Contact person")}
            {text("email", "Email", { warn: s.email && !EMAIL_RE.test(s.email) ? "Email looks invalid." : undefined })}
            {text("phone", "Phone")}
            {text("website", "Website")}
            {gstinMismatch && <p className="text-xs text-amber-600 md:col-span-2">The first two digits of the GSTIN do not match the selected state&apos;s code ({gstState}).</p>}
          </div>
        )}

        {tab === "Logo" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onChange={(e) => onLogo(e.target.files?.[0])} />
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={() => fileRef.current?.click()}><ImageUp className="h-4 w-4" /> {custom ? "Replace logo" : "Upload logo"}</button>
                <button className="btn btn-secondary" disabled={!custom} onClick={async () => { await resetLogo(); toast("Default Aurenza logo restored."); }}><RotateCcw className="h-4 w-4" /> Use default</button>
              </div>
              <Field label={`Logo width: ${s.logoWidth}px`}>
                <input type="range" min={60} max={380} value={s.logoWidth} onChange={(e) => update({ logoWidth: Number(e.target.value) })} className="w-full" />
              </Field>
              <Field label="Position on documents">
                <select className="input" value={s.logoAlign} onChange={(e) => update({ logoAlign: e.target.value as CompanySettings["logoAlign"] })}>
                  <option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option>
                </select>
              </Field>
              <Field label={`Vertical offset: ${s.logoOffsetY}px`}>
                <input type="range" min={-20} max={40} value={s.logoOffsetY} onChange={(e) => update({ logoOffsetY: Number(e.target.value) })} className="w-full" />
              </Field>
              <p className="text-xs text-slate-400">PNG, JPG, SVG or WebP up to 3 MB. Stored in this browser (IndexedDB).</p>
            </div>
            <div>
              <div className="label">Preview (as on documents)</div>
              <div className="rounded-lg border bg-white p-4" style={{ display: "flex", justifyContent: s.logoAlign === "center" ? "center" : s.logoAlign === "right" ? "flex-end" : "flex-start" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo} alt="Logo preview" style={{ width: s.logoWidth, maxWidth: "100%", marginTop: s.logoOffsetY }} />
              </div>
            </div>
          </div>
        )}

        {tab === "Tax" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Default currency">
              <select className="input" value={s.currency} onChange={(e) => update({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Default GST rate (%)">
              <input type="number" min={0} max={100} step="0.01" className="input" value={s.defaultGstRate} onChange={(e) => update({ defaultGstRate: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
            {text("defaultSac", "Default SAC code", { hint: "Pre-filled with 999293 (training/coaching). Confirm the right code with your tax advisor." })}
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" checked={s.taxEnabled} onChange={(e) => update({ taxEnabled: e.target.checked })} /> Apply GST by default on new documents
            </label>
          </div>
        )}

        {tab === "Bank" && (
          <div className="grid gap-4 md:grid-cols-2">
            {text("bankName", "Bank name")}
            {text("accountHolder", "Account holder name")}
            {text("accountNumber", "Account number")}
            {upper("ifsc", "IFSC / SWIFT", /^([A-Z]{4}0[A-Z0-9]{6}|[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?)$/, "Does not look like an IFSC or SWIFT code.")}
            {text("bankBranch", "Bank branch")}
            {text("paymentInstructions", "Payment instructions", { area: true, className: "md:col-span-2" })}
          </div>
        )}

        {tab === "Documents" && (
          <div className="grid gap-4">
            {text("documentFooter", "Document footer")}
            {text("terms", "Default terms & conditions", { area: true })}
          </div>
        )}

        {tab === "Numbering" && (
          <div>
            <Field label="Number prefix" className="max-w-xs" hint="Format: PREFIX/TYPE/FINANCIAL-YEAR/0001">
              <input className="input uppercase" value={s.numberPrefix} onChange={(e) => update({ numberPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} />
            </Field>
            <table className="mt-5 w-full text-sm">
              <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Document</th><th>Next number ({fy})</th><th className="w-40">Set next sequence</th></tr></thead>
              <tbody>
                {(Object.keys(DOC_TYPE_LABELS) as DocType[]).map((t) => {
                  const next = (counters[t]?.[fy] ?? 0) + 1;
                  return (
                    <tr key={t} className="border-b">
                      <td className="py-2">{DOC_TYPE_LABELS[t]}</td>
                      <td className="font-mono">{formatDocNumber(s.numberPrefix, t, fy, next)}</td>
                      <td>
                        <input type="number" min={1} className="input py-1" defaultValue={next} key={next}
                          onBlur={async (e) => {
                            const v = Math.floor(Number(e.target.value));
                            if (!v || v < 1 || v === next) return;
                            if (v < next && !(await confirm({ title: "Lower the sequence?", message: "Numbers already issued are never reused; the system will skip any that exist. Continue?", confirmText: "Continue" }))) { e.target.value = String(next); return; }
                            setNextNumber(t, fy, v);
                            toast("Sequence updated.");
                          }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-400">Issued numbers are recorded and can never be issued twice, even if a document is later deleted.</p>
          </div>
        )}
      </fieldset>

      <DocumentPreview open={preview} onClose={() => setPreview(false)} title="Sample document preview" fileName="Aurenza-sample-document">
        <SamplePreview />
      </DocumentPreview>
    </>
  );
}
