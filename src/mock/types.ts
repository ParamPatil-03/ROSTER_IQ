export type RoleView = "OPS_MANAGER" | "POD_LEAD";

export type RosterRunStatus = "DRAFT" | "PUBLISHED";

export type RosterCellCode = "W" | "WO" | "PH" | "L" | "CO";

export type CoverageStatus = "OK" | "MIN" | "GAP" | "OFF";

export type ConflictSeverity = "HARD" | "SOFT";

export type ConflictStatus = "UNRESOLVED" | "RESOLVED" | "ACKNOWLEDGED";

export type ConflictRuleCode =
  | "COVERAGE_GAP_ZERO"
  | "COVERAGE_UNDER_MINIMUM"
  | "LEAVE_CONFLICT"
  | "DOUBLE_BOOKING_OVERLAP"
  | "MULTI_BRAND_RIPPLE_GAP"
  | "WEEKLY_OFF_OVERRIDDEN"
  | "PREFERRED_OFF_VIOLATED"
  | "PUBLIC_HOLIDAY_WORKED_COMP_OFF_ELIGIBLE";

export interface Pod {
  id: string;
  name: string;
  leadEmployeeId: string;
  description: string;
}

export interface Process {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface OperatingCalendar {
  id: string;
  name: string;
  workingWeekdays: number[]; // 0 = Sun ... 6 = Sat
  excludePublicHolidays: boolean;
  description: string;
}

export interface Brand {
  id: string;
  name: string;
  podId: string;
  active: boolean;
  ownerModel: "SINGLE_OWNER" | "MULTI_OWNER";
}

export interface CoverageOverride {
  id: string;
  brandProcessRuleId: string;
  overrideType: "WEEKDAY" | "SPECIFIC_DATE";
  weekday?: number;
  specificDate?: string;
  minHeadcount: number;
  note?: string;
}

export interface BrandProcessRule {
  id: string;
  brandId: string;
  processId: string;
  calendarId: string;
  minHeadcount: number;
  isActive: boolean;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  podId: string;
  isPodLead: boolean;
  active: boolean;
  weeklyOffDays: number[]; // 0 = Sun ... 6 = Sat
  preferredOffDays: number[];
  maxWorkingDaysPerWeek: number;
  maxDailyWorkload: number;
}

export interface EmployeeAssignment {
  id: string;
  employeeId: string;
  brandId: string;
  processId: string;
  isPrimary: boolean;
}

export interface PublicHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  isActive: boolean;
}

export type LeaveType = "PLANNED_LEAVE" | "COMP_OFF" | "UNAVAILABLE";
export type LeaveStatus = "APPROVED" | "PENDING" | "REJECTED";

export interface LeaveRecord {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: LeaveStatus;
  reason: string;
}

export interface RosterEntryAllocation {
  brandId: string;
  processId: string;
}

export interface RosterEntry {
  id: string;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  employeeId: string;
  code: RosterCellCode;
  allocations: RosterEntryAllocation[];
  hasConflict: boolean;
  conflictSeverity?: ConflictSeverity;
  isManualOverride: boolean;
  note?: string;
}

export interface BackupCandidate {
  employeeId: string;
  name: string;
  podName: string;
  fitReason: string;
  currentLoad: number;
  maxLoad: number;
}

export interface RosterConflict {
  id: string;
  month: string;
  severity: ConflictSeverity;
  ruleCode: ConflictRuleCode;
  date: string;
  brandId: string;
  processId: string;
  affectedEmployeeIds: string[];
  shortExplanation: string;
  fullExplanation: string;
  rippleBrands: string[];
  suggestedResolutions: BackupCandidate[];
  status: ConflictStatus;
}

export interface GlobalSchedulingRule {
  id: string;
  category: "HARD" | "SOFT";
  key: string;
  label: string;
  description: string;
  mode: "STRICT" | "OVERRIDE_WITH_WARNING" | "ENABLED" | "DISABLED";
  options?: string[];
}

export interface AssumptionItem {
  id: string;
  title: string;
  decision: string;
  rationale: string;
  configurableIn: string;
}

export interface OrgSettings {
  organizationName: string;
  defaultMaxDailyWorkload: number;
  defaultMaxWorkingDaysPerWeek: number;
  defaultWeeklyOffDay: number;
  publishRequiresZeroHardConflicts: boolean;
}
