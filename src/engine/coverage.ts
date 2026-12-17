import { monthDates, weekdayOf } from "./dates";
import { expandDemand } from "./demand";
import type {
  Brand,
  EngineConflict,
  EngineInput,
  EngineRosterEntry,
  Pod,
} from "./types";
import { validateRoster } from "./validator";

export type SlotCoverageStatus = "OK" | "AT_MINIMUM" | "GAP";

export interface SlotCoverage {
  date: string;
  brandId: string;
  processId: string;
  required: number;
  covered: number;
  status: SlotCoverageStatus;
  assignedEmployeeIds: string[];
}

export interface MonthCoverageSummary {
  slots: number;
  ok: number;
  atMinimum: number;
  gap: number;
  hardCount: number;
  softCount: number;
}

export interface DailyWorstStatusItem {
  date: string;
  dayNumber: number;
  weekday: number;
  weekdayLetter: string;
  isSunday: boolean;
  holidayName?: string;
  worstStatus: "GAP" | "SOFT" | "AT_MINIMUM" | "OK" | "OFF";
  gapCount: number;
}

export interface PodCoverageSummary {
  pod: Pod;
  leadName: string;
  memberCount: number;
  brandCount: number;
  requiredSlots: number;
  coveredSlots: number;
  gapSlots: number;
  pct: number;
}

export interface BrandAtMinimumSummary {
  brand: Brand;
  minDays: number;
}

export interface EmployeeMonthSummary {
  employeeId: string;
  workingDays: number;
  weeklyOffs: number;
  leaves: number;
  holidaysWorked: number;
  compOffs: number;
}

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

export function computeCoverage(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): SlotCoverage[] {
  if (entries.length === 0) return [];
  const demand = expandDemand(input, month);

  const workingIndex = new Map<string, string[]>();
  for (const ent of entries) {
    if (ent.status !== "WORKING") continue;
    for (const alloc of ent.allocations) {
      const k = `${ent.date}|${alloc.brandId}|${alloc.processId}`;
      const list = workingIndex.get(k);
      if (list) list.push(ent.employeeId);
      else workingIndex.set(k, [ent.employeeId]);
    }
  }

  return demand.map((slot) => {
    const k = `${slot.date}|${slot.brandId}|${slot.processId}`;
    const assignedEmployeeIds = workingIndex.get(k) ?? [];
    const covered = assignedEmployeeIds.length;
    const status: SlotCoverageStatus =
      covered < slot.requiredHeadcount
        ? "GAP"
        : covered === slot.requiredHeadcount
          ? "AT_MINIMUM"
          : "OK";
    return {
      date: slot.date,
      brandId: slot.brandId,
      processId: slot.processId,
      required: slot.requiredHeadcount,
      covered,
      status,
      assignedEmployeeIds,
    };
  });
}

export function summarizeMonth(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string,
  conflictsOverride?: EngineConflict[]
): MonthCoverageSummary {
  const coverage = computeCoverage(input, entries, month);
  const conflicts =
    conflictsOverride ??
    (entries.length > 0 ? validateRoster(input, entries, month) : []);

  let ok = 0;
  let atMinimum = 0;
  let gap = 0;
  for (const c of coverage) {
    if (c.status === "OK") ok += 1;
    else if (c.status === "AT_MINIMUM") atMinimum += 1;
    else gap += 1;
  }

  return {
    slots: coverage.length,
    ok,
    atMinimum,
    gap,
    hardCount: conflicts.filter((c) => c.severity === "HARD").length,
    softCount: conflicts.filter((c) => c.severity === "SOFT").length,
  };
}

export function dailyWorstStatus(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string,
  conflictsOverride?: EngineConflict[]
): DailyWorstStatusItem[] {
  const dates = monthDates(month);
  const coverage = computeCoverage(input, entries, month);
  const conflicts =
    conflictsOverride ??
    (entries.length > 0 ? validateRoster(input, entries, month) : []);

  const holidayMap = new Map(
    input.holidays.filter((h) => h.isActive).map((h) => [h.date, h.name])
  );

  return dates.map((date) => {
    const wd = weekdayOf(date);
    const dayNumber = Number(date.slice(8, 10));
    const daySlots = coverage.filter((c) => c.date === date);
    const gapCount = daySlots.filter((c) => c.status === "GAP").length;
    const hasSoft = conflicts.some(
      (c) => c.date === date && c.severity === "SOFT"
    );
    const hasMin = daySlots.some((c) => c.status === "AT_MINIMUM");

    let worstStatus: DailyWorstStatusItem["worstStatus"] = "OK";
    if (daySlots.length === 0) worstStatus = "OFF";
    else if (gapCount > 0) worstStatus = "GAP";
    else if (hasSoft) worstStatus = "SOFT";
    else if (hasMin) worstStatus = "AT_MINIMUM";

    return {
      date,
      dayNumber,
      weekday: wd,
      weekdayLetter: WEEKDAY_LETTERS[wd],
      isSunday: wd === 0,
      holidayName: holidayMap.get(date),
      worstStatus,
      gapCount,
    };
  });
}

export function podCoverage(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): PodCoverageSummary[] {
  const coverage = computeCoverage(input, entries, month);
  const empById = new Map(input.employees.map((e) => [e.id, e]));

  return input.pods.map((pod) => {
    const podBrandIds = new Set(
      input.brands.filter((b) => b.podId === pod.id && b.active).map((b) => b.id)
    );
    const podSlots = coverage.filter((c) => podBrandIds.has(c.brandId));
    const requiredSlots = podSlots.length;
    const coveredSlots = podSlots.filter((c) => c.covered >= c.required).length;
    const gapSlots = podSlots.filter((c) => c.status === "GAP").length;
    const lead = empById.get(pod.leadEmployeeId);
    const memberCount = input.employees.filter(
      (e) => e.podId === pod.id && e.active
    ).length;

    return {
      pod,
      leadName: lead?.name ?? "Unassigned",
      memberCount,
      brandCount: podBrandIds.size,
      requiredSlots,
      coveredSlots,
      gapSlots,
      pct: requiredSlots > 0 ? Math.round((coveredSlots / requiredSlots) * 100) : 0,
    };
  });
}

export function brandsAtMinimum(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): BrandAtMinimumSummary[] {
  const coverage = computeCoverage(input, entries, month);
  const brandById = new Map(input.brands.map((b) => [b.id, b]));
  const counts = new Map<string, number>();

  for (const c of coverage) {
    if (c.status === "AT_MINIMUM") {
      counts.set(c.brandId, (counts.get(c.brandId) ?? 0) + 1);
    }
  }

  const list: BrandAtMinimumSummary[] = [];
  for (const [brandId, minDays] of counts.entries()) {
    const brand = brandById.get(brandId);
    if (brand) list.push({ brand, minDays });
  }

  return list.sort((a, b) => {
    if (b.minDays !== a.minDays) return b.minDays - a.minDays;
    return a.brand.name < b.brand.name ? -1 : 1;
  });
}

export function employeeMonthSummary(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): Record<string, EmployeeMonthSummary> {
  const prefix = `${month}-`;
  const activeHolidays = new Set(
    input.holidays.filter((h) => h.isActive).map((h) => h.date)
  );
  const summary: Record<string, EmployeeMonthSummary> = {};

  for (const emp of input.employees) {
    if (!emp.active) continue;
    summary[emp.id] = {
      employeeId: emp.id,
      workingDays: 0,
      weeklyOffs: 0,
      leaves: 0,
      holidaysWorked: 0,
      compOffs: 0,
    };
  }

  for (const ent of entries) {
    if (!ent.date.startsWith(prefix)) continue;
    const s = summary[ent.employeeId];
    if (!s) continue;
    if (ent.status === "WORKING") {
      s.workingDays += 1;
      if (activeHolidays.has(ent.date) || ent.compOffEligible) {
        s.holidaysWorked += 1;
      }
    } else if (ent.status === "WEEKLY_OFF") {
      s.weeklyOffs += 1;
    } else if (ent.status === "PLANNED_LEAVE" || ent.status === "UNAVAILABLE") {
      s.leaves += 1;
    } else if (ent.status === "COMP_OFF") {
      s.compOffs += 1;
    }
  }

  return summary;
}
