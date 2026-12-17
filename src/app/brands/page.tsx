"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { Drawer } from "@/components/Drawer";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useRosterStore } from "@/store/rosterStore";

export default function BrandsPage() {
  const { requestConfirm, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const upsertBrand = useRosterStore((s) => s.upsertBrand);
  const deleteBrand = useRosterStore((s) => s.deleteBrand);
  const upsertProcess = useRosterStore((s) => s.upsertProcess);
  const upsertRule = useRosterStore((s) => s.upsertRule);
  const deleteRule = useRosterStore((s) => s.deleteRule);
  const applyRosterChange = useRosterStore((s) => s.applyRosterChange);

  const [tab, setTab] = useState<"brands" | "processes">("brands");
  const [search, setSearch] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState(
    org.brands[0]?.id ?? "br-01"
  );

  // Add brand drawer
  const [brandDrawerOpen, setBrandDrawerOpen] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [brandPodId, setBrandPodId] = useState(org.pods[0]?.id ?? "pod-alpha");
  const [brandModel, setBrandModel] = useState<"SINGLE_OWNER" | "MULTI_OWNER">(
    "SINGLE_OWNER"
  );
  const [brandError, setBrandError] = useState("");

  // Add process rule form
  const [newRuleProcId, setNewRuleProcId] = useState(
    org.processes[0]?.id ?? "proc-cs"
  );
  const [newRuleCalId, setNewRuleCalId] = useState(
    org.calendars[0]?.id ?? "cal-mon-sat-ex-ph"
  );
  const [newRuleMin, setNewRuleMin] = useState(1);

  // Add assignment form
  const [asgEmpId, setAsgEmpId] = useState(org.employees[0]?.id ?? "emp-01");
  const [asgProcId, setAsgProcId] = useState(org.processes[0]?.id ?? "proc-cs");
  const [asgPrimary, setAsgPrimary] = useState(true);

  // Add master process drawer
  const [procDrawerOpen, setProcDrawerOpen] = useState(false);
  const [procCode, setProcCode] = useState("");
  const [procName, setProcName] = useState("");
  const [procDesc, setProcDesc] = useState("");
  const [procError, setProcError] = useState("");

  const podMap = useMemo(
    () => new Map(org.pods.map((p) => [p.id, p])),
    [org.pods]
  );
  const procMap = useMemo(
    () => new Map(org.processes.map((p) => [p.id, p])),
    [org.processes]
  );
  const empMap = useMemo(
    () => new Map(org.employees.map((e) => [e.id, e])),
    [org.employees]
  );

  const filteredBrands = useMemo(() => {
    if (!search.trim()) return org.brands;
    const q = search.toLowerCase();
    return org.brands.filter((b) => b.name.toLowerCase().includes(q));
  }, [org.brands, search]);

  const selectedBrand =
    org.brands.find((b) => b.id === selectedBrandId) ?? org.brands[0];
  const brandRules = org.rules.filter(
    (r) => selectedBrand && r.brandId === selectedBrand.id
  );
  const brandAssignments = org.assignments.filter(
    (a) => selectedBrand && a.brandId === selectedBrand.id
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "brands", label: `Brands (${org.brands.length})` },
            { value: "processes", label: `Processes (${org.processes.length})` },
          ]}
        />
        {tab === "brands" ? (
          <button
            type="button"
            onClick={() => {
              setBrandName("");
              setBrandError("");
              setBrandDrawerOpen(true);
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
          >
            Add brand
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setProcCode("");
              setProcName("");
              setProcDesc("");
              setProcError("");
              setProcDrawerOpen(true);
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
          >
            Add process
          </button>
        )}
      </div>

      {tab === "brands" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Brand list */}
          <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
            <div className="p-2.5 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brands..."
                className="w-full h-8 px-2.5 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              />
            </div>
            <div className="max-h-[600px] overflow-y-auto divide-y divide-[var(--border-default)]">
              {filteredBrands.map((b) => {
                const empCount = new Set(
                  org.assignments
                    .filter((a) => a.brandId === b.id)
                    .map((a) => a.employeeId)
                ).size;
                const active = selectedBrand?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBrandId(b.id)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 ${
                      active
                        ? "bg-[var(--accent-subtle)]"
                        : "hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-[13px] font-medium truncate ${
                          active ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
                        }`}
                      >
                        {b.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {podMap.get(b.podId)?.name} · {empCount} assigned
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--text-secondary)] shrink-0">
                      {b.ownerModel === "SINGLE_OWNER" ? "single-owner" : "multi-owner"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected brand detail */}
          {selectedBrand && (
            <div className="lg:col-span-8 space-y-4">
              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {selectedBrand.name}
                    </h2>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {podMap.get(selectedBrand.podId)?.name} ·{" "}
                      {selectedBrand.ownerModel === "SINGLE_OWNER"
                        ? "Single-owner brand"
                        : "Multi-employee brand"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      requestConfirm({
                        title: `Delete ${selectedBrand.name}?`,
                        message: `${brandRules.length} rule(s) and ${brandAssignments.length} assignment(s) will be removed.`,
                        confirmLabel: "Delete brand",
                        destructive: true,
                        onConfirm: () => {
                          deleteBrand(selectedBrand.id);
                          showToast("Brand deleted", selectedBrand.name, "warning");
                        },
                      });
                    }}
                    className="px-2.5 py-1 text-[12px] border border-[var(--status-gap-border)] text-[var(--status-gap-fg)] rounded-[var(--radius-sm)]"
                  >
                    Delete brand
                  </button>
                </div>

                {/* Process rules table */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        <th className="py-2 px-3 font-medium">Process</th>
                        <th className="py-2 px-3 font-medium">Operating calendar</th>
                        <th className="py-2 px-3 font-medium">Min headcount</th>
                        <th className="py-2 px-3 font-medium">Assigned</th>
                        <th className="py-2 px-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
                      {brandRules.map((rule) => {
                        const proc = procMap.get(rule.processId);
                        const assignedForProc = brandAssignments.filter(
                          (a) => a.processId === rule.processId
                        );
                        return (
                          <tr key={rule.id}>
                            <td className="py-2 px-3 font-medium text-[var(--text-primary)]">
                              <span className="font-mono text-[11px] px-1 py-0.5 bg-[var(--bg-muted)] rounded mr-1.5">
                                {proc?.code}
                              </span>
                              {proc?.name}
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={rule.calendarId}
                                onChange={(e) =>
                                  upsertRule({ ...rule, calendarId: e.target.value })
                                }
                                className="h-7 px-2 text-[11px] bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                              >
                                {org.calendars.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums">
                              <input
                                type="number"
                                min={0}
                                value={rule.minHeadcount}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isInteger(v) && v >= 0) {
                                    upsertRule({ ...rule, minHeadcount: v });
                                  }
                                }}
                                className="w-14 h-7 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                              />
                            </td>
                            <td className="py-2 px-3">
                              {assignedForProc.length === 0 ? (
                                <span className="text-[11px] font-mono text-[var(--status-gap-fg)]">
                                  No one assigned!
                                </span>
                              ) : (
                                assignedForProc
                                  .map(
                                    (a) =>
                                      `${empMap.get(a.employeeId)?.name ?? a.employeeId}${a.isPrimary ? "" : " (bk)"}`
                                  )
                                  .join(", ")
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => deleteRule(rule.id)}
                                className="text-[11px] text-[var(--status-gap-fg)] hover:underline"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Add process rule */}
                <div className="mt-3 pt-3 border-t border-[var(--border-default)] flex flex-wrap items-center gap-2 text-[12px]">
                  <select
                    value={newRuleProcId}
                    onChange={(e) => setNewRuleProcId(e.target.value)}
                    className="h-8 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                  >
                    {org.processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newRuleCalId}
                    onChange={(e) => setNewRuleCalId(e.target.value)}
                    className="h-8 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                  >
                    {org.calendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={newRuleMin}
                    onChange={(e) => setNewRuleMin(Number(e.target.value))}
                    className="w-16 h-8 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        upsertRule({
                          id: `bpr-${Date.now().toString(36)}`,
                          brandId: selectedBrand.id,
                          processId: newRuleProcId,
                          calendarId: newRuleCalId,
                          minHeadcount: Math.max(0, Math.floor(newRuleMin)),
                          isActive: true,
                        });
                        const hasAssigned = brandAssignments.some(
                          (a) => a.processId === newRuleProcId
                        );
                        showToast(
                          "Process rule added",
                          hasAssigned
                            ? undefined
                            : "Warning: no employee assigned to this process yet.",
                          hasAssigned ? "success" : "warning"
                        );
                      } catch (err) {
                        showToast("Invalid rule", (err as Error).message, "danger");
                      }
                    }}
                    className="h-8 px-3 bg-[var(--bg-subtle)] border border-[var(--border-strong)] rounded-[var(--radius-sm)] text-[var(--text-primary)] font-medium"
                  >
                    Add process rule
                  </button>
                </div>
              </section>

              {/* Assignments */}
              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
                <h3 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">
                  Employee assignments
                </h3>
                <div className="divide-y divide-[var(--border-default)] text-[12px]">
                  {brandAssignments.map((a) => (
                    <div
                      key={a.id}
                      className="py-1.5 flex items-center justify-between gap-2"
                    >
                      <span>
                        <span className="font-medium text-[var(--text-primary)]">
                          {empMap.get(a.employeeId)?.name}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                          {procMap.get(a.processId)?.code} ·{" "}
                          {a.isPrimary ? "Primary" : "Backup (Pass 2)"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          applyRosterChange(
                            { type: "REMOVE_ASSIGNMENT", assignmentId: a.id },
                            undefined,
                            `Removed assignment for ${empMap.get(a.employeeId)?.name}`
                          )
                        }
                        className="text-[11px] text-[var(--status-gap-fg)] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-[var(--border-default)] flex flex-wrap items-center gap-2 text-[12px]">
                  <select
                    value={asgEmpId}
                    onChange={(e) => setAsgEmpId(e.target.value)}
                    className="h-8 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                  >
                    {org.employees
                      .filter((e) => e.active)
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={asgProcId}
                    onChange={(e) => setAsgProcId(e.target.value)}
                    className="h-8 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                  >
                    {org.processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={asgPrimary}
                      onChange={(e) => setAsgPrimary(e.target.checked)}
                    />
                    Primary owner
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      applyRosterChange(
                        {
                          type: "ADD_ASSIGNMENT",
                          assignment: {
                            id: `asg-${Date.now().toString(36)}`,
                            employeeId: asgEmpId,
                            brandId: selectedBrand.id,
                            processId: asgProcId,
                            isPrimary: asgPrimary,
                          },
                        },
                        undefined,
                        `Assigned ${empMap.get(asgEmpId)?.name} to ${selectedBrand.name}`
                      );
                      showToast("Assignment added", undefined, "success");
                    }}
                    className="h-8 px-3 bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
                  >
                    Assign
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] divide-y divide-[var(--border-default)]">
          {org.processes.map((proc) => (
            <div key={proc.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-muted)]">
                    {proc.code}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {proc.name}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                  {proc.description}
                </p>
              </div>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {org.rules.filter((r) => r.processId === proc.id).length} rules
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Add Brand Drawer */}
      <Drawer
        open={brandDrawerOpen}
        onClose={() => setBrandDrawerOpen(false)}
        title="Add brand"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBrandError("");
            try {
              const id = `br-${Date.now().toString(36)}`;
              upsertBrand({
                id,
                name: brandName,
                podId: brandPodId,
                active: true,
                ownerModel: brandModel,
              });
              setSelectedBrandId(id);
              setBrandDrawerOpen(false);
              showToast("Brand created", brandName, "success");
            } catch (err) {
              setBrandError((err as Error).message);
            }
          }}
          className="space-y-3 text-[13px]"
        >
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Brand name
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Pod
            </label>
            <select
              value={brandPodId}
              onChange={(e) => setBrandPodId(e.target.value)}
              className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              {org.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Ownership model
            </label>
            <select
              value={brandModel}
              onChange={(e) =>
                setBrandModel(e.target.value as "SINGLE_OWNER" | "MULTI_OWNER")
              }
              className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              <option value="SINGLE_OWNER">Single owner</option>
              <option value="MULTI_OWNER">Multi owner</option>
            </select>
          </div>
          {brandError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{brandError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBrandDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save brand
            </button>
          </div>
        </form>
      </Drawer>

      {/* Add Process Drawer */}
      <Drawer
        open={procDrawerOpen}
        onClose={() => setProcDrawerOpen(false)}
        title="Add process"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setProcError("");
            try {
              upsertProcess({
                id: `proc-${Date.now().toString(36)}`,
                code: procCode,
                name: procName,
                description: procDesc.trim() || "Operational process",
              });
              setProcDrawerOpen(false);
              showToast("Process added", procCode.toUpperCase(), "success");
            } catch (err) {
              setProcError((err as Error).message);
            }
          }}
          className="space-y-3 text-[13px]"
        >
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Code (e.g. QC)
            </label>
            <input
              type="text"
              value={procCode}
              onChange={(e) => setProcCode(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Name
            </label>
            <input
              type="text"
              value={procName}
              onChange={(e) => setProcName(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Description
            </label>
            <input
              type="text"
              value={procDesc}
              onChange={(e) => setProcDesc(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          {procError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{procError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setProcDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save process
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
