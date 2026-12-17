export type RoleView = "OPS_MANAGER" | "POD_LEAD";

export type RosterRunStatus = "NONE" | "DRAFT" | "PUBLISHED";

export type RosterCellCode = "W" | "WO" | "PH" | "L" | "CO";

export type CoverageStatus = "OK" | "MIN" | "GAP" | "OFF";

export type ConflictSeverity = "HARD" | "SOFT";
export type Severity = ConflictSeverity;

export type ConflictStatus = "UNRESOLVED" | "RESOLVED" | "ACKNOWLEDGED";

export type ConflictRuleCode =
  | "COVERAGE_GAP_ZERO"
  | "COVERAGE_UNDER_MINIMUM"
  | "LEAVE_CONFLICT"
  | "DOUBLE_BOOKING_OVERLAP"
  | "MULTI_BRAND_RIPPLE_GAP"
  | "NON_OPERATING_DAY_ASSIGNMENT"
  | "UNASSIGNED_ALLOCATION"
  | "ROSTER_INCOMPLETE"
  | "WEEKLY_OFF_OVERRIDDEN"
  | "PREFERRED_OFF_VIOLATED"
  | "INSUFFICIENT_WEEKLY_OFFS"
  | "CONSECUTIVE_DAYS_EXCEEDED"
  | "UNFAIR_OFF_DISTRIBUTION"
  | "COMP_OFF_ELIGIBLE"
  | "CROSS_COVER_USED"
  | "PUBLIC_HOLIDAY_WORKED_COMP_OFF_ELIGIBLE";

export type RuleCode = ConflictRuleCode;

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
  specificDate?: string; // YYYY-MM-DD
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
  workloadUnits?: number;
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
  maxDailyWorkload?: number;
  weeklyOffMode?: "FIXED" | "FLEXIBLE";
}

export interface EmployeeAssignment {
  id: string;
  employeeId: string;
  brandId: string;
  processId: string;
  /** true = regular owner (allocated in Pass 1); false = backup/floater (allocated in Pass 2 only on demand). */
  isPrimary: boolean;
}

export type Assignment = EmployeeAssignment;

export interface PublicHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  isActive: boolean;
}

export type Holiday = PublicHoliday;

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

export type Leave = LeaveRecord;

export interface RosterEntryAllocation {
  brandId: string;
  processId: string;
  isCover?: boolean;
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
  month: string; // YYYY-MM
  severity: ConflictSeverity;
  ruleCode: ConflictRuleCode;
  date: string; // YYYY-MM-DD
  brandId: string;
  processId: string;
  affectedEmployeeIds: string[];
  shortExplanation: string;
  fullExplanation: string;
  rippleBrands: string[];
  suggestedResolutions: BackupCandidate[];
  status: ConflictStatus;
}

export type Conflict = RosterConflict;

export interface GlobalSchedulingRule {
  id: string;
  category: "HARD" | "SOFT";
  key: string;
  label: string;
  description: string;
  mode: "STRICT" | "OVERRIDE_WITH_WARNING" | "ENABLED" | "DISABLED";
  options?: string[];
}

export type AssumptionCategory =
  | "Scheduling rules"
  | "Coverage and demand"
  | "Leaves and holidays"
  | "Allocation and backups"
  | "Data and system";

export type AssumptionStatus = "Configurable" | "Fixed" | "Planned";

export interface AssumptionItem {
  id: string;
  title: string;
  decision: string;
  rationale: string;
  configurableIn: string;
  category?: AssumptionCategory;
  status?: AssumptionStatus;
  configHref?: string;
}

export interface OrgSettings {
  organizationName: string;
  defaultMaxDailyWorkload: number;
  defaultMaxWorkingDaysPerWeek: number;
  defaultWeeklyOffDay: number;
  publishRequiresZeroHardConflicts: boolean;
}

// --- Pure Scheduling Engine Contracts (Phase 1) ---

export interface EngineSettings {
  weeklyOffMode: "STRICT" | "OVERRIDE_WITH_WARNING";
  minWeeklyOffsPer7Days: number;
  maxConsecutiveWorkingDays: number;
  defaultMaxDailyWorkload: number;
  unfairOffThreshold?: number;
}

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  weeklyOffMode: "STRICT",
  minWeeklyOffsPer7Days: 1,
  maxConsecutiveWorkingDays: 6,
  defaultMaxDailyWorkload: 3,
  unfairOffThreshold: 2,
};

export interface EngineInput {
  employees: Employee[];
  pods: Pod[];
  brands: Brand[];
  processes: Process[];
  calendars: OperatingCalendar[];
  rules: BrandProcessRule[];
  overrides: CoverageOverride[];
  assignments: EmployeeAssignment[];
  leaves: LeaveRecord[];
  holidays: PublicHoliday[];
  settings: EngineSettings;
}

export interface DemandSlot {
  date: string; // YYYY-MM-DD
  brandId: string;
  processId: string;
  requiredHeadcount: number;
}

export type AvailabilityStatus =
  | "AVAILABLE"
  | "PLANNED_LEAVE"
  | "COMP_OFF"
  | "UNAVAILABLE";

export type EngineCellStatus =
  | "WORKING"
  | "WEEKLY_OFF"
  | "PUBLIC_HOLIDAY"
  | "PLANNED_LEAVE"
  | "COMP_OFF"
  | "UNAVAILABLE";

export interface EngineRosterEntry {
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: EngineCellStatus;
  allocations: RosterEntryAllocation[];
  isManualOverride: boolean;
  compOffEligible: boolean;
  note?: string;
}

export interface EngineConflict {
  id: string;
  severity: ConflictSeverity;
  ruleCode: ConflictRuleCode;
  date: string; // YYYY-MM-DD
  brandId?: string;
  processId?: string;
  affectedEmployeeIds: string[];
  explanation: string;
  suggestedResolutions: string[];
}

export interface EngineBackupCandidate {
  employee: Employee;
  fitReasons: string[];
  newConflictsIfApplied: EngineConflict[];
  resolvesConflict: boolean;
  netHardConflictChange: number;
  isCrossTrainingOption: boolean;
}

export interface CoverSlotTarget {
  employeeId: string;
  date: string;
  brandId: string;
  processId: string;
}

export interface EngineCoverPlan {
  id: string;
  date: string;
  absentEmployeeId: string;
  covers: CoverSlotTarget[];
  employees: Employee[];
  slotCount: number;
  summaryLabel: string;
  fitReasons: string[];
  newConflictsIfApplied: EngineConflict[];
  netHardConflictChange: number;
  resolvesAll: boolean;
}

export type Change =
  | { type: "ADD_LEAVE"; leave: LeaveRecord }
  | { type: "REMOVE_LEAVE"; leaveId: string }
  | {
      type: "MANUAL_CELL_EDIT";
      employeeId: string;
      date: string;
      status: EngineCellStatus;
      allocations?: RosterEntryAllocation[];
      note?: string;
    }
  | { type: "UPDATE_MIN_HEADCOUNT"; ruleId: string; minHeadcount: number }
  | {
      type: "COVER_SLOT";
      employeeId: string;
      date: string;
      brandId: string;
      processId: string;
    }
  | {
      type: "COVER_PLAN";
      date: string;
      covers: CoverSlotTarget[];
    }
  | { type: "ADD_ASSIGNMENT"; assignment: EmployeeAssignment }
  | { type: "REMOVE_ASSIGNMENT"; assignmentId: string }
  | {
      type: "SET_WEEKLY_OFF";
      employeeId: string;
      weeklyOffDays: number[];
      weeklyOffMode?: "FIXED" | "FLEXIBLE";
    };

export interface RosterDiff {
  raised: EngineConflict[];
  resolved: EngineConflict[];
  unchanged: number;
}

export interface ValidationScope {
  dates?: string[];
  employeeIds?: string[];
  brandIds?: string[];
}

export interface RosterStats {
  workingDaysByEmployee: Record<string, number>;
  offsByEmployee: Record<string, number>;
  holidayDaysWorkedByEmployee: Record<string, number>;
  hardConflictCount: number;
  softConflictCount: number;
  slotsTotal: number;
  slotsFullyCovered: number;
  slotsAtMinimum: number;
  slotsGap: number;
}

