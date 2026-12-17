"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useAppContext } from "@/components/AppContext";
import { SeverityChip } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { EmptyState } from "@/components/EmptyState";
import {
  formatMonthLabel,
  getBrandById,
  getBrandProcessCoverageMatrix,
  getBrands,
  getConflictsForMonth,
  getDayHeatmap,
  getEmployeeById,
  getEmployees,
  getPodCoverageSummaries,
  getProcessById,
  hasRosterForMonth,
} from "@/mock/helpers";
import type { RosterConflict } from "@/mock/types";

export default function OverviewPage() {
  const { month, showToast } = useAppContext();
  const [selectedConflict, setSelectedConflict] = useState<RosterConflict | null>(
    null
  );

  const employees = getEmployees();
  const brands = getBrands();
  const hasRoster = hasRosterForMonth(month);
  const conflicts = getConflictsForMonth(month);
  const heatmap = getDayHeatmap(month);
  const podSummaries = getPodCoverageSummaries(month);
  const coverageMatrix = getBrandProcessCoverageMatrix(month);

  const hardConflicts = conflicts.filter(
    (c) => c.severity === "HARD" && c.status === "UNRESOLVED"
  );
  const softWarnings = conflicts.filter((c) => c.severity === "SOFT");
  const daysWithGap = heatmap.filter((d) => d.worstStatus === "GAP").length;

  const brandsAtMinimum = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cell of coverageMatrix) {
      if (cell.status === "MIN") {
        counts.set(cell.brandId, (counts.get(cell.brandId) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([brandId, minDays]) => ({
        brand: getBrandById(brandId),
        minDays,
      }))
      .filter((x) => x.brand)
      .sort((a, b) => b.minDays - a.minDays)
      .slice(0, 7);
  }, [coverageMatrix]);

  return (
    <div className="space-y-4">
      {/* Top strip: 5 inline stat blocks separated by dividers */}
      <section
        aria-label="Monthly roster summary"
        className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-default)]"
      >
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Employees
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
            {employees.length}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Brands
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
            {brands.length}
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
              hardConflicts.length > 0
                ? "text-[var(--status-gap-fg)]"
                : "text-[var(--status-ok-fg)]"
            }`}
          >
            {hasRoster ? hardConflicts.length : "—"}
          </div>
        </div>
        <div className="px-4 py-3 col-span-2 sm:col-span-1">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Soft warnings
          </div>
          <div className="text-[20px] font-semibold font-mono tabular-nums text-[var(--status-soft-fg)] mt-0.5">
            {hasRoster ? softWarnings.length : "—"}
          </div>
        </div>
      </section>

      {!hasRoster ? (
        <EmptyState
          message={`No roster generated yet for ${formatMonthLabel(month)}.`}
          actionLabel="Generate roster"
          onAction={() =>
            showToast(
              "Roster generation queued (mock)",
              `Will populate ${formatMonthLabel(month)} once the engine milestone is wired.`,
              "neutral"
            )
          }
        />
      ) : (
        <>
          {/* Thin month heatmap strip */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                Daily worst coverage status ({formatMonthLabel(month)})
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)]" />
                  OK
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-min-bg)] border border-[var(--status-min-border)]" />
                  At minimum
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-soft-bg)] border border-[var(--status-soft-border)]" />
                  Soft warn
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-gap-bg)] border border-[var(--status-gap-border)]" />
                  Gap
                </span>
              </div>
            </div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${heatmap.length}, minmax(0, 1fr))` }}
            >
              {heatmap.map((d) => {
                const styleMap = {
                  OK: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
                  MIN: "bg-[var(--status-min-bg)] text-[var(--status-min-fg)] border-[var(--status-min-border)]",
                  SOFT: "bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border-[var(--status-soft-border)]",
                  GAP: "bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)] font-semibold",
                  OFF: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)]",
                }[d.worstStatus];

                return (
                  <Link
                    key={d.date}
                    href="/roster"
                    title={`${d.date} (${d.weekdayLetter}): ${d.worstStatus}${
                      d.gapCount > 0 ? ` — ${d.gapCount} gap(s)` : ""
                    }${d.holidayName ? ` · ${d.holidayName}` : ""}`}
                    className={`h-7 flex flex-col items-center justify-center text-[10px] font-mono tabular-nums border rounded-[3px] hover:ring-1 hover:ring-[var(--accent)] ${styleMap}`}
                  >
                    <span>{String(d.dayNumber).padStart(2, "0")}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left (wider): Needs attention */}
            <section className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
              <div className="px-3 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Needs attention
                </h2>
                <Link
                  href="/conflicts"
                  className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                >
                  All conflicts ({conflicts.length})
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="h-8 bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      <th className="px-3">Date</th>
                      <th className="px-3">Brand / Process</th>
                      <th className="px-3">Affected</th>
                      <th className="px-3">Reason</th>
                      <th className="px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {hardConflicts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-6 text-center text-[13px] text-[var(--text-muted)]"
                        >
                          Zero unresolved hard conflicts for this month.
                        </td>
                      </tr>
                    ) : (
                      hardConflicts.map((c) => {
                        const brand = getBrandById(c.brandId);
                        const proc = getProcessById(c.processId);
                        const affectedNames = c.affectedEmployeeIds
                          .map((id) => getEmployeeById(id)?.name ?? id)
                          .join(", ");
                        return (
                          <tr
                            key={c.id}
                            className="h-[34px] text-[13px] hover:bg-[var(--bg-app)]"
                          >
                            <td className="px-3 py-1.5 font-mono text-[12px] tabular-nums whitespace-nowrap">
                              {c.date}
                            </td>
                            <td className="px-3 py-1.5 whitespace-nowrap">
                              <span className="font-medium text-[var(--text-primary)]">
                                {brand?.name}
                              </span>{" "}
                              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                {proc?.code}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                              {affectedNames}
                            </td>
                            <td className="px-3 py-1.5 text-[12px] text-[var(--text-secondary)] max-w-xs truncate">
                              {c.shortExplanation}
                            </td>
                            <td className="px-3 py-1.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedConflict(c)}
                                className="text-[12px] font-medium text-[var(--accent)] hover:underline"
                              >
                                Review
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: Coverage by pod + Brands at minimum */}
            <div className="lg:col-span-4 space-y-4">
              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)]">
                <div className="px-3 py-2.5 border-b border-[var(--border-default)]">
                  <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Coverage by pod
                  </h2>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {podSummaries.map((s) => (
                    <div key={s.pod.id} className="px-3 py-2.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[var(--text-primary)]">
                          {s.pod.name}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                          {s.coveredSlots}/{s.requiredSlots} ({s.pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            s.gapSlots > 0
                              ? "bg-[var(--status-gap-dot)]"
                              : "bg-[var(--status-ok-dot)]"
                          }`}
                          style={{ width: `${s.pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>Lead: {s.leadName}</span>
                        <span className="font-mono tabular-nums">
                          {s.gapSlots > 0 ? `${s.gapSlots} gap slots` : "No gaps"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)]">
                <div className="px-3 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Brands at minimum
                  </h2>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Zero spare capacity
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {brandsAtMinimum.map(({ brand, minDays }) => (
                    <div
                      key={brand!.id}
                      className="px-3 py-2 flex items-center justify-between text-[12px]"
                    >
                      <span className="text-[var(--text-primary)] font-medium truncate">
                        {brand!.name}
                      </span>
                      <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums border rounded-[var(--radius-sm)] bg-[var(--status-min-bg)] text-[var(--status-min-fg)] border-[var(--status-min-border)]">
                        {minDays}d at min
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      <Drawer
        open={Boolean(selectedConflict)}
        onClose={() => setSelectedConflict(null)}
        title={
          selectedConflict
            ? `${getBrandById(selectedConflict.brandId)?.name ?? ""} · ${
                getProcessById(selectedConflict.processId)?.code ?? ""
              }`
            : ""
        }
        subtitle={
          selectedConflict
            ? `${selectedConflict.date} · ${selectedConflict.ruleCode}`
            : undefined
        }
      >
        {selectedConflict && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <SeverityChip severity={selectedConflict.severity} />
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {selectedConflict.ruleCode}
              </span>
            </div>
            <p className="text-[13px] text-[var(--text-primary)]">
              {selectedConflict.fullExplanation}
            </p>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
                Ripple impact
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedConflict.rippleBrands.map((rb) => (
                  <span
                    key={rb}
                    className="px-2 py-0.5 text-[12px] bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                  >
                    {rb}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
                Suggested backup candidates
              </div>
              <div className="space-y-2">
                {selectedConflict.suggestedResolutions.map((cand) => (
                  <div
                    key={cand.employeeId}
                    className="p-2.5 border border-[var(--border-default)] rounded-[var(--radius-sm)] flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {cand.name}{" "}
                        <span className="text-[11px] text-[var(--text-muted)]">
                          ({cand.podName})
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                        {cand.fitReason}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        showToast(
                          `Mock backup assigned: ${cand.name}`,
                          "In the engine milestone this reassigns the slot and re-validates.",
                          "success"
                        );
                        setSelectedConflict(null);
                      }}
                      className="px-2.5 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
