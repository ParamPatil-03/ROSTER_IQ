import { monthDates, weekdayOf } from "@/engine/dates";
import {
  MOCK_ASSIGNMENTS,
  MOCK_BRAND_PROCESS_RULES,
  MOCK_BRANDS,
  MOCK_CALENDARS,
  MOCK_COVERAGE_OVERRIDES,
  MOCK_EMPLOYEES,
  MOCK_GLOBAL_RULES,
  MOCK_LEAVES,
  MOCK_ORG_SETTINGS,
  MOCK_PODS,
  MOCK_PROCESSES,
  MOCK_PUBLIC_HOLIDAYS,
  MOCK_ASSUMPTIONS,
} from "./data";
import type {
  Brand,
  Employee,
  OperatingCalendar,
  Pod,
  Process,
} from "./types";

export const SUPPORTED_MONTHS = ["2026-12", "2027-01", "2027-02"] as const;

export function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const names = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${names[(m ?? 1) - 1] ?? "Unknown"} ${y}`;
}

export function stepMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${yy}-${mm}`;
}

export const shiftMonth = stepMonth;

export interface MonthDayMeta {
  date: string; // YYYY-MM-DD
  dayNumber: number;
  weekday: number; // 0..6
  weekdayLetter: string;
  isSunday: boolean;
  holidayName?: string;
}

export function getMonthDays(
  month: string,
  holidays = MOCK_PUBLIC_HOLIDAYS
): MonthDayMeta[] {
  const dates = monthDates(month);
  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const holidayMap = new Map(
    holidays.filter((h) => h.isActive).map((h) => [h.date, h.name])
  );

  return dates.map((date) => {
    const dayNumber = Number(date.slice(8, 10));
    const weekday = weekdayOf(date);
    return {
      date,
      dayNumber,
      weekday,
      weekdayLetter: letters[weekday],
      isSunday: weekday === 0,
      holidayName: holidayMap.get(date),
    };
  });
}

export function getPods(): Pod[] {
  return MOCK_PODS;
}

export function getEmployees(): Employee[] {
  return MOCK_EMPLOYEES;
}

export function getEmployeeById(
  id: string,
  list = MOCK_EMPLOYEES
): Employee | undefined {
  return list.find((e) => e.id === id);
}

export function getPodById(id: string, list = MOCK_PODS): Pod | undefined {
  return list.find((p) => p.id === id);
}

export function getBrands(): Brand[] {
  return MOCK_BRANDS;
}

export function getBrandById(
  id: string,
  list = MOCK_BRANDS
): Brand | undefined {
  return list.find((b) => b.id === id);
}

export function getProcesses(): Process[] {
  return MOCK_PROCESSES;
}

export function getProcessById(
  id: string,
  list = MOCK_PROCESSES
): Process | undefined {
  return list.find((p) => p.id === id);
}

export function getCalendars(): OperatingCalendar[] {
  return MOCK_CALENDARS;
}

export function getCalendarById(
  id: string,
  list = MOCK_CALENDARS
): OperatingCalendar | undefined {
  return list.find((c) => c.id === id);
}

export function getBrandProcessRules() {
  return MOCK_BRAND_PROCESS_RULES;
}

export function getCoverageOverrides() {
  return MOCK_COVERAGE_OVERRIDES;
}

export function getAssignments() {
  return MOCK_ASSIGNMENTS;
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
