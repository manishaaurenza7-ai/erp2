import { ArrowDownToLine, ArrowUpFromLine, BarChart3, Building2, ClipboardCheck, FileInput, FileSpreadsheet, FileText, HardDriveDownload, LayoutDashboard, Percent, Receipt, Settings, ShoppingCart, Users, type LucideIcon } from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon }
export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/quotations", label: "Quotations", icon: FileText },
  { href: "/proforma-invoices", label: "Proforma Invoices", icon: FileSpreadsheet },
  { href: "/gst-invoices", label: "GST Invoices", icon: Receipt },
  { href: "/vendors", label: "Vendors", icon: Building2 },
  { href: "/purchase-orders", label: "Purchase Orders", icon: ShoppingCart },
  { href: "/vendor-bills", label: "Vendor Bills", icon: FileInput },
  { href: "/payments-received", label: "Payments Received", icon: ArrowDownToLine },
  { href: "/payments-made", label: "Payments Made", icon: ArrowUpFromLine },
  { href: "/tax", label: "Tax Management", icon: Percent },
  { href: "/approvals", label: "Approvals", icon: ClipboardCheck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Company Settings", icon: Settings },
  { href: "/backup", label: "Data Backup", icon: HardDriveDownload },
];
