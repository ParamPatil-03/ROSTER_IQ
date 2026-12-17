import { computeAvailability } from "./availability";
import { monthDates, weekdayOf } from "./dates";
import { expandDemand } from "./demand";
import { splitIntoMondayWeeks } from "./offPlanner";
import type {
  ConflictRuleCode,
  ConflictSeverity,
  DemandSlot,
  EngineConflict,
  EngineInput,
  EngineRosterEntry,
  ValidationScope,
} from "./types";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatIsoDateHuman(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = WEEKDAY_SHORT[weekdayOf(date)];
  const mon = MONTH_SHORT[m - 1] ?? String(m);
  return `${wd} ${d} ${mon} ${y}`;
}

export function buildConflictId(
  ruleCode: ConflictRuleCode,
  date: string,
  brandId: string | undefined,
  processId: string | undefined,
  affectedEmployeeIds: string[]
): string {
  const sortedEmps = [...affectedEmployeeIds].sort().join(",");
  return `${ruleCode}::${date}::${brandId ?? "-"}::${processId ?? "-"}::${sortedEmps}`;
}

function conflictMatchesScope(
  c: EngineConflict,
  scope?: ValidationScope
): boolean {
  if (!scope) return true;
  if (scope.dates && !scope.dates.includes(c.date)) return false;
  if (
    scope.employeeIds &&
    !c.affectedEmployeeIds.some((id) => scope.employeeIds!.includes(id))
  ) {
    return false;
  }
  if (scope.brandIds && (!c.brandId || !scope.brandIds.includes(c.brandId))) {
    return false;
  }
  return true;
}

function sortConflicts(conflicts: EngineConflict[]): EngineConflict[] {
  const sevRank: Record<ConflictSeverity, number> = { HARD: 0, SOFT: 1 };
  return [...conflicts].sort((a, b) => {
    if (sevRank[a.severity] !== sevRank[b.severity]) {
      return sevRank[a.severity] - sevRank[b.severity];
    }
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ab = a.brandId ?? "";
    const bb = b.brandId ?? "";
    if (ab !== bb) return ab < bb ? -1 : 1;
    const ap = a.processId ?? "";
    const bp = b.processId ?? "";
    if (ap !== bp) return ap < bp ? -1 : 1;
    if (a.ruleCode !== b.ruleCode) return a.ruleCode < b.ruleCode ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * Validates any roster (generated or hand-edited) against all HARD and SOFT rules.
 * Output is deterministically sorted by (severity, date, brandId, processId, ruleCode, id).
 * When `scope` is provided, returns the exact same conflicts as full validation filtered to `scope`.
 */
export function validateRoster(
  input: EngineInput,
  entries: EngineRosterEntry[],
  month: string,
  scope?: ValidationScope
): EngineConflict[] {
  const dates = monthDates(month);
  const lastDate = dates[dates.length - 1] ?? `${month}-01`;
  const demand = expandDemand(input, month);
  const availability = computeAvailability(input, month);

  const empById = new Map(input.employees.map((e) => [e.id, e]));
  const brandById = new Map(input.brands.map((b) => [b.id, b]));
  const processById = new Map(input.processes.map((p) => [p.id, p]));
  const activeHolidays = new Map(
    input.holidays.filter((h) => h.isActive).map((h) => [h.date, h])
  );

  // Rule workload units lookup: brandId|processId -> units (default 1)
  const ruleUnits = new Map<string, number>();
  for (const r of input.rules) {
    if (!r.isActive) continue;
    ruleUnits.set(`${r.brandId}|${r.processId}`, r.workloadUnits ?? 1);
  }

  // Assignment lookup
  const empAssignedSlots = new Map<string, Set<string>>();
  const slotAssignedEmps = new Map<string, string[]>();
  for (const a of input.assignments) {
    if (!empAssignedSlots.has(a.employeeId)) {
      empAssignedSlots.set(a.employeeId, new Set());
    }
    const sk = `${a.brandId}|${a.processId}`;
    empAssignedSlots.get(a.employeeId)!.add(sk);
    const list = slotAssignedEmps.get(sk);
    if (list) list.push(a.employeeId);
    else slotAssignedEmps.set(sk, [a.employeeId]);
  }

  // Demand lookup: date|brandId|processId -> DemandSlot
  const demandByKey = new Map<string, DemandSlot>();
  const demandByDate = new Map<string, DemandSlot[]>();
  for (const slot of demand) {
    demandByKey.set(`${slot.date}|${slot.brandId}|${slot.processId}`, slot);
    const list = demandByDate.get(slot.date);
    if (list) list.push(slot);
    else demandByDate.set(slot.date, [slot]);
  }

  // Entry lookup: employeeId|date -> EngineRosterEntry
  const entryByKey = new Map<string, EngineRosterEntry>();
  const workingBySlotKey = new Map<string, string[]>();
  for (const entry of entries) {
    entryByKey.set(`${entry.employeeId}|${entry.date}`, entry);
    if (entry.status === "WORKING") {
      for (const alloc of entry.allocations) {
        const key = `${entry.date}|${alloc.brandId}|${alloc.processId}`;
        const list = workingBySlotKey.get(key);
        if (list) list.push(entry.employeeId);
        else workingBySlotKey.set(key, [entry.employeeId]);
      }
    }
  }

  const activeEmployees = input.employees.filter((e) => e.active);
  const conflicts: EngineConflict[] = [];

  // Quick candidate hint helper for conflict suggestedResolutions (top 3 names)
  function quickResolutionNames(
    date: string,
    brandId: string,
    processId: string
  ): string[] {
    const brand = brandById.get(brandId);
    const candidates = activeEmployees
      .filter((e) => {
        if ((availability.get(e.id)?.get(date) ?? "AVAILABLE") !== "AVAILABLE") {
          return false;
        }
        const ent = entryByKey.get(`${e.id}|${date}`);
        if (!ent) return false;
        if (
          ent.status === "WORKING" &&
          ent.allocations.some(
            (a) => a.brandId === brandId && a.processId === processId
          )
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aProc = input.assignments.some(
          (x) => x.employeeId === a.id && x.processId === processId
        )
          ? 0
          : 1;
        const bProc = input.assignments.some(
          (x) => x.employeeId === b.id && x.processId === processId
        )
          ? 0
          : 1;
        if (aProc !== bProc) return aProc - bProc;
        const aPod = brand && a.podId === brand.podId ? 0 : 1;
        const bPod = brand && b.podId === brand.podId ? 0 : 1;
        if (aPod !== bPod) return aPod - bPod;
        return a.id < b.id ? -1 : 1;
      })
      .slice(0, 3)
      .map((e) => `Consider ${e.name} as backup coverage`);
    return candidates;
  }

  // 1. Slot coverage checks (COVERAGE_GAP_ZERO, COVERAGE_UNDER_MINIMUM)
  const gapSlotsByDate = new Map<string, DemandSlot[]>();
  for (const slot of demand) {
    const key = `${slot.date}|${slot.brandId}|${slot.processId}`;
    const workingIds = workingBySlotKey.get(key) ?? [];
    const covered = workingIds.length;
    if (covered >= slot.requiredHeadcount) continue;

    const list = gapSlotsByDate.get(slot.date);
    if (list) list.push(slot);
    else gapSlotsByDate.set(slot.date, [slot]);

    const brand = brandById.get(slot.brandId);
    const proc = processById.get(slot.processId);
    const brandName = brand?.name ?? slot.brandId;
    const procName = proc?.name ?? slot.processId;
    const assignedIds = (slotAssignedEmps.get(`${slot.brandId}|${slot.processId}`) ?? []).filter(
      (id) => empById.get(id)?.active
    );
    const affected = [...new Set([...assignedIds, ...workingIds])];
    const dateHuman = formatIsoDateHuman(slot.date);

    // Build plain-English reason details for absent assigned employees
    const describeStatusPhrase = (id: string): string => {
      const avail = availability.get(id)?.get(slot.date) ?? "AVAILABLE";
      const ent = entryByKey.get(`${id}|${slot.date}`);
      if (avail === "PLANNED_LEAVE") return "on approved leave";
      if (avail === "COMP_OFF") return "on approved comp-off";
      if (avail === "UNAVAILABLE") return "marked unavailable";
      if (ent?.status === "WEEKLY_OFF") return "on weekly off";
      if (ent?.status === "PUBLIC_HOLIDAY") return "off for public holiday";
      if (ent?.status === "WORKING") {
        let used = 0;
        for (const a of ent.allocations) {
          used += ruleUnits.get(`${a.brandId}|${a.processId}`) ?? 1;
        }
        const empCap =
          empById.get(id)?.maxDailyWorkload ??
          input.settings.defaultMaxDailyWorkload;
        return used >= empCap
          ? "capped by daily workload cap"
          : "not allocated to this slot";
      }
      return "not scheduled";
    };

    const absentDetails = assignedIds
      .filter((id) => !workingIds.includes(id))
      .map((id) => {
        const name = empById.get(id)?.name ?? id;
        return {
          name,
          phrase: describeStatusPhrase(id),
        };
      });

    if (covered === 0) {
      let reasonSuffix: string;
      if (assignedIds.length === 0) {
        reasonSuffix = " No employee is assigned to this process.";
      } else if (assignedIds.length === 1 && absentDetails.length === 1) {
        reasonSuffix = ` Its only assigned employee, ${absentDetails[0].name}, is ${absentDetails[0].phrase}.`;
      } else {
        const list = absentDetails.map((d) => `${d.name} (${d.phrase})`).join(", ");
        reasonSuffix = ` Assigned specialists: ${list}.`;
      }
      conflicts.push({
        id: buildConflictId(
          "COVERAGE_GAP_ZERO",
          slot.date,
          slot.brandId,
          slot.processId,
          affected
        ),
        severity: "HARD",
        ruleCode: "COVERAGE_GAP_ZERO",
        date: slot.date,
        brandId: slot.brandId,
        processId: slot.processId,
        affectedEmployeeIds: affected,
        explanation: `Brand ${brandName} has no one covering ${procName} on ${dateHuman}.${reasonSuffix}`,
        suggestedResolutions: quickResolutionNames(
          slot.date,
          slot.brandId,
          slot.processId
        ),
      });
    } else {
      const missingSuffix =
        absentDetails.length > 0
          ? ` Missing: ${absentDetails.map((d) => `${d.name} (${d.phrase})`).join(", ")}.`
          : ` Only ${assignedIds.length} specialist(s) assigned to this process.`;
      conflicts.push({
        id: buildConflictId(
          "COVERAGE_UNDER_MINIMUM",
          slot.date,
          slot.brandId,
          slot.processId,
          affected
        ),
        severity: "HARD",
        ruleCode: "COVERAGE_UNDER_MINIMUM",
        date: slot.date,
        brandId: slot.brandId,
        processId: slot.processId,
        affectedEmployeeIds: affected,
        explanation: `Brand ${brandName} has ${covered} of ${slot.requiredHeadcount} required specialists covering ${procName} on ${dateHuman}.${missingSuffix}`,
        suggestedResolutions: quickResolutionNames(
          slot.date,
          slot.brandId,
          slot.processId
        ),
      });
    }
  }

  // 2. MULTI_BRAND_RIPPLE_GAP
  for (const [date, gapSlots] of gapSlotsByDate.entries()) {
    const dateHuman = formatIsoDateHuman(date);
    for (const emp of activeEmployees) {
      const ent = entryByKey.get(`${emp.id}|${date}`);
      if (ent && ent.status === "WORKING") continue;

      const empSlots = empAssignedSlots.get(emp.id);
      if (!empSlots || empSlots.size === 0) continue;

      const affectedBrandIds = new Set<string>();
      for (const gs of gapSlots) {
        if (empSlots.has(`${gs.brandId}|${gs.processId}`)) {
          affectedBrandIds.add(gs.brandId);
        }
      }
      if (affectedBrandIds.size >= 2) {
        const sortedBrandIds = [...affectedBrandIds].sort();
        const brandNames = sortedBrandIds
          .map((id) => brandById.get(id)?.name ?? id)
          .join(", ");
        const statusText =
          ent?.status === "PLANNED_LEAVE"
            ? "approved leave"
            : ent?.status === "COMP_OFF"
              ? "comp-off"
              : ent?.status === "WEEKLY_OFF"
                ? "weekly off"
                : "absence";
        conflicts.push({
          id: buildConflictId(
            "MULTI_BRAND_RIPPLE_GAP",
            date,
            sortedBrandIds[0],
            undefined,
            [emp.id]
          ),
          severity: "HARD",
          ruleCode: "MULTI_BRAND_RIPPLE_GAP",
          date,
          brandId: sortedBrandIds[0],
          affectedEmployeeIds: [emp.id],
          explanation: `${emp.name}'s ${statusText} on ${dateHuman} creates coverage gaps across ${sortedBrandIds.length} brands: ${brandNames}.`,
          suggestedResolutions: [
            `Assign pod backup for ${emp.name} across ${brandNames}`,
          ],
        });
      }
    }
  }

  // 3. Per-employee per-date entry checks
  for (const emp of activeEmployees) {
    const cap = emp.maxDailyWorkload ?? input.settings.defaultMaxDailyWorkload;
    const assignedSet = empAssignedSlots.get(emp.id) ?? new Set<string>();

    for (const date of dates) {
      const dateHuman = formatIsoDateHuman(date);
      const ent = entryByKey.get(`${emp.id}|${date}`);

      if (!ent) {
        conflicts.push({
          id: buildConflictId(
            "ROSTER_INCOMPLETE",
            date,
            undefined,
            undefined,
            [emp.id]
          ),
          severity: "HARD",
          ruleCode: "ROSTER_INCOMPLETE",
          date,
          affectedEmployeeIds: [emp.id],
          explanation: `${emp.name} has no roster entry recorded for ${dateHuman}.`,
          suggestedResolutions: [`Create a roster entry for ${emp.name} on ${dateHuman}`],
        });
        continue;
      }

      if (ent.status === "WORKING") {
        // LEAVE_CONFLICT
        const avail = availability.get(emp.id)?.get(date) ?? "AVAILABLE";
        if (avail !== "AVAILABLE") {
          conflicts.push({
            id: buildConflictId(
              "LEAVE_CONFLICT",
              date,
              undefined,
              undefined,
              [emp.id]
            ),
            severity: "HARD",
            ruleCode: "LEAVE_CONFLICT",
            date,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} is scheduled as WORKING on ${dateHuman} despite having an approved ${avail.toLowerCase().replace("_", " ")}.`,
            suggestedResolutions: [
              `Set ${emp.name} to ${avail} on ${dateHuman} and assign a backup`,
            ],
          });
        }

        // DOUBLE_BOOKING_OVERLAP
        let totalUnits = 0;
        for (const alloc of ent.allocations) {
          totalUnits +=
            ruleUnits.get(`${alloc.brandId}|${alloc.processId}`) ?? 1;
        }
        if (totalUnits > cap) {
          const firstAlloc = ent.allocations[0];
          conflicts.push({
            id: buildConflictId(
              "DOUBLE_BOOKING_OVERLAP",
              date,
              firstAlloc?.brandId,
              firstAlloc?.processId,
              [emp.id]
            ),
            severity: "HARD",
            ruleCode: "DOUBLE_BOOKING_OVERLAP",
            date,
            brandId: firstAlloc?.brandId,
            processId: firstAlloc?.processId,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} is allocated ${totalUnits} workload units on ${dateHuman}, exceeding their daily cap of ${cap}.`,
            suggestedResolutions: [
              `Reassign one brand-process from ${emp.name} on ${dateHuman}`,
            ],
          });
        }

        // NON_OPERATING_DAY_ASSIGNMENT & UNASSIGNED_ALLOCATION
        for (const alloc of ent.allocations) {
          const brandName = brandById.get(alloc.brandId)?.name ?? alloc.brandId;
          const procName =
            processById.get(alloc.processId)?.name ?? alloc.processId;
          if (!demandByKey.has(`${date}|${alloc.brandId}|${alloc.processId}`)) {
            conflicts.push({
              id: buildConflictId(
                "NON_OPERATING_DAY_ASSIGNMENT",
                date,
                alloc.brandId,
                alloc.processId,
                [emp.id]
              ),
              severity: "HARD",
              ruleCode: "NON_OPERATING_DAY_ASSIGNMENT",
              date,
              brandId: alloc.brandId,
              processId: alloc.processId,
              affectedEmployeeIds: [emp.id],
              explanation: `${emp.name} is allocated to ${brandName} (${procName}) on ${dateHuman}, when that process is closed.`,
              suggestedResolutions: [
                `Remove closed-day allocation for ${brandName} (${procName})`,
              ],
            });
          }
          if (!assignedSet.has(`${alloc.brandId}|${alloc.processId}`)) {
            if (alloc.isCover) {
              conflicts.push({
                id: buildConflictId(
                  "CROSS_COVER_USED",
                  date,
                  alloc.brandId,
                  alloc.processId,
                  [emp.id]
                ),
                severity: "SOFT",
                ruleCode: "CROSS_COVER_USED",
                date,
                brandId: alloc.brandId,
                processId: alloc.processId,
                affectedEmployeeIds: [emp.id],
                explanation: `${emp.name} is covering ${procName} for ${brandName} on ${dateHuman} without being assigned to that process.`,
                suggestedResolutions: [
                  `Keep as one-off cover or add a backup assignment for ${emp.name}`,
                ],
              });
            } else {
              conflicts.push({
                id: buildConflictId(
                  "UNASSIGNED_ALLOCATION",
                  date,
                  alloc.brandId,
                  alloc.processId,
                  [emp.id]
                ),
                severity: "HARD",
                ruleCode: "UNASSIGNED_ALLOCATION",
                date,
                brandId: alloc.brandId,
                processId: alloc.processId,
                affectedEmployeeIds: [emp.id],
                explanation: `${emp.name} is allocated to ${brandName} (${procName}) on ${dateHuman} without an active brand-process assignment.`,
                suggestedResolutions: [
                  `Reassign ${brandName} (${procName}) to an assigned specialist`,
                ],
              });
            }
          }
        }

        // SOFT: WEEKLY_OFF_OVERRIDDEN (FIXED employees)
        const wd = weekdayOf(date);
        if (
          (emp.weeklyOffMode ?? "FIXED") === "FIXED" &&
          emp.weeklyOffDays.includes(wd)
        ) {
          conflicts.push({
            id: buildConflictId(
              "WEEKLY_OFF_OVERRIDDEN",
              date,
              ent.allocations[0]?.brandId,
              ent.allocations[0]?.processId,
              [emp.id]
            ),
            severity: "SOFT",
            ruleCode: "WEEKLY_OFF_OVERRIDDEN",
            date,
            brandId: ent.allocations[0]?.brandId,
            processId: ent.allocations[0]?.processId,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} is scheduled to work on ${dateHuman}, overriding their configured weekly off.`,
            suggestedResolutions: [
              `Grant ${emp.name} a compensatory off or swap with a pod peer`,
            ],
          });
        }

        // SOFT: PREFERRED_OFF_VIOLATED
        if (emp.preferredOffDays.includes(wd)) {
          conflicts.push({
            id: buildConflictId(
              "PREFERRED_OFF_VIOLATED",
              date,
              ent.allocations[0]?.brandId,
              ent.allocations[0]?.processId,
              [emp.id]
            ),
            severity: "SOFT",
            ruleCode: "PREFERRED_OFF_VIOLATED",
            date,
            brandId: ent.allocations[0]?.brandId,
            processId: ent.allocations[0]?.processId,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} is scheduled to work on ${dateHuman}, which is their preferred off day.`,
            suggestedResolutions: [
              `Swap ${emp.name}'s shift on ${dateHuman} if slack allows`,
            ],
          });
        }

        // SOFT: COMP_OFF_ELIGIBLE
        const holiday = activeHolidays.get(date);
        if (holiday || ent.compOffEligible) {
          const holLabel = holiday ? ` (${holiday.name})` : "";
          conflicts.push({
            id: buildConflictId(
              "COMP_OFF_ELIGIBLE",
              date,
              ent.allocations[0]?.brandId,
              ent.allocations[0]?.processId,
              [emp.id]
            ),
            severity: "SOFT",
            ruleCode: "COMP_OFF_ELIGIBLE",
            date,
            brandId: ent.allocations[0]?.brandId,
            processId: ent.allocations[0]?.processId,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} worked on public holiday ${dateHuman}${holLabel} and is eligible for a compensatory off.`,
            suggestedResolutions: [
              `Record a comp-off credit for ${emp.name}`,
            ],
          });
        }
      }
    }
  }

  // 4. SOFT: INSUFFICIENT_WEEKLY_OFFS & CONSECUTIVE_DAYS_EXCEEDED
  const weeks = splitIntoMondayWeeks(dates);
  const minOffs = input.settings.minWeeklyOffsPer7Days;
  const maxStreak = input.settings.maxConsecutiveWorkingDays;

  for (const emp of activeEmployees) {
    for (const weekDates of weeks) {
      if (weekDates.length < 7) continue; // full weeks only per spec
      const offsInWeek = weekDates.filter((d) => {
        const ent = entryByKey.get(`${emp.id}|${d}`);
        return ent && ent.status !== "WORKING";
      }).length;
      if (offsInWeek < minOffs) {
        const weekEnd = weekDates[weekDates.length - 1];
        conflicts.push({
          id: buildConflictId(
            "INSUFFICIENT_WEEKLY_OFFS",
            weekEnd,
            undefined,
            undefined,
            [emp.id]
          ),
          severity: "SOFT",
          ruleCode: "INSUFFICIENT_WEEKLY_OFFS",
          date: weekEnd,
          affectedEmployeeIds: [emp.id],
          explanation: `${emp.name} has only ${offsInWeek} off day(s) in the week ending ${formatIsoDateHuman(weekEnd)}, below the minimum of ${minOffs}.`,
          suggestedResolutions: [`Assign an off day for ${emp.name} in that week`],
        });
      }
    }

    let streak = 0;
    let flaggedThisRun = false;
    for (const d of dates) {
      const ent = entryByKey.get(`${emp.id}|${d}`);
      if (ent?.status === "WORKING") {
        streak += 1;
        if (streak > maxStreak && !flaggedThisRun) {
          flaggedThisRun = true;
          conflicts.push({
            id: buildConflictId(
              "CONSECUTIVE_DAYS_EXCEEDED",
              d,
              undefined,
              undefined,
              [emp.id]
            ),
            severity: "SOFT",
            ruleCode: "CONSECUTIVE_DAYS_EXCEEDED",
            date: d,
            affectedEmployeeIds: [emp.id],
            explanation: `${emp.name} is scheduled for ${streak} consecutive working days as of ${formatIsoDateHuman(d)}, exceeding the limit of ${maxStreak}.`,
            suggestedResolutions: [
              `Insert a weekly off for ${emp.name} on or before ${formatIsoDateHuman(d)}`,
            ],
          });
        }
      } else {
        streak = 0;
        flaggedThisRun = false;
      }
    }
  }

  // 5. SOFT: UNFAIR_OFF_DISTRIBUTION
  if (activeEmployees.length > 1) {
    const threshold = input.settings.unfairOffThreshold ?? 2;
    const offCounts = activeEmployees.map((emp) => {
      let offs = 0;
      let holWorked = 0;
      for (const d of dates) {
        const ent = entryByKey.get(`${emp.id}|${d}`);
        if (!ent) continue;
        if (ent.status !== "WORKING") offs += 1;
        else if (activeHolidays.has(d)) holWorked += 1;
      }
      return { emp, offs, holWorked };
    });

    const meanOffs =
      offCounts.reduce((s, x) => s + x.offs, 0) / offCounts.length;
    const meanHol =
      offCounts.reduce((s, x) => s + x.holWorked, 0) / offCounts.length;

    for (const item of offCounts) {
      const offDiff = Math.abs(item.offs - meanOffs);
      const holDiff = Math.abs(item.holWorked - meanHol);
      if (offDiff > threshold || holDiff > threshold) {
        conflicts.push({
          id: buildConflictId(
            "UNFAIR_OFF_DISTRIBUTION",
            lastDate,
            undefined,
            undefined,
            [item.emp.id]
          ),
          severity: "SOFT",
          ruleCode: "UNFAIR_OFF_DISTRIBUTION",
          date: lastDate,
          affectedEmployeeIds: [item.emp.id],
          explanation: `${item.emp.name} has ${item.offs} off days (peer mean ${meanOffs.toFixed(1)}) and ${item.holWorked} holiday shifts (peer mean ${meanHol.toFixed(1)}), deviating by more than ${threshold} days.`,
          suggestedResolutions: [
            `Rebalance weekly offs or holiday shifts for ${item.emp.name}`,
          ],
        });
      }
    }
  }

  return sortConflicts(conflicts.filter((c) => conflictMatchesScope(c, scope)));
}
