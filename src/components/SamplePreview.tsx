"use client";
import { amountInWords, formatMoney } from "@/lib/format";
import { peekNumber, useSettings } from "@/lib/store";
import { BankBlock, DocFrame, SignatureBlock } from "./Letterhead";

/** Illustrative sample so branding, logo and print/PDF output can be checked. */
export default function SamplePreview() {
  const { settings: s } = useSettings();
  const rows = [
    { d: "Sample certification training programme", q: 2, r: 25000 },
    { d: "Sample examination support", q: 1, r: 8000 },
  ];
  const sub = rows.reduce((a, x) => a + x.q * x.r, 0);
  const tax = (sub * s.defaultGstRate) / 100;
  const total = sub + tax;
  const th = { textAlign: "left" as const, padding: "6px 8px", background: "#f2e0f5", color: "#3f0442", fontSize: 11 };
  const td = { padding: "6px 8px", borderBottom: "1px solid #e2e8f0" };
  return (
    <DocFrame title="SAMPLE DOCUMENT" subtitle={peekNumber("QTN")}>
      <div style={{ background: "#fef3c7", color: "#92400e", padding: "6px 10px", fontSize: 11, borderRadius: 4, marginBottom: 12 }}>
        Illustrative only — not a valid quotation or invoice. Used to check layout, branding and PDF output.
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>#</th><th style={th}>Description</th><th style={{ ...th, textAlign: "right" }}>Qty</th><th style={{ ...th, textAlign: "right" }}>Rate</th><th style={{ ...th, textAlign: "right" }}>Amount</th></tr></thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={i}><td style={td}>{i + 1}</td><td style={td}>{x.d}</td><td style={{ ...td, textAlign: "right" }}>{x.q}</td><td style={{ ...td, textAlign: "right" }}>{formatMoney(x.r, s.currency)}</td><td style={{ ...td, textAlign: "right" }}>{formatMoney(x.q * x.r, s.currency)}</td></tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginLeft: "auto", width: 260, marginTop: 10, fontSize: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Taxable value</span><span>{formatMoney(sub, s.currency)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>GST @ {s.defaultGstRate}%</span><span>{formatMoney(tax, s.currency)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, borderTop: "1px solid #94a3b8", marginTop: 4, paddingTop: 4 }}><span>Total</span><span>{formatMoney(total, s.currency)}</span></div>
      </div>
      <div style={{ fontSize: 11, marginTop: 10 }}><b>Amount in words:</b> {amountInWords(total, s.currency)}</div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginTop: 24 }}>
        <BankBlock />
        <SignatureBlock />
      </div>
      <div style={{ marginTop: 18, fontSize: 10.5 }}>
        <div style={{ fontWeight: 700, color: "#5c0760" }}>Terms &amp; conditions</div>
        <div style={{ whiteSpace: "pre-line" }}>{s.terms}</div>
      </div>
    </DocFrame>
  );
}
