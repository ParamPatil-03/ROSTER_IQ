import { z } from "zod";
import type { ActivityEntry } from "@/store/rosterStore";
import type { OrgState, StoredMonthRoster } from "@/store/repository";

export const CURRENT_SCHEMA_VERSION = 1;
export const MAX_WORKSPACE_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

const IdStr = z.string().trim().min(1).max(80);
const NameStr = z.string().trim().min(1).max(120);
const TextStr = z.string().max(500);
const IsoDateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const IsoMonthStr = z.string().regex(/^\d{4}-\d{2}$/);
const WeekdayInt = z.number().int().min(0).max(6);

const PodSchema = z
  .object({
    id: IdStr,
    name: NameStr,
    leadEmployeeId: z.string().max(80),
    description: TextStr,
  })
  .strict();

const EmployeeSchema = z
  .object({
    id: IdStr,
    name: NameStr,
    email: z.string().trim().min(1).max(160),
    podId: IdStr,
    isPodLead: z.boolean(),
    active: z.boolean(),
    weeklyOffDays: z.array(WeekdayInt).max(7),
    preferredOffDays: z.array(WeekdayInt).max(7),
    maxWorkingDaysPerWeek: z.number().int().min(1).max(7),
    maxDailyWorkload: z.number().int().min(1).max(20).optional(),
    weeklyOffMode: z.enum(["FIXED", "FLEXIBLE"]).optional(),
  })
  .strict();

const ProcessSchema = z
  .object({
    id: IdStr,
    code: z.string().trim().min(1).max(16),
    name: NameStr,
    description: TextStr,
  })
  .strict();

const BrandSchema = z
  .object({
    id: IdStr,
    name: NameStr,
    podId: IdStr,
    active: z.boolean(),
    ownerModel: z.enum(["SINGLE_OWNER", "MULTI_OWNER"]),
  })
  .strict();

const CalendarSchema = z
  .object({
    id: IdStr,
    name: NameStr,
    workingWeekdays: z.array(WeekdayInt).min(1).max(7),
    excludePublicHolidays: z.boolean(),
    description: TextStr,
  })
  .strict();

const RuleSchema = z
  .object({
    id: IdStr,
    brandId: IdStr,
    processId: IdStr,
    calendarId: IdStr,
    minHeadcount: z.number().int().min(0).max(100),
    isActive: z.boolean(),
    workloadUnits: z.number().int().min(1).max(20).optional(),
  })
  .strict();

const OverrideSchema = z
  .object({
    id: IdStr,
    brandProcessRuleId: IdStr,
    overrideType: z.enum(["WEEKDAY", "SPECIFIC_DATE"]),
    weekday: WeekdayInt.optional(),
    specificDate: IsoDateStr.optional(),
    minHeadcount: z.number().int().min(0).max(100),
    note: TextStr.optional(),
  })
  .strict();

const AssignmentSchema = z
  .object({
    id: IdStr,
    employeeId: IdStr,
    brandId: IdStr,
    processId: IdStr,
    isPrimary: z.boolean(),
  })
  .strict();

const LeaveSchema = z
  .object({
    id: IdStr,
    employeeId: IdStr,
    type: z.enum(["PLANNED_LEAVE", "COMP_OFF", "UNAVAILABLE"]),
    startDate: IsoDateStr,
    endDate: IsoDateStr,
    status: z.enum(["APPROVED", "PENDING", "REJECTED"]),
    reason: TextStr,
  })
  .strict();

const HolidaySchema = z
  .object({
    id: IdStr,
    date: IsoDateStr,
    name: NameStr,
    isActive: z.boolean(),
  })
  .strict();

const EngineSettingsSchema = z
  .object({
    weeklyOffMode: z.enum(["STRICT", "OVERRIDE_WITH_WARNING"]),
    minWeeklyOffsPer7Days: z.number().int().min(0).max(7),
    maxConsecutiveWorkingDays: z.number().int().min(1).max(31),
    defaultMaxDailyWorkload: z.number().int().min(1).max(20),
    unfairOffThreshold: z.number().int().min(0).max(31).optional(),
  })
  .strict();

const OrgSettingsSchema = z
  .object({
    organizationName: NameStr,
    defaultMaxDailyWorkload: z.number().int().min(1).max(20),
    defaultMaxWorkingDaysPerWeek: z.number().int().min(1).max(7),
    defaultWeeklyOffDay: WeekdayInt,
    publishRequiresZeroHardConflicts: z.boolean(),
  })
  .strict();

const AssumptionSchema = z
  .object({
    id: IdStr,
    title: z.string().min(1).max(200),
    decision: z.string().max(1000),
    rationale: z.string().max(1000),
    configurableIn: z.string().max(200),
    category: z
      .enum([
        "Scheduling rules",
        "Coverage and demand",
        "Leaves and holidays",
        "Allocation and backups",
        "Data and system",
      ])
      .optional(),
    status: z.enum(["Configurable", "Fixed", "Planned"]).optional(),
    configHref: z.string().max(120).optional(),
  })
  .strict();

const OrgStateSchema = z
  .object({
    employees: z.array(EmployeeSchema).max(500),
    pods: z.array(PodSchema).max(100),
    brands: z.array(BrandSchema).max(300),
    processes: z.array(ProcessSchema).max(100),
    calendars: z.array(CalendarSchema).max(100),
    rules: z.array(RuleSchema).max(1000),
    overrides: z.array(OverrideSchema).max(1000),
    assignments: z.array(AssignmentSchema).max(3000),
    leaves: z.array(LeaveSchema).max(5000),
    holidays: z.array(HolidaySchema).max(500),
    settings: EngineSettingsSchema,
    orgSettings: OrgSettingsSchema,
    assumptions: z.array(AssumptionSchema).max(100),
  })
  .strict();

const RosterEntrySchema = z
  .object({
    employeeId: IdStr,
    date: IsoDateStr,
    status: z.enum([
      "WORKING",
      "WEEKLY_OFF",
      "PUBLIC_HOLIDAY",
      "PLANNED_LEAVE",
      "COMP_OFF",
      "UNAVAILABLE",
    ]),
    allocations: z
      .array(
        z
          .object({
            brandId: IdStr,
            processId: IdStr,
            isCover: z.boolean().optional(),
          })
          .strict()
      )
      .max(20),
    isManualOverride: z.boolean(),
    compOffEligible: z.boolean(),
    note: TextStr.optional(),
  })
  .strict();

const StoredMonthRosterSchema = z
  .object({
    status: z.enum(["NONE", "DRAFT", "PUBLISHED"]),
    entries: z.array(RosterEntrySchema).max(20000),
    generatedAt: z.number().int().min(0),
    generatedWith: z.string().max(64),
    isStale: z.boolean(),
    changedSincePublish: z.boolean(),
    publishNote: TextStr.optional(),
  })
  .strict();

const ActivityEntrySchema = z
  .object({
    id: IdStr,
    seq: z.number().int().min(0),
    actionType: z.string().min(1).max(60),
    roleLabel: z.string().min(1).max(120),
    summary: TextStr,
    raisedCount: z.number().int().min(0),
    resolvedCount: z.number().int().min(0),
  })
  .strict();

export const WorkspacePayloadSchema = z
  .object({
    schemaVersion: z.number().int().min(1),
    org: OrgStateSchema,
    rosters: z.record(IsoMonthStr, StoredMonthRosterSchema),
    activity: z.array(ActivityEntrySchema).max(200),
    seqCounter: z.number().int().min(1),
  })
  .strict();

export const PutWorkspaceBodySchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    state: WorkspacePayloadSchema,
  })
  .strict();

export interface WorkspacePayload {
  schemaVersion: number;
  org: OrgState;
  rosters: Record<string, Omit<StoredMonthRoster, "conflicts">>;
  activity: ActivityEntry[];
  seqCounter: number;
}

/**
 * Validates and migrates a persisted workspace payload.
 * Returns null if the data is malformed or cannot be migrated safely.
 */
export function migrateWorkspacePayload(raw: unknown): WorkspacePayload | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = { ...(raw as Record<string, unknown>) };
  if (candidate.schemaVersion === undefined) {
    candidate.schemaVersion = 1;
  }
  const parsed = WorkspacePayloadSchema.safeParse(candidate);
  if (!parsed.success) return null;
  return parsed.data as WorkspacePayload;
}
