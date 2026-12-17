import {
  MOCK_ASSIGNMENTS,
  MOCK_ASSUMPTIONS,
  MOCK_BRANDS,
  MOCK_BRAND_PROCESS_RULES,
  MOCK_CALENDARS,
  MOCK_CONFLICTS,
  MOCK_COVERAGE_OVERRIDES,
  MOCK_EMPLOYEES,
  MOCK_GLOBAL_RULES,
  MOCK_LEAVES,
  MOCK_ORG_SETTINGS,
  MOCK_PODS,
  MOCK_PROCESSES,
  MOCK_PUBLIC_HOLIDAYS,
  MOCK_ROSTER_ENTRIES_JUNE_2026,
  MOCK_ROSTER_STATUS,
} from "./data";
import type {
  Brand,
  BrandProcessRule,
  CoverageStatus,
  Employee,
  OperatingCalendar,
  Pod,
  Process,
  RosterConflict,
  RosterEntry,
  RosterRunStatus,
} from "./types";

export const SUPPORTED_MONTHS = ["2026-05", "2026-06", "2026-07"] as const;

export function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getMonthDays(month: string): {
  date: string;
  dayNumber: number;
  weekday: number;
  weekdayLetter: string;
  isSunday: boolean;
  holidayName?: string;
}[] {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const holidayMap = new Map(
    MOCK_PUBLIC_HOLIDAYS.filter((h) => h.isActive).map((h) => [h.date, h.name])
  );

  const result = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    result.push({
      date,
      dayNumber: day,
      weekday,
      weekdayLetter: letters[weekday],
      isSunday: weekday === 0,
      holidayName: holidayMap.get(date),
    });
  }
  return result;
}

export function getRosterStatusForMonth(month: string): RosterRunStatus {
  return MOCK_ROSTER_STATUS[month] ?? "DRAFT";
}

export function hasRosterForMonth(month: string): boolean {
  return month === "2026-06" || month === "2026-05";
}

export function getPods(): Pod[] {
  return MOCK_PODS;
}

export function getEmployees(): Employee[] {
  return MOCK_EMPLOYEES;
}

export function getEmployeeById(id: string): Employee | undefined {
  return MOCK_EMPLOYEES.find((e) => e.id === id);
}

export function getPodById(id: string): Pod | undefined {
  return MOCK_PODS.find((p) => p.id === id);
}

export function getBrands(): Brand[] {
  return MOCK_BRANDS;
}

export function getBrandById(id: string): Brand | undefined {
  return MOCK_BRANDS.find((b) => b.id === id);
}

export function getProcesses(): Process[] {
  return MOCK_PROCESSES;
}

export function getProcessById(id: string): Process | undefined {
  return MOCK_PROCESSES.find((p) => p.id === id);
}

export function getCalendars(): OperatingCalendar[] {
  return MOCK_CALENDARS;
}

export function getCalendarById(id: string): OperatingCalendar | undefined {
  return MOCK_CALENDARS.find((c) => c.id === id);
}

export function getBrandProcessRules(): BrandProcessRule[] {
  return MOCK_BRAND_PROCESS_RULES;
}

export function getCoverageOverrides() {
  return MOCK_COVERAGE_OVERRIDES;
}

export function getAssignments() {
  return MOCK_ASSIGNMENTS;
}

export function getAssignmentsForEmployee(employeeId: string) {
  return MOCK_ASSIGNMENTS.filter((a) => a.employeeId === employeeId);
}

export function getAssignmentsForBrand(brandId: string) {
  return MOCK_ASSIGNMENTS.filter((a) => a.brandId === brandId);
}

export function getPublicHolidays() {
  return MOCK_PUBLIC_HOLIDAYS;
}

export function getLeaves() {
  return MOCK_LEAVES;
}

export function getGlobalRules() {
  return MOCK_GLOBAL_RULES;
}

export function getAssumptions() {
  return MOCK_ASSUMPTIONS;
}

export function getOrgSettings() {
  return MOCK_ORG_SETTINGS;
}

export function getConflictsForMonth(month: string): RosterConflict[] {
  if (!hasRosterForMonth(month)) return [];
  if (month === "2026-05") return [];
  return MOCK_CONFLICTS;
}

export function getRosterEntriesForMonth(month: string): RosterEntry[] {
  if (month === "2026-06") return MOCK_ROSTER_ENTRIES_JUNE_2026;
  return [];
}

export interface DailyCoverageCell {
  date: string;
  brandId: string;
  processId: string;
  required: number;
  assigned: number;
  status: CoverageStatus;
  assignedEmployeeIds: string[];
}

export function getRequiredHeadcountForRuleOnDate(
  rule: BrandProcessRule,
  date: string
): number {
  const calendar = getCalendarById(rule.calendarId);
  if (!calendar) return 0;

  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (!calendar.workingWeekdays.includes(weekday)) return 0;

  const isHoliday = MOCK_PUBLIC_HOLIDAYS.some((h) => h.isActive && h.date === date);
  if (calendar.excludePublicHolidays && isHoliday) return 0;

  const specificOverride = MOCK_COVERAGE_OVERRIDES.find(
    (o) =>
      o.brandProcessRuleId === rule.id &&
      o.overrideType === "SPECIFIC_DATE" &&
      o.specificDate === date
  );
  if (specificOverride) return specificOverride.minHeadcount;

  const weekdayOverride = MOCK_COVERAGE_OVERRIDES.find(
    (o) =>
      o.brandProcessRuleId === rule.id &&
      o.overrideType === "WEEKDAY" &&
      o.weekday === weekday
  );
  if (weekdayOverride) return weekdayOverride.minHeadcount;

  return rule.minHeadcount;
}

export function getBrandProcessCoverageMatrix(
  month: string,
  entriesOverride?: RosterEntry[]
): DailyCoverageCell[] {
  if (!hasRosterForMonth(month)) return [];
  const days = getMonthDays(month);
  const entries = entriesOverride ?? getRosterEntriesForMonth(month);

  // Index working allocations per date + brand + process
  const workingIndex = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.code !== "W") continue;
    for (const alloc of entry.allocations) {
      const key = `${entry.date}|${alloc.brandId}|${alloc.processId}`;
      const list = workingIndex.get(key);
      if (list) list.push(entry.employeeId);
      else workingIndex.set(key, [entry.employeeId]);
    }
  }

  const cells: DailyCoverageCell[] = [];
  for (const rule of MOCK_BRAND_PROCESS_RULES) {
    if (!rule.isActive) continue;
    for (const day of days) {
      const required = getRequiredHeadcountForRuleOnDate(rule, day.date);
      const assignedIds =
        workingIndex.get(`${day.date}|${rule.brandId}|${rule.processId}`) ?? [];
      const assigned = assignedIds.length;

      let status: CoverageStatus = "OFF";
      if (required === 0) {
        status = "OFF";
      } else if (assigned < required) {
        status = "GAP";
      } else if (assigned === required) {
        status = "MIN";
      } else {
        status = "OK";
      }

      cells.push({
        date: day.date,
        brandId: rule.brandId,
        processId: rule.processId,
        required,
        assigned,
        status,
        assignedEmployeeIds: assignedIds,
      });
    }
  }
  return cells;
}

export function getPodCoverageSummaries(month: string) {
  const coverage = getBrandProcessCoverageMatrix(month);
  return MOCK_PODS.map((pod) => {
    const podBrandIds = new Set(
      MOCK_BRANDS.filter((b) => b.podId === pod.id).map((b) => b.id)
    );
    const podCells = coverage.filter(
      (c) => podBrandIds.has(c.brandId) && c.required > 0
    );
    const requiredSlots = podCells.length;
    const coveredSlots = podCells.filter((c) => c.assigned >= c.required).length;
    const gapSlots = podCells.filter((c) => c.status === "GAP").length;
    const lead = getEmployeeById(pod.leadEmployeeId);
    const memberCount = MOCK_EMPLOYEES.filter((e) => e.podId === pod.id).length;

    return {
      pod,
      leadName: lead?.name ?? "Unassigned",
      memberCount,
      brandCount: podBrandIds.size,
      requiredSlots,
      coveredSlots,
      gapSlots,
      pct: requiredSlots > 0 ? Math.round((coveredSlots / requiredSlots) * 100) : 100,
    };
  });
}

export function getDayHeatmap(month: string) {
  const days = getMonthDays(month);
  const coverage = getBrandProcessCoverageMatrix(month);
  const conflicts = getConflictsForMonth(month);

  return days.map((d) => {
    const dayCells = coverage.filter((c) => c.date === d.date && c.required > 0);
    const hasGap = dayCells.some((c) => c.status === "GAP");
    const hasSoft = conflicts.some(
      (c) => c.date === d.date && c.severity === "SOFT"
    );
    const hasMin = dayCells.some((c) => c.status === "MIN");

    let worstStatus: "GAP" | "SOFT" | "MIN" | "OK" | "OFF" = "OK";
    if (dayCells.length === 0) worstStatus = "OFF";
    else if (hasGap) worstStatus = "GAP";
    else if (hasSoft) worstStatus = "SOFT";
    else if (hasMin) worstStatus = "MIN";

    return {
      ...d,
      worstStatus,
      gapCount: dayCells.filter((c) => c.status === "GAP").length,
    };
  });
}

export const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
