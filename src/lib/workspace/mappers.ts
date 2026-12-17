import { validateRoster } from "@/engine";
import type {
  AssumptionItem,
  Brand,
  BrandProcessRule,
  CoverageOverride,
  Employee,
  EmployeeAssignment,
  EngineRosterEntry,
  EngineSettings,
  LeaveRecord,
  OperatingCalendar,
  OrgSettings,
  Pod,
  Process,
  PublicHoliday,
  RosterRunStatus,
} from "@/engine/types";
import type { ActivityEntry } from "@/store/rosterStore";
import type { OrgState, StoredMonthRoster } from "@/store/repository";
import { orgToEngineInput } from "@/store/rosterStore";
import { CURRENT_SCHEMA_VERSION, type WorkspacePayload } from "./schema";

export interface DbWorkspacePayload {
  pods: Array<{
    id: string;
    name: string;
    lead_employee_id: string;
    description: string;
  }>;
  employees: Array<{
    id: string;
    name: string;
    email: string;
    pod_id: string;
    is_pod_lead: boolean;
    active: boolean;
    weekly_off_days: number[];
    preferred_off_days: number[];
    max_working_days_per_week: number;
    max_daily_workload: number;
    weekly_off_mode: "FIXED" | "FLEXIBLE";
  }>;
  processes: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
  }>;
  brands: Array<{
    id: string;
    name: string;
    pod_id: string;
    active: boolean;
    owner_model: "SINGLE_OWNER" | "MULTI_OWNER";
  }>;
  calendars: Array<{
    id: string;
    name: string;
    working_weekdays: number[];
    exclude_public_holidays: boolean;
    description: string;
  }>;
  brand_process_rules: Array<{
    id: string;
    brand_id: string;
    process_id: string;
    calendar_id: string;
    min_headcount: number;
    is_active: boolean;
    workload_units: number;
  }>;
  coverage_overrides: Array<{
    id: string;
    brand_process_rule_id: string;
    override_type: "WEEKDAY" | "SPECIFIC_DATE";
    weekday: number | null;
    specific_date: string | null;
    min_headcount: number;
    note: string | null;
  }>;
  assignments: Array<{
    id: string;
    employee_id: string;
    brand_id: string;
    process_id: string;
    is_primary: boolean;
  }>;
  leaves: Array<{
    id: string;
    employee_id: string;
    type: "PLANNED_LEAVE" | "COMP_OFF" | "UNAVAILABLE";
    start_date: string;
    end_date: string;
    status: "APPROVED" | "PENDING" | "REJECTED";
    reason: string;
  }>;
  holidays: Array<{
    id: string;
    date: string;
    name: string;
    is_active: boolean;
  }>;
  settings: {
    engine_settings: EngineSettings;
    org_settings: OrgSettings;
    assumptions: AssumptionItem[];
    schema_version: number;
  };
  roster_months: Array<{
    month: string;
    status: RosterRunStatus;
    entries: EngineRosterEntry[];
    generated_with: string;
    generated_at_counter: number;
    changed_since_publish: boolean;
    publish_note: string | null;
  }>;
  activity_log: Array<{
    id: string;
    seq: number;
    action_type: string;
    role_label: string;
    summary: string;
    raised_count: number;
    resolved_count: number;
  }>;
}

/**
 * Pure mapper: converts validated WorkspacePayload -> relational DB payload
 * accepted by Postgres `save_workspace(...)`. Conflicts are intentionally omitted.
 */
export function stateToDbPayload(state: WorkspacePayload): DbWorkspacePayload {
  const { org, rosters, activity } = state;
  return {
    pods: org.pods.map((p) => ({
      id: p.id,
      name: p.name,
      lead_employee_id: p.leadEmployeeId,
      description: p.description,
    })),
    employees: org.employees.map((e) => ({
      id: e.id,
      name: e.name,
      email: e.email,
      pod_id: e.podId,
      is_pod_lead: e.isPodLead,
      active: e.active,
      weekly_off_days: [...e.weeklyOffDays],
      preferred_off_days: [...e.preferredOffDays],
      max_working_days_per_week: e.maxWorkingDaysPerWeek,
      max_daily_workload: e.maxDailyWorkload ?? org.settings.defaultMaxDailyWorkload,
      weekly_off_mode: e.weeklyOffMode ?? "FIXED",
    })),
    processes: org.processes.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      description: p.description,
    })),
    brands: org.brands.map((b) => ({
      id: b.id,
      name: b.name,
      pod_id: b.podId,
      active: b.active,
      owner_model: b.ownerModel,
    })),
    calendars: org.calendars.map((c) => ({
      id: c.id,
      name: c.name,
      working_weekdays: [...c.workingWeekdays],
      exclude_public_holidays: c.excludePublicHolidays,
      description: c.description,
    })),
    brand_process_rules: org.rules.map((r) => ({
      id: r.id,
      brand_id: r.brandId,
      process_id: r.processId,
      calendar_id: r.calendarId,
      min_headcount: r.minHeadcount,
      is_active: r.isActive,
      workload_units: r.workloadUnits ?? 1,
    })),
    coverage_overrides: org.overrides.map((o) => ({
      id: o.id,
      brand_process_rule_id: o.brandProcessRuleId,
      override_type: o.overrideType,
      weekday: o.weekday ?? null,
      specific_date: o.specificDate ?? null,
      min_headcount: o.minHeadcount,
      note: o.note ?? null,
    })),
    assignments: org.assignments.map((a) => ({
      id: a.id,
      employee_id: a.employeeId,
      brand_id: a.brandId,
      process_id: a.processId,
      is_primary: a.isPrimary,
    })),
    leaves: org.leaves.map((l) => ({
      id: l.id,
      employee_id: l.employeeId,
      type: l.type,
      start_date: l.startDate,
      end_date: l.endDate,
      status: l.status,
      reason: l.reason,
    })),
    holidays: org.holidays.map((h) => ({
      id: h.id,
      date: h.date,
      name: h.name,
      is_active: h.isActive,
    })),
    settings: {
      engine_settings: { ...org.settings },
      org_settings: { ...org.orgSettings },
      assumptions: org.assumptions.map((a) => ({ ...a })),
      schema_version: state.schemaVersion ?? CURRENT_SCHEMA_VERSION,
    },
    roster_months: Object.entries(rosters).map(([month, r]) => ({
      month,
      status: r.status,
      entries: r.entries,
      generated_with: r.generatedWith,
      generated_at_counter: r.generatedAt,
      changed_since_publish: r.changedSincePublish,
      publish_note: r.publishNote ?? null,
    })),
    activity_log: activity.slice(0, 200).map((a) => ({
      id: a.id,
      seq: a.seq,
      action_type: a.actionType,
      role_label: a.roleLabel,
      summary: a.summary,
      raised_count: a.raisedCount,
      resolved_count: a.resolvedCount,
    })),
  };
}

/**
 * Pure mapper: converts DB rows -> WorkspacePayload + revalidated StoredMonthRoster map.
 */
export function dbRowsToState(db: DbWorkspacePayload): {
  payload: WorkspacePayload;
  rostersWithConflicts: Record<string, StoredMonthRoster>;
} {
  const pods: Pod[] = db.pods.map((p) => ({
    id: p.id,
    name: p.name,
    leadEmployeeId: p.lead_employee_id,
    description: p.description,
  }));

  const employees: Employee[] = db.employees.map((e) => ({
    id: e.id,
    name: e.name,
    email: e.email,
    podId: e.pod_id,
    isPodLead: e.is_pod_lead,
    active: e.active,
    weeklyOffDays: [...e.weekly_off_days],
    preferredOffDays: [...e.preferred_off_days],
    maxWorkingDaysPerWeek: e.max_working_days_per_week,
    maxDailyWorkload: e.max_daily_workload,
    weeklyOffMode: e.weekly_off_mode,
  }));

  const processes: Process[] = db.processes.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
  }));

  const brands: Brand[] = db.brands.map((b) => ({
    id: b.id,
    name: b.name,
    podId: b.pod_id,
    active: b.active,
    ownerModel: b.owner_model,
  }));

  const calendars: OperatingCalendar[] = db.calendars.map((c) => ({
    id: c.id,
    name: c.name,
    workingWeekdays: [...c.working_weekdays],
    excludePublicHolidays: c.exclude_public_holidays,
    description: c.description,
  }));

  const rules: BrandProcessRule[] = db.brand_process_rules.map((r) => ({
    id: r.id,
    brandId: r.brand_id,
    processId: r.process_id,
    calendarId: r.calendar_id,
    minHeadcount: r.min_headcount,
    isActive: r.is_active,
    workloadUnits: r.workload_units,
  }));

  const overrides: CoverageOverride[] = db.coverage_overrides.map((o) => ({
    id: o.id,
    brandProcessRuleId: o.brand_process_rule_id,
    overrideType: o.override_type,
    ...(o.weekday !== null ? { weekday: o.weekday } : {}),
    ...(o.specific_date !== null ? { specificDate: o.specific_date } : {}),
    minHeadcount: o.min_headcount,
    ...(o.note !== null ? { note: o.note } : {}),
  }));

  const assignments: EmployeeAssignment[] = db.assignments.map((a) => ({
    id: a.id,
    employeeId: a.employee_id,
    brandId: a.brand_id,
    processId: a.process_id,
    isPrimary: a.is_primary,
  }));

  const leaves: LeaveRecord[] = db.leaves.map((l) => ({
    id: l.id,
    employeeId: l.employee_id,
    type: l.type,
    startDate: l.start_date,
    endDate: l.end_date,
    status: l.status,
    reason: l.reason,
  }));

  const holidays: PublicHoliday[] = db.holidays.map((h) => ({
    id: h.id,
    date: h.date,
    name: h.name,
    isActive: h.is_active,
  }));

  const org: OrgState = {
    pods,
    employees,
    processes,
    brands,
    calendars,
    rules,
    overrides,
    assignments,
    leaves,
    holidays,
    settings: db.settings.engine_settings,
    orgSettings: db.settings.org_settings,
    assumptions: db.settings.assumptions,
  };

  const engineInput = orgToEngineInput(org);
  const rosters: WorkspacePayload["rosters"] = {};
  const rostersWithConflicts: Record<string, StoredMonthRoster> = {};

  for (const r of db.roster_months) {
    const base = {
      status: r.status,
      entries: r.entries,
      generatedAt: r.generated_at_counter,
      generatedWith: r.generated_with,
      isStale: r.generated_with !== "",
      changedSincePublish: r.changed_since_publish,
      ...(r.publish_note ? { publishNote: r.publish_note } : {}),
    };
    rosters[r.month] = { ...base, isStale: false };
    rostersWithConflicts[r.month] = {
      ...base,
      isStale: false,
      conflicts: validateRoster(engineInput, r.entries, r.month),
    };
  }

  const activity: ActivityEntry[] = [...db.activity_log]
    .sort((a, b) => b.seq - a.seq)
    .slice(0, 200)
    .map((a) => ({
      id: a.id,
      seq: a.seq,
      actionType: a.action_type,
      roleLabel: a.role_label,
      summary: a.summary,
      raisedCount: a.raised_count,
      resolvedCount: a.resolved_count,
    }));

  const maxSeq = Math.max(
    1,
    ...activity.map((a) => a.seq),
    ...db.roster_months.map((r) => r.generated_at_counter)
  );

  return {
    payload: {
      schemaVersion: db.settings.schema_version ?? CURRENT_SCHEMA_VERSION,
      org,
      rosters,
      activity,
      seqCounter: maxSeq,
    },
    rostersWithConflicts,
  };
}
