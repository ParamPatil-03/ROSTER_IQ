"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { SeverityChip } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { EmptyState } from "@/components/EmptyState";
import { SegmentedControl } from "@/components/SegmentedControl";
import { findBackups, findCoverPlans, type EngineConflict } from "@/engine";
import { formatMonthLabel } from "@/mock/helpers";
import { buildConflictsCsv, triggerCsvDownload } from "@/store/csv";
import { orgToEngineInput, useRosterStore } from "@/store/rosterStore";

type GroupBy = "date" | "brand" | "employee";

export default function ConflictsPage() {
  const { month, role, activePodId, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const mutationCounter = useRosterStore((s) => s.mutationCounter);
  const applyRosterChange = useRosterStore((s) => s.applyRosterChange);
  const generateMonth = useRosterStore((s) => s.generateMonth);

  const [severityFilter, setSeverityFilter] = useState<"ALL" | "HARD" | "SOFT">(
    "ALL"
  );
  const [brandFilter, setBrandFilter] = useState<string>("ALL");
  const [podFilter, setPodFilter] = useState<string>("ALL");
  const [ruleFilter, setRuleFilter] = useState<string>("ALL");
  const [showInfoNotices, setShowInfoNotices] = useState<boolean>(false);
  const [groupBy, setGroupBy] = useState<GroupBy>("date");
  const [selected, setSelected] = useState<EngineConflict | null>(null);

  const input = useMemo(() => orgToEngineInput(org), [org]);
  const entries = useMemo(() => monthRoster?.entries ?? [], [monthRoster]);
  const allConflicts = useMemo(
    () => monthRoster?.conflicts ?? [],
    [monthRoster]
  );
  const hasRoster = entries.length > 0;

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

  const uniqueRules = useMemo(
    () => Array.from(new Set(allConflicts.map((c) => c.ruleCode))).sort(),
    [allConflicts]
  );

  const filtered = useMemo(() => {
    return allConflicts.filter((c) => {
      if (role === "POD_LEAD") {
        const b = c.brandId ? brandById.get(c.brandId) : undefined;
        const inPodBrand = b?.podId === activePodId;
        const inPodEmp = c.affectedEmployeeIds.some(
          (id) => empById.get(id)?.podId === activePodId
        );
        if (!inPodBrand && !inPodEmp) return false;
      }
      if (severityFilter !== "ALL" && c.severity !== severityFilter) {
        return false;
      }
      if (!showInfoNotices && c.ruleCode === "COMP_OFF_ELIGIBLE") {
        return false;
      }
      if (brandFilter !== "ALL" && c.brandId !== brandFilter) return false;
      if (ruleFilter !== "ALL" && c.ruleCode !== ruleFilter) return false;
      if (podFilter !== "ALL") {
        const b = c.brandId ? brandById.get(c.brandId) : undefined;
        if (b?.podId !== podFilter) return false;
      }
      return true;
    });
  }, [
    allConflicts,
    role,
    activePodId,
    severityFilter,
    showInfoNotices,
    brandFilter,
    ruleFilter,
    podFilter,
    brandById,
    empById,
  ]);

  const grouped = useMemo(() => {
    const map = new Map<string, EngineConflict[]>();
    for (const c of filtered) {
      let key = c.date;
      if (groupBy === "brand") {
        key = c.brandId
          ? brandById.get(c.brandId)?.name ?? c.brandId
          : "Cross-brand / Employee";
      } else if (groupBy === "employee") {
        const firstEmpId = c.affectedEmployeeIds[0];
        key = firstEmpId
          ? empById.get(firstEmpId)?.name ?? firstEmpId
          : "Unassigned";
      }
      const list = map.get(key);
      if (list) list.push(c);
      else map.set(key, [c]);
    }
    return Array.from(map.entries());
  }, [filtered, groupBy, brandById, empById]);

  const backupsForSelected = useMemo(() => {
    if (!selected || !hasRoster) return [];
    void mutationCounter;
    return findBackups(selected, input, entries, month);
  }, [selected, hasRoster, input, entries, month, mutationCounter]);

  const coverPlansForSelected = useMemo(() => {
    if (!selected || !hasRoster) return [];
    void mutationCounter;
    const absentId = selected.affectedEmployeeIds[0];
    if (!absentId) return [];
    return findCoverPlans(absentId, selected.date, input, entries, month);
  }, [selected, hasRoster, input, entries, month, mutationCounter]);

  const hardCount = allConflicts.filter((c) => c.severity === "HARD").length;
  const softCount = allConflicts.filter(
    (c) => c.severity === "SOFT" && c.ruleCode !== "COMP_OFF_ELIGIBLE"
  ).length;
  const infoCount = allConflicts.filter(
    (c) => c.ruleCode === "COMP_OFF_ELIGIBLE"
  ).length;

  if (!hasRoster) {
    return (
      <EmptyState
        message={`No conflicts evaluated for ${formatMonthLabel(month)}. Generate a roster to run deterministic hard and soft conflict detection.`}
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
    );
  }

  return (
    <div className="space-y-4">
      {/* Header strip + filters */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={severityFilter}
            onChange={setSeverityFilter}
            options={[
              { value: "ALL", label: `All (${allConflicts.length})` },
              { value: "HARD", label: `Hard (${hardCount})` },
              { value: "SOFT", label: `Soft (${softCount})` },
            ]}
          />

          <select
            aria-label="Filter by pod"
            value={podFilter}
            onChange={(e) => setPodFilter(e.target.value)}
            className="h-7 px-2 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
          >
            <option value="ALL">All pods</option>
            {org.pods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="h-7 px-2 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
          >
            <option value="ALL">All brands</option>
            {org.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by rule"
            value={ruleFilter}
            onChange={(e) => setRuleFilter(e.target.value)}
            className="h-7 px-2 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
          >
            <option value="ALL">All rules</option>
            {uniqueRules.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showInfoNotices}
              onChange={(e) => setShowInfoNotices(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Show informational notices ({infoCount})
          </label>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Group by
          </span>
          <SegmentedControl
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: "date", label: "Date" },
              { value: "brand", label: "Brand" },
              { value: "employee", label: "Employee" },
            ]}
          />
          <button
            type="button"
            onClick={() => {
              const csv = buildConflictsCsv(
                filtered,
                org.brands,
                org.processes,
                org.employees
              );
              triggerCsvDownload(`roster-iq-conflicts-${month}.csv`, csv);
              showToast("Exported conflicts CSV", `${filtered.length} rows`, "success");
            }}
            className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-mono rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <Download className="w-3 h-3" />
            CSV
          </button>
        </div>
      </div>

      {/* Conflicts table */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2 px-3 font-medium">Severity</th>
                <th className="py-2 px-3 font-medium">Rule code</th>
                <th className="py-2 px-3 font-medium">Date</th>
                <th className="py-2 px-3 font-medium">Brand</th>
                <th className="py-2 px-3 font-medium">Process</th>
                <th className="py-2 px-3 font-medium">Affected</th>
                <th className="py-2 px-3 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
              {grouped.map(([groupTitle, items]) => (
                <React.Fragment key={groupTitle}>
                  <tr className="bg-[var(--bg-subtle)]">
                    <td
                      colSpan={7}
                      className="py-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      {groupTitle} ({items.length})
                    </td>
                  </tr>
                  {items.map((c) => {
                    const brand = c.brandId ? brandById.get(c.brandId) : undefined;
                    const proc = c.processId ? procById.get(c.processId) : undefined;
                    const emps = c.affectedEmployeeIds
                      .map((id) => empById.get(id)?.name ?? id)
                      .join(", ");
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setSelected(c)}
                        className="hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <td className="py-2 px-3 whitespace-nowrap">
                          <SeverityChip severity={c.severity} />
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                          {c.ruleCode}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-[var(--text-primary)]">
                          {c.date}
                        </td>
                        <td className="py-2 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                          {brand?.name ?? "—"}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                          {proc?.code ?? "—"}
                        </td>
                        <td className="py-2 px-3 text-[var(--text-primary)] max-w-[180px] truncate">
                          {emps || "—"}
                        </td>
                        <td className="py-2 px-3 text-[var(--text-secondary)] max-w-[420px]">
                          {c.explanation}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-[var(--text-muted)]"
                  >
                    No conflicts match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conflict inspection drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Conflict inspection & resolution"
        subtitle={selected ? `${selected.ruleCode} · ${selected.date}` : undefined}
      >
        {selected && (
          <div className="space-y-4 text-[13px]">
            <div className="flex items-center gap-2">
              <SeverityChip severity={selected.severity} />
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {selected.date}
              </span>
            </div>

            <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                Explanation
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                {selected.explanation}
              </p>
            </div>

            {coverPlansForSelected.length > 0 &&
              (coverPlansForSelected[0].slotCount > 1 ||
                selected.ruleCode === "MULTI_BRAND_RIPPLE_GAP") && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                    Bulk cover plans (all {coverPlansForSelected[0].slotCount} affected slots)
                  </div>
                  <div className="space-y-2">
                    {coverPlansForSelected.slice(0, 3).map((plan) => (
                      <div
                        key={plan.id}
                        className="p-2.5 border border-[var(--border-strong)] bg-[var(--bg-subtle)] rounded-[var(--radius-sm)] flex items-start justify-between gap-2"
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
                              setSelected(null);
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

            {selected.brandId && selected.processId && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                  Ranked backup candidates (simulated via COVER_SLOT)
                </div>
                {backupsForSelected.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-muted)]">
                    No eligible backup candidates found for this date.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {backupsForSelected.slice(0, 6).map((cand) => (
                      <div
                        key={cand.employee.id}
                        className="p-2.5 border border-[var(--border-default)] rounded-[var(--radius-sm)] flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)]">
                            {cand.employee.name}
                            {cand.isCrossTrainingOption && (
                              <span className="ml-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)]">
                                cross-training needed
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {cand.fitReasons.join(" · ")}
                          </div>
                          <div className="mt-1 text-[11px] font-mono">
                            <span
                              className={
                                cand.resolvesConflict
                                  ? "text-[var(--status-ok-fg)]"
                                  : "text-[var(--status-gap-fg)]"
                              }
                            >
                              {cand.resolvesConflict ? "Resolves gap" : "Does not resolve"}
                            </span>
                            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-secondary)]">
                              netHard={cand.netHardConflictChange}
                            </span>
                          </div>
                          {cand.newConflictsIfApplied.length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-[11px] text-[var(--status-gap-fg)]">
                              {cand.newConflictsIfApplied.map((nc) => (
                                <li key={nc.id}>
                                  Side effect [{nc.severity} {nc.ruleCode}]: {nc.explanation}
                                </li>
                              ))}
                            </ul>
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
                                  date: selected.date,
                                  brandId: selected.brandId!,
                                  processId: selected.processId!,
                                },
                                month,
                                `Cover by ${cand.employee.name} for ${brandById.get(selected.brandId!)?.name ?? selected.brandId} (${selected.date})`
                              );
                              setSelected(null);
                              showToast(
                                `Cover applied: ${cand.employee.name}`,
                                `Resolved ${diff.resolved.length}, raised ${diff.raised.length}.`,
                                diff.resolved.length > 0 ? "success" : "warning"
                              );
                            } catch (err) {
                              showToast(
                                "Cannot apply cover",
                                (err as Error).message,
                                "danger"
                              );
                            }
                          }}
                          className="px-2.5 py-1 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)] shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
