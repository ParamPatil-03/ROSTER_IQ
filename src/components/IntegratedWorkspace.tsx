"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarRange,
  LayoutGrid,
  Play,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useAppContext } from "./AppContext";
import { MonthSwitcher } from "./MonthSwitcher";
import { StatusPill } from "./Badges";
import {
  formatMonthLabel,
  getConflictsForMonth,
  getPodById,
  getRosterStatusForMonth,
} from "@/mock/helpers";
import OverviewPage from "@/app/overview/page";
import RosterPage from "@/app/roster/page";
import ConflictsPage from "@/app/conflicts/page";
import TeamPage from "@/app/team/page";
import BrandsPage from "@/app/brands/page";
import RulesPage from "@/app/rules/page";
import LeavesPage from "@/app/leaves/page";
import AssumptionsPage from "@/app/assumptions/page";
import SettingsPage from "@/app/settings/page";

export type WorkspaceTab =
  | "OVERVIEW"
  | "ROSTER"
  | "CONFLICTS"
  | "TEAM"
  | "BRANDS"
  | "RULES"
  | "LEAVES"
  | "ASSUMPTIONS"
  | "SETTINGS";

const TAB_ITEMS: {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: boolean;
}[] = [
  { id: "OVERVIEW", label: "Overview", icon: LayoutGrid },
  { id: "ROSTER", label: "Roster Grid", icon: CalendarRange },
  { id: "CONFLICTS", label: "Conflicts", icon: AlertTriangle, badge: true },
  { id: "TEAM", label: "Team & Pods", icon: Users },
  { id: "BRANDS", label: "Brands & Processes", icon: Briefcase },
  { id: "RULES", label: "Calendars & Rules", icon: SlidersHorizontal },
  { id: "LEAVES", label: "Leaves & Holidays", icon: CalendarClock },
  { id: "ASSUMPTIONS", label: "Assumptions", icon: BookOpen },
  { id: "SETTINGS", label: "Settings", icon: SettingsIcon },
];

const TAB_META: Record<
  WorkspaceTab,
  { code: string; pre: string; em: string; post?: string; subtitle: string; showMonth: boolean }
> = {
  OVERVIEW: {
    code: "01",
    pre: "Operations",
    em: "command",
    post: "overview",
    subtitle: "Coverage health, pod attainment, daily gap heatmap, and urgent conflicts.",
    showMonth: true,
  },
  ROSTER: {
    code: "02",
    pre: "Monthly",
    em: "roster",
    post: "matrix",
    subtitle: "Interactive 32 × 30 schedule grid, coverage proof, and click-to-edit drawer.",
    showMonth: true,
  },
  CONFLICTS: {
    code: "03",
    pre: "Hard & soft",
    em: "conflict",
    post: "audit",
    subtitle: "Every zero-coverage gap, double-booking cascade, and ranked backup replacement.",
    showMonth: true,
  },
  TEAM: {
    code: "04",
    pre: "Specialists &",
    em: "pod",
    post: "structure",
    subtitle: "32 specialists across 5 operational pods with weekly-off configurations.",
    showMonth: false,
  },
  BRANDS: {
    code: "05",
    pre: "Brands &",
    em: "process",
    post: "ownership",
    subtitle: "25 D2C brands distributed 80/20 across single-owner and multi-specialist teams.",
    showMonth: false,
  },
  RULES: {
    code: "06",
    pre: "Calendars &",
    em: "constraint",
    post: "rules",
    subtitle: "Demand-side operating patterns, headcount overrides, and strict vs. soft toggles.",
    showMonth: false,
  },
  LEAVES: {
    code: "07",
    pre: "Leaves &",
    em: "public",
    post: "holidays",
    subtitle: "Supply-side unavailability and public holidays driving live validation.",
    showMonth: false,
  },
  ASSUMPTIONS: {
    code: "08",
    pre: "Documented",
    em: "system",
    post: "assumptions",
    subtitle: "Explicit modeling decisions and deterministic constraints for evaluators.",
    showMonth: false,
  },
  SETTINGS: {
    code: "09",
    pre: "Workspace",
    em: "defaults",
    subtitle: "Organization configuration and scheduler baseline controls.",
    showMonth: false,
  },
};

export function IntegratedWorkspace({
  activeTab,
  onTabChange,
}: {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
}) {
  const { month, role, setRole, activePodId, showToast } = useAppContext();
  const panelRef = useRef<HTMLDivElement>(null);

  const meta = TAB_META[activeTab];
  const rosterStatus = getRosterStatusForMonth(month);
  const pod = getPodById(activePodId);
  const hardCount = getConflictsForMonth(month).filter(
    (c) => c.severity === "HARD" && c.status !== "RESOLVED"
  ).length;

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.34, ease: "power2.out", clearProps: "transform" }
    );
    return () => {
      tween.kill();
    };
  }, [activeTab]);

  return (
    <div className="rounded-[16px] border border-[#dfe7e0]/14 bg-[#0a0e12]/96 shadow-[0_32px_80px_-28px_rgba(0,0,0,0.92)] overflow-hidden">
      {/* Console Top Header */}
      <div className="px-5 sm:px-7 pt-6 pb-5 border-b border-[#dfe7e0]/12 bg-[#070a0e]">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="font-mono text-[11px] font-bold tracking-[0.16em] uppercase text-[#ff5a3c]">
                {meta.code} — {meta.showMonth ? formatMonthLabel(month) : role === "POD_LEAD" ? `${pod?.name ?? "Pod Alpha"}` : "Datastraw Ops"}
              </span>
              <span className="h-px w-8 bg-[#dfe7e0]/16" />
              {meta.showMonth && <StatusPill status={rosterStatus} />}
            </div>

            <h2
              className="text-[28px] sm:text-[36px] leading-[1.04] tracking-[-0.025em] font-semibold text-[#dfe7e0]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              {meta.pre}{" "}
              <span
                className="italic font-normal text-[#ff5a3c]"
                style={{ fontFamily: "var(--font-instrument-serif), Georgia, serif" }}
              >
                {meta.em}
              </span>
              {meta.post ? ` ${meta.post}` : ""}
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#aab4ad] max-w-[66ch]">{meta.subtitle}</p>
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
                className="h-9 px-3 text-[12px] font-medium bg-[#10161c] border border-[#dfe7e0]/18 rounded-full text-[#dfe7e0] hover:border-[#dfe7e0]/40 transition-colors"
              >
                <option value="OPS_MANAGER">Role: Ops Manager</option>
                <option value="POD_LEAD">Role: Pod Lead (Alpha)</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() =>
                showToast(
                  "Validation check complete (mock)",
                  `6 hard conflicts and 2 soft warnings detected for ${formatMonthLabel(month)}.`,
                  "warning"
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-[#dfe7e0]/20 bg-[#10161c] text-[#dfe7e0] font-mono text-[10px] font-bold uppercase tracking-[0.12em] hover:border-[#dfe7e0]/45 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#aab4ad]" />
              <span>Validate</span>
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
          </div>
        </div>

        {/* Integrated Workspace Tab Bar */}
        <div
          role="tablist"
          aria-label="Operations modules"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(item.id)}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full font-mono text-[10.5px] uppercase tracking-[0.12em] transition-all border ${
                  isActive
                    ? "bg-[#e0231c]/16 border-[#e0231c]/60 text-[#dfe7e0] font-bold shadow-[0_0_0_1px_rgba(224,35,28,0.22)]"
                    : "bg-[#10161c]/70 border-[#dfe7e0]/10 text-[#aab4ad] hover:text-[#dfe7e0] hover:border-[#dfe7e0]/28"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#ff5a3c]" : "text-[#78837c]"}`} />
                <span>{item.label}</span>
                {item.badge && hardCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#e0231c] text-[#dfe7e0] text-[10px] font-bold tabular-nums">
                    {hardCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Workspace Module */}
      <div ref={panelRef} className="p-4 sm:p-6">
        {activeTab === "OVERVIEW" && <OverviewPage />}
        {activeTab === "ROSTER" && <RosterPage />}
        {activeTab === "CONFLICTS" && <ConflictsPage />}
        {activeTab === "TEAM" && <TeamPage />}
        {activeTab === "BRANDS" && <BrandsPage />}
        {activeTab === "RULES" && <RulesPage />}
        {activeTab === "LEAVES" && <LeavesPage />}
        {activeTab === "ASSUMPTIONS" && <AssumptionsPage />}
        {activeTab === "SETTINGS" && <SettingsPage />}
      </div>
    </div>
  );
}
