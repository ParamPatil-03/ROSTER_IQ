"use client";

import React, { useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { CodeBadge, CoverageCell, SeverityChip } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { EmptyState, Legend } from "@/components/EmptyState";
import { FilterBar } from "@/components/FilterBar";
import { RosterGrid } from "@/components/RosterGrid";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  computeCoverage,
  employeeMonthSummary,
  type EngineCellStatus,
  type EngineRosterEntry,
  type RosterCellCode,
  type RosterEntry,
  type RosterEntryAllocation,
} from "@/engine";
import { formatMonthLabel, getMonthDays } from "@/mock/helpers";
import {
  buildRosterCsv,
  statusToShortCode,
  triggerCsvDownload,
} from "@/store/csv";
import { orgToEngineInput, useRosterStore } from "@/store/rosterStore";

type RosterViewMode = "company" | "pod" | "brand" | "process" | "employee";

function engineStatusToCellCode(status: EngineCellStatus): RosterCellCode {
  if (status === "WORKING") return "W";
  if (status === "WEEKLY_OFF") return "WO";
  if (status === "PUBLIC_HOLIDAY") return "PH";
  if (status === "COMP_OFF") return "CO";
  return "L";
}

function cellCodeToEngineStatus(code: RosterCellCode): EngineCellStatus {
  if (code === "W") return "WORKING";
  if (code === "WO") return "WEEKLY_OFF";
  if (code === "PH") return "PUBLIC_HOLIDAY";
  if (code === "CO") return "COMP_OFF";
  return "PLANNED_LEAVE";
}

export default function RosterPage() {
  const { month, role, activePodId, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const generateMonth = useRosterStore((s) => s.generateMonth);
  const regenerateMonth = useRosterStore((s) => s.regenerateMonth);
  const applyRosterChange = useRosterStore((s) => s.applyRosterChange);

  const [viewMode, setViewMode] = useState<RosterViewMode>("company");
  const [podFilter, setPodFilter] = useState<string>("ALL");
  const [brandFilter, setBrandFilter] = useState<string>("ALL");
  const [processFilter, setProcessFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [onlyProblems, setOnlyProblems] = useState<boolean>(false);
  const [showCoverageFooter, setShowCoverageFooter] = useState<boolean>(true);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    org.brands[0]?.id ?? "br-01"
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    org.employees[0]?.id ?? "emp-01"
  );

  // Cell drawer state
  const [selectedCell, setSelectedCell] = useState<{
    employeeId: string;
    date: string;
  } | null>(null);
  const [editStatus, setEditStatus] = useState<EngineCellStatus>("WORKING");
  const [editAllocations, setEditAllocations] = useState<RosterEntryAllocation[]>(
    []
  );

  const input = useMemo(() => orgToEngineInput(org), [org]);
  const days = useMemo(
    () => getMonthDays(month, org.holidays),
    [month, org.holidays]
  );
  const engineEntries = useMemo(
    () => monthRoster?.entries ?? [],
    [monthRoster]
  );
  const conflicts = useMemo(
    () => monthRoster?.conflicts ?? [],
    [monthRoster]
  );
  const hasRoster = engineEntries.length > 0;

  const activeEmployees = useMemo(
    () => org.employees.filter((e) => e.active),
    [org.employees]
  );
  const brandNameById = useMemo(
    () => new Map(org.brands.map((b) => [b.id, b.name])),
    [org.brands]
  );
  const processCodeById = useMemo(
    () => new Map(org.processes.map((p) => [p.id, p.code])),
    [org.processes]
  );
  const podNameById = useMemo(
    () => new Map(org.pods.map((p) => [p.id, p.name])),
    [org.pods]
  );

  // Map live conflicts per (employeeId|date) and per (employeeId)
  const conflictSeverityByEmpDate = useMemo(() => {
    const map = new Map<string, "HARD" | "SOFT">();
    for (const c of conflicts) {
      for (const eid of c.affectedEmployeeIds) {
        const k = `${eid}|${c.date}`;
        const prev = map.get(k);
        if (!prev || (prev === "SOFT" && c.severity === "HARD")) {
          map.set(k, c.severity);
        }
      }
    }
    return map;
  }, [conflicts]);

  const conflictEmpIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of conflicts) {
      for (const eid of c.affectedEmployeeIds) s.add(eid);
    }
    return s;
  }, [conflicts]);

  // Adapt EngineRosterEntry[] -> RosterEntry[] for RosterGrid
  const gridEntries: RosterEntry[] = useMemo(() => {
    return engineEntries.map((ent) => {
      const sev = conflictSeverityByEmpDate.get(`${ent.employeeId}|${ent.date}`);
      return {
        id: `ent-${ent.employeeId}-${ent.date}`,
        month,
        date: ent.date,
        employeeId: ent.employeeId,
        code: engineStatusToCellCode(ent.status),
        allocations: ent.allocations,
        hasConflict: Boolean(sev),
        conflictSeverity: sev,
        isManualOverride: ent.isManualOverride,
        note: ent.note,
      };
    });
  }, [engineEntries, conflictSeverityByEmpDate, month]);

  const coverageMatrix = useMemo(
    () => computeCoverage(input, engineEntries, month),
    [input, engineEntries, month]
  );

  const empSummaries = useMemo(
    () => employeeMonthSummary(input, engineEntries, month),
    [input, engineEntries, month]
  );

  const effectivePodFilter = role === "POD_LEAD" ? activePodId : podFilter;

  const filteredEmployees = useMemo(() => {
    return activeEmployees.filter((emp) => {
      if (effectivePodFilter !== "ALL" && emp.podId !== effectivePodFilter) {
        return false;
      }
      if (onlyProblems && !conflictEmpIds.has(emp.id)) return false;

      const empAsg = org.assignments.filter((a) => a.employeeId === emp.id);
      if (
        brandFilter !== "ALL" &&
        !empAsg.some((a) => a.brandId === brandFilter)
      ) {
        return false;
      }
      if (
        processFilter !== "ALL" &&
        !empAsg.some((a) => a.processId === processFilter)
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const brandStr = empAsg
          .map((a) => brandNameById.get(a.brandId)?.toLowerCase() ?? "")
          .join(" ");
        if (!emp.name.toLowerCase().includes(q) && !brandStr.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [
    activeEmployees,
    effectivePodFilter,
    onlyProblems,
    conflictEmpIds,
    org.assignments,
    brandFilter,
    processFilter,
    search,
    brandNameById,
  ]);

  const visiblePods = useMemo(() => {
    if (effectivePodFilter === "ALL") return org.pods;
    return org.pods.filter((p) => p.id === effectivePodFilter);
  }, [org.pods, effectivePodFilter]);

  const coverageByRule = useMemo(() => {
    const map = new Map<string, typeof coverageMatrix>();
    for (const cell of coverageMatrix) {
      if (brandFilter !== "ALL" && cell.brandId !== brandFilter) continue;
      if (processFilter !== "ALL" && cell.processId !== processFilter) continue;
      if (onlyProblems && cell.status !== "GAP") continue;
      const k = `${cell.brandId}|${cell.processId}`;
      const list = map.get(k);
      if (list) list.push(cell);
      else map.set(k, [cell]);
    }
    return Array.from(map.entries()).map(([key, cells]) => {
      const [brandId, processId] = key.split("|");
      return {
        key,
        brandId,
        processId,
        brandName: brandNameById.get(brandId) ?? brandId,
        processCode: processCodeById.get(processId) ?? processId,
        byDate: new Map(cells.map((c) => [c.date, c])),
      };
    });
  }, [
    coverageMatrix,
    brandFilter,
    processFilter,
    onlyProblems,
    brandNameById,
    processCodeById,
  ]);

  const openCellDrawer = (employeeId: string, ent: RosterEntry) => {
    const raw: EngineRosterEntry | undefined = engineEntries.find(
      (e) => e.employeeId === employeeId && e.date === ent.date
    );
    setSelectedCell({ employeeId, date: ent.date });
    setEditStatus(raw?.status ?? cellCodeToEngineStatus(ent.code));
    setEditAllocations((raw?.allocations ?? ent.allocations).map((a) => ({ ...a })));
  };

  const handleSaveCellEdit = () => {
    if (!selectedCell) return;
    const emp = activeEmployees.find((e) => e.id === selectedCell.employeeId);
    try {
      const diff = applyRosterChange(
        {
          type: "MANUAL_CELL_EDIT",
          employeeId: selectedCell.employeeId,
          date: selectedCell.date,
          status: editStatus,
          allocations: editStatus === "WORKING" ? editAllocations : [],
          note: "Manual cell edit",
        },
        month,
        `Edited ${emp?.name ?? selectedCell.employeeId} on ${selectedCell.date} to ${statusToShortCode(editStatus)}`
      );
      setSelectedCell(null);
      showToast(
        `Updated ${emp?.name ?? ""} (${selectedCell.date})`,
        `+${diff.raised.length} raised, -${diff.resolved.length} resolved.`,
        diff.raised.length > 0 ? "warning" : "success"
      );
    } catch (err) {
      showToast("Edit failed", (err as Error).message, "danger");
    }
  };

  const selectedBrand = org.brands.find((b) => b.id === selectedBrandId);
  const selectedBrandRules = org.rules.filter(
    (r) => r.brandId === selectedBrandId && r.isActive
  );
  const selectedBrandEmployees = activeEmployees.filter((e) =>
    org.assignments.some(
      (a) => a.employeeId === e.id && a.brandId === selectedBrandId
    )
  );

  const selectedEmployee =
    activeEmployees.find((e) => e.id === selectedEmployeeId) ?? activeEmployees[0];
  const selectedEmployeeEntries = useMemo(
    () =>
      gridEntries.filter(
        (e) => selectedEmployee && e.employeeId === selectedEmployee.id
      ),
    [gridEntries, selectedEmployee]
  );

  const drawerEmployee = selectedCell
    ? activeEmployees.find((e) => e.id === selectedCell.employeeId)
    : undefined;
  const drawerCellConflicts = useMemo(() => {
    if (!selectedCell) return [];
    return conflicts.filter(
      (c) =>
        c.date === selectedCell.date &&
        c.affectedEmployeeIds.includes(selectedCell.employeeId)
    );
  }, [selectedCell, conflicts]);

  return (
    <div className="space-y-3">
      {/* C2 Staleness Banner */}
      {hasRoster && monthRoster?.isStale && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--status-min-border)] bg-[var(--status-min-bg)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--status-min-fg)]"
        >
          <span>
            Org data changed since this roster was generated. Regenerate to re-plan, manual edits are kept.
          </span>
          <button
            type="button"
            onClick={() => {
              const res = regenerateMonth(month);
              showToast(
                `Regenerated ${formatMonthLabel(month)}`,
                `${res.hardCount} hard conflict(s), ${res.softCount} soft warning(s).`,
                res.hardCount > 0 ? "warning" : "success"
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--status-min-border)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-subtle)]"
          >
            <RefreshCw className="w-3 h-3" />
            Regenerate
          </button>
        </div>
      )}

      {/* Top row: View switcher + Legend + CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SegmentedControl
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "company", label: "Company" },
              { value: "pod", label: "Pod" },
              { value: "brand", label: "Brand" },
              { value: "process", label: "Process" },
              { value: "employee", label: "Employee" },
            ]}
          />
          {hasRoster && (viewMode === "company" || viewMode === "pod") && (
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={showCoverageFooter}
                onChange={(e) => setShowCoverageFooter(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Show coverage matrix
            </label>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Legend />
          {hasRoster && (
            <button
              type="button"
              onClick={() => {
                const csv = buildRosterCsv(filteredEmployees, engineEntries, month);
                triggerCsvDownload(`roster-iq-${month}.csv`, csv);
                showToast("Exported roster CSV", `${filteredEmployees.length} rows`, "success");
              }}
              className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-mono rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <Download className="w-3 h-3" />
              CSV
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or brand..."
        selects={[
          ...(role === "OPS_MANAGER"
            ? [
                {
                  id: "pod",
                  label: "Pod",
                  value: podFilter,
                  onChange: setPodFilter,
                  options: [
                    { value: "ALL", label: "All pods" },
                    ...org.pods.map((p) => ({ value: p.id, label: p.name })),
                  ],
                },
              ]
            : []),
          {
            id: "brand",
            label: "Brand",
            value: brandFilter,
            onChange: setBrandFilter,
            options: [
              { value: "ALL", label: "All brands" },
              ...org.brands.map((b) => ({ value: b.id, label: b.name })),
            ],
          },
          {
            id: "process",
            label: "Process",
            value: processFilter,
            onChange: setProcessFilter,
            options: [
              { value: "ALL", label: "All processes" },
              ...org.processes.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
            ],
          },
        ]}
        toggle={{
          label: "Show only problems",
          checked: onlyProblems,
          onChange: setOnlyProblems,
        }}
      />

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
        <>
          {(viewMode === "company" || viewMode === "pod") && (
            <div className="space-y-4">
              <RosterGrid
                days={days}
                pods={visiblePods}
                employees={filteredEmployees}
                assignments={org.assignments}
                entries={gridEntries}
                brandNameById={brandNameById}
                processCodeById={processCodeById}
                groupByPod
                todayDate={`${month}-15`}
                onCellClick={(emp, entry) => openCellDrawer(emp.id, entry)}
              />

              {showCoverageFooter && (
                <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
                  <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between">
                    <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Daily coverage matrix (assigned / required per brand + process)
                    </h2>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {coverageByRule.length} active processes
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-[300px]">
                    <table className="border-collapse w-max min-w-full">
                      <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)]">
                        <tr className="border-b border-[var(--border-default)]">
                          <th className="sticky left-0 z-20 bg-[var(--bg-subtle)] min-w-[240px] px-3 py-1.5 text-left text-[11px] uppercase tracking-wider text-[var(--text-muted)] border-r border-[var(--border-default)]">
                            Brand · Process
                          </th>
                          {days.map((d) => (
                            <th
                              key={d.date}
                              className={`min-w-[36px] px-0.5 py-1 text-center font-mono text-[10px] border-r border-[var(--border-default)] ${
                                d.holidayName
                                  ? "bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)]"
                                  : d.isSunday
                                    ? "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                                    : "text-[var(--text-muted)]"
                              }`}
                            >
                              {String(d.dayNumber).padStart(2, "0")}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-default)]">
                        {coverageByRule.map((row) => (
                          <tr key={row.key} className="hover:bg-[var(--bg-subtle)]">
                            <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-3 py-1 text-[12px] border-r border-[var(--border-default)]">
                              <span className="font-medium text-[var(--text-primary)]">
                                {row.brandName}
                              </span>
                              <span className="ml-1.5 font-mono text-[11px] px-1 py-0.5 bg-[var(--bg-muted)] rounded text-[var(--text-secondary)]">
                                {row.processCode}
                              </span>
                            </td>
                            {days.map((d) => {
                              const cell = row.byDate.get(d.date);
                              const mappedStatus =
                                cell?.status === "AT_MINIMUM"
                                  ? "MIN"
                                  : cell?.status ?? "OFF";
                              return (
                                <td
                                  key={d.date}
                                  className="px-0.5 py-0.5 text-center border-r border-[var(--border-default)]"
                                >
                                  <CoverageCell
                                    required={cell?.required ?? 0}
                                    assigned={cell?.covered ?? 0}
                                    status={mappedStatus}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {viewMode === "brand" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
                <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
                  Brands ({org.brands.length})
                </div>
                <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-default)]">
                  {org.brands.map((b) => {
                    const active = b.id === selectedBrandId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBrandId(b.id)}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between text-[12px] ${
                          active
                            ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-medium"
                            : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {b.ownerModel === "SINGLE_OWNER" ? "1P" : "MP"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-9 space-y-4">
                <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {selectedBrand?.name} — Process Coverage Matrix
                      </h2>
                      <p className="text-[12px] text-[var(--text-muted)]">
                        {podNameById.get(selectedBrand?.podId ?? "") ?? ""} ·{" "}
                        {selectedBrand?.ownerModel === "SINGLE_OWNER"
                          ? "Single-owner account"
                          : "Multi-employee account"}
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="border-collapse w-max min-w-full">
                      <thead>
                        <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
                          <th className="px-3 py-1.5 text-left text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            Process
                          </th>
                          {days.map((d) => (
                            <th
                              key={d.date}
                              className="min-w-[34px] px-0.5 py-1 text-center font-mono text-[10px] text-[var(--text-muted)]"
                            >
                              {String(d.dayNumber).padStart(2, "0")}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-default)]">
                        {selectedBrandRules.map((rule) => {
                          const proc = org.processes.find(
                            (p) => p.id === rule.processId
                          );
                          const cells = coverageMatrix.filter(
                            (c) =>
                              c.brandId === rule.brandId &&
                              c.processId === rule.processId
                          );
                          const byDate = new Map(cells.map((c) => [c.date, c]));
                          return (
                            <tr key={rule.id}>
                              <td className="px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] whitespace-nowrap">
                                {proc?.code} · {proc?.name}
                              </td>
                              {days.map((d) => {
                                const c = byDate.get(d.date);
                                const mappedStatus =
                                  c?.status === "AT_MINIMUM"
                                    ? "MIN"
                                    : c?.status ?? "OFF";
                                return (
                                  <td key={d.date} className="px-0.5 py-1 text-center">
                                    <CoverageCell
                                      required={c?.required ?? 0}
                                      assigned={c?.covered ?? 0}
                                      status={mappedStatus}
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <RosterGrid
                  days={days}
                  pods={org.pods}
                  employees={selectedBrandEmployees}
                  assignments={org.assignments}
                  entries={gridEntries}
                  brandNameById={brandNameById}
                  processCodeById={processCodeById}
                  groupByPod={false}
                  todayDate={`${month}-15`}
                  onCellClick={(emp, entry) => openCellDrawer(emp.id, entry)}
                />
              </div>
            </div>
          )}

          {viewMode === "process" && (
            <div className="space-y-4">
              {org.processes.map((proc) => {
                const rows = coverageByRule.filter(
                  (r) => r.processId === proc.id
                );
                if (rows.length === 0) return null;
                return (
                  <section
                    key={proc.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                        <span className="font-mono mr-1.5 px-1.5 py-0.5 rounded bg-[var(--bg-muted)]">
                          {proc.code}
                        </span>
                        {proc.name}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {rows.length} brands
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="border-collapse w-max min-w-full">
                        <tbody className="divide-y divide-[var(--border-default)]">
                          {rows.map((row) => (
                            <tr key={row.key}>
                              <td className="sticky left-0 z-10 bg-[var(--bg-surface)] min-w-[200px] px-3 py-1 text-[12px] font-medium text-[var(--text-primary)] border-r border-[var(--border-default)]">
                                {row.brandName}
                              </td>
                              {days.map((d) => {
                                const c = row.byDate.get(d.date);
                                const mappedStatus =
                                  c?.status === "AT_MINIMUM"
                                    ? "MIN"
                                    : c?.status ?? "OFF";
                                return (
                                  <td
                                    key={d.date}
                                    className="min-w-[34px] px-0.5 py-0.5 text-center border-r border-[var(--border-default)]"
                                  >
                                    <CoverageCell
                                      required={c?.required ?? 0}
                                      assigned={c?.covered ?? 0}
                                      status={mappedStatus}
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {viewMode === "employee" && selectedEmployee && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
                <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
                  Employees ({filteredEmployees.length})
                </div>
                <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-default)]">
                  {filteredEmployees.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => setSelectedEmployeeId(emp.id)}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between text-[12px] ${
                        emp.id === selectedEmployee.id
                          ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-medium"
                          : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{emp.name}</span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {podNameById.get(emp.podId)?.replace("Pod ", "")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-9 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {selectedEmployee.name}
                    </h2>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {podNameById.get(selectedEmployee.podId)} ·{" "}
                      {selectedEmployee.weeklyOffMode ?? "FIXED"} · Max{" "}
                      {selectedEmployee.maxDailyWorkload ?? org.settings.defaultMaxDailyWorkload} units/day
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[12px] font-mono tabular-nums">
                    <span>
                      Working:{" "}
                      {empSummaries[selectedEmployee.id]?.workingDays ?? 0}
                    </span>
                    <span>
                      Off/Leave:{" "}
                      {(empSummaries[selectedEmployee.id]?.weeklyOffs ?? 0) +
                        (empSummaries[selectedEmployee.id]?.leaves ?? 0) +
                        (empSummaries[selectedEmployee.id]?.compOffs ?? 0)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
                    <div
                      key={w}
                      className="text-center text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium py-1"
                    >
                      {w}
                    </div>
                  ))}
                  {Array.from({ length: days[0]?.weekday ?? 0 }).map((_, idx) => (
                    <div key={`pad-${idx}`} />
                  ))}
                  {days.map((d) => {
                    const ent = selectedEmployeeEntries.find(
                      (e) => e.date === d.date
                    );
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() =>
                          ent && openCellDrawer(selectedEmployee.id, ent)
                        }
                        className="p-2 border border-[var(--border-default)] rounded-[var(--radius-sm)] text-left hover:border-[var(--border-strong)] bg-[var(--bg-surface)]"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {d.dayNumber}
                          </span>
                          {ent && (
                            <CodeBadge
                              code={ent.code}
                              hasConflict={ent.hasConflict}
                              conflictSeverity={ent.conflictSeverity}
                            />
                          )}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          {d.holidayName ??
                            (ent?.allocations.length
                              ? ent.allocations
                                  .map((a) => brandNameById.get(a.brandId))
                                  .join(", ")
                              : "Off")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Cell edit drawer */}
      <Drawer
        open={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        title={drawerEmployee ? drawerEmployee.name : "Roster cell"}
        subtitle={
          selectedCell
            ? `${selectedCell.date} · ${podNameById.get(drawerEmployee?.podId ?? "") ?? ""}`
            : undefined
        }
      >
        {selectedCell && (
          <div className="space-y-4 text-[13px]">
            {drawerCellConflicts.length > 0 && (
              <div className="p-3 bg-[var(--status-gap-bg)] border border-[var(--status-gap-border)] rounded-[var(--radius-sm)] space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--status-gap-fg)]">
                  Active conflicts on this date
                </div>
                {drawerCellConflicts.map((c) => (
                  <div key={c.id} className="text-[12px] text-[var(--text-primary)]">
                    <SeverityChip severity={c.severity} />{" "}
                    <span className="ml-1">{c.explanation}</span>
                  </div>
                ))}
              </div>
            )}

            <div>
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                Status (calls applyChange MANUAL_CELL_EDIT)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["WORKING", "W · Working"],
                    ["WEEKLY_OFF", "WO · Weekly off"],
                    ["PUBLIC_HOLIDAY", "PH · Holiday"],
                    ["PLANNED_LEAVE", "L · Leave"],
                    ["COMP_OFF", "CO · Comp-off"],
                    ["UNAVAILABLE", "UA · Unavailable"],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEditStatus(st)}
                    className={`px-2 py-1.5 text-[11px] font-mono border rounded-[var(--radius-sm)] text-left ${
                      editStatus === st
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold"
                        : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {editStatus === "WORKING" && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1.5">
                  Daily brand-process allocations
                </div>
                <div className="max-h-[220px] overflow-y-auto space-y-1 border border-[var(--border-default)] rounded-[var(--radius-sm)] p-2">
                  {org.rules
                    .filter((r) => r.isActive)
                    .map((r) => {
                      const checked = editAllocations.some(
                        (a) =>
                          a.brandId === r.brandId && a.processId === r.processId
                      );
                      const isAssigned = org.assignments.some(
                        (a) =>
                          a.employeeId === selectedCell.employeeId &&
                          a.brandId === r.brandId &&
                          a.processId === r.processId
                      );
                      return (
                        <label
                          key={r.id}
                          className="flex items-center justify-between gap-2 text-[12px] py-1 px-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditAllocations((prev) => [
                                    ...prev,
                                    {
                                      brandId: r.brandId,
                                      processId: r.processId,
                                      isCover: !isAssigned,
                                    },
                                  ]);
                                } else {
                                  setEditAllocations((prev) =>
                                    prev.filter(
                                      (a) =>
                                        !(
                                          a.brandId === r.brandId &&
                                          a.processId === r.processId
                                        )
                                    )
                                  );
                                }
                              }}
                            />
                            <span>
                              {brandNameById.get(r.brandId)} ·{" "}
                              {processCodeById.get(r.processId)}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            {isAssigned ? "assigned" : "cover"}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCellEdit}
                className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)] font-medium"
              >
                Save &amp; Re-validate
              </button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
