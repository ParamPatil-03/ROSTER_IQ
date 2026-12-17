"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Play, ShieldCheck, X } from "lucide-react";
import { RosterIqMark } from "./RosterIqMark";
import { useAppContext } from "./AppContext";
import { MonthSwitcher } from "./MonthSwitcher";
import { StatusPill } from "./Badges";
import {
  formatMonthLabel,
  getConflictsForMonth,
  getPodById,
  getRosterStatusForMonth,
} from "@/mock/helpers";

const NAV_ITEMS = [
  { href: "/", label: "Showcase" },
  { href: "/overview", label: "Overview" },
  { href: "/roster", label: "Roster" },
  { href: "/conflicts", label: "Conflicts", showBadge: true },
  { href: "/team", label: "Team" },
  { href: "/brands", label: "Brands" },
  { href: "/rules", label: "Rules" },
  { href: "/leaves", label: "Leaves" },
  { href: "/assumptions", label: "Assumptions" },
];

export const ROUTE_META: Record<
  string,
  { code: string; titlePre: string; titleEm: string; titlePost?: string; showMonth: boolean; subtitle: string }
> = {
  "/": { code: "00", titlePre: "ROSTER-IQ", titleEm: "Showcase", showMonth: false, subtitle: "Rule-driven scheduling world" },
  "/overview": { code: "01", titlePre: "Operations", titleEm: "command", titlePost: "overview", showMonth: true, subtitle: "Coverage health, pod attainment, and urgent hard conflicts." },
  "/roster": { code: "02", titlePre: "Monthly", titleEm: "roster", titlePost: "matrix", showMonth: true, subtitle: "Interactive 32 × 30 schedule grid with live coverage proof and click-to-edit drawer." },
  "/conflicts": { code: "03", titlePre: "Hard & soft", titleEm: "conflict", titlePost: "audit", showMonth: true, subtitle: "Every gap, double-booking, cascade impact, and ranked same-pod repair candidate." },
  "/team": { code: "04", titlePre: "Specialists &", titleEm: "pod", titlePost: "structure", showMonth: false, subtitle: "32 specialists grouped into 5 operational pods with weekly-off rules." },
  "/brands": { code: "05", titlePre: "Brands &", titleEm: "process", titlePost: "ownership", showMonth: false, subtitle: "25 D2C brands split 80/20 across single-owner and multi-specialist teams." },
  "/rules": { code: "06", titlePre: "Calendars &", titleEm: "constraint", titlePost: "rules", showMonth: false, subtitle: "Demand-side operating schedules, day overrides, and strict vs. soft toggles." },
  "/leaves": { code: "07", titlePre: "Leaves &", titleEm: "public", titlePost: "holidays", showMonth: false, subtitle: "Planned unavailability and holidays driving supply-side conflict checks." },
  "/assumptions": { code: "08", titlePre: "Documented", titleEm: "system", titlePost: "assumptions", showMonth: false, subtitle: "Explicit modeling decisions and deterministic constraints." },
  "/settings": { code: "09", titlePre: "Workspace", titleEm: "defaults", showMonth: false, subtitle: "Organization defaults and scaffold parameters." },
};

export function TopBar() {
  const pathname = usePathname();
  const { month, showToast } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const hardConflictCount = getConflictsForMonth(month).filter(
    (c) => c.severity === "HARD" && c.status !== "RESOLVED"
  ).length;

  return (
    <header className="sticky top-0 z-40 h-[72px] bg-[#05070a]/88 backdrop-blur-md border-b border-[#dfe7e0]/12 px-5 flex items-center justify-between gap-4">
      {/* Brand mark */}
      <Link href="/" className="flex items-center gap-2.5 shrink-0 group" title="Return to ROSTER-IQ landing showcase">
        <RosterIqMark className="w-[34px] h-[34px]" />
        <div className="flex flex-col leading-none gap-1">
          <span className="font-mono text-[12px] font-bold tracking-[0.22em] text-[#dfe7e0] group-hover:text-[#ff5a3c] transition-colors">
            ROSTER-IQ
          </span>
          <span className="font-mono text-[8px] tracking-[0.28em] text-[#78837c]">
            DATASTRAW OPS
          </span>
        </div>
      </Link>

      {/* Primary unified editorial navigation */}
      <nav aria-label="Workspace navigation" className="hidden lg:flex items-center gap-5 xl:gap-6">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? "text-[#dfe7e0] font-bold after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:bg-[#e0231c]"
                  : "text-[#aab4ad] hover:text-[#dfe7e0]"
              }`}
            >
              <span>{item.label}</span>
              {item.showBadge && hardConflictCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#e0231c] text-[#dfe7e0] text-[10px] font-bold leading-none tabular-nums">
                  {hardConflictCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Action pills matching landing CTA style */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() =>
            showToast(
              "Validation check complete (mock)",
              `6 hard conflicts and 2 soft warnings detected for ${formatMonthLabel(month)}.`,
              "warning"
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-[#dfe7e0]/20 bg-[#0a0e12] text-[#dfe7e0] font-mono text-[10px] font-bold uppercase tracking-[0.12em] hover:border-[#dfe7e0]/45 hover:bg-[#10161c] transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#aab4ad]" />
          <span className="hidden sm:inline">Validate</span>
        </button>

        <button
          type="button"
          onClick={() =>
            showToast(
              "Roster generation queued (mock)",
              `Deterministic engine stub — will generate ${formatMonthLabel(month)} schedule in Milestone 3.`,
              "neutral"
            )
          }
          className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[#e0231c] text-[#dfe7e0] font-mono text-[10px] font-bold uppercase tracking-[0.12em] shadow-[0_10px_26px_-10px_rgba(224,35,28,0.72)] hover:bg-[#ff5a3c] hover:text-[#05070a] transition-all"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>Generate Roster</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle workspace navigation"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#dfe7e0]/20 text-[#dfe7e0] hover:bg-[#10161c]"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[72px] bottom-0 z-50 bg-[#05070a]/98 border-t border-[#dfe7e0]/15 p-5 overflow-y-auto">
          <nav className="flex flex-col divide-y divide-[#dfe7e0]/10">
            {[...NAV_ITEMS, { href: "/settings", label: "Settings" }].map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`py-3.5 flex items-center justify-between font-mono text-[12px] uppercase tracking-[0.16em] ${
                    active ? "text-[#ff5a3c] font-bold" : "text-[#dfe7e0]"
                  }`}
                >
                  <span>{item.label}</span>
                  {"showBadge" in item && item.showBadge && hardConflictCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#e0231c] text-[#dfe7e0] text-[10px] font-bold">
                      {hardConflictCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}

export function WorkspaceCommandBand() {
  const pathname = usePathname();
  const { month, role, setRole, activePodId, showToast } = useAppContext();

  const meta = ROUTE_META[pathname] ?? {
    code: "00",
    titlePre: "Operations",
    titleEm: "workspace",
    showMonth: true,
    subtitle: "Rule-driven scheduling console.",
  };
  const rosterStatus = getRosterStatusForMonth(month);
  const pod = getPodById(activePodId);

  return (
    <section className="mb-5 pb-4 border-b border-[#dfe7e0]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 mb-1.5">
          <span className="font-mono text-[11px] font-bold tracking-[0.16em] uppercase text-[#ff5a3c]">
            {meta.code} — {meta.showMonth ? formatMonthLabel(month) : role === "POD_LEAD" ? `${pod?.name ?? "Pod Alpha"}` : "Datastraw Ops"}
          </span>
          <span className="h-px w-8 bg-[#dfe7e0]/15" />
          {meta.showMonth && <StatusPill status={rosterStatus} />}
        </div>

        <h1
          className="text-[28px] sm:text-[34px] leading-[1.04] tracking-[-0.025em] font-semibold text-[#dfe7e0]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          {meta.titlePre}{" "}
          <span
            className="italic font-normal text-[#ff5a3c]"
            style={{ fontFamily: "var(--font-instrument-serif), Georgia, serif" }}
          >
            {meta.titleEm}
          </span>
          {meta.titlePost ? ` ${meta.titlePost}` : ""}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#aab4ad] max-w-[66ch]">{meta.subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {meta.showMonth && <MonthSwitcher />}

        <label className="inline-flex items-center">
          <span className="sr-only">Active role</span>
          <select
            value={role}
            onChange={(e) => {
              const nextRole = e.target.value as "OPS_MANAGER" | "POD_LEAD";
              setRole(nextRole);
              showToast(
                `Switched view to ${nextRole === "OPS_MANAGER" ? "Ops Manager" : "Pod Lead"}`,
                nextRole === "POD_LEAD"
                  ? "Labels reflect Pod Lead scope (Aarav Deshmukh · Pod Alpha)."
                  : "Company-wide operations view active.",
                "neutral"
              );
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[#0a0e12] border border-[#dfe7e0]/22 rounded-full text-[#dfe7e0] hover:border-[#dfe7e0]/45 transition-colors"
          >
            <option value="OPS_MANAGER">Role: Ops Manager</option>
            <option value="POD_LEAD">Role: Pod Lead (Alpha)</option>
          </select>
        </label>

        <Link
          href="/settings"
          className="h-8 px-3 inline-flex items-center rounded-full border border-[#dfe7e0]/18 bg-[#0a0e12] text-[11px] font-mono uppercase tracking-[0.12em] text-[#aab4ad] hover:text-[#dfe7e0] hover:border-[#dfe7e0]/40 transition-colors"
        >
          Settings
        </Link>
      </div>
    </section>
  );
}
