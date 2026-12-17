"use client";

import React, { useMemo, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { StatusPill } from "@/components/Badges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { Drawer } from "@/components/Drawer";
import { FilterBar } from "@/components/FilterBar";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  getAssignments,
  getBrands,
  getEmployees,
  getPods,
  getProcesses,
  WEEKDAY_NAMES,
} from "@/mock/helpers";
import type { Employee } from "@/mock/types";

export default function TeamPage() {
  const { showToast, requestConfirm } = useAppContext();
  const [tab, setTab] = useState<"EMPLOYEES" | "PODS">("EMPLOYEES");
  const [search, setSearch] = useState("");
  const [podFilter, setPodFilter] = useState("ALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);

  const employees = getEmployees();
  const pods = getPods();
  const brands = getBrands();
  const processes = getProcesses();
  const assignments = getAssignments();

  const podNameById = useMemo(
    () => new Map(pods.map((p) => [p.id, p.name])),
    [pods]
  );
  const brandNameById = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  );
  const procCodeById = useMemo(
    () => new Map(processes.map((p) => [p.id, p.code])),
    [processes]
  );

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (podFilter !== "ALL" && e.podId !== podFilter) return false;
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
  }, [employees, podFilter, search]);

  const empColumns: ColumnDef<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      sortValue: (e) => e.name,
      render: (e) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">{e.name}</div>
          <div className="text-[11px] font-mono text-[var(--text-muted)]">
            {e.email}
          </div>
        </div>
      ),
    },
    {
      key: "pod",
      header: "Pod",
      sortValue: (e) => podNameById.get(e.podId) ?? "",
      render: (e) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span>{podNameById.get(e.podId)}</span>
          {e.isPodLead && (
            <span className="px-1.5 py-0 text-[10px] font-mono uppercase bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] rounded-[3px]">
              Lead
            </span>
          )}
        </div>
      ),
    },
    {
      key: "assignments",
      header: "Assigned Brands / Processes",
      render: (e) => {
        const list = assignments.filter((a) => a.employeeId === e.id);
        if (list.length === 0) {
          return (
            <span className="text-[11px] text-[var(--text-muted)] italic">
              Floater / Lead pool
            </span>
          );
        }
        return (
          <div className="flex flex-wrap gap-1">
            {list.map((a) => (
              <span
                key={a.id}
                className="px-1.5 py-0.5 text-[11px] border border-[var(--border-default)] bg-[var(--bg-subtle)] rounded-[3px] whitespace-nowrap"
              >
                {brandNameById.get(a.brandId)} ·{" "}
                <span className="font-mono font-medium">
                  {procCodeById.get(a.processId)}
                </span>
                {!a.isPrimary && " (B)"}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "weeklyOff",
      header: "Weekly off",
      render: (e) => (
        <span className="font-mono text-[12px]">
          {e.weeklyOffDays.map((d) => WEEKDAY_NAMES[d]).join(", ")}
        </span>
      ),
    },
    {
      key: "preferredOff",
      header: "Preferred off",
      render: (e) => (
        <span className="font-mono text-[12px] text-[var(--text-secondary)]">
          {e.preferredOffDays.map((d) => WEEKDAY_NAMES[d]).join(", ")}
        </span>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (e) => (
        <StatusPill status={e.active ? "ACTIVE" : "INACTIVE"} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (e) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={(ev) => {
              ev.stopPropagation();
              setEditingEmp(e);
              setDrawerOpen(true);
            }}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded hover:bg-[var(--bg-subtle)]"
            aria-label={`Edit ${e.name}`}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(ev) => {
              ev.stopPropagation();
              requestConfirm({
                title: `Remove ${e.name}?`,
                message:
                  "Removing this employee from active operations may create coverage gaps on assigned brands.",
                confirmLabel: "Remove",
                destructive: true,
                onConfirm: () =>
                  showToast(
                    `Mock delete: ${e.name}`,
                    "Database mutation will be wired in CRUD milestone.",
                    "neutral"
                  ),
              });
            }}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-gap-fg)] rounded hover:bg-[var(--status-gap-bg)]"
            aria-label={`Remove ${e.name}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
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
            { value: "EMPLOYEES", label: "Employees", count: employees.length },
            { value: "PODS", label: "Pods", count: pods.length },
          ]}
        />

        {tab === "EMPLOYEES" && (
          <button
            type="button"
            onClick={() => {
              setEditingEmp(null);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add employee</span>
          </button>
        )}
      </div>

      {tab === "EMPLOYEES" ? (
        <>
          <FilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search employee name or email..."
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
            ]}
          />
          <DataTable
            data={filteredEmployees}
            columns={empColumns}
            rowKey={(e) => e.id}
          />
        </>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="h-8 bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <th className="px-3">Pod</th>
                <th className="px-3">Pod Lead</th>
                <th className="px-3 text-right">Members</th>
                <th className="px-3 text-right">Brands</th>
                <th className="px-3">Brands Handled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {pods.map((pod) => {
                const lead = employees.find((e) => e.id === pod.leadEmployeeId);
                const members = employees.filter((e) => e.podId === pod.id);
                const podBrands = brands.filter((b) => b.podId === pod.id);
                return (
                  <tr key={pod.id} className="h-[36px] text-[13px] hover:bg-[var(--bg-app)]">
                    <td className="px-3 py-2 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {pod.name}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)] whitespace-nowrap">
                      {lead?.name ?? "Unassigned"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {members.length}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {podBrands.length}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {podBrands.map((b) => (
                          <span
                            key={b.id}
                            className="px-1.5 py-0.5 text-[11px] bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]"
                          >
                            {b.name}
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
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingEmp ? `Edit ${editingEmp.name}` : "Add Employee"}
        subtitle="Team supply record (mock form)"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast(
              editingEmp ? "Employee updated (mock)" : "Employee added (mock)",
              "Persistence will be connected in the DB milestone.",
              "success"
            );
            setDrawerOpen(false);
          }}
          className="space-y-3"
        >
          <label className="block space-y-1">
            <span className="text-[12px] font-medium">Full name</span>
            <input
              type="text"
              defaultValue={editingEmp?.name ?? ""}
              placeholder="e.g. Rohan Deshpande"
              required
              className="w-full h-8 px-2.5 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium">Work email</span>
            <input
              type="email"
              defaultValue={editingEmp?.email ?? ""}
              placeholder="name@datastraw.ops"
              required
              className="w-full h-8 px-2.5 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Pod</span>
              <select
                defaultValue={editingEmp?.podId ?? pods[0].id}
                className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              >
                {pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Max daily workload</span>
              <input
                type="number"
                min={1}
                max={8}
                defaultValue={editingEmp?.maxDailyWorkload ?? 3}
                className="w-full h-8 px-2.5 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Weekly off day</span>
              <select
                defaultValue={editingEmp?.weeklyOffDays[0] ?? 0}
                className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              >
                {WEEKDAY_NAMES.map((wd, idx) => (
                  <option key={wd} value={idx}>
                    {wd}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">Preferred off (soft)</span>
              <select
                defaultValue={editingEmp?.preferredOffDays[0] ?? 0}
                className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              >
                {WEEKDAY_NAMES.map((wd, idx) => (
                  <option key={wd} value={idx}>
                    {wd}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-3 h-7 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              {editingEmp ? "Save changes" : "Create employee"}
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
