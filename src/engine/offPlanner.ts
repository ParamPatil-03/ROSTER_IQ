import { monthDates, weekdayOf } from "./dates";
import type { AvailabilityStatus, DemandSlot, EngineInput } from "./types";

/**
 * Splits a month's ISO dates into Monday-to-Sunday chunks.
 * Partial weeks at the start/end of a month are preserved in order.
 */
export function splitIntoMondayWeeks(dates: string[]): string[][] {
  const weeks: string[][] = [];
  let current: string[] = [];
  for (const d of dates) {
    if (weekdayOf(d) === 1 && current.length > 0) {
      weeks.push(current);
      current = [];
    }
    current.push(d);
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}

/**
 * Plans weekly-off dates per active employee for `month`.
 * - FIXED employees receive their configured `weeklyOffDays`.
 * - FLEXIBLE employees are planned in scarcity order (fewest peers on their
 *   assigned brands, then id) per Monday-to-Sunday week, picking days with the
 *   most coverage slack and breaking ties by:
 *   1) preferredOffDays
 *   2) avoiding working streaks > maxConsecutiveWorkingDays
 *   3) spreading offs of same-brand employees onto different days
 *   4) earliest date.
 * - Cross-month continuity is not tracked; partial weeks require
 *   floor(daysInPartialWeek / 7 * minWeeklyOffsPer7Days) offs.
 */
export function planWeeklyOffs(
  input: EngineInput,
  month: string,
  availability: Map<string, Map<string, AvailabilityStatus>>,
  demand: DemandSlot[]
): Map<string, Set<string>> {
  const dates = monthDates(month);
  const weeks = splitIntoMondayWeeks(dates);
  const offPlan = new Map<string, Set<string>>();
  const activeEmployees = input.employees.filter((e) => e.active);

  for (const emp of activeEmployees) {
    offPlan.set(emp.id, new Set<string>());
  }

  // 1. FIXED employees first so FLEXIBLE planning sees their planned offs.
  for (const emp of activeEmployees) {
    if ((emp.weeklyOffMode ?? "FIXED") === "FIXED") {
      const offs = offPlan.get(emp.id)!;
      for (const d of dates) {
        if (emp.weeklyOffDays.includes(weekdayOf(d))) {
          offs.add(d);
        }
      }
    }
  }

  // Index brand peers and assignments for scarcity & tie-breaking.
  const brandEmployees = new Map<string, Set<string>>();
  const empBrands = new Map<string, Set<string>>();
  const empSlotKeys = new Map<string, Set<string>>();
  const slotEmployees = new Map<string, Set<string>>();

  for (const emp of activeEmployees) {
    empBrands.set(emp.id, new Set());
    empSlotKeys.set(emp.id, new Set());
  }
  for (const asg of input.assignments) {
    if (!empBrands.has(asg.employeeId)) continue;
    empBrands.get(asg.employeeId)!.add(asg.brandId);
    if (!brandEmployees.has(asg.brandId)) {
      brandEmployees.set(asg.brandId, new Set());
    }
    brandEmployees.get(asg.brandId)!.add(asg.employeeId);

    const slotKey = `${asg.brandId}|${asg.processId}`;
    empSlotKeys.get(asg.employeeId)!.add(slotKey);
    if (!slotEmployees.has(slotKey)) slotEmployees.set(slotKey, new Set());
    slotEmployees.get(slotKey)!.add(asg.employeeId);
  }

  // Index demand by date -> DemandSlot[]
  const demandByDate = new Map<string, DemandSlot[]>();
  for (const slot of demand) {
    const list = demandByDate.get(slot.date);
    if (list) list.push(slot);
    else demandByDate.set(slot.date, [slot]);
  }

  // Scarcity order for FLEXIBLE employees: fewest peers on their brands, then id
  const flexibleEmployees = activeEmployees
    .filter((e) => e.weeklyOffMode === "FLEXIBLE")
    .map((emp) => {
      const peers = new Set<string>();
      for (const bId of empBrands.get(emp.id) ?? []) {
        for (const peerId of brandEmployees.get(bId) ?? []) {
          if (peerId !== emp.id) peers.add(peerId);
        }
      }
      return { emp, peerCount: peers.size };
    })
    .sort((a, b) => {
      if (a.peerCount !== b.peerCount) return a.peerCount - b.peerCount;
      return a.emp.id < b.emp.id ? -1 : a.emp.id > b.emp.id ? 1 : 0;
    })
    .map((x) => x.emp);

  const minOffs = input.settings.minWeeklyOffsPer7Days;
  const maxStreak = input.settings.maxConsecutiveWorkingDays;

  function maxWorkingStreakWithOff(empId: string, candidateOff: string): number {
    const offs = offPlan.get(empId)!;
    const empAvail = availability.get(empId);
    let best = 0;
    let cur = 0;
    for (const d of dates) {
      const isOff =
        d === candidateOff ||
        offs.has(d) ||
        (empAvail?.get(d) ?? "AVAILABLE") !== "AVAILABLE";
      if (isOff) {
        cur = 0;
      } else {
        cur += 1;
        if (cur > best) best = cur;
      }
    }
    return best;
  }

  for (const emp of flexibleEmployees) {
    const empAvail = availability.get(emp.id);
    const empOffs = offPlan.get(emp.id)!;
    const myBrands = empBrands.get(emp.id) ?? new Set<string>();
    const mySlots = empSlotKeys.get(emp.id) ?? new Set<string>();

    for (const weekDates of weeks) {
      const requiredOffs =
        weekDates.length === 7
          ? minOffs
          : Math.floor((weekDates.length / 7) * minOffs);
      if (requiredOffs <= 0) continue;

      // Approved leaves/comp-offs/unavailability count toward the week's offs.
      let takenOffs = weekDates.filter(
        (d) =>
          empOffs.has(d) || (empAvail?.get(d) ?? "AVAILABLE") !== "AVAILABLE"
      ).length;

      while (takenOffs < requiredOffs) {
        const candidates = weekDates.filter(
          (d) =>
            !empOffs.has(d) &&
            (empAvail?.get(d) ?? "AVAILABLE") === "AVAILABLE"
        );
        if (candidates.length === 0) break;

        let bestDate = candidates[0];
        let bestScore: [number, number, number, number, number, string] | null =
          null;

        for (const d of candidates) {
          // 1. Coverage deficit if this employee takes `d` off.
          let totalDeficit = 0;
          let minPostSlack = Infinity;
          const daySlots = demandByDate.get(d) ?? [];
          for (const slot of daySlots) {
            const key = `${slot.brandId}|${slot.processId}`;
            if (!mySlots.has(key)) continue;

            let availablePeers = 0;
            for (const eid of slotEmployees.get(key) ?? []) {
              if (eid === emp.id) continue;
              const isAvail =
                (availability.get(eid)?.get(d) ?? "AVAILABLE") === "AVAILABLE";
              const isOff = offPlan.get(eid)?.has(d) ?? false;
              if (isAvail && !isOff) availablePeers += 1;
            }
            const slackAfter = availablePeers - slot.requiredHeadcount;
            if (slackAfter < 0) totalDeficit += -slackAfter;
            if (slackAfter < minPostSlack) minPostSlack = slackAfter;
          }
          if (minPostSlack === Infinity) minPostSlack = 999;

          // 2. Preferred off day (0 = preferred, 1 = not preferred)
          const prefPenalty = emp.preferredOffDays.includes(weekdayOf(d))
            ? 0
            : 1;

          // 3. Streak > maxConsecutiveWorkingDays (0 = within max, 1 = exceeds)
          const streakPenalty =
            maxWorkingStreakWithOff(emp.id, d) > maxStreak ? 1 : 0;

          // 4. Same-brand peers already off on `d`
          let brandPeersOff = 0;
          for (const bId of myBrands) {
            for (const peerId of brandEmployees.get(bId) ?? []) {
              if (peerId === emp.id) continue;
              if (
                offPlan.get(peerId)?.has(d) ||
                (availability.get(peerId)?.get(d) ?? "AVAILABLE") !== "AVAILABLE"
              ) {
                brandPeersOff += 1;
              }
            }
          }

          const score: [number, number, number, number, number, string] = [
            totalDeficit,
            -minPostSlack,
            prefPenalty,
            streakPenalty,
            brandPeersOff,
            d,
          ];

          if (
            !bestScore ||
            score[0] < bestScore[0] ||
            (score[0] === bestScore[0] &&
              (score[1] < bestScore[1] ||
                (score[1] === bestScore[1] &&
                  (score[2] < bestScore[2] ||
                    (score[2] === bestScore[2] &&
                      (score[3] < bestScore[3] ||
                        (score[3] === bestScore[3] &&
                          (score[4] < bestScore[4] ||
                            (score[4] === bestScore[4] &&
                              score[5] < bestScore[5])))))))))
          ) {
            bestScore = score;
            bestDate = d;
          }
        }

        empOffs.add(bestDate);
        takenOffs += 1;
      }
    }
  }

  return offPlan;
}
