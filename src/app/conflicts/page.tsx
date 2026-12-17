"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { ConflictStatusChip, SeverityChip } from "@/components/Badges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { Drawer } from "@/components/Drawer";
import { EmptyState } from "@/components/EmptyState";
import { FilterBar } from "@/components/FilterBar";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  formatMonthLabel,
  getBrandById,
  getBrands,
  getConflictsForMonth,
  getEmployeeById,
  getPods,
  getProcessById,
  hasRosterForMonth,
} from "@/mock/helpers";
import type { RosterConflict } from "@/mock/types";

type GroupByMode = "NONE" | "DATE" | "BRAND" | "EMPLOYEE";

export default function ConflictsPage() {
  const { month, showToast } = useAppContext();
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [podFilter, setPodFilter] = useState("ALL");
  const [ruleFilter, setRuleFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState<GroupByMode>("NONE");
  const [selected, setSelected] = useState<RosterConflict | null>(null);

  const hasRoster = hasRosterForMonth(month);
  const allConflicts = getConflictsForMonth(month);
  const brands = getBrands();
  const pods = getPods();

  const distinctRules = useMemo(
    () => Array.from(new Set(allConflicts.map((c) => c.ruleCode))),
    [allConflicts]
  );

  const filtered = useMemo(() => {
    return allConflicts.filter((c) => {
      if (severityFilter !== "ALL" && c.severity !== severityFilter) return false;
      if (brandFilter !== "ALL" && c.brandId !== brandFilter) return false;
      if (ruleFilter !== "ALL" && c.ruleCode !== ruleFilter) return false;
      if (podFilter !== "ALL") {
        const brand = getBrandById(c.brandId);
        if (brand?.podId !== podFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const brandName = getBrandById(c.brandId)?.name.toLowerCase() ?? "";
        const empNames = c.affectedEmployeeIds
          .map((id) => getEmployeeById(id)?.name.toLowerCase() ?? "")
          .join(" ");
        if (
          !c.shortExplanation.toLowerCase().includes(q) &&
          !brandName.includes(q) &&
          !empNames.includes(q) &&
          !c.ruleCode.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allConflicts, severityFilter, brandFilter, podFilter, ruleFilter, search]);

  const grouped = useMemo(() => {
    if (groupBy === "NONE") return [{ key: "ALL", label: "", items: filtered }];
    const map = new Map<string, RosterConflict[]>();
    for (const c of filtered) {
      let groupKey = c.date;
      if (groupBy === "BRAND") {
        groupKey = getBrandById(c.brandId)?.name ?? c.brandId;
      } else if (groupBy === "EMPLOYEE") {
        groupKey =
          c.affectedEmployeeIds
            .map((id) => getEmployeeById(id)?.name ?? id)
            .join(", ") || "Unassigned";
      }
      const list = map.get(groupKey);
      if (list) list.push(c);
      else map.set(groupKey, [c]);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      label: key,
      items,
    }));
  }, [filtered, groupBy]);

  const columns: ColumnDef<RosterConflict>[] = [
    {
      key: "severity",
      header: "Severity",
      sortValue: (c) => c.severity,
      render: (c) => <SeverityChip severity={c.severity} />,
    },
    {
      key: "rule",
      header: "Rule",
      sortValue: (c) => c.ruleCode,
      render: (c) => (
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          {c.ruleCode}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      sortValue: (c) => c.date,
      render: (c) => (
        <span className="font-mono text-[12px] tabular-nums whitespace-nowrap">
          {c.date}
        </span>
      ),
    },
    {
      key: "brand",
      header: "Brand",
      sortValue: (c) => getBrandById(c.brandId)?.name ?? "",
      render: (c) => (
        <span className="font-medium text-[var(--text-primary)] whitespace-nowrap">
          {getBrandById(c.brandId)?.name}
        </span>
      ),
    },
    {
      key: "process",
      header: "Process",
      sortValue: (c) => getProcessById(c.processId)?.code ?? "",
      render: (c) => (
        <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
          {getProcessById(c.processId)?.code}
        </span>
      ),
    },
    {
      key: "employees",
      header: "Affected",
      render: (c) => (
        <span className="text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
          {c.affectedEmployeeIds
            .map((id) => getEmployeeById(id)?.name ?? id)
            .join(", ")}
        </span>
      ),
    },
    {
      key: "explanation",
      header: "Explanation",
      render: (c) => (
        <span className="text-[12px] text-[var(--text-secondary)] max-w-md block truncate">
          {c.shortExplanation}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (c) => c.status,
      render: (c) => <ConflictStatusChip status={c.status} />,
    },
  ];

  if (!hasRoster) {
    return (
      <EmptyState
        message={`No roster generated for ${formatMonthLabel(month)}, so no conflicts have been evaluated.`}
        actionLabel="Generate roster"
        onAction={() =>
          showToast(
            "Generate roster (mock)",
            `Queued generation for ${formatMonthLabel(month)}.`,
            "neutral"
          )
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] text-[var(--text-secondary)]">
          Showing{" "}
          <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
            {filtered.length}
          </span>{" "}
          conflicts for {formatMonthLabel(month)}. Click any row to inspect ripple impact and backup options.
        </div>
        <SegmentedControl
          ariaLabel="Group conflicts by"
          value={groupBy}
          onChange={setGroupBy}
          options={[
            { value: "NONE", label: "Flat list" },
            { value: "DATE", label: "By date" },
            { value: "BRAND", label: "By brand" },
            { value: "EMPLOYEE", label: "By employee" },
          ]}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee, brand, rule..."
        selects={[
          {
            id: "severity",
            label: "Severity",
            value: severityFilter,
            onChange: setSeverityFilter,
            options: [
              { value: "ALL", label: "All" },
              { value: "HARD", label: "Hard only" },
              { value: "SOFT", label: "Soft only" },
            ],
          },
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
            id: "rule",
            label: "Rule",
            value: ruleFilter,
            onChange: setRuleFilter,
            options: [
              { value: "ALL", label: "All rules" },
              ...distinctRules.map((r) => ({ value: r, label: r })),
            ],
          },
        ]}
      />

      {groupBy === "NONE" ? (
        <DataTable
          data={filtered}
          columns={columns}
          rowKey={(c) => c.id}
          onRowClick={setSelected}
        />
      ) : (
        <div className="space-y-4">
          {grouped.map((g) => (
            <div key={g.key} className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] font-mono">
                  {g.label}
                </h2>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  {g.items.length} conflict(s)
                </span>
              </div>
              <DataTable
                data={g.items}
                columns={columns}
                rowKey={(c) => c.id}
                onRowClick={setSelected}
              />
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          selected
            ? `${getBrandById(selected.brandId)?.name ?? ""} · ${
                getProcessById(selected.processId)?.code ?? ""
              }`
            : ""
        }
        subtitle={
          selected ? `${selected.date} · ${selected.ruleCode}` : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SeverityChip severity={selected.severity} />
                <ConflictStatusChip status={selected.status} />
              </div>
              <span className="font-mono text-[12px] text-[var(--text-secondary)]">
                {selected.date}
              </span>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1">
                Explanation
              </div>
              <p className="text-[13px] text-[var(--text-primary)] leading-relaxed">
                {selected.fullExplanation}
              </p>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-1.5">
                Multi-brand / process ripple impact
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selected.rippleBrands.map((rb) => (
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
                Suggested resolutions
              </div>
              {selected.suggestedResolutions.length === 0 ? (
                <div className="p-3 border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] text-[12px] text-[var(--text-secondary)]">
                  Soft advisory only — no backup swap needed unless you choose to override.
                </div>
              ) : (
                <div className="space-y-2">
                  {selected.suggestedResolutions.map((cand) => (
                    <div
                      key={cand.employeeId}
                      className="p-3 border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-surface)] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {cand.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                          {cand.podName} · Load {cand.currentLoad}/{cand.maxLoad}
                        </div>
                        <div className="text-[12px] text-[var(--text-secondary)] mt-1">
                          {cand.fitReason}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          showToast(
                            `Mock resolution applied: ${cand.name}`,
                            `Assigned backup for ${selected.date} (engine stub).`,
                            "success"
                          );
                          setSelected(null);
                        }}
                        className="px-2.5 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
