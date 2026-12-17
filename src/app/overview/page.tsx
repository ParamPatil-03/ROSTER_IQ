"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppContext";
import { SeverityChip } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { EmptyState } from "@/components/EmptyState";
import {
  brandsAtMinimum,
  dailyWorstStatus,
  findBackups,
  findCoverPlans,
  podCoverage,
  summarizeMonth,
  type EngineConflict,
} from "@/engine";
import { formatMonthLabel } from "@/mock/helpers";
import { orgToEngineInput, useRosterStore } from "@/store/rosterStore";

export default function OverviewPage() {
  const { month, role, activePodId, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const activity = useRosterStore((s) => s.activity);
  const mutationCounter = useRosterStore((s) => s.mutationCounter);
  const generateMonth = useRosterStore((s) => s.generateMonth);
  const applyRosterChange = useRosterStore((s) => s.applyRosterChange);

  const [selectedConflict, setSelectedConflict] = useState<EngineConflict | null>(
    null
  );
  const [leaveDrawerOpen, setLeaveDrawerOpen] = useState(false);
  const [leaveEmpId, setLeaveEmpId] = useState("");
  const [leaveDate, setLeaveDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveScenarioTitle, setLeaveScenarioTitle] = useState("");

  const input = useMemo(() => orgToEngineInput(org), [org]);
  const entries = useMemo(() => monthRoster?.entries ?? [], [monthRoster]);
  const conflicts = useMemo(() => monthRoster?.conflicts ?? [], [monthRoster]);
  const hasRoster = entries.length > 0;

  const summary = useMemo(
    () => summarizeMonth(input, entries, month, conflicts),
    [input, entries, month, conflicts]
  );
  const heatmap = useMemo(
    () => dailyWorstStatus(input, entries, month, conflicts),
    [input, entries, month, conflicts]
  );
  const podSummaries = useMemo(
    () => podCoverage(input, entries, month),
    [input, entries, month]
  );
  const minBrands = useMemo(
    () => brandsAtMinimum(input, entries, month).slice(0, 7),
    [input, entries, month]
  );

  const brandById = useMemo(
    () => new Map(org.brands.map((b) => [b.id, b])),
    [org.brands]
  );
  const procById = useMemo(
    () => new Map(org.processes.map((p) => [p.id, p])),
    [org.processes]
  );
  const empById = useMemo(
    () => new Map(org.employees.map((e) => [e.id, e])),
    [org.employees]
  );

  const visibleConflicts = useMemo(() => {
    if (role !== "POD_LEAD") return conflicts;
    const podBrandIds = new Set(
      org.brands.filter((b) => b.podId === activePodId).map((b) => b.id)
    );
    const podEmpIds = new Set(
      org.employees.filter((e) => e.podId === activePodId).map((e) => e.id)
    );
    return conflicts.filter(
      (c) =>
        (c.brandId && podBrandIds.has(c.brandId)) ||
        c.affectedEmployeeIds.some((id) => podEmpIds.has(id))
    );
  }, [conflicts, role, activePodId, org.brands, org.employees]);

  const hardConflicts = useMemo(
    () => visibleConflicts.filter((c) => c.severity === "HARD"),
    [visibleConflicts]
  );
  const compOffEligibleCount = useMemo(
    () =>
      conflicts.filter(
        (c) =>
          c.ruleCode === "COMP_OFF_ELIGIBLE" ||
          c.ruleCode === "PUBLIC_HOLIDAY_WORKED_COMP_OFF_ELIGIBLE"
      ).length,
    [conflicts]
  );
  const actionableSoftCount = Math.max(0, summary.softCount - compOffEligibleCount);
  const daysWithGap = heatmap.filter((d) => d.worstStatus === "GAP").length;

  const backupsForSelected = useMemo(() => {
    if (!selectedConflict || !hasRoster) return [];
    void mutationCounter;
    return findBackups(selectedConflict, input, entries, month);
  }, [selectedConflict, hasRoster, input, entries, month, mutationCounter]);

  const coverPlansForSelected = useMemo(() => {
    if (!selectedConflict || !hasRoster) return [];
    void mutationCounter;
    const absentId = selectedConflict.affectedEmployeeIds[0];
    if (!absentId) return [];
    return findCoverPlans(absentId, selectedConflict.date, input, entries, month);
  }, [selectedConflict, hasRoster, input, entries, month, mutationCounter]);

  const activeEmployeesCount = org.employees.filter((e) => e.active).length;
  const activeBrandsCount = org.brands.filter((b) => b.active).length;

  // Dynamic C7 guided demo scenarios (no hardcoded IDs)
  const triggerScenario1 = () => {
    const cal365Ids = new Set(
      org.calendars
        .filter((c) => c.workingWeekdays.length === 7)
        .map((c) => c.id)
    );
    const singleOwners = org.brands.filter(
      (b) => b.active && b.ownerModel === "SINGLE_OWNER"
    );
    for (const br of singleOwners) {
      const rule = org.rules.find(
        (r) => r.isActive && r.brandId === br.id && cal365Ids.has(r.calendarId)
      );
      if (!rule) continue;
      const primary = org.assignments.find(
        (a) => a.brandId === br.id && a.isPrimary
      );
      if (!primary) continue;
      const workingDay = entries.find(
        (e) => e.employeeId === primary.employeeId && e.status === "WORKING"
      );
      if (!workingDay) continue;
      setLeaveScenarioTitle(
        `Scenario 1: ${br.name} loses sole owner (${empById.get(primary.employeeId)?.name ?? primary.employeeId})`
      );
      setLeaveEmpId(primary.employeeId);
      setLeaveDate(workingDay.date);
      setLeaveReason(`Guided demo: ${br.name} single-owner leave`);
      setLeaveDrawerOpen(true);
      return;
    }
    showToast("No eligible 365-day single-owner brand found", undefined, "warning");
  };

  const triggerScenario2 = () => {
    const multiBrands = org.brands.filter(
      (b) => b.active && b.ownerModel === "MULTI_OWNER"
    );
    for (const br of multiBrands) {
      const primaryEmps = Array.from(
        new Set(
          org.assignments
            .filter((a) => a.brandId === br.id && a.isPrimary)
            .map((a) => a.employeeId)
        )
      );
      if (primaryEmps.length < 3) continue;
      const workingDay = entries.find(
        (e) => e.employeeId === primaryEmps[0] && e.status === "WORKING"
      );
      if (!workingDay) continue;
      setLeaveScenarioTitle(
        `Scenario 2: ${br.name} (3-person team) — ${empById.get(primaryEmps[0])?.name ?? primaryEmps[0]} unavailable`
      );
      setLeaveEmpId(primaryEmps[0]);
      setLeaveDate(workingDay.date);
      setLeaveReason(`Guided demo: 1 of 3 specialists on ${br.name} unavailable`);
      setLeaveDrawerOpen(true);
      return;
    }
    showToast("No 3-employee brand found", undefined, "warning");
  };

  const handleApplyLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveEmpId || !leaveDate) return;
    try {
      const diff = applyRosterChange(
        {
          type: "ADD_LEAVE",
          leave: {
            id: `lv-demo-${Date.now().toString(36)}`,
            employeeId: leaveEmpId,
            type: "PLANNED_LEAVE",
            startDate: leaveDate,
            endDate: leaveDate,
            status: "APPROVED",
            reason: leaveReason.trim() || "Planned leave",
          },
        },
        month,
        `Added leave for ${empById.get(leaveEmpId)?.name ?? leaveEmpId} (${leaveDate})`
      );
      setLeaveDrawerOpen(false);
      showToast(
        "Leave applied & roster re-validated",
        `+${diff.raised.length} conflict(s) raised, -${diff.resolved.length} resolved.`,
        diff.raised.length > 0 ? "warning" : "success"
      );
    } catch (err) {
      showToast("Could not add leave", (err as Error).message, "danger");
    }
  };

  return (
    <div className="space-y-4">
      {/* Top strip: 5 inline stat blocks */}
      <section
        aria-label="Monthly roster summary"
        className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-default)]"
      >
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Active Employees
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
            {activeEmployeesCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Active Brands
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
            {activeBrandsCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Days with a gap
          </div>
          <div
            className={`text-[20px] font-semibold font-mono tabular-nums mt-0.5 ${
              daysWithGap > 0
                ? "text-[var(--status-gap-fg)]"
                : "text-[var(--status-ok-fg)]"
            }`}
          >
            {hasRoster ? daysWithGap : "—"}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Hard conflicts
          </div>
          <div
            className={`text-[20px] font-semibold font-mono tabular-nums mt-0.5 ${
              summary.hardCount > 0
                ? "text-[var(--status-gap-fg)]"
                : "text-[var(--status-ok-fg)]"
            }`}
          >
            {hasRoster ? summary.hardCount : "—"}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Soft warnings
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--status-soft-fg)] mt-0.5">
            {hasRoster ? actionableSoftCount : "—"}
          </div>
          {hasRoster && (
            <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
              Comp-off eligible: {compOffEligibleCount}
            </div>
          )}
        </div>
      </section>

      {/* Guided demo panel (C7) */}
      {hasRoster && (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[12px] font-semibold text-[var(--text-primary)]">
              Try a change ({formatMonthLabel(month)})
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Simulate a post-generation disruption, inspect the conflict diff, apply a backup, and undo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={triggerScenario1}
              className="px-3 py-1.5 text-[11px] font-medium rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
            >
              1. Single-owner brand loses owner
            </button>
            <button
              type="button"
              onClick={triggerScenario2}
              className="px-3 py-1.5 text-[11px] font-medium rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
            >
              2. 1 of 3 team members unavailable
            </button>
          </div>
        </section>
      )}

      {/* Month heatmap strip */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {formatMonthLabel(month)} daily coverage health
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span>OK: green</span>
            <span>At min: amber</span>
            <span>Soft: orange</span>
            <span>Gap: red</span>
          </div>
        </div>
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: `repeat(${heatmap.length}, minmax(0, 1fr))`,
          }}
        >
          {heatmap.map((day) => {
            const colorMap: Record<string, string> = {
              GAP: "bg-[var(--status-gap-bg)] border-[var(--status-gap-border)] text-[var(--status-gap-fg)]",
              SOFT: "bg-[var(--status-soft-bg)] border-[var(--status-soft-border)] text-[var(--status-soft-fg)]",
              AT_MINIMUM:
                "bg-[var(--status-min-bg)] border-[var(--status-min-border)] text-[var(--status-min-fg)]",
              OK: "bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-fg)]",
              OFF: "bg-[var(--bg-muted)] border-[var(--border-default)] text-[var(--text-muted)]",
            };
            const codeMap: Record<string, string> = {
              GAP: "!",
              SOFT: "~",
              AT_MINIMUM: "M",
              OK: "OK",
              OFF: "-",
            };
            return (
              <Link
                key={day.date}
                href={`/roster`}
                title={`${day.date} (${day.weekdayLetter})${day.holidayName ? ` — ${day.holidayName}` : ""}: ${day.worstStatus}`}
                className={`border rounded-[3px] py-1 text-center font-mono text-[10px] tabular-nums hover:opacity-85 ${colorMap[day.worstStatus]}`}
              >
                <div className="leading-none">{day.dayNumber}</div>
                <div className="text-[9px] mt-0.5 font-semibold">
                  {hasRoster ? codeMap[day.worstStatus] : "-"}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {!hasRoster ? (
        <EmptyState
          message={`No roster generated for ${formatMonthLabel(month)}. Generate a monthly roster from configured brand calendars, employee weekly offs, and approved leaves.`}
          actionLabel="Generate roster"
          onAction={() => {
            const res = generateMonth(month);
            showToast(
              `Generated ${formatMonthLabel(month)}`,
              `${res.hardCount} hard conflict(s), ${res.softCount} soft warning(s).`,
              res.hardCount > 0 ? "warning" : "success"
            );
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Needs attention */}
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                Needs attention ({hardConflicts.length} hard conflicts)
              </h2>
              <Link
                href="/conflicts"
                className="text-[12px] text-[var(--accent)] hover:underline font-medium"
              >
                View all conflicts
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2 px-3 font-medium">Date</th>
                    <th className="py-2 px-3 font-medium">Brand / Process</th>
                    <th className="py-2 px-3 font-medium">Explanation</th>
                    <th className="py-2 px-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
                  {hardConflicts.slice(0, 8).map((c) => {
                    const brand = c.brandId ? brandById.get(c.brandId) : undefined;
                    const proc = c.processId ? procById.get(c.processId) : undefined;
                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-[var(--bg-subtle)] cursor-pointer"
                        onClick={() => setSelectedConflict(c)}
                      >
                        <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-[var(--text-primary)]">
                          {c.date}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="font-medium text-[var(--text-primary)]">
                            {brand?.name ?? "Multi-brand"}
                          </span>
                          {proc && (
                            <span className="ml-1.5 font-mono text-[11px] px-1 py-0.5 bg-[var(--bg-muted)] rounded text-[var(--text-secondary)]">
                              {proc.code}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-[var(--text-secondary)] max-w-[360px]">
                          {c.explanation}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedConflict(c);
                            }}
                            className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {hardConflicts.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 px-4 text-center text-[var(--status-ok-fg)] text-xs"
                      >
                        Zero unresolved HARD conflicts for {formatMonthLabel(month)}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right: Coverage by pod + Brands at minimum + Activity */}
          <div className="lg:col-span-5 space-y-4">
            <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">
                Coverage by pod
              </h2>
              <div className="space-y-2.5">
                {podSummaries.map((item) => (
                  <div key={item.pod.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <div>
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.pod.name}
                        </span>
                        <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">
                          Lead: {item.leadName}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {item.coveredSlots}/{item.requiredSlots} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[var(--bg-muted)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.gapSlots > 0
                            ? "bg-[var(--status-gap-fg)]"
                            : "bg-[var(--status-ok-fg)]"
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">
                Brands at minimum (no spare capacity)
              </h2>
              <div className="divide-y divide-[var(--border-default)]">
                {minBrands.map(({ brand, minDays }) => (
                  <div
                    key={brand.id}
                    className="py-1.5 flex items-center justify-between text-[12px]"
                  >
                    <span className="text-[var(--text-primary)]">
                      {brand.name}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded bg-[var(--status-min-bg)] text-[var(--status-min-fg)] border border-[var(--status-min-border)]">
                      {minDays} slot-days
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">
                Recent activity
              </h2>
              {activity.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  No changes recorded yet in this session.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-default)] text-[12px]">
                  {activity.slice(0, 6).map((act) => (
                    <li key={act.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-[var(--text-muted)] mr-1.5">
                          [{act.roleLabel}]
                        </span>
                        <span className="text-[var(--text-primary)] truncate">
                          {act.summary}
                        </span>
                      </div>
                      {(act.raisedCount > 0 || act.resolvedCount > 0) && (
                        <span className="font-mono text-[10px] shrink-0 text-[var(--text-secondary)]">
                          +{act.raisedCount} / -{act.resolvedCount}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Conflict review drawer */}
      <Drawer
        open={Boolean(selectedConflict)}
        onClose={() => setSelectedConflict(null)}
        title="Conflict review"
        subtitle={
          selectedConflict
            ? `${selectedConflict.ruleCode} · ${selectedConflict.date}`
            : undefined
        }
      >
        {selectedConflict && (
          <div className="space-y-4 text-[13px]">
            <div className="flex items-center gap-2">
              <SeverityChip severity={selectedConflict.severity} />
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {selectedConflict.date}
              </span>
            </div>

            <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                Explanation
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                {selectedConflict.explanation}
              </p>
            </div>

            {coverPlansForSelected.length > 0 &&
              (coverPlansForSelected[0].slotCount > 1 ||
                selectedConflict.ruleCode === "MULTI_BRAND_RIPPLE_GAP") && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                    Bulk cover plans (all {coverPlansForSelected[0].slotCount} affected slots)
                  </div>
                  <div className="space-y-2">
                    {coverPlansForSelected.slice(0, 3).map((plan) => (
                      <div
                        key={plan.id}
                        className="p-2.5 border border-[var(--border-strong)] bg-[var(--bg-subtle)] rounded-[var(--radius-sm)] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)]">
                            {plan.summaryLabel}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {plan.fitReasons.join(" · ")}
                          </div>
                          <div className="mt-1 text-[11px] font-mono">
                            <span
                              className={
                                plan.resolvesAll
                                  ? "text-[var(--status-ok-fg)]"
                                  : "text-[var(--status-gap-fg)]"
                              }
                            >
                              {plan.resolvesAll ? "Resolves all gaps" : "Partial"}
                            </span>
                            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-secondary)]">
                              netHard={plan.netHardConflictChange}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              const diff = applyRosterChange(
                                {
                                  type: "COVER_PLAN",
                                  date: plan.date,
                                  covers: plan.covers,
                                },
                                month,
                                plan.summaryLabel
                              );
                              setSelectedConflict(null);
                              showToast(
                                "Cover plan applied",
                                `Resolved ${diff.resolved.length}, raised ${diff.raised.length}.`,
                                "success"
                              );
                            } catch (err) {
                              showToast("Cover plan rejected", (err as Error).message, "danger");
                            }
                          }}
                          className="px-2.5 py-1 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)] shrink-0"
                        >
                          Apply plan
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {selectedConflict.brandId && selectedConflict.processId && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                  Ranked backup candidates (simulated)
                </div>
                <div className="space-y-2">
                  {backupsForSelected.slice(0, 5).map((cand) => (
                    <div
                      key={cand.employee.id}
                      className="p-2.5 border border-[var(--border-default)] rounded-[var(--radius-sm)] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)]">
                          {cand.employee.name}
                          {cand.isCrossTrainingOption && (
                            <span className="ml-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)]">
                              cross-training
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {cand.fitReasons.join(" · ")}
                        </div>
                        {cand.newConflictsIfApplied.length > 0 && (
                          <div className="mt-1 text-[11px] text-[var(--status-gap-fg)]">
                            Side effect: +{cand.newConflictsIfApplied.length} warning/conflict (net hard change: {cand.netHardConflictChange})
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            const diff = applyRosterChange(
                              {
                                type: "COVER_SLOT",
                                employeeId: cand.employee.id,
                                date: selectedConflict.date,
                                brandId: selectedConflict.brandId!,
                                processId: selectedConflict.processId!,
                              },
                              month,
                              `Assigned ${cand.employee.name} to cover ${selectedConflict.date}`
                            );
                            setSelectedConflict(null);
                            showToast(
                              `Cover assigned to ${cand.employee.name}`,
                              `Resolved ${diff.resolved.length}, raised ${diff.raised.length}.`,
                              "success"
                            );
                          } catch (err) {
                            showToast("Cover rejected", (err as Error).message, "danger");
                          }
                        }}
                        className="px-2.5 py-1 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)] shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                  ))}
                  {backupsForSelected.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      No eligible backup candidates found for this date.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Guided demo Add Leave drawer */}
      <Drawer
        open={leaveDrawerOpen}
        onClose={() => setLeaveDrawerOpen(false)}
        title="Add leave (Guided Demo)"
        subtitle={leaveScenarioTitle}
      >
        <form onSubmit={handleApplyLeaveSubmit} className="space-y-3 text-[13px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Employee
            </label>
            <select
              value={leaveEmpId}
              onChange={(e) => setLeaveEmpId(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              {org.employees
                .filter((e) => e.active)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.podId})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Date
            </label>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Reason
            </label>
            <input
              type="text"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLeaveDrawerOpen(false)}
              className="px-3 py-1.5 text-xs rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs rounded-[var(--radius-sm)] bg-[#e0231c] text-white font-medium"
            >
              Apply Leave
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
