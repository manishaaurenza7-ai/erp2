"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AlertTriangle, Menu, Search, ShieldAlert, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { useLogo } from "@/lib/logo";
import { useMeta, useRole, useSettings } from "@/lib/store";
import type { Role } from "@/lib/types";
import { UiProvider } from "./ui";

const ROLES: Role[] = ["Admin", "Accountant", "Approver", "Viewer"];
const DAY = 86400000;

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const { logo } = useLogo();
  const { settings } = useSettings();
  const [role, setRole] = useRole();
  const [meta] = useMeta();

  const matches = q.trim() ? NAV.filter((n) => n.label.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const needsBackup = meta.lastModified > meta.lastBackup && (meta.lastBackup === 0 || Date.now() - meta.lastBackup > 7 * DAY);

  const go = (href: string) => {
    setQ("");
    setOpen(false);
    router.push(href);
  };

  return (
    <UiProvider>
      <div id="app-root" className="flex min-h-screen">
        {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-brand-900 text-white transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex items-center justify-between bg-white px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={settings.companyName} className="h-10 w-auto max-w-[170px] object-contain" />
            <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5 text-slate-600" /></button>
          </div>
          <div className="h-1 bg-gradient-to-r from-brand-700 to-pink-brand" />
          <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
            {NAV.map((n) => {
              const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active ? "bg-white/15 font-medium" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                  <n.icon className="h-4 w-4 shrink-0" /> {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-3 text-[11px] leading-snug text-white/50">Data is stored in this browser only.</div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white px-4 py-2.5">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input className="input pl-9" placeholder="Search modules…" value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) go(matches[0].href); }} />
              {matches.length > 0 && (
                <div className="card absolute left-0 right-0 top-11 z-30 p-1">
                  {matches.map((m) => (
                    <button key={m.href} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => go(m.href)}>
                      <m.icon className="h-4 w-4 text-slate-500" /> {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span title="Local roles only. They control what this browser shows, they are NOT secure authentication." className="hidden items-center gap-1 text-xs text-slate-500 sm:flex"><ShieldAlert className="h-4 w-4" /> Role</span>
              <select className="input w-auto py-1.5" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Local role">
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
          </header>

          {needsBackup && (
            <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-sm text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>You have unsaved-to-file changes. Browser data can be lost if it is cleared.</span>
              <Link href="/backup" className="ml-auto font-medium underline">Back up now</Link>
            </div>
          )}
          <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </UiProvider>
  );
}
