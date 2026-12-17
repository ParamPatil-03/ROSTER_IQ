import { monthDates } from "./dates";
import type { AvailabilityStatus, EngineInput, LeaveType } from "./types";

const LEAVE_PRECEDENCE: Record<AvailabilityStatus, number> = {
  AVAILABLE: 0,
  COMP_OFF: 1,
  PLANNED_LEAVE: 2,
  UNAVAILABLE: 3,
};

function leaveTypeToAvailability(type: LeaveType): AvailabilityStatus {
  if (type === "UNAVAILABLE") return "UNAVAILABLE";
  if (type === "PLANNED_LEAVE") return "PLANNED_LEAVE";
  return "COMP_OFF";
}

/**
 * Computes per-employee, per-date availability for `month` ('YYYY-MM').
 * - Inactive employees (`!emp.active`) are excluded from the returned map.
 * - Only APPROVED leave records block; PENDING and REJECTED never block.
 * - Date ranges [startDate, endDate] are expanded inclusively.
 * - Overlap precedence: UNAVAILABLE > PLANNED_LEAVE > COMP_OFF.
 */
export function computeAvailability(
  input: EngineInput,
  month: string
): Map<string, Map<string, AvailabilityStatus>> {
  const dates = monthDates(month);
  const result = new Map<string, Map<string, AvailabilityStatus>>();

  const activeEmployees = input.employees.filter((e) => e.active);
  for (const emp of activeEmployees) {
    const dayMap = new Map<string, AvailabilityStatus>();
    for (const d of dates) {
      dayMap.set(d, "AVAILABLE");
    }
    result.set(emp.id, dayMap);
  }

  for (const leave of input.leaves) {
    if (leave.status !== "APPROVED") continue;
    const empMap = result.get(leave.employeeId);
    if (!empMap) continue;

    const nextStatus = leaveTypeToAvailability(leave.type);
    for (const d of dates) {
      if (d >= leave.startDate && d <= leave.endDate) {
        const cur = empMap.get(d) ?? "AVAILABLE";
        if (LEAVE_PRECEDENCE[nextStatus] > LEAVE_PRECEDENCE[cur]) {
          empMap.set(d, nextStatus);
        }
      }
    }
  }

  return result;
}
