import { computeAvailability } from "./availability";
import { applyCoverSlotToEntries } from "./cover";
import type {
  EngineBackupCandidate,
  EngineConflict,
  EngineInput,
  EngineRosterEntry,
} from "./types";
import { validateRoster } from "./validator";

/**
 * Ranks and simulates backup candidates for a coverage conflict on `conflict.date`.
 * Every candidate is simulated using the exact same `applyCoverSlotToEntries` helper
 * as `applyChange(COVER_SLOT)`, then re-validated on `conflict.date`.
 */
export function findBackups(
  conflict: EngineConflict,
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string
): EngineBackupCandidate[] {
  const { date, brandId, processId } = conflict;
  if (!brandId || !processId) return [];

  const availability = computeAvailability(input, month);
  const brand = input.brands.find((b) => b.id === brandId);
  const podById = new Map(input.pods.map((p) => [p.id, p]));
  const rule = input.rules.find(
    (r) => r.isActive && r.brandId === brandId && r.processId === processId
  );
  const slotUnits = rule?.workloadUnits ?? 1;

  const ruleUnits = new Map<string, number>();
  for (const r of input.rules) {
    if (r.isActive) {
      ruleUnits.set(`${r.brandId}|${r.processId}`, r.workloadUnits ?? 1);
    }
  }

  const workingDays = new Map<string, number>();
  const entryByEmpDate = new Map<string, EngineRosterEntry>();
  for (const e of entries) {
    entryByEmpDate.set(`${e.employeeId}|${e.date}`, e);
    if (e.status === "WORKING") {
      workingDays.set(e.employeeId, (workingDays.get(e.employeeId) ?? 0) + 1);
    }
  }

  const beforeDateConflicts = validateRoster(input, entries, month, {
    dates: [date],
  });
  const beforeIds = new Set(beforeDateConflicts.map((c) => c.id));
  const beforeHardCount = beforeDateConflicts.filter(
    (c) => c.severity === "HARD"
  ).length;

  const candidates: (EngineBackupCandidate & {
    _rankTuple: [number, number, number, number, number, number, string];
  })[] = [];

  for (const emp of input.employees) {
    if (!emp.active) continue;
    const avail = availability.get(emp.id)?.get(date) ?? "AVAILABLE";
    if (avail !== "AVAILABLE") continue;

    const ent = entryByEmpDate.get(`${emp.id}|${date}`);
    if (!ent) continue;

    if (
      ent.status === "WORKING" &&
      ent.allocations.some(
        (a) => a.brandId === brandId && a.processId === processId
      )
    ) {
      continue;
    }

    const cap = emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
    let currentUnits = 0;
    if (ent.status === "WORKING") {
      for (const a of ent.allocations) {
        currentUnits += ruleUnits.get(`${a.brandId}|${a.processId}`) ?? 1;
      }
    }
    if (currentUnits + slotUnits > cap) continue;

    const empAsg = input.assignments.filter((a) => a.employeeId === emp.id);
    const hasProcess = empAsg.some((a) => a.processId === processId);
    const hasBrand = empAsg.some((a) => a.brandId === brandId);
    const hasExactSlot = empAsg.some(
      (a) => a.brandId === brandId && a.processId === processId
    );
    const samePod = brand ? emp.podId === brand.podId : false;
    const isCrossTrainingOption = !hasProcess;

    const fitReasons: string[] = [];
    if (hasExactSlot) fitReasons.push("Assigned to this brand & process");
    else if (hasProcess) fitReasons.push("Trained on this process");
    else fitReasons.push("cross-training needed");

    if (hasBrand && !hasExactSlot) fitReasons.push("Knows this brand");
    if (samePod) {
      fitReasons.push(`Same pod (${podById.get(emp.podId)?.name ?? emp.podId})`);
    }
    if (ent.status === "WEEKLY_OFF") {
      fitReasons.push("would work on their weekly off");
    } else if (ent.status === "PUBLIC_HOLIDAY") {
      fitReasons.push("would work a public holiday");
    } else if (ent.status === "WORKING") {
      fitReasons.push(`Free capacity (${currentUnits}/${cap} units used)`);
    }

    // Simulate using the exact shared COVER_SLOT helper
    const simEntries = applyCoverSlotToEntries(
      input,
      entries,
      { employeeId: emp.id, date, brandId, processId },
      month
    );

    const afterDateConflicts = validateRoster(input, simEntries, month, {
      dates: [date],
    });
    const afterHardCount = afterDateConflicts.filter(
      (c) => c.severity === "HARD"
    ).length;
    const newConflictsIfApplied = afterDateConflicts.filter(
      (c) => !beforeIds.has(c.id)
    );
    const resolvesConflict = !afterDateConflicts.some(
      (c) => c.id === conflict.id
    );
    const netHardConflictChange = afterHardCount - beforeHardCount;

    candidates.push({
      employee: emp,
      fitReasons,
      newConflictsIfApplied,
      resolvesConflict,
      netHardConflictChange,
      isCrossTrainingOption,
      _rankTuple: [
        netHardConflictChange,
        isCrossTrainingOption ? 1 : 0,
        hasProcess ? 0 : 1,
        hasBrand ? 0 : 1,
        samePod ? 0 : 1,
        workingDays.get(emp.id) ?? 0,
        emp.id,
      ],
    });
  }

  candidates.sort((a, b) => {
    const ta = a._rankTuple;
    const tb = b._rankTuple;
    for (let i = 0; i < 6; i++) {
      if (ta[i] !== tb[i]) return (ta[i] as number) - (tb[i] as number);
    }
    return ta[6] < tb[6] ? -1 : ta[6] > tb[6] ? 1 : 0;
  });

  return candidates.map(({ _rankTuple: _omit, ...rest }) => rest);
}
