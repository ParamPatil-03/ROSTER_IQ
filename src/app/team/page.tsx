"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { StatusPill } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { SegmentedControl } from "@/components/SegmentedControl";
import type { Employee } from "@/engine/types";
import { WEEKDAY_NAMES } from "@/mock/helpers";
import { useRosterStore } from "@/store/rosterStore";

export default function TeamPage() {
  const { role, activePodId, requestConfirm, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const upsertEmployee = useRosterStore((s) => s.upsertEmployee);
  const deleteEmployee = useRosterStore((s) => s.deleteEmployee);
  const upsertPod = useRosterStore((s) => s.upsertPod);
  const deletePod = useRosterStore((s) => s.deletePod);

  const [tab, setTab] = useState<"employees" | "pods">("employees");
  const [search, setSearch] = useState("");
  const [podFilter, setPodFilter] = useState("ALL");

  // Employee drawer
  const [empDrawerOpen, setEmpDrawerOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empName, setEmpName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPodId, setEmpPodId] = useState(org.pods[0]?.id ?? "pod-alpha");
  const [empWeeklyOffMode, setEmpWeeklyOffMode] = useState<"FIXED" | "FLEXIBLE">("FIXED");
  const [empWeeklyOffDay, setEmpWeeklyOffDay] = useState(0);
  const [empPrefOffDay, setEmpPrefOffDay] = useState(0);
  const [empWorkloadCap, setEmpWorkloadCap] = useState(3);
  const [empActive, setEmpActive] = useState(true);
  const [empError, setEmpError] = useState("");

  // Pod drawer
  const [podDrawerOpen, setPodDrawerOpen] = useState(false);
  const [editingPodId, setEditingPodId] = useState<string | null>(null);
  const [podName, setPodName] = useState("");
  const [podLeadId, setPodLeadId] = useState("");
  const [podDesc, setPodDesc] = useState("");
  const [podError, setPodError] = useState("");

  const podMap = useMemo(
    () => new Map(org.pods.map((p) => [p.id, p])),
    [org.pods]
  );
  const brandMap = useMemo(
    () => new Map(org.brands.map((b) => [b.id, b])),
    [org.brands]
  );
  const procMap = useMemo(
    () => new Map(org.processes.map((p) => [p.id, p])),
    [org.processes]
  );

  const effectivePodFilter = role === "POD_LEAD" ? activePodId : podFilter;

  const filteredEmployees = useMemo(() => {
    return org.employees.filter((e) => {
      if (effectivePodFilter !== "ALL" && e.podId !== effectivePodFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !e.name.toLowerCase().includes(q) &&
          !e.email.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [org.employees, effectivePodFilter, search]);

  const openAddEmployee = () => {
    setEditingEmpId(null);
    setEmpName("");
    setEmpEmail("");
    setEmpPodId(
      effectivePodFilter !== "ALL"
        ? effectivePodFilter
        : org.pods[0]?.id ?? "pod-alpha"
    );
    setEmpWeeklyOffMode("FIXED");
    setEmpWeeklyOffDay(0);
    setEmpPrefOffDay(0);
    setEmpWorkloadCap(org.settings.defaultMaxDailyWorkload);
    setEmpActive(true);
    setEmpError("");
    setEmpDrawerOpen(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setEmpName(emp.name);
    setEmpEmail(emp.email);
    setEmpPodId(emp.podId);
    setEmpWeeklyOffMode(emp.weeklyOffMode ?? "FIXED");
    setEmpWeeklyOffDay(emp.weeklyOffDays[0] ?? 0);
    setEmpPrefOffDay(emp.preferredOffDays[0] ?? 0);
    setEmpWorkloadCap(
      emp.maxDailyWorkload ?? org.settings.defaultMaxDailyWorkload
    );
    setEmpActive(emp.active);
    setEmpError("");
    setEmpDrawerOpen(true);
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError("");
    try {
      const existing = editingEmpId
        ? org.employees.find((x) => x.id === editingEmpId)
        : undefined;
      upsertEmployee({
        id: editingEmpId ?? `emp-${Date.now().toString(36)}`,
        name: empName,
        email: empEmail,
        podId: empPodId,
        isPodLead: existing?.isPodLead ?? false,
        active: empActive,
        weeklyOffMode: empWeeklyOffMode,
        weeklyOffDays: [empWeeklyOffDay],
        preferredOffDays: [empPrefOffDay],
        maxWorkingDaysPerWeek: existing?.maxWorkingDaysPerWeek ?? 6,
        maxDailyWorkload: Number(empWorkloadCap),
      });
      setEmpDrawerOpen(false);
      showToast(
        editingEmpId ? "Employee updated" : "Employee added",
        empName.trim(),
        "success"
      );
    } catch (err) {
      setEmpError((err as Error).message);
    }
  };

  const handleDeleteEmployee = (emp: Employee) => {
    const asgCount = org.assignments.filter(
      (a) => a.employeeId === emp.id
    ).length;
    const leaveCount = org.leaves.filter((l) => l.employeeId === emp.id).length;
    requestConfirm({
      title: `Remove ${emp.name}?`,
      message: `${asgCount} assignment(s), ${leaveCount} leave record(s), and their roster entries will be removed and all rosters re-validated.`,
      confirmLabel: "Remove employee",
      destructive: true,
      onConfirm: () => {
        deleteEmployee(emp.id);
        showToast("Employee removed", emp.name, "warning");
      },
    });
  };

  const handleSavePod = (e: React.FormEvent) => {
    e.preventDefault();
    setPodError("");
    try {
      upsertPod({
        id: editingPodId ?? `pod-${Date.now().toString(36)}`,
        name: podName,
        leadEmployeeId: podLeadId,
        description: podDesc.trim() || "Operations pod",
      });
      setPodDrawerOpen(false);
      showToast(editingPodId ? "Pod updated" : "Pod created", podName, "success");
    } catch (err) {
      setPodError((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "employees", label: `Employees (${org.employees.length})` },
            { value: "pods", label: `Pods (${org.pods.length})` },
          ]}
        />

        {tab === "employees" ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="h-8 px-2.5 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
            {role === "OPS_MANAGER" && (
              <select
                value={podFilter}
                onChange={(e) => setPodFilter(e.target.value)}
                className="h-8 px-2 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="ALL">All pods</option>
                {org.pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={openAddEmployee}
              className="h-8 px-3 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
            >
              Add employee
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingPodId(null);
              setPodName("");
              setPodLeadId("");
              setPodDesc("");
              setPodError("");
              setPodDrawerOpen(true);
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
          >
            Add pod
          </button>
        )}
      </div>

      {tab === "employees" ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2 px-3 font-medium">Employee</th>
                  <th className="py-2 px-3 font-medium">Pod</th>
                  <th className="py-2 px-3 font-medium">Assigned brands / processes</th>
                  <th className="py-2 px-3 font-medium">Off mode</th>
                  <th className="py-2 px-3 font-medium">Weekly off</th>
                  <th className="py-2 px-3 font-medium">Cap</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
                {filteredEmployees.map((emp) => {
                  const empAsg = org.assignments.filter(
                    (a) => a.employeeId === emp.id
                  );
                  return (
                    <tr key={emp.id} className="hover:bg-[var(--bg-subtle)]">
                      <td className="py-2 px-3">
                        <div className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                          <span>{emp.name}</span>
                          {emp.isPodLead && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-subtle)] text-[var(--accent)]">
                              LEAD
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {emp.email}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-[var(--text-secondary)]">
                        {podMap.get(emp.podId)?.name ?? emp.podId}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {empAsg.map((a) => (
                            <span
                              key={a.id}
                              className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--text-primary)]"
                            >
                              {brandMap.get(a.brandId)?.name}{" "}
                              <span className="font-mono text-[var(--text-muted)]">
                                {procMap.get(a.processId)?.code}
                                {!a.isPrimary ? " (bk)" : ""}
                              </span>
                            </span>
                          ))}
                          {empAsg.length === 0 && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              Floater / Pod pool
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-secondary)]">
                        {emp.weeklyOffMode ?? "FIXED"}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-primary)]">
                        {emp.weeklyOffMode === "FLEXIBLE"
                          ? "Dynamic"
                          : emp.weeklyOffDays.map((d) => WEEKDAY_NAMES[d]).join(", ")}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        {emp.maxDailyWorkload ?? org.settings.defaultMaxDailyWorkload}
                      </td>
                      <td className="py-2 px-3">
                        <StatusPill status={emp.active ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditEmployee(emp)}
                          className="text-[12px] text-[var(--accent)] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEmployee(emp)}
                          className="text-[12px] text-[var(--status-gap-fg)] hover:underline"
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
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] divide-y divide-[var(--border-default)]">
          {org.pods.map((pod) => {
            const members = org.employees.filter((e) => e.podId === pod.id);
            const brands = org.brands.filter((b) => b.podId === pod.id);
            const lead = org.employees.find((e) => e.id === pod.leadEmployeeId);
            return (
              <div
                key={pod.id}
                className="p-4 flex flex-wrap items-start justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {pod.name}
                    </h3>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                      Lead: {lead?.name ?? "Unassigned"}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                    {pod.description}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {brands.map((b) => (
                      <span
                        key={b.id}
                        className="text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)]"
                      >
                        {b.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[12px] font-mono tabular-nums">
                  <span>{members.length} members</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPodId(pod.id);
                      setPodName(pod.name);
                      setPodLeadId(pod.leadEmployeeId);
                      setPodDesc(pod.description);
                      setPodError("");
                      setPodDrawerOpen(true);
                    }}
                    className="text-[var(--accent)] hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        deletePod(pod.id);
                        showToast("Pod deleted", pod.name, "warning");
                      } catch (err) {
                        showToast("Cannot delete pod", (err as Error).message, "danger");
                      }
                    }}
                    className="text-[var(--status-gap-fg)] hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Employee Drawer */}
      <Drawer
        open={empDrawerOpen}
        onClose={() => setEmpDrawerOpen(false)}
        title={editingEmpId ? "Edit employee" : "Add employee"}
      >
        <form onSubmit={handleSaveEmployee} className="space-y-3 text-[13px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Full name
            </label>
            <input
              type="text"
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Email
            </label>
            <input
              type="email"
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Pod
              </label>
              <select
                value={empPodId}
                onChange={(e) => setEmpPodId(e.target.value)}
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
                Weekly off mode
              </label>
              <select
                value={empWeeklyOffMode}
                onChange={(e) =>
                  setEmpWeeklyOffMode(e.target.value as "FIXED" | "FLEXIBLE")
                }
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="FIXED">FIXED</option>
                <option value="FLEXIBLE">FLEXIBLE</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Weekly off
              </label>
              <select
                value={empWeeklyOffDay}
                onChange={(e) => setEmpWeeklyOffDay(Number(e.target.value))}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                {WEEKDAY_NAMES.map((w, i) => (
                  <option key={w} value={i}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Preferred off
              </label>
              <select
                value={empPrefOffDay}
                onChange={(e) => setEmpPrefOffDay(Number(e.target.value))}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                {WEEKDAY_NAMES.map((w, i) => (
                  <option key={w} value={i}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Daily cap
              </label>
              <input
                type="number"
                min={1}
                value={empWorkloadCap}
                onChange={(e) => setEmpWorkloadCap(Number(e.target.value))}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={empActive}
              onChange={(e) => setEmpActive(e.target.checked)}
            />
            Active (included in roster generation &amp; validation)
          </label>
          {empError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{empError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEmpDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save employee
            </button>
          </div>
        </form>
      </Drawer>

      {/* Pod Drawer */}
      <Drawer
        open={podDrawerOpen}
        onClose={() => setPodDrawerOpen(false)}
        title={editingPodId ? "Edit pod" : "Add pod"}
      >
        <form onSubmit={handleSavePod} className="space-y-3 text-[13px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Pod name
            </label>
            <input
              type="text"
              value={podName}
              onChange={(e) => setPodName(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          {editingPodId && (
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Pod Lead (must belong to pod)
              </label>
              <select
                value={podLeadId}
                onChange={(e) => setPodLeadId(e.target.value)}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="">Unassigned</option>
                {org.employees
                  .filter((e) => e.podId === editingPodId)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Description
            </label>
            <input
              type="text"
              value={podDesc}
              onChange={(e) => setPodDesc(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          {podError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{podError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPodDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save pod
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
