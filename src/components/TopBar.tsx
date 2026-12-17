"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Menu,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { RosterIqMark } from "./RosterIqMark";
import { useAppContext } from "./AppContext";
import { MonthSwitcher } from "./MonthSwitcher";
import { StatusPill } from "./Badges";
import { formatMonthLabel } from "@/mock/helpers";
import { useRosterStore } from "@/store/rosterStore";

type NavItem = { href: string; label: string; showBadge?: boolean };

const PLAN_ITEMS: NavItem[] = [
  { href: "/overview", label: "Overview" },
  { href: "/roster", label: "Roster" },
  { href: "/conflicts", label: "Conflicts", showBadge: true },
];

const DATA_ITEMS: NavItem[] = [
  { href: "/team", label: "Team" },
  { href: "/brands", label: "Brands" },
  { href: "/rules", label: "Rules" },
  { href: "/leaves", label: "Leaves" },
  { href: "/assumptions", label: "Assumptions" },
];

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Showcase" },
  ...PLAN_ITEMS,
  ...DATA_ITEMS,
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

  const hydration = useRosterStore((s) => s.hydration);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const canUndo = useRosterStore((s) => s.history.past.length > 0);
  const canRedo = useRosterStore((s) => s.history.future.length > 0);
  const undo = useRosterStore((s) => s.undo);
  const redo = useRosterStore((s) => s.redo);
  const validateMonth = useRosterStore((s) => s.validateMonth);
  const generateMonth = useRosterStore((s) => s.generateMonth);
  const regenerateMonth = useRosterStore((s) => s.regenerateMonth);

  const hardConflictCount =
    hydration === "loading"
      ? 0
      : (monthRoster?.conflicts ?? []).filter((c) => c.severity === "HARD").length;
  const hasRoster = Boolean(monthRoster && monthRoster.entries.length > 0);

  return (
    <header className="sticky top-0 z-40 h-[64px] bg-[#05070a]/92 backdrop-blur-md border-b border-[#dfe7e0]/12 px-4 sm:px-5 flex items-center justify-between gap-3">
      {/* Brand mark */}
      <Link href="/" className="flex items-center gap-2.5 shrink-0 group" title="Return to ROSTER-IQ landing showcase">
        <RosterIqMark className="w-[32px] h-[32px]" />
        <div className="flex flex-col leading-none gap-1">
          <span className="font-mono text-[12px] font-bold tracking-[0.22em] text-[#dfe7e0] group-hover:text-[#ff5a3c] transition-colors">
            ROSTER-IQ
          </span>
          <span className="font-mono text-[8px] tracking-[0.28em] text-[#78837c]">
            DATASTRAW OPS
          </span>
        </div>
      </Link>

      {/* Primary grouped pill-rail navigation */}
      <nav
        aria-label="Workspace navigation"
        className="hidden lg:flex items-center bg-[#0a0e12]/90 border border-[#dfe7e0]/12 rounded-full p-1 gap-0.5 overflow-x-auto max-w-full"
      >
        <Link
          href="/"
          className="px-2.5 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] text-[#8d9790] hover:text-[#dfe7e0] hover:bg-[#dfe7e0]/6 transition-all inline-flex items-center gap-1 shrink-0"
          title="Back to Showcase"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Showcase</span>
        </Link>

        <span className="w-px h-4 bg-[#dfe7e0]/12 mx-0.5 shrink-0" aria-hidden="true" />

        {PLAN_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-all inline-flex items-center gap-1.5 shrink-0 ${
                active
                  ? "bg-[#dfe7e0]/12 text-[#dfe7e0] font-semibold border border-[#dfe7e0]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-[#9aa49d] hover:text-[#dfe7e0] hover:bg-[#dfe7e0]/6 border border-transparent"
              }`}
            >
              {active && <span className="w-1.5 h-1.5 rounded-full bg-[#e0231c]" aria-hidden="true" />}
              <span>{item.label}</span>
              {item.showBadge && hardConflictCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#e0231c] text-[#dfe7e0] text-[9px] font-bold leading-none tabular-nums">
                  {hardConflictCount}
                </span>
              )}
            </Link>
          );
        })}

        <span className="w-px h-4 bg-[#dfe7e0]/12 mx-0.5 shrink-0" aria-hidden="true" />

        {DATA_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-2.5 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-all inline-flex items-center gap-1.5 shrink-0 ${
                active
                  ? "bg-[#dfe7e0]/12 text-[#dfe7e0] font-semibold border border-[#dfe7e0]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-[#8d9790] hover:text-[#dfe7e0] hover:bg-[#dfe7e0]/6 border border-transparent"
              }`}
            >
              {active && <span className="w-1.5 h-1.5 rounded-full bg-[#e0231c]" aria-hidden="true" />}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Action pills */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (undo()) showToast("Undid last change", undefined, "neutral");
          }}
          disabled={!canUndo}
          title="Undo (Ctrl/Cmd+Z)"
          aria-label="Undo"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#dfe7e0]/20 bg-[#0a0e12] text-[#dfe7e0] disabled:opacity-35 hover:border-[#dfe7e0]/45 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (redo()) showToast("Redid change", undefined, "neutral");
          }}
          disabled={!canRedo}
          title="Redo (Shift+Ctrl/Cmd+Z)"
          aria-label="Redo"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#dfe7e0]/20 bg-[#0a0e12] text-[#dfe7e0] disabled:opacity-35 hover:border-[#dfe7e0]/45 transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            const res = validateMonth(month);
            showToast(
              `Validated ${formatMonthLabel(month)}`,
              `${res.hardCount} hard conflict(s) and ${res.softCount} soft warning(s).`,
              res.hardCount > 0 ? "warning" : "success"
            );
          }}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full border border-[#dfe7e0]/20 bg-[#0a0e12] text-[#dfe7e0] font-mono text-[10px] font-bold uppercase tracking-[0.12em] hover:border-[#dfe7e0]/45 hover:bg-[#10161c] transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#aab4ad]" />
          <span className="hidden sm:inline">Validate</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const res = hasRoster ? regenerateMonth(month) : generateMonth(month);
            showToast(
              `${hasRoster ? "Regenerated" : "Generated"} ${formatMonthLabel(month)}`,
              `${res.hardCount} hard conflict(s), ${res.softCount} soft warning(s).`,
              res.hardCount > 0 ? "warning" : "success"
            );
          }}
          className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full bg-[#e0231c] text-[#dfe7e0] font-mono text-[10px] font-bold uppercase tracking-[0.12em] shadow-[0_10px_26px_-10px_rgba(224,35,28,0.72)] hover:bg-[#ff5a3c] hover:text-[#05070a] transition-all"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>{hasRoster ? "Regenerate" : "Generate Roster"}</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle workspace navigation"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#dfe7e0]/20 text-[#dfe7e0] hover:bg-[#10161c]"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        {hydration === "loading" && (
          <span
            aria-live="polite"
            className="hidden xl:inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#dfe7e0]/14 bg-[#0a0e12] font-mono text-[10px] text-[#aab4ad]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-warn-fg)] motion-safe:animate-pulse" />
            Loading...
          </span>
        )}
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[64px] bottom-0 z-50 bg-[#05070a]/98 border-t border-[#dfe7e0]/15 p-5 overflow-y-auto">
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
                  {item.showBadge && hardConflictCount > 0 && (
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
  const { month, role, setRole, activePodId, setActivePodId, showToast } = useAppContext();
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [publishError, setPublishError] = useState("");

  const hydration = useRosterStore((s) => s.hydration);
  const pods = useRosterStore((s) => s.org.pods);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const getMonthStatus = useRosterStore((s) => s.getMonthStatus);
  const publishMonth = useRosterStore((s) => s.publishMonth);
  const unpublishMonth = useRosterStore((s) => s.unpublishMonth);
  const syncStatus = useRosterStore((s) => s.syncStatus);
  const reloadLatest = useRosterStore((s) => s.reloadLatest);
  const overwriteRemote = useRosterStore((s) => s.overwriteRemote);

  const meta = ROUTE_META[pathname] ?? {
    code: "00",
    titlePre: "Operations",
    titleEm: "workspace",
    showMonth: true,
    subtitle: "Rule-driven scheduling console.",
  };
  const rosterStatus = getMonthStatus(month);
  const pod = pods.find((p) => p.id === activePodId);
  const hardCount = (monthRoster?.conflicts ?? []).filter(
    (c) => c.severity === "HARD"
  ).length;

  const handlePublishClick = () => {
    if (rosterStatus === "PUBLISHED") {
      unpublishMonth(month);
      showToast(`Reverted ${formatMonthLabel(month)} to Draft`, undefined, "neutral");
      return;
    }
    if (hardCount > 0) {
      setPublishNote("");
      setPublishError("");
      setPublishDialogOpen(true);
      return;
    }
    try {
      publishMonth(month);
      showToast(`Published ${formatMonthLabel(month)}`, undefined, "success");
    } catch (err) {
      showToast("Cannot publish", (err as Error).message, "danger");
    }
  };

  return (
    <section className="mb-5 pb-4 border-b border-[#dfe7e0]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
          <span className="font-mono text-[11px] font-bold tracking-[0.16em] uppercase text-[#ff5a3c]">
            {meta.code} — {meta.showMonth ? formatMonthLabel(month) : role === "POD_LEAD" ? `${pod?.name ?? "Pod Alpha"}` : "Datastraw Ops"}
          </span>
          <span className="h-px w-8 bg-[#dfe7e0]/15" />
          {meta.showMonth && <StatusPill status={rosterStatus} />}
          {meta.showMonth && monthRoster?.changedSincePublish && (
            <span className="px-2 py-0.5 rounded bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border border-[var(--status-soft-border)] font-mono text-[10px] uppercase">
              Changed since publish
            </span>
          )}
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
                  ? `Scoped to ${pod?.name ?? "selected pod"} (publish disabled).`
                  : "Company-wide operations view active.",
                "neutral"
              );
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[#0a0e12] border border-[#dfe7e0]/22 rounded-full text-[#dfe7e0] hover:border-[#dfe7e0]/45 transition-colors"
          >
            <option value="OPS_MANAGER">Role: Ops Manager</option>
            <option value="POD_LEAD">Role: Pod Lead</option>
          </select>
        </label>

        {role === "POD_LEAD" && (
          <label className="inline-flex items-center">
            <span className="sr-only">Select Pod</span>
            <select
              value={activePodId}
              onChange={(e) => setActivePodId(e.target.value)}
              className="h-8 px-3 text-[12px] font-medium bg-[#0a0e12] border border-[#dfe7e0]/22 rounded-full text-[#dfe7e0]"
            >
              {pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {meta.showMonth && rosterStatus !== "NONE" && role === "OPS_MANAGER" && (
          <button
            type="button"
            onClick={handlePublishClick}
            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full border border-[#dfe7e0]/22 bg-[#0a0e12] text-[11px] font-mono uppercase tracking-[0.12em] text-[#dfe7e0] hover:border-[#dfe7e0]/45 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-ok-fg)]" />
            <span>{rosterStatus === "PUBLISHED" ? "Unpublish" : "Publish"}</span>
          </button>
        )}

        <Link
          href="/settings"
          className="h-8 px-3 inline-flex items-center rounded-full border border-[#dfe7e0]/18 bg-[#0a0e12] text-[11px] font-mono uppercase tracking-[0.12em] text-[#aab4ad] hover:text-[#dfe7e0] hover:border-[#dfe7e0]/40 transition-colors"
        >
          Settings
        </Link>

        <div
          aria-live="polite"
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#dfe7e0]/14 bg-[#0a0e12] font-mono text-[10px] tracking-[0.06em]"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              syncStatus === "saved"
                ? "bg-[var(--status-ok-fg)]"
                : syncStatus === "saving"
                  ? "bg-[var(--status-warn-fg)] animate-pulse"
                  : syncStatus === "conflict"
                    ? "bg-[var(--status-gap-fg)]"
                    : "bg-[#aab4ad]"
            }`}
          />
          <span className="text-[#dfe7e0]/85">
            {hydration === "loading"
              ? "Loading..."
              : syncStatus === "saved"
                ? "Saved"
                : syncStatus === "saving"
                  ? "Saving..."
                  : syncStatus === "conflict"
                    ? "Sync conflict"
                    : "Offline: saved in this browser only"}
          </span>
          {syncStatus === "conflict" && (
            <>
              <button
                type="button"
                onClick={async () => {
                  const ok = await reloadLatest();
                  showToast(
                    ok ? "Reloaded latest workspace" : "Reload failed",
                    undefined,
                    ok ? "success" : "danger"
                  );
                }}
                className="ml-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                Reload latest
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await overwriteRemote();
                  showToast(
                    ok ? "Overwrote remote workspace" : "Overwrite failed",
                    undefined,
                    ok ? "success" : "danger"
                  );
                }}
                className="px-2 py-0.5 rounded bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)]"
              >
                Overwrite
              </button>
            </>
          )}
        </div>
      </div>

      {publishDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm publish with hard conflicts"
        >
          <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Publish with {hardCount} unresolved HARD conflict(s)?
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Publishing a roster with open HARD conflicts requires an operational sign-off note.
            </p>
            <input
              type="text"
              value={publishNote}
              onChange={(e) => {
                setPublishNote(e.target.value);
                setPublishError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setPublishDialogOpen(false);
              }}
              placeholder="Reason / sign-off note (required)"
              className="w-full h-9 px-3 text-xs bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              autoFocus
            />
            {publishError && (
              <p className="text-xs text-[var(--status-gap-fg)]">{publishError}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishDialogOpen(false)}
                className="px-3 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    publishMonth(month, publishNote);
                    setPublishDialogOpen(false);
                    showToast(`Published ${formatMonthLabel(month)}`, publishNote.trim(), "warning");
                  } catch (err) {
                    setPublishError((err as Error).message);
                  }
                }}
                className="px-3 py-1.5 text-xs rounded-[var(--radius-sm)] bg-[#e0231c] text-white font-medium"
              >
                Confirm Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
