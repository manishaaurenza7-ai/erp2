# Aurenza Academy ERP

Database-free business management app (Next.js 14 App Router, TypeScript, Tailwind CSS). All data is stored in the browser (localStorage for records, IndexedDB for the logo and files). No environment variables or external services are needed.

## Status: Phase 2 of 4 (foundation + sales)

Working now:
- App shell: sidebar, top bar, module search, mobile drawer, toasts, confirmation dialogs.
- **Company Settings**: all company, address, tax, bank, document footer and terms fields with validation hints (GSTIN, PAN, IFSC, email, PIN), logo upload/replace/reset with width, position and offset.
- **Document numbering**: `AUR/QTN/2026-27/0001` style for Quotation, Proforma, GST Invoice, PO, Vendor Bill, Receipt, Voucher. Indian financial year (April-March). Issued numbers are recorded and never issued twice.
- **A4 preview, Print and PDF download** (shared by all future documents), using the brand letterhead.
- **Data Backup**: JSON export, validated import/restore, clear-all (type DELETE), backup reminder banner.
- Local roles (Admin, Accountant, Approver, Viewer).

Phase 2 (sales) now working:
- **Clients**: add/edit/view/delete, auto IDs (CL-0001), search, filter, sort, pagination, CSV import/export/template, GSTIN/PAN/email/PIN validation, duplicate-GSTIN protection, transaction history and outstanding.
- **Quotations, Proforma Invoices, GST Invoices** (one shared engine): items with discount (% or amount), GST per line, CGST+SGST for same state / IGST for other states or outside India, optional cess, round-off, "No GST" treatment, rate-wise GST breakdown, amount in words (Indian numbering).
  Custom columns (text/number/date): show/hide, rename, reorder, remove, "use as default for new documents".
  Draft > Pending approval > Approved/Rejected > Sent, with approver name, comments and rejection reason; duplicate; cancel; delete (drafts only); convert Quotation > Proforma / GST invoice and Proforma > GST invoice.
  Preview, Print, Download PDF, email (mailto) and WhatsApp (wa.me) share. Admin-only manual tax adjustment with a required reason.
  Approved GST invoices cannot be edited (cancel and re-issue instead).
- **Payments Received**: full/partial/multiple payments against approved GST invoices, overpayment blocked, balances and Paid/Partially paid/Overdue status update automatically, printable receipts (AUR/RCT/...).

Not built yet (pages show a clearly labelled "Scheduled for Phase N" screen):
- Phase 3: Vendors, Purchase Orders, Vendor Bills, Payments Made.
- Phase 4: central Approvals queue (incl. payment approval), Tax Management, Reports, full Dashboard with charts.

## Run locally
```
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Deploy to Vercel
1. Push this folder to a GitHub repository.
2. In Vercel choose **Add New > Project**, import the repository.
3. Framework preset: Next.js (auto-detected). No environment variables. Click **Deploy**.
(Or run `npx vercel` from this folder.)

## Important limitations
- Data is local to one browser on one device. Clearing browser data, private windows, or other browsers/devices lose or do not see it. Take JSON backups.
- Roles are a local convenience and are **not** secure authentication; anyone using the browser can switch role.
- PDFs are rendered from the preview as an image. Long documents are split across pages by position, so a row can straddle a page break; this will be improved with the document modules.
- Default SAC 999293 is only a pre-filled suggestion; confirm tax codes and rates with your tax advisor.
- Tax screens are for internal tracking, not government filing.
- Email and WhatsApp only open your mail app / WhatsApp with a drafted message. Nothing is sent or confirmed delivered by this app; attach the downloaded PDF yourself. Use "Mark as sent" to record it.
- A document keeps a snapshot of the client details and its tax split, but letterhead details (company name, address, bank) always show your current Company Settings.
