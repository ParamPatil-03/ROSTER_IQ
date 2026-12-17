"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { Drawer } from "@/components/Drawer";
import { SegmentedControl } from "@/components/SegmentedControl";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import {
  getAssignments,
  getBrandProcessRules,
  getBrands,
  getCalendarById,
  getCoverageOverrides,
  getEmployeeById,
  getPodById,
  getPods,
  getProcessById,
  getProcesses,
} from "@/mock/helpers";
import type { Process } from "@/mock/types";

export default function BrandsPage() {
  const { showToast } = useAppContext();
  const [tab, setTab] = useState<"BRANDS" | "PROCESSES">("BRANDS");
  const [search, setSearch] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState("br-01");
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);

  const brands = getBrands();
  const processes = getProcesses();
  const pods = getPods();
  const rules = getBrandProcessRules();
  const overrides = getCoverageOverrides();
  const assignments = getAssignments();

  const filteredBrands = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return brands;
    return brands.filter((b) => b.name.toLowerCase().includes(q));
  }, [brands, search]);

  const selectedBrand =
    brands.find((b) => b.id === selectedBrandId) ?? brands[0];
  const selectedRules = rules.filter((r) => r.brandId === selectedBrand.id);
  const selectedAssignments = assignments.filter(
    (a) => a.brandId === selectedBrand.id
  );

  const processColumns: ColumnDef<Process>[] = [
    {
      key: "code",
      header: "Code",
      sortValue: (p) => p.code,
      render: (p) => (
        <span className="font-mono text-[12px] font-semibold px-1.5 py-0.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]">
          {p.code}
        </span>
      ),
    },
    {
      key: "name",
      header: "Process Name",
      sortValue: (p) => p.name,
      render: (p) => (
        <span className="font-medium text-[var(--text-primary)]">{p.name}</span>
      ),
    },
    {
      key: "desc",
      header: "Operational Scope",
      render: (p) => (
        <span className="text-[12px] text-[var(--text-secondary)]">
          {p.description}
        </span>
      ),
    },
    {
      key: "brandCount",
      header: "Active Brand Rules",
      align: "right",
      render: (p) => (
        <span className="font-mono text-[12px] tabular-nums">
          {rules.filter((r) => r.processId === p.id).length}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "BRANDS", label: "Brands", count: brands.length },
            { value: "PROCESSES", label: "Master Processes", count: processes.length },
          ]}
        />

        <button
          type="button"
          onClick={() => setAddDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tab === "BRANDS" ? "Add brand" : "Add process"}</span>
        </button>
      </div>

      {tab === "BRANDS" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Left: Brand list */}
          <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="p-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter brands..."
                  className="w-full h-7 pl-7 pr-2.5 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                />
              </div>
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {filteredBrands.map((b) => {
                const active = b.id === selectedBrand.id;
                const empCount = new Set(
                  assignments
                    .filter((a) => a.brandId === b.id && a.isPrimary)
                    .map((a) => a.employeeId)
                ).size;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBrandId(b.id)}
                    className={`w-full px-3 py-2 text-left transition-colors ${
                      active
                        ? "bg-[var(--accent-subtle)]"
                        : "hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13px] font-medium truncate ${
                          active
                            ? "text-[var(--accent)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {b.name}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 border border-[var(--border-default)] rounded-[3px] bg-[var(--bg-surface)] text-[var(--text-secondary)] shrink-0">
                        {b.ownerModel === "SINGLE_OWNER"
                          ? "single-owner"
                          : "multi-owner"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                      <span>{getPodById(b.podId)?.name}</span>
                      <span className="font-mono tabular-nums">
                        {empCount} primary
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Brand detail */}
          <div className="lg:col-span-8 space-y-3">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {selectedBrand.name}
                </h2>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {getPodById(selectedBrand.podId)?.name} ·{" "}
                  {selectedBrand.ownerModel === "SINGLE_OWNER"
                    ? "Single-owner model"
                    : "Multi-owner model"}
                </div>
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                ID: {selectedBrand.id}
              </span>
            </div>

            {/* Process rules table */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
              <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[12px] font-semibold text-[var(--text-primary)]">
                Configured Process Demand Rules
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="h-8 border-b border-[var(--border-default)] text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="px-3">Process</th>
                    <th className="px-3">Operating Calendar</th>
                    <th className="px-3 text-right">Min HC</th>
                    <th className="px-3 text-right">Overrides</th>
                    <th className="px-3">Assigned Employees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {selectedRules.map((rule) => {
                    const proc = getProcessById(rule.processId);
                    const cal = getCalendarById(rule.calendarId);
                    const ovrCount = overrides.filter(
                      (o) => o.brandProcessRuleId === rule.id
                    ).length;
                    const assignedEmps = selectedAssignments.filter(
                      (a) => a.processId === rule.processId
                    );
                    return (
                      <tr key={rule.id} className="h-9 text-[12px]">
                        <td className="px-3 py-1.5 font-mono font-semibold">
                          {proc?.code}
                        </td>
                        <td className="px-3 py-1.5 text-[var(--text-secondary)]">
                          {cal?.name}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                          {rule.minHeadcount}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                          {ovrCount}
                        </td>
                        <td className="px-3 py-1.5">
                          <div className="flex flex-wrap gap-1">
                            {assignedEmps.map((a) => (
                              <span
                                key={a.id}
                                className="px-1.5 py-0.5 text-[11px] bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]"
                              >
                                {getEmployeeById(a.employeeId)?.name}
                                {!a.isPrimary && " (backup)"}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Assignment editor skeleton */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold text-[var(--text-primary)]">
                  Employee Allocation Editor (Skeleton)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      "Allocation editor (mock)",
                      "Employee <-> Brand <-> Process CRUD will connect in Milestone 3.",
                      "neutral"
                    )
                  }
                  className="px-2.5 h-7 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] hover:bg-[var(--bg-subtle)]"
                >
                  + Link employee to process
                </button>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Allocate primary owners and backup specialists per process without altering client operating calendars.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <DataTable
          data={processes}
          columns={processColumns}
          rowKey={(p) => p.id}
        />
      )}

      <Drawer
        open={addDrawerOpen}
        onClose={() => setAddDrawerOpen(false)}
        title={tab === "BRANDS" ? "Add Brand" : "Add Process"}
        subtitle="Dynamic schema record (no code changes needed)"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast(
              tab === "BRANDS" ? "Brand added (mock)" : "Process added (mock)",
              "Data persistence will be connected in the DB milestone.",
              "success"
            );
            setAddDrawerOpen(false);
          }}
          className="space-y-3"
        >
          <label className="block space-y-1">
            <span className="text-[12px] font-medium">
              {tab === "BRANDS" ? "Brand name" : "Process name"}
            </span>
            <input
              type="text"
              required
              placeholder={
                tab === "BRANDS" ? "e.g. Aravalli Herbals" : "e.g. Returns Desk"
              }
              className="w-full h-8 px-2.5 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            />
          </label>
          {tab === "BRANDS" ? (
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Primary Pod</span>
              <select className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Short code</span>
              <input
                type="text"
                required
                placeholder="e.g. RMA"
                className="w-full h-8 px-2.5 text-[13px] font-mono uppercase bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              />
            </label>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddDrawerOpen(false)}
              className="px-3 h-7 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)]"
            >
              Save
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
