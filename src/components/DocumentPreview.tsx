"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Pencil, Printer, X } from "lucide-react";
import { useUi } from "./ui";

interface Props {
  open: boolean;
  onClose: () => void;
  onEdit?: () => void;
  title: string;
  fileName: string;
  children: ReactNode;
  autoAction?: "print" | "pdf" | null;
}

export default function DocumentPreview({ open, onClose, onEdit, title, fileName, children, autoAction }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useUi();
  const fired = useRef(false);
  useEffect(() => {
    if (!open) { fired.current = false; return; }
    if (!autoAction || fired.current) return;
    fired.current = true;
    const t = setTimeout(() => { if (autoAction === "print") window.print(); else document.getElementById("pdf-btn")?.click(); }, 600);
    return () => clearTimeout(t);
  }, [open, autoAction]);
  if (!open || typeof document === "undefined") return null;

  const downloadPdf = async () => {
    const el = sheetRef.current;
    if (!el) return;
    setBusy(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
      const img = canvas.toDataURL("image/jpeg", 0.95);
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const pw = 210;
      const ph = 297;
      const imgH = (canvas.height * pw) / canvas.width;
      let left = imgH;
      let pos = 0;
      pdf.addImage(img, "JPEG", 0, pos, pw, imgH);
      left -= ph;
      while (left > 0.5) {
        pos -= ph;
        pdf.addPage();
        pdf.addImage(img, "JPEG", 0, pos, pw, imgH);
        left -= ph;
      }
      pdf.save(fileName.replace(/[\\/:*?"<>|]/g, "-") + ".pdf");
      toast("PDF downloaded.");
    } catch (e) {
      toast("Could not generate the PDF: " + (e instanceof Error ? e.message : "unknown error"), "error");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="preview-overlay fixed inset-0 z-[80] flex flex-col bg-slate-700/80">
      <div className="preview-toolbar flex flex-wrap items-center gap-2 bg-slate-900 px-4 py-2 text-white">
        <span className="mr-auto truncate text-sm font-medium">{title}</span>
        {onEdit && (
          <button className="btn btn-secondary" onClick={() => { onClose(); onEdit(); }}>
            <Pencil className="h-4 w-4" /> Edit &amp; return
          </button>
        )}
        <button className="btn btn-secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </button>
        <button id="pdf-btn" className="btn btn-primary" onClick={downloadPdf} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download PDF
        </button>
        <button className="btn btn-secondary" onClick={onClose}>
          <X className="h-4 w-4" /> Close
        </button>
      </div>
      <div className="preview-scroll flex-1 overflow-auto p-4">
        <div className="mx-auto w-fit">
          <div ref={sheetRef} className="a4-sheet shadow-2xl">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}
