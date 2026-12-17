"use client";

import React, { useMemo, useState } from "react";
import type {
  Employee,
  EmployeeAssignment,
  Pod,
  RosterEntry,
} from "@/mock/types";
import { CodeBadge } from "./Badges";
import { PodGroupRow } from "./PodGroupRow";

export interface MonthDayHeader {
  date: string;
  dayNumber: number;
  weekday: number;
  weekdayLetter: string;
  isSunday: boolean;
  holidayName?: string;
}

export function RosterGrid({
  days,
  pods,
  employees,
  assignments,
  entries,
  brandNameById,
  processCodeById,
  groupByPod = true,
  todayDate = "2026-06-16",
  onCellClick,
}: {
  days: MonthDayHeader[];
  pods: Pod[];
  employees: Employee[];
  assignments: EmployeeAssignment[];
  entries: RosterEntry[];
  brandNameById: Map<string, string>;
  processCodeById: Map<string, string>;
  groupByPod?: boolean;
  todayDate?: string;
  onCellClick: (employee: Employee, entry: RosterEntry) => void;
}) {
  const [collapsedPods, setCollapsedPods] = useState<Record<string, boolean>>({});

  const entryMap = useMemo(() => {
    const map = new Map<string, RosterEntry>();
    for (const e of entries) {
      map.set(`${e.employeeId}|${e.date}`, e);
    }
    return map;
  }, [entries]);

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees]
  );

  const assignmentsByEmployee = useMemo(() => {
    const map = new Map<string, EmployeeAssignment[]>();
    for (const a of assignments) {
      if (!a.isPrimary) continue;
      const list = map.get(a.employeeId);
      if (list) list.push(a);
      else map.set(a.employeeId, [a]);
    }
    return map;
  }, [assignments]);

  const groupedSections = useMemo(() => {
    if (!groupByPod) {
      return [{ pod: null as Pod | null, members: employees }];
    }
    return pods
      .map((pod) => ({
        pod,
        members: employees.filter((e) => e.podId === pod.id),
      }))
      .filter((s) => s.members.length > 0);
  }, [groupByPod, pods, employees]);

  const totalColumns = 1 + days.length + 1;

  function renderEmployeeRow(emp: Employee) {
    const empAssignments = assignmentsByEmployee.get(emp.id) ?? [];
    const distinctBrands = Array.from(
      new Set(empAssignments.map((a) => brandNameById.get(a.brandId) ?? a.brandId))
    );
    const distinctProcs = Array.from(
      new Set(empAssignments.map((a) => processCodeById.get(a.processId) ?? a.processId))
    );

    let workingCount = 0;
    let offCount = 0;
    for (const d of days) {
      const cell = entryMap.get(`${emp.id}|${d.date}`);
      if (!cell) continue;
      if (cell.code === "W") workingCount += 1;
      else offCount += 1;
    }

    return (
      <tr
        key={emp.id}
        className="h-[36px] hover:bg-[var(--bg-app)] transition-colors border-b border-[var(--border-subtle)]"
      >
        {/* Sticky left employee column */}
        <td className="sticky left-0 z-10 bg-[var(--bg-surface)] border-r border-[var(--border-default)] px-2.5 py-1 min-w-[230px] max-w-[230px]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
              {emp.name}
            </span>
            {emp.isPodLead && (
              <span className="px-1 py-0 text-[10px] font-mono uppercase border border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent)] rounded-[3px] shrink-0">
                Lead
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-0.5 truncate">
            {distinctBrands.length > 0 ? (
              <span className="text-[11px] text-[var(--text-muted)] truncate">
                {distinctBrands.join(", ")}
              </span>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)] italic">
                Floater / Pod pool
              </span>
            )}
            {distinctProcs.length > 0 && (
              <span className="text-[10px] font-mono text-[var(--text-secondary)] shrink-0">
                · {distinctProcs.join("/")}
              </span>
            )}
          </div>
        </td>

        {/* Day cells */}
        {days.map((d) => {
          const entry = entryMap.get(`${emp.id}|${d.date}`);
          const isToday = d.date === todayDate;
          const isHolidayOrSun = d.isSunday || Boolean(d.holidayName);
          return (
            <td
              key={d.date}
              className={`px-0.5 py-0.5 text-center border-r border-[var(--border-subtle)] ${
                isToday
                  ? "bg-[var(--bg-today-col)]"
                  : isHolidayOrSun
                    ? "bg-[var(--bg-holiday-col)]/55"
                    : ""
              }`}
            >
              {entry ? (
                <button
                  type="button"
                  onClick={() => onCellClick(emp, entry)}
                  className="inline-flex items-center justify-center rounded-[var(--radius-sm)] hover:ring-1 hover:ring-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  aria-label={`${emp.name} ${d.date} ${entry.code}`}
                >
                  <CodeBadge
                    code={entry.code}
                    hasConflict={entry.hasConflict}
                    conflictSeverity={entry.conflictSeverity}
                    compact
                  />
                </button>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  —
                </span>
              )}
            </td>
          );
        })}

        {/* Row summary */}
        <td className="sticky right-0 z-10 bg-[var(--bg-surface)] border-l border-[var(--border-default)] px-2.5 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
          <span className="text-[var(--text-primary)] font-medium">
            {workingCount}W
          </span>
          <span className="text-[var(--text-muted)]"> / {offCount}O</span>
        </td>
      </tr>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-auto max-h-[calc(100vh-270px)]">
      <table className="border-collapse w-max min-w-full">
        <thead className="sticky top-0 z-20 bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
          <tr className="h-10">
            <th className="sticky left-0 z-30 bg-[var(--bg-subtle)] border-r border-[var(--border-default)] px-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] min-w-[230px]">
              Employee / Brands
            </th>
            {days.map((d) => {
              const isToday = d.date === todayDate;
              const isShaded = d.isSunday || Boolean(d.holidayName);
              return (
                <th
                  key={d.date}
                  title={
                    d.holidayName
                      ? `${d.date} · Holiday: ${d.holidayName}`
                      : d.isSunday
                        ? `${d.date} · Sunday`
                        : d.date
                  }
                  className={`px-0.5 text-center font-mono border-r border-[var(--border-subtle)] min-w-[36px] ${
                    isToday
                      ? "bg-[var(--accent-subtle)] text-[var(--accent)]"
                      : isShaded
                        ? "bg-[var(--bg-holiday-col)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)]"
                  }`}
                >
                  <div className="text-[11px] font-semibold tabular-nums leading-tight">
                    {String(d.dayNumber).padStart(2, "0")}
                  </div>
                  <div className="text-[10px] font-normal leading-tight flex items-center justify-center gap-0.5">
                    <span>{d.weekdayLetter}</span>
                    {d.holidayName && (
                      <span
                        className="text-[9px] font-semibold text-[var(--status-soft-fg)]"
                        aria-label={d.holidayName}
                      >
                        *
                      </span>
                    )}
                  </div>
                </th>
              );
            })}
            <th className="sticky right-0 z-30 bg-[var(--bg-subtle)] border-l border-[var(--border-default)] px-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] min-w-[76px]">
              W / Off
            </th>
          </tr>
        </thead>
        <tbody>
          {groupedSections.map((section) => {
            if (!section.pod) {
              return section.members.map((emp) => renderEmployeeRow(emp));
            }
            const pod = section.pod;
            const isCollapsed = Boolean(collapsedPods[pod.id]);
            const lead = employeeMap.get(pod.leadEmployeeId);
            return (
              <React.Fragment key={pod.id}>
                <PodGroupRow
                  podName={pod.name}
                  leadName={lead?.name ?? "Unassigned"}
                  memberCount={section.members.length}
                  colSpan={totalColumns}
                  collapsed={isCollapsed}
                  onToggle={() =>
                    setCollapsedPods((prev) => ({
                      ...prev,
                      [pod.id]: !prev[pod.id],
                    }))
                  }
                />
                {!isCollapsed && section.members.map((emp) => renderEmployeeRow(emp))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
