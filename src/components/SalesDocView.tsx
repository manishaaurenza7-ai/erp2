"use client";
import { amountInWords, formatDate } from "@/lib/format";
import { stateCode } from "@/lib/gst";
import { calcDoc, TYPE_INFO, type SalesDoc } from "@/lib/sales";
import { useSettings } from "@/lib/store";
import { BankBlock, DocFrame, SignatureBlock } from "./Letterhead";

export const num = (n: number, currency: string) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);

export default function SalesDocView({ doc, paid = 0 }: { doc: SalesDoc; paid?: number }) {
  const { settings: s } = useSettings();
  const info = TYPE_INFO[doc.type];
  const c = calcDoc(doc, doc.intra);
  const gstOn = doc.taxMode === "gst";
  const cur = doc.currency;
  const cols = doc.columns.filter((x) => x.visible);
  const th = { textAlign: "left" as const, padding: "5px 6px", background: "#f2e0f5", color: "#3f0442", fontSize: 10, fontWeight: 700 };
  const td = { padding: "5px 6px", borderBottom: "1px solid #e2e8f0", verticalAlign: "top" as const, fontSize: 10.5 };
  const numeric = new Set(["qty", "rate", "discPct", "discAmt", "taxable", "gstRate", "cessPct", "cgst", "sgst", "igst", "total"]);
  const cell = (key: string, i: number): string => {
    const it = doc.items[i];
    const k = c.items[i];
    switch (key) {
      case "description": return it.description;
      case "course": return it.course;
      case "certBody": return it.certBody;
      case "trainingType": return it.trainingType;
      case "sac": return it.sac;
      case "qty": return String(it.qty);
      case "unit": return it.unit;
      case "rate": return num(it.rate, cur);
      case "discPct": return k.discPctEff ? k.discPctEff.toFixed(2).replace(/\.?0+$/, "") + "%" : "-";
      case "discAmt": return k.disc ? num(k.disc, cur) : "-";
      case "taxable": return num(k.taxable, cur);
      case "gstRate": return gstOn ? it.gstRate + "%" : "-";
      case "cessPct": return gstOn && it.cessPct ? it.cessPct + "%" : "-";
      case "cgst": return gstOn ? num(k.cgst, cur) : "-";
      case "sgst": return gstOn ? num(k.sgst, cur) : "-";
      case "igst": return gstOn ? num(k.igst, cur) : "-";
      case "total": return num(k.total, cur);
      default: {
        const v = it.custom?.[key];
        return v === undefined || v === "" ? "" : typeof v === "number" ? String(v) : String(v);
      }
    }
  };
  const posCode = doc.placeOfSupply && doc.placeOfSupply !== "Other Country" ? stateCode(doc.placeOfSupply) : "";
  const row = (label: string, val: string, bold = false) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: bold ? 700 : 400, padding: "2px 0" }}><span>{label}</span><span>{val}</span></div>
  );
  const balance = Math.max(0, doc.total - paid);
  const badge = ["Draft", "Pending approval", "Rejected", "Cancelled"].includes(doc.status) ? doc.status.toUpperCase() : "";

  return (
    <DocFrame title={info.title} subtitle={doc.number}>
      {badge && <div style={{ textAlign: "right", fontSize: 10, fontWeight: 700, color: doc.status === "Cancelled" || doc.status === "Rejected" ? "#b91c1c" : "#92400e", marginTop: -8, marginBottom: 6 }}>{badge}</div>}
      {doc.type === "PI" && (
        <div style={{ background: "#fdf2fb", border: "1px solid #e4bfe9", color: "#5c0760", padding: "5px 9px", fontSize: 10.5, borderRadius: 4, marginBottom: 10 }}>
          This is a proforma invoice. It is not a tax invoice and cannot be used to claim input tax credit.
        </div>
      )}
      <div style={{ display: "flex", gap: 20, fontSize: 11 }}>
        <div style={{ flex: 1.3 }}>
          <div style={{ fontWeight: 700, color: "#5c0760", marginBottom: 2 }}>{doc.type === "INV" ? "Bill to" : "Prepared for"}</div>
          <div style={{ fontWeight: 700 }}>{doc.client.name}</div>
          {doc.client.contactPerson && <div>Attn: {doc.client.contactPerson}</div>}
          <div style={{ whiteSpace: "pre-line" }}>{doc.client.billingAddress}</div>
          <div>{[doc.client.city, doc.client.state, doc.client.pin, doc.client.country].filter(Boolean).join(", ")}</div>
          {doc.client.gstin && <div><b>GSTIN:</b> {doc.client.gstin}</div>}
          {doc.client.email && <div>{doc.client.email}</div>}
          {doc.client.phone && <div>{doc.client.phone}</div>}
          {doc.client.shippingAddress && <div style={{ marginTop: 4 }}><b>Ship to:</b> <span style={{ whiteSpace: "pre-line" }}>{doc.client.shippingAddress}</span></div>}
        </div>
        <div style={{ flex: 1 }}>
          {row("Number", doc.number)}
          {row("Date", formatDate(doc.date))}
          {doc.dueDate && row(info.dateLabel2, formatDate(doc.dueDate))}
          {doc.placeOfSupply && row("Place of supply", posCode ? `${doc.placeOfSupply} (${posCode})` : doc.placeOfSupply)}
          {doc.type === "INV" && row("Reverse charge", "No")}
          {doc.type === "INV" && s.gstin && row("Supplier GSTIN", s.gstin)}
          {doc.sourceNumber && row("Ref.", doc.sourceNumber)}
          {doc.paymentTerms && row("Payment terms", doc.paymentTerms)}
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
        <thead>
          <tr>
            <th style={th}>#</th>
            {cols.map((x) => <th key={x.key} style={{ ...th, textAlign: numeric.has(x.key) ? "right" : "left" }}>{x.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {doc.items.map((it, i) => (
            <tr key={it.id}>
              <td style={td}>{i + 1}</td>
              {cols.map((x) => <td key={x.key} style={{ ...td, textAlign: numeric.has(x.key) ? "right" : "left", whiteSpace: x.key === "description" ? "pre-line" : "normal" }}>{cell(x.key, i)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: "flex", gap: 20, marginTop: 12, alignItems: "flex-start" }}>
        <div style={{ flex: 1, fontSize: 10.5 }}>
          {gstOn && c.rateRows.length > 0 && (
            <>
              <div style={{ fontWeight: 700, color: "#5c0760", marginBottom: 3 }}>GST breakdown</div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
                <thead><tr>{["SAC/HSN", "Rate", "Taxable", doc.intra ? "CGST" : "", doc.intra ? "SGST" : "IGST"].filter(Boolean).map((h) => <th key={h} style={{ ...th, fontSize: 9.5 }}>{h}</th>)}</tr></thead>
                <tbody>
                  {c.rateRows.map((r, i) => (
                    <tr key={i}>
                      <td style={td}>{r.sac || "-"}</td><td style={td}>{r.rate}%</td><td style={{ ...td, textAlign: "right" }}>{num(r.taxable, cur)}</td>
                      {doc.intra && <td style={{ ...td, textAlign: "right" }}>{num(r.cgst, cur)}</td>}
                      <td style={{ ...td, textAlign: "right" }}>{num(doc.intra ? r.sgst : r.igst, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {!gstOn && <div style={{ color: "#64748b" }}>GST not applied on this document.</div>}
        </div>
        <div style={{ width: 250, fontSize: 11 }}>
          {row("Sub-total", num(c.gross, cur))}
          {c.discount > 0 && row("Discount", "- " + num(c.discount, cur))}
          {row("Taxable value", num(c.taxable, cur))}
          {gstOn && doc.intra && row("CGST", num(c.cgst + c.adjCgst, cur))}
          {gstOn && doc.intra && row("SGST", num(c.sgst + c.adjSgst, cur))}
          {gstOn && !doc.intra && row("IGST", num(c.igst + c.adjIgst, cur))}
          {gstOn && doc.intra && c.adjIgst !== 0 && row("IGST (adj.)", num(c.adjIgst, cur))}
          {gstOn && !doc.intra && (c.adjCgst !== 0 || c.adjSgst !== 0) && row("CGST/SGST (adj.)", num(c.adjCgst + c.adjSgst, cur))}
          {c.cess > 0 && row("Cess", num(c.cess, cur))}
          {c.roundOff !== 0 && row("Round off", (c.roundOff > 0 ? "+" : "") + num(c.roundOff, cur))}
          <div style={{ borderTop: "2px solid #7a0a7c", marginTop: 4, paddingTop: 4, background: "#faf3fb" }}>{row(`Total (${cur})`, num(c.grand, cur), true)}</div>
          {doc.type === "INV" && paid > 0 && (<>{row("Received", "- " + num(paid, cur))}{row("Balance due", num(balance, cur), true)}</>)}
        </div>
      </div>
      {gstOn && doc.adjust?.reason && (c.adjCgst || c.adjSgst || c.adjIgst) ? <div style={{ fontSize: 10, color: "#64748b", marginTop: 4 }}>Tax adjustment: {doc.adjust.reason}</div> : null}

      <div style={{ fontSize: 11, marginTop: 10 }}><b>Amount in words:</b> {amountInWords(c.grand, cur)}</div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginTop: 18 }}>
        <div style={{ flex: 1 }}><BankBlock /></div>
        <div style={{ flex: 1, fontSize: 10.5 }}>
          {doc.deliveryTerms && <div style={{ marginBottom: 4 }}><b>Delivery terms:</b> {doc.deliveryTerms}</div>}
          {doc.notes && <div style={{ whiteSpace: "pre-line" }}><b>Notes:</b> {doc.notes}</div>}
        </div>
      </div>
      {doc.terms && (
        <div style={{ marginTop: 14, fontSize: 10 }}>
          <div style={{ fontWeight: 700, color: "#5c0760" }}>Terms &amp; conditions</div>
          <div style={{ whiteSpace: "pre-line" }}>{doc.terms}</div>
        </div>
      )}
      <div style={{ marginTop: 22 }}><SignatureBlock /></div>
    </DocFrame>
  );
}
