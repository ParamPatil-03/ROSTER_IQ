import { computeAvailability } from "./availability";
import { monthDates } from "./dates";
import { expandDemand } from "./demand";
import { planWeeklyOffs } from "./offPlanner";
import type {
  DemandSlot,
  EngineCellStatus,
  EngineConflict,
  EngineInput,
  EngineRosterEntry,
  RosterStats,
} from "./types";
import { validateRoster } from "./validator";

export interface GenerateRosterOptions {
  preservedOverrides?: EngineRosterEntry[];
}

export interface GenerateRosterResult {
  entries: EngineRosterEntry[];
  conflicts: EngineConflict[];
  stats: RosterStats;
}

/**
 * Deterministic monthly roster generator.
 * Steps:
 * 1. Expand demand, compute availability, and plan weekly offs.
 * 2. Initialize baseline daily status per active employee.
 * 3. Pull in PUBLIC_HOLIDAY (and WEEKLY_OFF in OVERRIDE_WITH_WARNING mode)
 *    candidates for under-staffed open slots, most-constrained slots first.
 * 4. Allocate WORKING employees to open assigned slots within daily workload caps
 *    (scarcest slots first).
 * 5. Validate finished entries via `validateRoster` (single conflict truth).
 */
export function generateRoster(
  input: EngineInput,
  month: string,
  options?: GenerateRosterOptions
): GenerateRosterResult {
  const dates = monthDates(month);
  const demand = expandDemand(input, month);
  const availability = computeAvailability(input, month);
  const weeklyOffs = planWeeklyOffs(input, month, availability, demand);

  const activeEmployees = input.employees
    .filter((e) => e.active)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const activeHolidays = new Set(
    input.holidays.filter((h) => h.isActive).map((h) => h.date)
  );

  // Rule workload units lookup
  const ruleUnits = new Map<string, number>();
  for (const r of input.rules) {
    if (!r.isActive) continue;
    ruleUnits.set(`${r.brandId}|${r.processId}`, r.workloadUnits ?? 1);
  }

  // Assignments by employee and by slot
  const empAssignments = new Map<
    string,
    { brandId: string; processId: string; isPrimary: boolean }[]
  >();
  const slotAssignments = new Map<
    string,
    { employeeId: string; isPrimary: boolean }[]
  >();
  for (const emp of activeEmployees) {
    empAssignments.set(emp.id, []);
  }
  for (const a of input.assignments) {
    if (!empAssignments.has(a.employeeId)) continue;
    empAssignments.get(a.employeeId)!.push({
      brandId: a.brandId,
      processId: a.processId,
      isPrimary: a.isPrimary,
    });
    const sk = `${a.brandId}|${a.processId}`;
    const list = slotAssignments.get(sk);
    if (list) list.push({ employeeId: a.employeeId, isPrimary: a.isPrimary });
    else slotAssignments.set(sk, [{ employeeId: a.employeeId, isPrimary: a.isPrimary }]);
  }

  // Preserved manual overrides lookup (for regenerateRoster)
  const overrideMap = new Map<string, EngineRosterEntry>();
  for (const ov of options?.preservedOverrides ?? []) {
    if (ov.isManualOverride) {
      overrideMap.set(`${ov.employeeId}|${ov.date}`, {
        ...ov,
        allocations: ov.allocations.map((a) => ({ ...a })),
      });
    }
  }

  // Step 2: Baseline status per active employee and date
  const entryMap = new Map<string, EngineRosterEntry>();
  const workingDaysCount = new Map<string, number>();
  const specialDaysWorked = new Map<string, number>(); // holiday or weekly-off overrides

  for (const emp of activeEmployees) {
    workingDaysCount.set(emp.id, 0);
    specialDaysWorked.set(emp.id, 0);
  }

  for (const emp of activeEmployees) {
    const empAvail = availability.get(emp.id);
    const empOffs = weeklyOffs.get(emp.id);

    for (const date of dates) {
      const key = `${emp.id}|${date}`;
      const preserved = overrideMap.get(key);
      if (preserved) {
        entryMap.set(key, preserved);
        if (preserved.status === "WORKING") {
          workingDaysCount.set(emp.id, (workingDaysCount.get(emp.id) ?? 0) + 1);
          if (preserved.compOffEligible) {
            specialDaysWorked.set(
              emp.id,
              (specialDaysWorked.get(emp.id) ?? 0) + 1
            );
          }
        }
        continue;
      }

      const avail = empAvail?.get(date) ?? "AVAILABLE";
      let status: EngineCellStatus;
      if (avail !== "AVAILABLE") {
        status = avail;
      } else if (empOffs?.has(date)) {
        // Holiday on a weekly off counts as WEEKLY_OFF
        status = "WEEKLY_OFF";
      } else if (activeHolidays.has(date)) {
        status = "PUBLIC_HOLIDAY";
      } else {
        status = "WORKING";
        workingDaysCount.set(emp.id, (workingDaysCount.get(emp.id) ?? 0) + 1);
      }

      entryMap.set(key, {
        employeeId: emp.id,
        date,
        status,
        allocations: [],
        isManualOverride: false,
        compOffEligible: false,
      });
    }
  }

  // Index demand by date
  const demandByDate = new Map<string, DemandSlot[]>();
  for (const slot of demand) {
    const list = demandByDate.get(slot.date);
    if (list) list.push(slot);
    else demandByDate.set(slot.date, [slot]);
  }

  // Helper: number of eligible (non-hard-unavailable) active employees for a slot on a date
  function countEligibleForSlot(slot: DemandSlot): number {
    const list = slotAssignments.get(`${slot.brandId}|${slot.processId}`) ?? [];
    let count = 0;
    for (const item of list) {
      if ((availability.get(item.employeeId)?.get(slot.date) ?? "AVAILABLE") === "AVAILABLE") {
        count += 1;
      }
    }
    return count;
  }

  // Step 3: Pull in PUBLIC_HOLIDAY (and WEEKLY_OFF if OVERRIDE_WITH_WARNING) candidates
  const allowWeeklyOffOverride =
    input.settings.weeklyOffMode === "OVERRIDE_WITH_WARNING";

  for (const date of dates) {
    const daySlots = [...(demandByDate.get(date) ?? [])].sort((a, b) => {
      const ea = countEligibleForSlot(a);
      const eb = countEligibleForSlot(b);
      if (ea !== eb) return ea - eb;
      if (a.brandId !== b.brandId) return a.brandId < b.brandId ? -1 : 1;
      return a.processId < b.processId ? -1 : a.processId > b.processId ? 1 : 0;
    });

    for (const slot of daySlots) {
      const sk = `${slot.brandId}|${slot.processId}`;
      const assigned = slotAssignments.get(sk) ?? [];
      let workingCount = 0;
      for (const item of assigned) {
        const ent = entryMap.get(`${item.employeeId}|${date}`);
        if (ent?.status === "WORKING") workingCount += 1;
      }
      if (workingCount >= slot.requiredHeadcount) continue;

      // Candidate pool: a) PUBLIC_HOLIDAY first, then b) WEEKLY_OFF (only in OVERRIDE_WITH_WARNING)
      const rankPool = (targetStatus: "PUBLIC_HOLIDAY" | "WEEKLY_OFF") =>
        assigned
          .filter((item) => {
            const ent = entryMap.get(`${item.employeeId}|${date}`);
            return ent && !ent.isManualOverride && ent.status === targetStatus;
          })
          .sort((a, b) => {
            if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
            const sa = specialDaysWorked.get(a.employeeId) ?? 0;
            const sb = specialDaysWorked.get(b.employeeId) ?? 0;
            if (sa !== sb) return sa - sb;
            const wa = workingDaysCount.get(a.employeeId) ?? 0;
            const wb = workingDaysCount.get(b.employeeId) ?? 0;
            if (wa !== wb) return wa - wb;
            return a.employeeId < b.employeeId ? -1 : 1;
          });

      const holidayCandidates = rankPool("PUBLIC_HOLIDAY");
      for (const cand of holidayCandidates) {
        if (workingCount >= slot.requiredHeadcount) break;
        const ent = entryMap.get(`${cand.employeeId}|${date}`)!;
        ent.status = "WORKING";
        ent.compOffEligible = true;
        ent.note = "Scheduled on public holiday (comp-off eligible)";
        workingCount += 1;
        workingDaysCount.set(
          cand.employeeId,
          (workingDaysCount.get(cand.employeeId) ?? 0) + 1
        );
        specialDaysWorked.set(
          cand.employeeId,
          (specialDaysWorked.get(cand.employeeId) ?? 0) + 1
        );
      }

      if (workingCount < slot.requiredHeadcount && allowWeeklyOffOverride) {
        const offCandidates = rankPool("WEEKLY_OFF");
        for (const cand of offCandidates) {
          if (workingCount >= slot.requiredHeadcount) break;
          const ent = entryMap.get(`${cand.employeeId}|${date}`)!;
          ent.status = "WORKING";
          ent.note = "Weekly off overridden to meet coverage";
          workingCount += 1;
          workingDaysCount.set(
            cand.employeeId,
            (workingDaysCount.get(cand.employeeId) ?? 0) + 1
          );
          specialDaysWorked.set(
            cand.employeeId,
            (specialDaysWorked.get(cand.employeeId) ?? 0) + 1
          );
        }
      }
    }
  }

  // Step 4: Two-pass allocation per date within daily workload caps
  // Pass 1: allocate WORKING employees to their isPrimary = true open slots (scarcest first).
  // Pass 2: for slots still below requiredHeadcount, allocate WORKING non-primary (backup)
  //         employees ranked by fewest units allocated that day, fewest days worked, then id.
  const usedUnitsByEmpDate = new Map<string, number>();
  for (const emp of activeEmployees) {
    for (const date of dates) {
      const ent = entryMap.get(`${emp.id}|${date}`)!;
      if (ent.isManualOverride && ent.status === "WORKING") {
        let u = 0;
        for (const a of ent.allocations) {
          u += ruleUnits.get(`${a.brandId}|${a.processId}`) ?? 1;
        }
        usedUnitsByEmpDate.set(`${emp.id}|${date}`, u);
      } else {
        usedUnitsByEmpDate.set(`${emp.id}|${date}`, 0);
      }
    }
  }

  for (const date of dates) {
    const daySlots = [...(demandByDate.get(date) ?? [])].sort((a, b) => {
      const ea = countEligibleForSlot(a);
      const eb = countEligibleForSlot(b);
      if (ea !== eb) return ea - eb;
      if (a.brandId !== b.brandId) return a.brandId < b.brandId ? -1 : 1;
      return a.processId < b.processId ? -1 : a.processId > b.processId ? 1 : 0;
    });

    // Pass 1: primary assignments
    for (const slot of daySlots) {
      const units = ruleUnits.get(`${slot.brandId}|${slot.processId}`) ?? 1;
      const primaries = (slotAssignments.get(`${slot.brandId}|${slot.processId}`) ?? [])
        .filter((a) => a.isPrimary)
        .sort((a, b) => (a.employeeId < b.employeeId ? -1 : 1));

      for (const asg of primaries) {
        const key = `${asg.employeeId}|${date}`;
        const ent = entryMap.get(key);
        if (!ent || ent.isManualOverride || ent.status !== "WORKING") continue;

        const emp = activeEmployees.find((e) => e.id === asg.employeeId)!;
        const cap = emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
        const used = usedUnitsByEmpDate.get(key) ?? 0;
        if (used + units <= cap) {
          ent.allocations.push({ brandId: slot.brandId, processId: slot.processId });
          usedUnitsByEmpDate.set(key, used + units);
        }
      }
    }

    // Pass 2: backup (non-primary) assignments only for slots still below requiredHeadcount
    for (const slot of daySlots) {
      const sk = `${slot.brandId}|${slot.processId}`;
      const units = ruleUnits.get(sk) ?? 1;
      const assigned = slotAssignments.get(sk) ?? [];

      let covered = 0;
      for (const asg of assigned) {
        const ent = entryMap.get(`${asg.employeeId}|${date}`);
        if (
          ent?.status === "WORKING" &&
          ent.allocations.some(
            (a) => a.brandId === slot.brandId && a.processId === slot.processId
          )
        ) {
          covered += 1;
        }
      }
      if (covered >= slot.requiredHeadcount) continue;

      const backups = assigned
        .filter((a) => !a.isPrimary)
        .filter((a) => {
          const key = `${a.employeeId}|${date}`;
          const ent = entryMap.get(key);
          if (!ent || ent.isManualOverride || ent.status !== "WORKING") return false;
          if (
            ent.allocations.some(
              (x) => x.brandId === slot.brandId && x.processId === slot.processId
            )
          ) {
            return false;
          }
          const emp = activeEmployees.find((e) => e.id === a.employeeId)!;
          const cap = emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
          return (usedUnitsByEmpDate.get(key) ?? 0) + units <= cap;
        })
        .sort((a, b) => {
          const ua = usedUnitsByEmpDate.get(`${a.employeeId}|${date}`) ?? 0;
          const ub = usedUnitsByEmpDate.get(`${b.employeeId}|${date}`) ?? 0;
          if (ua !== ub) return ua - ub;
          const wa = workingDaysCount.get(a.employeeId) ?? 0;
          const wb = workingDaysCount.get(b.employeeId) ?? 0;
          if (wa !== wb) return wa - wb;
          return a.employeeId < b.employeeId ? -1 : 1;
        });

      for (const bk of backups) {
        if (covered >= slot.requiredHeadcount) break;
        const key = `${bk.employeeId}|${date}`;
        const ent = entryMap.get(key)!;
        const used = usedUnitsByEmpDate.get(key) ?? 0;
        const emp = activeEmployees.find((e) => e.id === bk.employeeId)!;
        const cap = emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
        if (used + units > cap) continue;

        ent.allocations.push({ brandId: slot.brandId, processId: slot.processId });
        usedUnitsByEmpDate.set(key, used + units);
        covered += 1;
      }
    }
  }

  // Collect entries in deterministic order (employeeId, date)
  const entries: EngineRosterEntry[] = [];
  for (const emp of activeEmployees) {
    for (const date of dates) {
      entries.push(entryMap.get(`${emp.id}|${date}`)!);
    }
  }

  // Step 5: Single conflict truth from validator
  const conflicts = validateRoster(input, entries, month);

  // Step 6: Compute stats
  const workingDaysByEmployee: Record<string, number> = {};
  const offsByEmployee: Record<string, number> = {};
  const holidayDaysWorkedByEmployee: Record<string, number> = {};

  for (const emp of activeEmployees) {
    workingDaysByEmployee[emp.id] = 0;
    offsByEmployee[emp.id] = 0;
    holidayDaysWorkedByEmployee[emp.id] = 0;
  }

  const workingSlotCounts = new Map<string, number>();
  for (const ent of entries) {
    if (ent.status === "WORKING") {
      workingDaysByEmployee[ent.employeeId] += 1;
      if (activeHolidays.has(ent.date) || ent.compOffEligible) {
        holidayDaysWorkedByEmployee[ent.employeeId] += 1;
      }
      for (const alloc of ent.allocations) {
        const k = `${ent.date}|${alloc.brandId}|${alloc.processId}`;
        workingSlotCounts.set(k, (workingSlotCounts.get(k) ?? 0) + 1);
      }
    } else {
      offsByEmployee[ent.employeeId] += 1;
    }
  }

  let slotsFullyCovered = 0;
  let slotsAtMinimum = 0;
  let slotsGap = 0;
  for (const slot of demand) {
    const cov =
      workingSlotCounts.get(`${slot.date}|${slot.brandId}|${slot.processId}`) ??
      0;
    if (cov < slot.requiredHeadcount) slotsGap += 1;
    else if (cov === slot.requiredHeadcount) {
      slotsAtMinimum += 1;
      slotsFullyCovered += 1;
    } else {
      slotsFullyCovered += 1;
    }
  }

  const stats: RosterStats = {
    workingDaysByEmployee,
    offsByEmployee,
    holidayDaysWorkedByEmployee,
    hardConflictCount: conflicts.filter((c) => c.severity === "HARD").length,
    softConflictCount: conflicts.filter((c) => c.severity === "SOFT").length,
    slotsTotal: demand.length,
    slotsFullyCovered,
    slotsAtMinimum,
    slotsGap,
  };

  return { entries, conflicts, stats };
}
