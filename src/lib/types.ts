export type Role = "Admin" | "Accountant" | "Approver" | "Viewer";

export interface CompanySettings {
  companyName: string;
  registeredName: string;
  address: string;
  country: string;
  state: string;
  city: string;
  pin: string;
  gstin: string;
  pan: string;
  cin: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  bankBranch: string;
  paymentInstructions: string;
  currency: string;
  defaultGstRate: number;
  defaultSac: string;
  taxEnabled: boolean;
  documentFooter: string;
  terms: string;
  numberPrefix: string;
  logoWidth: number;
  logoAlign: "left" | "center" | "right";
  logoOffsetY: number;
}

export type DocType = "QTN" | "PI" | "INV" | "PO" | "VB" | "RCT" | "PV";

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  QTN: "Quotation",
  PI: "Proforma Invoice",
  INV: "GST Invoice",
  PO: "Purchase Order",
  VB: "Vendor Bill",
  RCT: "Payment Receipt",
  PV: "Payment Voucher",
};

export interface Meta {
  lastModified: number;
  lastBackup: number;
}
