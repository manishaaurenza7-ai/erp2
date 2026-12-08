"use client";
import type { ReactNode } from "react";
import { useLogo } from "@/lib/logo";
import { useSettings } from "@/lib/store";

/** Branded A4 header + footer shared by every printable document. */
export function DocFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { settings: s } = useSettings();
  const { logo } = useLogo();
  const justify = s.logoAlign === "center" ? "center" : s.logoAlign === "right" ? "flex-end" : "flex-start";
  const addr = [s.address, s.city, s.state, s.pin, s.country].filter(Boolean).join(", ");
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 1123 }}>
      <div style={{ height: 8, background: "linear-gradient(90deg,#7a0a7c,#e85cc8)" }} />
      <div style={{ padding: "22px 36px 0" }}>
        <div style={{ display: "flex", justifyContent: justify, marginTop: s.logoOffsetY }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt={s.companyName} style={{ width: s.logoWidth, height: "auto" }} crossOrigin="anonymous" />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginTop: 10 }}>
          <div style={{ fontSize: 11, lineHeight: 1.5 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#5c0760" }}>{s.registeredName || s.companyName}</div>
            {addr && <div>{addr}</div>}
            {s.gstin && <div><b>GSTIN:</b> {s.gstin}{s.pan ? <>  |  <b>PAN:</b> {s.pan}</> : null}</div>}
            {s.cin && <div><b>CIN:</b> {s.cin}</div>}
            {(s.phone || s.email) && <div>{[s.phone, s.email].filter(Boolean).join("  |  ")}</div>}
            {s.website && <div>{s.website}</div>}
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#7a0a7c", letterSpacing: 0.5 }}>{title}</div>
            {subtitle && <div style={{ fontSize: 11, color: "#64748b" }}>{subtitle}</div>}
          </div>
        </div>
        <div style={{ height: 2, background: "linear-gradient(90deg,#7a0a7c,#e85cc8)", margin: "12px 0 14px" }} />
      </div>
      <div style={{ padding: "0 36px", flex: 1 }}>{children}</div>
      <div style={{ padding: "10px 36px 14px", fontSize: 10, color: "#64748b", textAlign: "center", borderTop: "1px solid #e2e8f0", margin: "16px 36px 0" }}>
        {s.documentFooter}
      </div>
      <div style={{ height: 8, background: "linear-gradient(90deg,#e85cc8,#7a0a7c)", marginTop: 8 }} />
    </div>
  );
}

export function BankBlock() {
  const { settings: s } = useSettings();
  const rows: [string, string][] = [
    ["Bank", s.bankName], ["Account holder", s.accountHolder], ["Account no.", s.accountNumber],
    ["IFSC / SWIFT", s.ifsc], ["Branch", s.bankBranch],
  ];
  if (!rows.some(([, v]) => v)) return null;
  return (
    <div style={{ fontSize: 11 }}>
      <div style={{ fontWeight: 700, color: "#5c0760", marginBottom: 3 }}>Bank details</div>
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k}><span style={{ color: "#64748b" }}>{k}:</span> {v}</div>
      ))}
      {s.paymentInstructions && <div style={{ marginTop: 4, whiteSpace: "pre-line" }}>{s.paymentInstructions}</div>}
    </div>
  );
}

export function SignatureBlock({ label }: { label?: string }) {
  const { settings: s } = useSettings();
  return (
    <div style={{ textAlign: "right", fontSize: 11, marginLeft: "auto" }}>
      <div>For <b>{s.registeredName || s.companyName}</b></div>
      <div style={{ height: 52 }} />
      <div style={{ borderTop: "1px solid #94a3b8", display: "inline-block", minWidth: 180, paddingTop: 3 }}>{label ?? "Authorised Signatory"}</div>
    </div>
  );
}
