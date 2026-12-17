"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { StatusPill } from "@/components/Badges";
import { DataTable, type ColumnDef } from "@/components/DataTable";
import { Drawer } from "@/components/Drawer";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  getEmployeeById,
  getEmployees,
  getLeaves,
  getPublicHolidays,
} from "@/mock/helpers";
import type { LeaveRecord, PublicHoliday } from "@/mock/types";

export default function LeavesPage() {
  const { showToast } = useAppContext();
  const [tab, setTab] = useState<"LEAVES" | "HOLIDAYS">("LEAVES");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const leaves = getLeaves();
  const holidays = getPublicHolidays();
  const employees = getEmployees();

  const leaveColumns: ColumnDef<LeaveRecord>[] = [
    {
      key: "employee",
      header: "Employee",
      sortValue: (l) => getEmployeeById(l.employeeId)?.name ?? "",
      render: (l) => (
        <span className="font-medium text-[var(--text-primary)]">
          {getEmployeeById(l.employeeId)?.name}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      sortValue: (l) => l.type,
      render: (l) => (
        <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[3px]">
          {l.type}
        </span>
      ),
    },
    {
      key: "range",
      header: "Dates",
      sortValue: (l) => l.startDate,
      render: (l) => (
        <span className="font-mono text-[12px] tabular-nums whitespace-nowrap">
          {l.startDate === l.endDate
            ? l.startDate
            : `${l.startDate} -> ${l.endDate}`}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (l) => l.status,
      render: (l) => <StatusPill status={l.status} />,
    },
    {
      key: "reason",
      header: "Reason",
      render: (l) => (
        <span className="text-[12px] text-[var(--text-secondary)]">
          {l.reason}
        </span>
      ),
    },
  ];

  const holidayColumns: ColumnDef<PublicHoliday>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (h) => h.date,
      render: (h) => (
        <span className="font-mono text-[12px] tabular-nums">{h.date}</span>
      ),
    },
    {
      key: "name",
      header: "Holiday Name",
      sortValue: (h) => h.name,
      render: (h) => (
        <span className="font-medium text-[var(--text-primary)]">{h.name}</span>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (h) => <StatusPill status={h.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "LEAVES",
              label: "Leaves & comp-offs",
              count: leaves.length,
            },
            {
              value: "HOLIDAYS",
              label: "Public holidays",
              count: holidays.length,
            },
          ]}
        />

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tab === "LEAVES" ? "Add leave" : "Add holiday"}</span>
        </button>
      </div>

      {tab === "LEAVES" ? (
        <DataTable data={leaves} columns={leaveColumns} rowKey={(l) => l.id} />
      ) : (
        <DataTable
          data={holidays}
          columns={holidayColumns}
          rowKey={(h) => h.id}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          tab === "LEAVES"
            ? "Add Leave / Comp-Off"
            : "Add Public Holiday"
        }
        subtitle={
          tab === "LEAVES"
            ? "Post-generation change trigger (triggers immediate re-validation in engine milestone)"
            : "Applied to calendars with Exclude Public Holidays enabled"
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast(
              tab === "LEAVES"
                ? "Leave logged (mock)"
                : "Public holiday added (mock)",
              tab === "LEAVES"
                ? "In Milestone 4 this automatically detects coverage gaps and suggests backups."
                : "Updated calendar exclusion dates.",
              "warning"
            );
            setDrawerOpen(false);
          }}
          className="space-y-3"
        >
          {tab === "LEAVES" ? (
            <>
              <label className="block space-y-1">
                <span className="text-[12px] font-medium">Employee</span>
                <select className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">Type</span>
                  <select className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
                    <option value="PLANNED_LEAVE">Planned Leave</option>
                    <option value="COMP_OFF">Comp-Off</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">Status</span>
                  <select className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]">
                    <option value="APPROVED">Approved</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">Start date</span>
                  <input
                    type="date"
                    defaultValue="2026-06-19"
                    required
                    className="w-full h-8 px-2 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">End date</span>
                  <input
                    type="date"
                    defaultValue="2026-06-19"
                    required
                    className="w-full h-8 px-2 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] font-medium">Reason</span>
                <textarea
                  rows={2}
                  placeholder="Optional reason or note..."
                  className="w-full p-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                />
              </label>
            </>
          ) : (
            <>
              <label className="block space-y-1">
                <span className="text-[12px] font-medium">Holiday date</span>
                <input
                  type="date"
                  defaultValue="2026-06-29"
                  required
                  className="w-full h-8 px-2 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-medium">Holiday name</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Regional Ops Holiday"
                  className="w-full h-8 px-2.5 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
                />
              </label>
            </>
          )}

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
              {tab === "LEAVES" ? "Save & re-validate" : "Add holiday"}
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
