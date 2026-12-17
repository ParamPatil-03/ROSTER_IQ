import { computeAvailability } from "./availability";
import { applyCoverSlotToEntries } from "./cover";
import { expandDemand } from "./demand";
import type {
  CoverSlotTarget,
  DemandSlot,
  Employee,
  EngineCoverPlan,
  EngineInput,
  EngineRosterEntry,
} from "./types";
import { validateRoster } from "./validator";

/**
 * Finds ranked bulk cover plans covering ALL gapped slots for `absentEmployeeId` on `date`.
 * Tries single-employee plans first (respecting workload caps), then two-employee pairs.
 * Every plan is simulated using the exact same `applyCoverSlotToEntries` helper as `COVER_SLOT`.
 */
export function findCoverPlans(
  absentEmployeeId: string,
  date: string,
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): EngineCoverPlan[] {
  const demand = expandDemand(input, month).filter((s) => s.date === date);
  const availability = computeAvailability(input, month);
  const brandById = new Map(input.brands.map((b) => [b.id, b]));
  const procById = new Map(input.processes.map((p) => [p.id, p]));

  const ruleUnits = new Map<string, number>();
  for (const r of input.rules) {
    if (r.isActive) {
      ruleUnits.set(`${r.brandId}|${r.processId}`, r.workloadUnits ?? 1);
    }
  }

  // Count current working coverage on `date`
  const workingCountBySlot = new Map<string, number>();
  const workingDaysByEmp = new Map<string, number>();
  const entryByEmpDate = new Map<string, EngineRosterEntry>();
  for (const ent of entries) {
    entryByEmpDate.set(`${ent.employeeId}|${ent.date}`, ent);
    if (ent.status === "WORKING") {
      workingDaysByEmp.set(
        ent.employeeId,
        (workingDaysByEmp.get(ent.employeeId) ?? 0) + 1
      );
      if (ent.date === date) {
        for (const a of ent.allocations) {
          const k = `${a.brandId}|${a.processId}`;
          workingCountBySlot.set(k, (workingCountBySlot.get(k) ?? 0) + 1);
        }
      }
    }
  }

  const absentAssigned = new Set(
    input.assignments
      .filter((a) => a.employeeId === absentEmployeeId)
      .map((a) => `${a.brandId}|${a.processId}`)
  );

  const gappedSlots: DemandSlot[] = demand.filter((slot) => {
    const k = `${slot.brandId}|${slot.processId}`;
    if (!absentAssigned.has(k)) return false;
    return (workingCountBySlot.get(k) ?? 0) < slot.requiredHeadcount;
  });

  if (gappedSlots.length === 0) return [];

  // Precompute baseline conflicts on `date`
  const beforeDateConflicts = validateRoster(input, entries, month, {
    dates: [date],
  });
  const beforeIds = new Set(beforeDateConflicts.map((c) => c.id));
  const beforeHardCount = beforeDateConflicts.filter(
    (c) => c.severity === "HARD"
  ).length;
  const targetGapIds = new Set(
    beforeDateConflicts
      .filter(
        (c) =>
          (c.ruleCode === "COVERAGE_GAP_ZERO" ||
            c.ruleCode === "COVERAGE_UNDER_MINIMUM") &&
          gappedSlots.some(
            (s) => s.brandId === c.brandId && s.processId === c.processId
          )
      )
      .map((c) => c.id)
  );

  // Eligible candidate pool
  const pool = input.employees
    .filter((emp) => {
      if (!emp.active || emp.id === absentEmployeeId) return false;
      if ((availability.get(emp.id)?.get(date) ?? "AVAILABLE") !== "AVAILABLE") {
        return false;
      }
      const ent = entryByEmpDate.get(`${emp.id}|${date}`);
      if (!ent) return false;
      const cap =
        emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
      let used = 0;
      if (ent.status === "WORKING") {
        for (const a of ent.allocations) {
          used += ruleUnits.get(`${a.brandId}|${a.processId}`) ?? 1;
        }
      }
      return cap - used > 0;
    })
    .map((emp) => {
      const ent = entryByEmpDate.get(`${emp.id}|${date}`)!;
      const cap =
        emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
      let used = 0;
      if (ent.status === "WORKING") {
        for (const a of ent.allocations) {
          used += ruleUnits.get(`${a.brandId}|${a.processId}`) ?? 1;
        }
      }
      const empAsg = input.assignments.filter((a) => a.employeeId === emp.id);
      const trainedMatches = gappedSlots.filter((s) =>
        empAsg.some((a) => a.processId === s.processId)
      ).length;
      const samePodMatches = gappedSlots.filter(
        (s) => brandById.get(s.brandId)?.podId === emp.podId
      ).length;
      const isAlreadyWorking = ent.status === "WORKING";
      return {
        emp,
        ent,
        remainingCap: cap - used,
        trainedMatches,
        samePodMatches,
        isAlreadyWorking,
        workingDays: workingDaysByEmp.get(emp.id) ?? 0,
      };
    })
    .sort((a, b) => {
      if (b.trainedMatches !== a.trainedMatches) {
        return b.trainedMatches - a.trainedMatches;
      }
      if (b.samePodMatches !== a.samePodMatches) {
        return b.samePodMatches - a.samePodMatches;
      }
      if (a.isAlreadyWorking !== b.isAlreadyWorking) {
        return a.isAlreadyWorking ? -1 : 1;
      }
      if (a.workingDays !== b.workingDays) return a.workingDays - b.workingDays;
      return a.emp.id < b.emp.id ? -1 : 1;
    });

  const totalGappedUnits = gappedSlots.reduce(
    (sum, s) => sum + (ruleUnits.get(`${s.brandId}|${s.processId}`) ?? 1),
    0
  );

  const plans: EngineCoverPlan[] = [];
  const seenPlanKeys = new Set<string>();

  const simulatePlan = (covers: CoverSlotTarget[], emps: Employee[]) => {
    const planKey = covers
      .map((c) => `${c.employeeId}:${c.brandId}:${c.processId}`)
      .sort()
      .join("|");
    if (seenPlanKeys.has(planKey)) return;
    seenPlanKeys.add(planKey);

    try {
      let simEntries = entries;
      for (const c of covers) {
        simEntries = applyCoverSlotToEntries(input, simEntries, c, month);
      }
      const afterDateConflicts = validateRoster(input, simEntries, month, {
        dates: [date],
      });
      const afterHardCount = afterDateConflicts.filter(
        (c) => c.severity === "HARD"
      ).length;
      const newConflictsIfApplied = afterDateConflicts.filter(
        (c) => !beforeIds.has(c.id)
      );
      const afterIds = new Set(afterDateConflicts.map((c) => c.id));
      const resolvesAll = Array.from(targetGapIds).every(
        (id) => !afterIds.has(id)
      );

      const slotSummary = gappedSlots
        .map(
          (s) =>
            `${brandById.get(s.brandId)?.name ?? s.brandId} (${procById.get(s.processId)?.code ?? s.processId})`
        )
        .join(", ");
      const names = emps.map((e) => e.name).join(" + ");
      const fitReasons = [
        `Covers all ${gappedSlots.length} affected slots: ${slotSummary}`,
      ];
      for (const e of emps) {
        const ent = entryByEmpDate.get(`${e.id}|${date}`);
        if (ent?.status === "WEEKLY_OFF") {
          fitReasons.push(`${e.name} would work on weekly off`);
        } else if (ent?.status === "PUBLIC_HOLIDAY") {
          fitReasons.push(`${e.name} would work on public holiday`);
        }
      }

      plans.push({
        id: `plan-${date}-${emps.map((e) => e.id).join("-")}`,
        date,
        absentEmployeeId,
        covers,
        employees: emps,
        slotCount: gappedSlots.length,
        summaryLabel: `Cover all ${gappedSlots.length} affected slots with ${names}`,
        fitReasons,
        newConflictsIfApplied,
        netHardConflictChange: afterHardCount - beforeHardCount,
        resolvesAll,
      });
    } catch {
      // Skip invalid combinations (e.g. already allocated to one of the slots)
    }
  };

  // 1. Single-employee plans (up to top 5 single-person fits)
  let singleCount = 0;
  for (const item of pool) {
    if (singleCount >= 5) break;
    if (item.remainingCap < totalGappedUnits) continue;
    const covers: CoverSlotTarget[] = gappedSlots.map((s) => ({
      employeeId: item.emp.id,
      date,
      brandId: s.brandId,
      processId: s.processId,
    }));
    simulatePlan(covers, [item.emp]);
    singleCount += 1;
  }

  // 2. Two-employee combination plans when single-employee plans are scarce or gappedSlots > 1
  if (gappedSlots.length > 1 && plans.length < 3) {
    const top = pool.slice(0, 6);
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        const a = top[i];
        const b = top[j];
        let capA = a.remainingCap;
        let capB = b.remainingCap;
        const covers: CoverSlotTarget[] = [];
        let possible = true;
        for (const s of gappedSlots) {
          const u = ruleUnits.get(`${s.brandId}|${s.processId}`) ?? 1;
          if (capA >= u) {
            covers.push({
              employeeId: a.emp.id,
              date,
              brandId: s.brandId,
              processId: s.processId,
            });
            capA -= u;
          } else if (capB >= u) {
            covers.push({
              employeeId: b.emp.id,
              date,
              brandId: s.brandId,
              processId: s.processId,
            });
            capB -= u;
          } else {
            possible = false;
            break;
          }
        }
        if (possible) {
          simulatePlan(covers, [a.emp, b.emp]);
        }
      }
    }
  }

  return plans.sort((a, b) => {
    if (a.resolvesAll !== b.resolvesAll) return a.resolvesAll ? -1 : 1;
    if (a.netHardConflictChange !== b.netHardConflictChange) {
      return a.netHardConflictChange - b.netHardConflictChange;
    }
    if (a.employees.length !== b.employees.length) {
      return a.employees.length - b.employees.length;
    }
    if (a.newConflictsIfApplied.length !== b.newConflictsIfApplied.length) {
      return a.newConflictsIfApplied.length - b.newConflictsIfApplied.length;
    }
    return a.summaryLabel < b.summaryLabel ? -1 : 1;
  });
}
