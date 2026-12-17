"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { StatusPill } from "@/components/Badges";
import { Drawer } from "@/components/Drawer";
import { SegmentedControl } from "@/components/SegmentedControl";
import type { LeaveStatus, LeaveType } from "@/engine/types";
import { useRosterStore } from "@/store/rosterStore";

export default function LeavesPage() {
  const { month, showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const applyRosterChange = useRosterStore((s) => s.applyRosterChange);
  const upsertHoliday = useRosterStore((s) => s.upsertHoliday);
  const deleteHoliday = useRosterStore((s) => s.deleteHoliday);

  const [tab, setTab] = useState<"leaves" | "holidays">("leaves");
  const [leaveDrawerOpen, setLeaveDrawerOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState(
    org.employees[0]?.id ?? "emp-01"
  );
  const [leaveType, setLeaveType] = useState<LeaveType>("PLANNED_LEAVE");
  const [leaveStatus, setLeaveStatus] = useState<LeaveStatus>("APPROVED");
  const [startDate, setStartDate] = useState(`${month}-13`);
  const [endDate, setEndDate] = useState(`${month}-13`);
  const [reason, setReason] = useState("");
  const [leaveError, setLeaveError] = useState("");

  const [holDrawerOpen, setHolDrawerOpen] = useState(false);
  const [holDate, setHolDate] = useState(`${month}-20`);
  const [holName, setHolName] = useState("");
  const [holError, setHolError] = useState("");

  const empMap = useMemo(
    () => new Map(org.employees.map((e) => [e.id, e])),
    [org.employees]
  );

  const overlapWarning = useMemo(() => {
    if (leaveStatus !== "APPROVED" || !startDate || !endDate) return "";
    const hit = org.leaves.find(
      (l) =>
        l.employeeId === employeeId &&
        l.status === "APPROVED" &&
        l.startDate <= endDate &&
        l.endDate >= startDate
    );
    return hit
      ? `Warning: overlaps with existing approved ${hit.type.toLowerCase().replace("_", " ")} (${hit.startDate} to ${hit.endDate}).`
      : "";
  }, [org.leaves, employeeId, leaveStatus, startDate, endDate]);

  const handleAddLeave = (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveError("");
    if (!startDate || !endDate) {
      setLeaveError("Start and end dates are required.");
      return;
    }
    if (endDate < startDate) {
      setLeaveError("End date cannot be earlier than start date.");
      return;
    }
    if (!reason.trim()) {
      setLeaveError("Please enter a short reason.");
      return;
    }
    const targetMonth = startDate.slice(0, 7);
    const empName = empMap.get(employeeId)?.name ?? employeeId;
    try {
      const diff = applyRosterChange(
        {
          type: "ADD_LEAVE",
          leave: {
            id: `lv-${Date.now().toString(36)}`,
            employeeId,
            type: leaveType,
            startDate,
            endDate,
            status: leaveStatus,
            reason: reason.trim(),
          },
        },
        targetMonth,
        `Added ${leaveStatus.toLowerCase()} leave for ${empName} (${startDate})`
      );
      setLeaveDrawerOpen(false);
      setReason("");
      showToast(
        `Leave recorded for ${empName}`,
        `+${diff.raised.length} raised, -${diff.resolved.length} resolved.`,
        diff.raised.length > 0 ? "warning" : "success"
      );
    } catch (err) {
      setLeaveError((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "leaves",
              label: `Leaves & comp-offs (${org.leaves.length})`,
            },
            {
              value: "holidays",
              label: `Public holidays (${org.holidays.length})`,
            },
          ]}
        />

        {tab === "leaves" ? (
          <button
            type="button"
            onClick={() => {
              setStartDate(`${month}-13`);
              setEndDate(`${month}-13`);
              setLeaveError("");
              setLeaveDrawerOpen(true);
            }}
            className="h-8 px-3.5 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
          >
            Add leave / comp-off
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setHolDate(`${month}-20`);
              setHolName("");
              setHolError("");
              setHolDrawerOpen(true);
            }}
            className="h-8 px-3.5 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)]"
          >
            Add public holiday
          </button>
        )}
      </div>

      {tab === "leaves" ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2 px-3 font-medium">Employee</th>
                <th className="py-2 px-3 font-medium">Type</th>
                <th className="py-2 px-3 font-medium">Dates</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 px-3 font-medium">Reason</th>
                <th className="py-2 px-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
              {org.leaves.map((lv) => {
                const emp = empMap.get(lv.employeeId);
                return (
                  <tr key={lv.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="py-2 px-3 font-medium text-[var(--text-primary)]">
                      {emp?.name ?? lv.employeeId}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-secondary)]">
                      {lv.type}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-[var(--text-primary)]">
                      {lv.startDate === lv.endDate
                        ? lv.startDate
                        : `${lv.startDate} → ${lv.endDate}`}
                    </td>
                    <td className="py-2 px-3">
                      <StatusPill status={lv.status} />
                    </td>
                    <td className="py-2 px-3 text-[var(--text-secondary)]">
                      {lv.reason}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const diff = applyRosterChange(
                            { type: "REMOVE_LEAVE", leaveId: lv.id },
                            lv.startDate.slice(0, 7),
                            `Removed leave for ${emp?.name ?? lv.employeeId} (${lv.startDate})`
                          );
                          showToast(
                            "Leave removed",
                            `+${diff.raised.length} raised, -${diff.resolved.length} resolved.`,
                            "neutral"
                          );
                        }}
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
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2 px-3 font-medium">Date</th>
                <th className="py-2 px-3 font-medium">Holiday name</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 px-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
              {org.holidays.map((h) => (
                <tr key={h.id}>
                  <td className="py-2 px-3 font-mono tabular-nums font-medium text-[var(--text-primary)]">
                    {h.date}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-primary)]">
                    {h.name}
                  </td>
                  <td className="py-2 px-3">
                    <StatusPill status={h.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        deleteHoliday(h.id);
                        showToast("Holiday removed", h.name, "warning");
                      }}
                      className="text-[11px] text-[var(--status-gap-fg)] hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Leave Drawer */}
      <Drawer
        open={leaveDrawerOpen}
        onClose={() => setLeaveDrawerOpen(false)}
        title="Add leave / comp-off"
        subtitle="Applies immediately via applyChange(ADD_LEAVE) and re-validates"
      >
        <form onSubmit={handleAddLeave} className="space-y-3 text-[13px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Employee
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              {org.employees
                .filter((e) => e.active)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.podId})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                Type
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="PLANNED_LEAVE">Planned leave</option>
                <option value="COMP_OFF">Comp-off</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                Status
              </label>
              <select
                value={leaveStatus}
                onChange={(e) => setLeaveStatus(e.target.value as LeaveStatus)}
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="APPROVED">Approved (blocks)</option>
                <option value="PENDING">Pending (advisory)</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                Start date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] font-mono text-[var(--text-primary)]"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
                End date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] font-mono text-[var(--text-primary)]"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Reason
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Medical leave"
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          {overlapWarning && (
            <p className="text-xs text-[var(--status-soft-fg)]">{overlapWarning}</p>
          )}
          {leaveError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{leaveError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLeaveDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Apply leave
            </button>
          </div>
        </form>
      </Drawer>

      {/* Add Holiday Drawer */}
      <Drawer
        open={holDrawerOpen}
        onClose={() => setHolDrawerOpen(false)}
        title="Add public holiday"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setHolError("");
            try {
              upsertHoliday({
                id: `ph-${Date.now().toString(36)}`,
                date: holDate,
                name: holName,
                isActive: true,
              });
              setHolDrawerOpen(false);
              showToast("Public holiday added", holName, "success");
            } catch (err) {
              setHolError((err as Error).message);
            }
          }}
          className="space-y-3 text-[13px]"
        >
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Date
            </label>
            <input
              type="date"
              value={holDate}
              onChange={(e) => setHolDate(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] font-mono text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Holiday name
            </label>
            <input
              type="text"
              value={holName}
              onChange={(e) => setHolName(e.target.value)}
              placeholder="e.g. Regional Bank Holiday"
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          {holError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{holError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setHolDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save holiday
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
