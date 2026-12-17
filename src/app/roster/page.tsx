"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { CodeBadge, CoverageCell } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { EmptyState, Legend } from "@/components/EmptyState";
import { FilterBar } from "@/components/FilterBar";
import { RosterGrid } from "@/components/RosterGrid";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  formatMonthLabel,
  getAssignments,
  getBrandProcessCoverageMatrix,
  getBrandProcessRules,
  getBrands,
  getCalendarById,
  getEmployees,
  getMonthDays,
  getPods,
  getProcesses,
  getRosterEntriesForMonth,
  hasRosterForMonth,
} from "@/mock/helpers";
import type { Employee, RosterCellCode, RosterEntry } from "@/mock/types";

type RosterViewMode = "COMPANY" | "POD" | "BRAND" | "PROCESS" | "EMPLOYEE";

export default function RosterPage() {
  const { month, showToast } = useAppContext();
  const [viewMode, setViewMode] = useState<RosterViewMode>("COMPANY");
  const [podFilter, setPodFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [processFilter, setProcessFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [showCoveragePanel, setShowCoveragePanel] = useState(true);

  const [selectedBrandId, setSelectedBrandId] = useState("br-01");
  const [selectedProcessId, setSelectedProcessId] = useState("proc-cs");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("emp-02");

  // Local state override for mock cell status changes
  const [localEntryEdits, setLocalEntryEdits] = useState<
    Record<string, RosterCellCode>
  >({});
  const [drawerCell, setDrawerCell] = useState<{
    employee: Employee;
    entry: RosterEntry;
  } | null>(null);

  const hasRoster = hasRosterForMonth(month);
  const days = useMemo(() => getMonthDays(month), [month]);
  const pods = getPods();
  const employees = getEmployees();
  const brands = getBrands();
  const processes = getProcesses();
  const assignments = getAssignments();
  const rules = getBrandProcessRules();

  const baseEntries = useMemo(() => getRosterEntriesForMonth(month), [month]);
  const entries = useMemo(() => {
    return baseEntries.map((ent) => {
      const override = localEntryEdits[ent.id];
      if (!override) return ent;
      return {
        ...ent,
        code: override,
        isManualOverride: true,
      };
    });
  }, [baseEntries, localEntryEdits]);

  const brandNameById = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  );
  const processCodeById = useMemo(
    () => new Map(processes.map((p) => [p.id, p.code])),
    [processes]
  );
  const podNameById = useMemo(
    () => new Map(pods.map((p) => [p.id, p.name])),
    [pods]
  );

  const coverageMatrix = useMemo(
    () => getBrandProcessCoverageMatrix(month, entries),
    [month, entries]
  );

  const conflictEmpIds = useMemo(() => {
    const s = new Set<string>();
    for (const e of entries) {
      if (e.hasConflict) s.add(e.employeeId);
    }
    return s;
  }, [entries]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (podFilter !== "ALL" && emp.podId !== podFilter) return false;
      if (onlyProblems && !conflictEmpIds.has(emp.id)) return false;

      const empAsg = assignments.filter((a) => a.employeeId === emp.id);
      if (brandFilter !== "ALL" && !empAsg.some((a) => a.brandId === brandFilter)) {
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
    employees,
    podFilter,
    brandFilter,
    processFilter,
    search,
    onlyProblems,
    conflictEmpIds,
    assignments,
    brandNameById,
  ]);

  const visiblePods = useMemo(() => {
    if (podFilter === "ALL") return pods;
    return pods.filter((p) => p.id === podFilter);
  }, [pods, podFilter]);

  // Filtered coverage rows for the coverage matrix footer/panel
  const filteredCoverageRows = useMemo(() => {
    return rules
      .filter((r) => {
        if (brandFilter !== "ALL" && r.brandId !== brandFilter) return false;
        if (processFilter !== "ALL" && r.processId !== processFilter) return false;
        if (podFilter !== "ALL") {
          const b = brands.find((x) => x.id === r.brandId);
          if (b?.podId !== podFilter) return false;
        }
        return true;
      })
      .map((rule) => {
        const cells = coverageMatrix.filter(
          (c) => c.brandId === rule.brandId && c.processId === rule.processId
        );
        const hasGap = cells.some((c) => c.status === "GAP");
        return { rule, cells, hasGap };
      })
      .filter((row) => (!onlyProblems ? true : row.hasGap));
  }, [
    rules,
    brandFilter,
    processFilter,
    podFilter,
    brands,
    coverageMatrix,
    onlyProblems,
  ]);

  if (!hasRoster || entries.length === 0) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SegmentedControl
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "COMPANY", label: "Company" },
              { value: "POD", label: "Pod" },
              { value: "BRAND", label: "Brand" },
              { value: "PROCESS", label: "Process" },
              { value: "EMPLOYEE", label: "Employee" },
            ]}
          />
        </div>
        <EmptyState
          message={`No roster exists for ${formatMonthLabel(month)} yet.`}
          actionLabel="Generate roster"
          onAction={() =>
            showToast(
              "Generate roster (mock)",
              `Will generate ${formatMonthLabel(month)} once the scheduling engine is implemented.`,
              "neutral"
            )
          }
        />
      </div>
    );
  }

  const selectedBrand = brands.find((b) => b.id === selectedBrandId) ?? brands[0];
  const selectedBrandRules = rules.filter((r) => r.brandId === selectedBrand.id);
  const selectedBrandEmployeeIds = new Set(
    assignments.filter((a) => a.brandId === selectedBrand.id).map((a) => a.employeeId)
  );
  const selectedBrandEmployees = employees.filter((e) =>
    selectedBrandEmployeeIds.has(e.id)
  );

  const selectedProcessRules = rules.filter(
    (r) => r.processId === selectedProcessId
  );

  const selectedEmp =
    employees.find((e) => e.id === selectedEmployeeId) ?? employees[0];
  const selectedEmpEntries = entries.filter((e) => e.employeeId === selectedEmp.id);
  const selectedEmpAssignments = assignments.filter(
    (a) => a.employeeId === selectedEmp.id
  );

  return (
    <div className="space-y-3">
      {/* Top control strip: View mode + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          ariaLabel="Roster view mode"
          value={viewMode}
          onChange={(v) => {
            setViewMode(v);
            if (v === "POD" && podFilter === "ALL") {
              setPodFilter(pods[0].id);
            }
            if (v === "COMPANY") {
              setPodFilter("ALL");
            }
          }}
          options={[
            { value: "COMPANY", label: "Company" },
            { value: "POD", label: "Pod" },
            { value: "BRAND", label: "Brand" },
            { value: "PROCESS", label: "Process" },
            { value: "EMPLOYEE", label: "Employee" },
          ]}
        />

        <div className="flex items-center gap-3">
          {(viewMode === "COMPANY" || viewMode === "POD") && (
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showCoveragePanel}
                onChange={(e) => setShowCoveragePanel(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Show coverage matrix</span>
            </label>
          )}
          <Legend />
        </div>
      </div>

      {/* Filter bar */}
      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or brand..."
        selects={[
          {
            id: "pod",
            label: "Pod",
            value: podFilter,
            onChange: setPodFilter,
            options: [
              { value: "ALL", label: "All pods" },
              ...pods.map((p) => ({ value: p.id, label: p.name })),
            ],
          },
          {
            id: "brand",
            label: "Brand",
            value: brandFilter,
            onChange: setBrandFilter,
            options: [
              { value: "ALL", label: "All brands" },
              ...brands.map((b) => ({ value: b.id, label: b.name })),
            ],
          },
          {
            id: "process",
            label: "Process",
            value: processFilter,
            onChange: setProcessFilter,
            options: [
              { value: "ALL", label: "All" },
              ...processes.map((p) => ({ value: p.id, label: p.code })),
            ],
          },
        ]}
        toggle={{
          label: "Show only problems",
          checked: onlyProblems,
          onChange: setOnlyProblems,
        }}
      />

      {/* COMPANY or POD VIEW */}
      {(viewMode === "COMPANY" || viewMode === "POD") && (
        <div className="space-y-3">
          <RosterGrid
            days={days}
            pods={visiblePods}
            employees={filteredEmployees}
            assignments={assignments}
            entries={entries}
            brandNameById={brandNameById}
            processCodeById={processCodeById}
            groupByPod={true}
            onCellClick={(employee, entry) =>
              setDrawerCell({ employee, entry })
            }
          />

          {showCoveragePanel && (
            <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
              <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between">
                <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                  Coverage Matrix (Assigned / Required per Brand + Process)
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  {filteredCoverageRows.length} brand-process rules
                </span>
              </div>
              <div className="overflow-auto max-h-[260px]">
                <table className="border-collapse w-max min-w-full">
                  <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
                    <tr className="h-8">
                      <th className="sticky left-0 z-20 bg-[var(--bg-subtle)] border-r border-[var(--border-default)] px-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] min-w-[230px]">
                        Brand · Process
                      </th>
                      {days.map((d) => (
                        <th
                          key={d.date}
                          className="px-0.5 text-center font-mono text-[10px] text-[var(--text-secondary)] border-r border-[var(--border-subtle)] min-w-[40px]"
                        >
                          {String(d.dayNumber).padStart(2, "0")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredCoverageRows.map(({ rule, cells }) => (
                      <tr key={rule.id} className="h-8 hover:bg-[var(--bg-app)]">
                        <td className="sticky left-0 z-10 bg-[var(--bg-surface)] border-r border-[var(--border-default)] px-2.5 text-[12px] whitespace-nowrap">
                          <span className="font-medium text-[var(--text-primary)]">
                            {brandNameById.get(rule.brandId)}
                          </span>{" "}
                          <span className="font-mono text-[11px] px-1 py-0 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]">
                            {processCodeById.get(rule.processId)}
                          </span>
                        </td>
                        {cells.map((cell) => (
                          <td
                            key={cell.date}
                            className="px-0.5 py-0.5 text-center border-r border-[var(--border-subtle)]"
                          >
                            <CoverageCell
                              assigned={cell.assigned}
                              required={cell.required}
                              status={cell.status}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* BRAND VIEW */}
      {viewMode === "BRAND" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Brands ({brands.length})
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {brands.map((b) => {
                const active = b.id === selectedBrand.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBrandId(b.id)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-[12px] transition-colors ${
                      active
                        ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-medium"
                        : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 border border-[var(--border-default)] rounded-[3px] bg-[var(--bg-surface)] text-[var(--text-secondary)] shrink-0">
                      {b.ownerModel === "SINGLE_OWNER" ? "1-owner" : "multi"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-9 space-y-3 min-w-0">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {selectedBrand.name}
                </h2>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {podNameById.get(selectedBrand.podId)} ·{" "}
                  {selectedBrand.ownerModel === "SINGLE_OWNER"
                    ? "Dedicated single-owner brand"
                    : "Multi-employee brand"}
                </div>
              </div>
              <div className="text-[12px] font-mono text-[var(--text-secondary)]">
                {selectedBrandRules.length} process rule(s) ·{" "}
                {selectedBrandEmployees.length} assigned employee(s)
              </div>
            </div>

            {/* Brand processes x days coverage matrix */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-auto">
              <table className="border-collapse w-max min-w-full">
                <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
                  <tr className="h-8">
                    <th className="sticky left-0 z-10 bg-[var(--bg-subtle)] border-r border-[var(--border-default)] px-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] min-w-[200px]">
                      Process / Calendar
                    </th>
                    {days.map((d) => (
                      <th
                        key={d.date}
                        className="px-0.5 text-center font-mono text-[10px] text-[var(--text-secondary)] border-r border-[var(--border-subtle)] min-w-[40px]"
                      >
                        {String(d.dayNumber).padStart(2, "0")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {selectedBrandRules.map((rule) => {
                    const cells = coverageMatrix.filter(
                      (c) =>
                        c.brandId === rule.brandId &&
                        c.processId === rule.processId
                    );
                    const cal = getCalendarById(rule.calendarId);
                    return (
                      <tr key={rule.id} className="h-9">
                        <td className="sticky left-0 bg-[var(--bg-surface)] border-r border-[var(--border-default)] px-2.5 py-1">
                          <div className="font-mono text-[12px] font-semibold text-[var(--text-primary)]">
                            {processCodeById.get(rule.processId)} (min{" "}
                            {rule.minHeadcount})
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate max-w-[180px]">
                            {cal?.name}
                          </div>
                        </td>
                        {cells.map((cell) => (
                          <td
                            key={cell.date}
                            className="px-0.5 text-center border-r border-[var(--border-subtle)]"
                          >
                            <CoverageCell
                              assigned={cell.assigned}
                              required={cell.required}
                              status={cell.status}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <RosterGrid
              days={days}
              pods={pods}
              employees={selectedBrandEmployees}
              assignments={assignments}
              entries={entries}
              brandNameById={brandNameById}
              processCodeById={processCodeById}
              groupByPod={false}
              onCellClick={(employee, entry) =>
                setDrawerCell({ employee, entry })
              }
            />
          </div>
        </div>
      )}

      {/* PROCESS VIEW */}
      {viewMode === "PROCESS" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[var(--text-secondary)] font-medium">
              Select process:
            </span>
            <SegmentedControl
              value={selectedProcessId}
              onChange={setSelectedProcessId}
              options={processes.map((p) => ({
                value: p.id,
                label: p.code,
              }))}
            />
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-auto max-h-[540px]">
            <table className="border-collapse w-max min-w-full">
              <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
                <tr className="h-9">
                  <th className="sticky left-0 z-20 bg-[var(--bg-subtle)] border-r border-[var(--border-default)] px-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] min-w-[220px]">
                    Brand ({processCodeById.get(selectedProcessId)})
                  </th>
                  {days.map((d) => (
                    <th
                      key={d.date}
                      className="px-0.5 text-center font-mono text-[10px] text-[var(--text-secondary)] border-r border-[var(--border-subtle)] min-w-[40px]"
                    >
                      <div>{String(d.dayNumber).padStart(2, "0")}</div>
                      <div className="text-[9px] text-[var(--text-muted)]">
                        {d.weekdayLetter}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {selectedProcessRules.map((rule) => {
                  const cells = coverageMatrix.filter(
                    (c) =>
                      c.brandId === rule.brandId &&
                      c.processId === rule.processId
                  );
                  return (
                    <tr key={rule.id} className="h-8 hover:bg-[var(--bg-app)]">
                      <td className="sticky left-0 bg-[var(--bg-surface)] border-r border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {brandNameById.get(rule.brandId)}
                      </td>
                      {cells.map((cell) => (
                        <td
                          key={cell.date}
                          className="px-0.5 text-center border-r border-[var(--border-subtle)]"
                        >
                          <CoverageCell
                            assigned={cell.assigned}
                            required={cell.required}
                            status={cell.status}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEE VIEW */}
      {viewMode === "EMPLOYEE" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Employees ({employees.length})
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {employees.map((emp) => {
                const active = emp.id === selectedEmp.id;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setSelectedEmployeeId(emp.id)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-[12px] transition-colors ${
                      active
                        ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-medium"
                        : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="truncate">{emp.name}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {podNameById.get(emp.podId)?.replace("Pod ", "")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-9 space-y-3">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {selectedEmp.name}
                </h2>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {podNameById.get(selectedEmp.podId)} · Max daily workload:{" "}
                  <span className="font-mono">{selectedEmp.maxDailyWorkload}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedEmpAssignments.map((a) => (
                  <span
                    key={a.id}
                    className="px-2 py-0.5 text-[11px] border border-[var(--border-default)] bg-[var(--bg-subtle)] rounded-[var(--radius-sm)]"
                  >
                    {brandNameById.get(a.brandId)} ·{" "}
                    <span className="font-mono font-semibold">
                      {processCodeById.get(a.processId)}
                    </span>
                    {!a.isPrimary && " (backup)"}
                  </span>
                ))}
              </div>
            </div>

            {/* Individual month calendar grid */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3">
              <div className="text-[12px] font-semibold text-[var(--text-primary)] mb-2">
                {formatMonthLabel(month)} Individual Schedule
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
                  <div
                    key={wd}
                    className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pb-1"
                  >
                    {wd}
                  </div>
                ))}
                {/* Empty offset cells before June 1 (Monday = index 1) */}
                {Array.from({ length: days[0]?.weekday ?? 0 }).map((_, idx) => (
                  <div key={`pad-${idx}`} className="h-16" />
                ))}
                {days.map((d) => {
                  const ent = selectedEmpEntries.find((e) => e.date === d.date);
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() =>
                        ent && setDrawerCell({ employee: selectedEmp, entry: ent })
                      }
                      className="h-16 p-1.5 border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-app)] hover:border-[var(--accent)] flex flex-col justify-between text-left"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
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
                      <span className="text-[10px] text-[var(--text-muted)] truncate w-full">
                        {d.holidayName ??
                          (ent?.allocations.length
                            ? `${ent.allocations.length} assignment(s)`
                            : ent?.note ?? "")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cell detail & mock status override Drawer */}
      <Drawer
        open={Boolean(drawerCell)}
        onClose={() => setDrawerCell(null)}
        title={drawerCell ? drawerCell.employee.name : ""}
        subtitle={
          drawerCell
            ? `${drawerCell.entry.date} · ${podNameById.get(drawerCell.employee.podId) ?? ""}`
            : undefined
        }
      >
        {drawerCell && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[var(--text-secondary)]">
                Current status
              </span>
              <CodeBadge
                code={
                  localEntryEdits[drawerCell.entry.id] ?? drawerCell.entry.code
                }
                hasConflict={drawerCell.entry.hasConflict}
                conflictSeverity={drawerCell.entry.conflictSeverity}
              />
            </div>

            {drawerCell.entry.note && (
              <div className="p-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[12px] text-[var(--text-secondary)]">
                {drawerCell.entry.note}
              </div>
            )}

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
                Assigned Brand + Process on this date
              </div>
              {drawerCell.entry.allocations.length === 0 ? (
                <div className="text-[12px] text-[var(--text-muted)]">
                  No active brand allocations (off / leave / holiday).
                </div>
              ) : (
                <div className="space-y-1.5">
                  {drawerCell.entry.allocations.map((a, idx) => (
                    <div
                      key={`${a.brandId}-${a.processId}-${idx}`}
                      className="px-2.5 py-1.5 border border-[var(--border-default)] rounded-[var(--radius-sm)] flex items-center justify-between text-[12px]"
                    >
                      <span className="font-medium text-[var(--text-primary)]">
                        {brandNameById.get(a.brandId)}
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]">
                        {processCodeById.get(a.processId)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
                Change status (mock local edit)
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(["W", "WO", "PH", "L", "CO"] as RosterCellCode[]).map(
                  (code) => {
                    const active =
                      (localEntryEdits[drawerCell.entry.id] ??
                        drawerCell.entry.code) === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setLocalEntryEdits((prev) => ({
                            ...prev,
                            [drawerCell.entry.id]: code,
                          }));
                          showToast(
                            `Updated ${drawerCell.employee.name} (${drawerCell.entry.date}) -> ${code}`,
                            "Live engine re-validation will run here in Milestone 2.",
                            "neutral"
                          );
                        }}
                        className={`h-8 font-mono text-[12px] font-medium border rounded-[var(--radius-sm)] transition-colors ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                            : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        {code}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
