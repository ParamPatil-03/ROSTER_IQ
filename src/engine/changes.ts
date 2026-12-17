import { computeAvailability } from "./availability";
import { applyCoverSlotToEntries } from "./cover";
import { dateInMonth, weekdayOf } from "./dates";
import { expandDemand } from "./demand";
import { generateRoster } from "./generator";
import type {
  Change,
  EngineConflict,
  EngineInput,
  EngineRosterEntry,
  RosterDiff,
} from "./types";
import { validateRoster } from "./validator";

export interface ApplyChangeResult {
  input: EngineInput;
  entries: EngineRosterEntry[];
  conflicts: EngineConflict[];
  diff: RosterDiff;
}

function cloneInput(input: EngineInput): EngineInput {
  return {
    ...input,
    employees: input.employees.map((e) => ({
      ...e,
      weeklyOffDays: [...e.weeklyOffDays],
      preferredOffDays: [...e.preferredOffDays],
    })),
    pods: input.pods.map((p) => ({ ...p })),
    brands: input.brands.map((b) => ({ ...b })),
    processes: input.processes.map((p) => ({ ...p })),
    calendars: input.calendars.map((c) => ({
      ...c,
      workingWeekdays: [...c.workingWeekdays],
    })),
    rules: input.rules.map((r) => ({ ...r })),
    overrides: input.overrides.map((o) => ({ ...o })),
    assignments: input.assignments.map((a) => ({ ...a })),
    leaves: input.leaves.map((l) => ({ ...l })),
    holidays: input.holidays.map((h) => ({ ...h })),
    settings: { ...input.settings },
  };
}

function cloneEntries(entries: EngineRosterEntry[]): EngineRosterEntry[] {
  return entries.map((e) => ({
    ...e,
    allocations: e.allocations.map((a) => ({ ...a })),
  }));
}

export function computeConflictDiff(
  before: EngineConflict[],
  after: EngineConflict[]
): RosterDiff {
  const beforeIds = new Set(before.map((c) => c.id));
  const afterIds = new Set(after.map((c) => c.id));

  const raised = after.filter((c) => !beforeIds.has(c.id));
  const resolved = before.filter((c) => !afterIds.has(c.id));
  const unchanged = after.filter((c) => beforeIds.has(c.id)).length;

  return { raised, resolved, unchanged };
}

/**
 * Applies a single immutable Change to `(input, entries)` and re-validates.
 * Never mutates arguments; returns updated `{ input, entries, conflicts, diff }`.
 */
export function applyChange(
  input: EngineInput,
  entries: EngineRosterEntry[],
  change: Change,
  month: string,
  options?: { beforeConflicts?: EngineConflict[] }
): ApplyChangeResult {
  const beforeConflicts =
    options?.beforeConflicts ?? validateRoster(input, entries, month);
  const nextInput = cloneInput(input);
  let nextEntries = cloneEntries(entries);

  switch (change.type) {
    case "ADD_LEAVE": {
      nextInput.leaves.push({ ...change.leave });
      if (change.leave.status === "APPROVED") {
        const availability = computeAvailability(nextInput, month);
        for (const ent of nextEntries) {
          if (
            ent.employeeId === change.leave.employeeId &&
            ent.date >= change.leave.startDate &&
            ent.date <= change.leave.endDate
          ) {
            const av = availability.get(ent.employeeId)?.get(ent.date);
            if (av && av !== "AVAILABLE") {
              ent.status = av;
              ent.allocations = [];
              ent.compOffEligible = false;
              ent.note = change.leave.reason;
            }
          }
        }
      }
      break;
    }

    case "REMOVE_LEAVE": {
      const removed = nextInput.leaves.find((l) => l.id === change.leaveId);
      nextInput.leaves = nextInput.leaves.filter(
        (l) => l.id !== change.leaveId
      );
      if (removed) {
        const fresh = generateRoster(nextInput, month, {
          preservedOverrides: nextEntries.filter((e) => e.isManualOverride),
        });
        const freshByKey = new Map(
          fresh.entries.map((e) => [`${e.employeeId}|${e.date}`, e])
        );
        nextEntries = nextEntries.map((ent) => {
          if (
            ent.employeeId === removed.employeeId &&
            !ent.isManualOverride &&
            dateInMonth(ent.date, month) &&
            ent.date >= removed.startDate &&
            ent.date <= removed.endDate
          ) {
            return freshByKey.get(`${ent.employeeId}|${ent.date}`) ?? ent;
          }
          return ent;
        });
      }
      break;
    }

    case "MANUAL_CELL_EDIT": {
      const idx = nextEntries.findIndex(
        (e) => e.employeeId === change.employeeId && e.date === change.date
      );
      const isWorking = change.status === "WORKING";
      const updated: EngineRosterEntry = {
        employeeId: change.employeeId,
        date: change.date,
        status: change.status,
        allocations: isWorking
          ? (change.allocations ?? (idx >= 0 ? nextEntries[idx].allocations : [])).map(
              (a) => ({ ...a })
            )
          : [],
        isManualOverride: true,
        compOffEligible:
          isWorking &&
          nextInput.holidays.some(
            (h) => h.isActive && h.date === change.date
          ),
        note: change.note,
      };
      if (idx >= 0) nextEntries[idx] = updated;
      else nextEntries.push(updated);
      break;
    }

    case "UPDATE_MIN_HEADCOUNT": {
      const rule = nextInput.rules.find((r) => r.id === change.ruleId);
      if (rule) {
        rule.minHeadcount = Math.max(0, change.minHeadcount);
      }
      break;
    }

    case "COVER_SLOT": {
      nextEntries = applyCoverSlotToEntries(
        nextInput,
        nextEntries,
        {
          employeeId: change.employeeId,
          date: change.date,
          brandId: change.brandId,
          processId: change.processId,
        },
        month
      );
      break;
    }

    case "COVER_PLAN": {
      for (const c of change.covers) {
        nextEntries = applyCoverSlotToEntries(nextInput, nextEntries, c, month);
      }
      break;
    }

    case "ADD_ASSIGNMENT": {
      const exists = nextInput.assignments.some(
        (a) =>
          a.employeeId === change.assignment.employeeId &&
          a.brandId === change.assignment.brandId &&
          a.processId === change.assignment.processId
      );
      if (!exists) {
        nextInput.assignments.push({ ...change.assignment });
      }
      break;
    }

    case "REMOVE_ASSIGNMENT": {
      nextInput.assignments = nextInput.assignments.filter(
        (a) => a.id !== change.assignmentId
      );
      break;
    }

    case "SET_WEEKLY_OFF": {
      const emp = nextInput.employees.find((e) => e.id === change.employeeId);
      if (emp) {
        emp.weeklyOffDays = [...change.weeklyOffDays];
        if (change.weeklyOffMode) emp.weeklyOffMode = change.weeklyOffMode;
        const demand = expandDemand(nextInput, month);
        const demandSet = new Set(
          demand.map((s) => `${s.date}|${s.brandId}|${s.processId}`)
        );
        const myAsg = nextInput.assignments.filter(
          (a) => a.employeeId === emp.id
        );
        const cap =
          emp.maxDailyWorkload ?? nextInput.settings.defaultMaxDailyWorkload;

        for (const ent of nextEntries) {
          if (ent.employeeId !== emp.id || ent.isManualOverride) continue;
          const isOff = emp.weeklyOffDays.includes(weekdayOf(ent.date));
          if (isOff && ent.status === "WORKING") {
            ent.status = "WEEKLY_OFF";
            ent.allocations = [];
            ent.compOffEligible = false;
          } else if (!isOff && ent.status === "WEEKLY_OFF") {
            ent.status = "WORKING";
            ent.allocations = myAsg
              .filter((a) =>
                demandSet.has(`${ent.date}|${a.brandId}|${a.processId}`)
              )
              .slice(0, cap)
              .map((a) => ({ brandId: a.brandId, processId: a.processId }));
          }
        }
      }
      break;
    }
  }

  const conflicts = validateRoster(nextInput, nextEntries, month);
  const diff = computeConflictDiff(beforeConflicts, conflicts);

  return { input: nextInput, entries: nextEntries, conflicts, diff };
}

/**
 * Regenerates the month's roster while preserving all entries marked `isManualOverride = true`,
 * then validates and returns the updated entries, conflicts, and stats.
 */
export function regenerateRoster(
  input: EngineInput,
  existingEntries: EngineRosterEntry[],
  month: string
) {
  const preservedOverrides = existingEntries.filter((e) => e.isManualOverride);
  return generateRoster(input, month, { preservedOverrides });
}
