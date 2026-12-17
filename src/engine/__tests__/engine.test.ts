import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENGINE_SETTINGS,
  applyChange,
  computeAvailability,
  computeCoverage,
  expandDemand,
  findBackups,
  formatIsoDateHuman,
  generateRoster,
  monthDates,
  planWeeklyOffs,
  regenerateRoster,
  summarizeMonth,
  validateRoster,
  type Employee,
  type EngineInput,
  type EngineRosterEntry,
} from "../index";

function makeBaseInput(overrides: Partial<EngineInput> = {}): EngineInput {
  return {
    pods: [{ id: "pod-1", name: "Pod Alpha", leadEmployeeId: "e1", description: "Main pod" }],
    processes: [
      { id: "p-cs", code: "CS", name: "Customer Support", description: "CS" },
      { id: "p-acc", code: "ACC", name: "Abandoned Cart", description: "ACC" },
      { id: "p-ndr", code: "NDR", name: "NDR", description: "NDR" },
    ],
    calendars: [
      {
        id: "cal-365",
        name: "365 Days",
        workingWeekdays: [0, 1, 2, 3, 4, 5, 6],
        excludePublicHolidays: false,
        description: "365",
      },
      {
        id: "cal-mon-sat-ex-ph",
        name: "Mon-Sat ex PH",
        workingWeekdays: [1, 2, 3, 4, 5, 6],
        excludePublicHolidays: true,
        description: "Mon-Sat ex PH",
      },
    ],
    brands: [{ id: "b1", name: "Nykaa Lite", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" }],
    rules: [
      { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-365", minHeadcount: 1, isActive: true },
    ],
    overrides: [],
    employees: [
      {
        id: "e1",
        name: "Riya Menon",
        email: "riya@ops.test",
        podId: "pod-1",
        isPodLead: true,
        active: true,
        weeklyOffDays: [0],
        preferredOffDays: [0],
        maxWorkingDaysPerWeek: 6,
        maxDailyWorkload: 3,
      },
    ],
    assignments: [{ id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true }],
    leaves: [],
    holidays: [],
    settings: { ...DEFAULT_ENGINE_SETTINGS },
    ...overrides,
  };
}

describe("Phase 1 Unit Scenarios (1-16)", () => {
  it("1. Single-owner 365-day brand on approved leave -> COVERAGE_GAP_ZERO + ranked findBackups", () => {
    const input = makeBaseInput({
      employees: [
        {
          id: "e1",
          name: "Riya Menon",
          email: "riya@ops.test",
          podId: "pod-1",
          isPodLead: true,
          active: true,
          weeklyOffDays: [0],
          preferredOffDays: [0],
          maxWorkingDaysPerWeek: 6,
          maxDailyWorkload: 3,
        },
        {
          id: "e2",
          name: "Arjun Nair",
          email: "arjun@ops.test",
          podId: "pod-1",
          isPodLead: false,
          active: true,
          weeklyOffDays: [2],
          preferredOffDays: [2],
          maxWorkingDaysPerWeek: 6,
          maxDailyWorkload: 3,
        },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e2", brandId: "b2", processId: "p-cs", isPrimary: true },
      ],
      brands: [
        { id: "b1", name: "Nykaa Lite", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
        { id: "b2", name: "Kora Soap", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
      ],
      rules: [
        { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-365", minHeadcount: 1, isActive: true },
        { id: "r2", brandId: "b2", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
      ],
      leaves: [
        {
          id: "lv1",
          employeeId: "e1",
          type: "PLANNED_LEAVE",
          startDate: "2026-06-10",
          endDate: "2026-06-10",
          status: "APPROVED",
          reason: "Family event",
        },
      ],
    });

    const res = generateRoster(input, "2026-06");
    const gap = res.conflicts.find(
      (c) => c.date === "2026-06-10" && c.ruleCode === "COVERAGE_GAP_ZERO" && c.brandId === "b1"
    );
    expect(gap).toBeDefined();
    expect(gap?.explanation).toContain("Nykaa Lite");
    expect(gap?.explanation).toContain("Customer Support");
    expect(gap?.explanation).toContain("Riya Menon");

    const backups = findBackups(gap!, input, res.entries, "2026-06");
    expect(backups.length).toBeGreaterThan(0);
    expect(backups[0].employee.id).toBe("e2");
    expect(backups[0].resolvesConflict).toBe(true);
    expect(backups[0].netHardConflictChange).toBe(-1);
  });

  it("2. Single-owner brand closed on Sundays -> no demand and no conflict on Sundays", () => {
    const input = makeBaseInput({
      rules: [
        { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
      ],
    });
    const res = generateRoster(input, "2026-06");
    expect(res.conflicts.filter((c) => c.severity === "HARD")).toHaveLength(0);
    const demandSundays = expandDemand(input, "2026-06").filter((d) => d.date === "2026-06-07");
    expect(demandSundays).toHaveLength(0);
  });

  it("3. Three-employee brand with three processes: leave gaps ONLY that person's process", () => {
    const input = makeBaseInput({
      brands: [{ id: "b1", name: "Verve", podId: "pod-1", active: true, ownerModel: "MULTI_OWNER" }],
      rules: [
        { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
        { id: "r2", brandId: "b1", processId: "p-acc", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
        { id: "r3", brandId: "b1", processId: "p-ndr", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
      ],
      employees: [
        { id: "e1", name: "Asha", email: "a@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6 },
        { id: "e2", name: "Bala", email: "b@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6 },
        { id: "e3", name: "Chitra", email: "c@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6 },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e2", brandId: "b1", processId: "p-acc", isPrimary: true },
        { id: "a3", employeeId: "e3", brandId: "b1", processId: "p-ndr", isPrimary: true },
      ],
      leaves: [
        { id: "lv1", employeeId: "e2", type: "PLANNED_LEAVE", startDate: "2026-06-11", endDate: "2026-06-11", status: "APPROVED", reason: "Leave" },
      ],
    });
    const res = generateRoster(input, "2026-06");
    const hardOn11 = res.conflicts.filter((c) => c.severity === "HARD" && c.date === "2026-06-11");
    expect(hardOn11).toHaveLength(1);
    expect(hardOn11[0].processId).toBe("p-acc");
  });

  it("4. Shared process (min 2, two employees): one on leave -> COVERAGE_UNDER_MINIMUM", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 2, isActive: true }],
      employees: [
        { id: "e1", name: "Asha", email: "a@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6 },
        { id: "e2", name: "Bala", email: "b@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6 },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e2", brandId: "b1", processId: "p-cs", isPrimary: true },
      ],
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-12", endDate: "2026-06-12", status: "APPROVED", reason: "Leave" },
      ],
    });
    const res = generateRoster(input, "2026-06");
    const c = res.conflicts.find((x) => x.date === "2026-06-12" && x.severity === "HARD");
    expect(c?.ruleCode).toBe("COVERAGE_UNDER_MINIMUM");
  });

  it("5. Multi-brand employee on leave -> MULTI_BRAND_RIPPLE_GAP lists every affected brand", () => {
    const input = makeBaseInput({
      brands: [
        { id: "b1", name: "Brand One", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
        { id: "b2", name: "Brand Two", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
      ],
      rules: [
        { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
        { id: "r2", brandId: "b2", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e1", brandId: "b2", processId: "p-cs", isPrimary: true },
      ],
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-09", endDate: "2026-06-09", status: "APPROVED", reason: "Leave" },
      ],
    });
    const res = generateRoster(input, "2026-06");
    const ripple = res.conflicts.find((c) => c.date === "2026-06-09" && c.ruleCode === "MULTI_BRAND_RIPPLE_GAP");
    expect(ripple).toBeDefined();
    expect(ripple?.explanation).toContain("Brand One");
    expect(ripple?.explanation).toContain("Brand Two");
  });

  it("6. Public holiday on weekly off counts as WEEKLY_OFF; holiday work on 365-day sets compOffEligible", () => {
    const input = makeBaseInput({
      holidays: [
        { id: "h-sun", date: "2026-06-07", name: "Sunday Holiday", isActive: true },
        { id: "h-mon", date: "2026-06-15", name: "Weekday Holiday", isActive: true },
      ],
    });
    const res = generateRoster(input, "2026-06");
    const sunEntry = res.entries.find((e) => e.date === "2026-06-07");
    const monEntry = res.entries.find((e) => e.date === "2026-06-15");
    expect(sunEntry?.status).toBe("WEEKLY_OFF");
    expect(monEntry?.status).toBe("WORKING");
    expect(monEntry?.compOffEligible).toBe(true);
    expect(res.conflicts.some((c) => c.date === "2026-06-15" && c.severity === "HARD")).toBe(false);
    expect(res.conflicts.some((c) => c.date === "2026-06-15" && c.ruleCode === "COMP_OFF_ELIGIBLE")).toBe(true);
  });

  it("7. Override precedence: SPECIFIC_DATE > WEEKDAY > base; override 0 closes day", () => {
    const input = makeBaseInput({
      overrides: [
        { id: "o1", brandProcessRuleId: "r1", overrideType: "WEEKDAY", weekday: 2, minHeadcount: 3 },
        { id: "o2", brandProcessRuleId: "r1", overrideType: "SPECIFIC_DATE", specificDate: "2026-06-09", minHeadcount: 0 },
        { id: "o3", brandProcessRuleId: "r1", overrideType: "SPECIFIC_DATE", specificDate: "2026-06-16", minHeadcount: 2 },
      ],
    });
    const demand = expandDemand(input, "2026-06");
    expect(demand.find((d) => d.date === "2026-06-02")?.requiredHeadcount).toBe(3); // Tuesday WEEKDAY override
    expect(demand.find((d) => d.date === "2026-06-09")).toBeUndefined(); // Closed by SPECIFIC_DATE 0
    expect(demand.find((d) => d.date === "2026-06-16")?.requiredHeadcount).toBe(2); // SPECIFIC_DATE beats WEEKDAY
  });

  it("8. STRICT vs OVERRIDE_WITH_WARNING: HARD gap vs SOFT WEEKLY_OFF_OVERRIDDEN", () => {
    const strictInput = makeBaseInput();
    const strictRes = generateRoster(strictInput, "2026-06");
    expect(strictRes.conflicts.some((c) => c.date === "2026-06-07" && c.severity === "HARD")).toBe(true);

    const warnInput = makeBaseInput({
      settings: { ...DEFAULT_ENGINE_SETTINGS, weeklyOffMode: "OVERRIDE_WITH_WARNING" },
    });
    const warnRes = generateRoster(warnInput, "2026-06");
    expect(warnRes.conflicts.some((c) => c.date === "2026-06-07" && c.severity === "HARD")).toBe(false);
    expect(warnRes.conflicts.some((c) => c.date === "2026-06-07" && c.ruleCode === "WEEKLY_OFF_OVERRIDDEN")).toBe(true);
  });

  it("9. Manual edit removing only worker is caught by validateRoster", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true }],
    });
    const gen = generateRoster(input, "2026-06");
    const edited = applyChange(
      input,
      gen.entries,
      { type: "MANUAL_CELL_EDIT", employeeId: "e1", date: "2026-06-10", status: "WEEKLY_OFF" },
      "2026-06"
    );
    expect(edited.conflicts.some((c) => c.date === "2026-06-10" && c.ruleCode === "COVERAGE_GAP_ZERO")).toBe(true);
  });

  it("10. Pending/rejected leaves do not block; approved leaves use UNAVAILABLE > PLANNED_LEAVE > COMP_OFF", () => {
    const input = makeBaseInput({
      leaves: [
        { id: "l1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-02", endDate: "2026-06-02", status: "PENDING", reason: "p" },
        { id: "l2", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-03", endDate: "2026-06-03", status: "REJECTED", reason: "r" },
        { id: "l3", employeeId: "e1", type: "COMP_OFF", startDate: "2026-06-04", endDate: "2026-06-05", status: "APPROVED", reason: "co" },
        { id: "l4", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-05", endDate: "2026-06-06", status: "APPROVED", reason: "pl" },
        { id: "l5", employeeId: "e1", type: "UNAVAILABLE", startDate: "2026-06-06", endDate: "2026-06-06", status: "APPROVED", reason: "un" },
      ],
    });
    const av = computeAvailability(input, "2026-06").get("e1")!;
    expect(av.get("2026-06-02")).toBe("AVAILABLE");
    expect(av.get("2026-06-03")).toBe("AVAILABLE");
    expect(av.get("2026-06-04")).toBe("COMP_OFF");
    expect(av.get("2026-06-05")).toBe("PLANNED_LEAVE");
    expect(av.get("2026-06-06")).toBe("UNAVAILABLE");
  });

  it("11. Workload cap: exceeding cap leaves overflow unallocated with cap explanation", () => {
    const input = makeBaseInput({
      brands: [
        { id: "b1", name: "B1", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
        { id: "b2", name: "B2", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" },
      ],
      rules: [
        { id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true, workloadUnits: 2 },
        { id: "r2", brandId: "b2", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true, workloadUnits: 2 },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e1", brandId: "b2", processId: "p-cs", isPrimary: true },
      ],
      employees: [
        { id: "e1", name: "Riya", email: "r@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 2 },
      ],
    });
    const res = generateRoster(input, "2026-06");
    const capGap = res.conflicts.find((c) => c.date === "2026-06-08" && c.ruleCode === "COVERAGE_GAP_ZERO");
    expect(capGap).toBeDefined();
    expect(capGap?.explanation).toContain("workload cap");
  });

  it("12. FLEXIBLE planner spreads offs across peers, avoids long streaks, and respects preferred off", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-365", minHeadcount: 1, isActive: true }],
      employees: [
        { id: "e1", name: "A", email: "a@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [], preferredOffDays: [5], maxWorkingDaysPerWeek: 6, weeklyOffMode: "FLEXIBLE" },
        { id: "e2", name: "B", email: "b@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, weeklyOffMode: "FLEXIBLE" },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e2", brandId: "b1", processId: "p-cs", isPrimary: true },
      ],
    });
    const avail = computeAvailability(input, "2026-06");
    const demand = expandDemand(input, "2026-06");
    const offs = planWeeklyOffs(input, "2026-06", avail, demand);
    for (const d of monthDates("2026-06")) {
      expect(offs.get("e1")!.has(d) && offs.get("e2")!.has(d)).toBe(false);
    }
    const res = generateRoster(input, "2026-06");
    expect(res.conflicts.filter((c) => c.severity === "HARD")).toHaveLength(0);
    expect(res.conflicts.filter((c) => c.ruleCode === "CONSECUTIVE_DAYS_EXCEEDED")).toHaveLength(0);
  });

  it("13. ROSTER_INCOMPLETE, UNASSIGNED_ALLOCATION, NON_OPERATING_DAY_ASSIGNMENT", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true }],
    });
    const gen = generateRoster(input, "2026-06");
    // Drop one entry -> ROSTER_INCOMPLETE
    const missing = gen.entries.filter((e) => e.date !== "2026-06-15");
    expect(validateRoster(input, missing, "2026-06").some((c) => c.ruleCode === "ROSTER_INCOMPLETE")).toBe(true);

    // Closed Sunday allocation + unassigned process allocation
    const badEntries: EngineRosterEntry[] = gen.entries.map((e) =>
      e.date === "2026-06-07"
        ? { ...e, status: "WORKING", allocations: [{ brandId: "b1", processId: "p-cs" }, { brandId: "b1", processId: "p-acc" }] }
        : e
    );
    const badConflicts = validateRoster(input, badEntries, "2026-06");
    expect(badConflicts.some((c) => c.ruleCode === "NON_OPERATING_DAY_ASSIGNMENT")).toBe(true);
    expect(badConflicts.some((c) => c.ruleCode === "UNASSIGNED_ALLOCATION")).toBe(true);
  });

  it("14. applyChange: ADD_LEAVE then REMOVE_LEAVE returns original conflict set without mutating inputs", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true }],
    });
    const snapshot = JSON.stringify(input);
    const base = generateRoster(input, "2026-06");
    const added = applyChange(
      input,
      base.entries,
      {
        type: "ADD_LEAVE",
        leave: { id: "lv-new", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-10", endDate: "2026-06-10", status: "APPROVED", reason: "Sick" },
      },
      "2026-06"
    );
    expect(added.diff.raised.some((c) => c.date === "2026-06-10" && c.ruleCode === "COVERAGE_GAP_ZERO")).toBe(true);

    const removed = applyChange(added.input, added.entries, { type: "REMOVE_LEAVE", leaveId: "lv-new" }, "2026-06");
    expect(removed.conflicts.map((c) => c.id)).toEqual(base.conflicts.map((c) => c.id));
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("15. regenerateRoster preserves manual overrides", () => {
    const input = makeBaseInput({
      rules: [{ id: "r1", brandId: "b1", processId: "p-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true }],
    });
    const base = generateRoster(input, "2026-06");
    const edited = applyChange(
      input,
      base.entries,
      { type: "MANUAL_CELL_EDIT", employeeId: "e1", date: "2026-06-12", status: "WEEKLY_OFF", note: "Manual hold" },
      "2026-06"
    );
    const regen = regenerateRoster(edited.input, edited.entries, "2026-06");
    const cell = regen.entries.find((e) => e.date === "2026-06-12");
    expect(cell?.isManualOverride).toBe(true);
    expect(cell?.status).toBe("WEEKLY_OFF");
    expect(cell?.note).toBe("Manual hold");
  });

  it("16. Scoped validation equals filtered full validation", () => {
    const input = makeBaseInput({
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2026-06-10", endDate: "2026-06-10", status: "APPROVED", reason: "Leave" },
      ],
    });
    const gen = generateRoster(input, "2026-06");
    const full = validateRoster(input, gen.entries, "2026-06");
    const scoped = validateRoster(input, gen.entries, "2026-06", { dates: ["2026-06-10", "2026-06-07"] });
    const filteredFull = full.filter((c) => c.date === "2026-06-10" || c.date === "2026-06-07");
    expect(scoped).toEqual(filteredFull);
  });
});

// Seeded PRNG (mulberry32) for deterministic property tests
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Property & invariant tests (25 seeded datasets)", () => {
  it("satisfies determinism, validator equivalence, hard-leave safety, no silent gaps, and immutability across 25 seeds", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rnd = createRng(seed * 9973);
      const empCount = 6 + Math.floor(rnd() * 10);
      const brandCount = 4 + Math.floor(rnd() * 6);
      const input = makeBaseInput({
        employees: Array.from({ length: empCount }, (_, i): Employee => ({
          id: `e${i + 1}`,
          name: `Emp ${i + 1}`,
          email: `e${i + 1}@x.test`,
          podId: "pod-1",
          isPodLead: i === 0,
          active: true,
          weeklyOffDays: [Math.floor(rnd() * 7)],
          preferredOffDays: [Math.floor(rnd() * 7)],
          maxWorkingDaysPerWeek: 6,
          maxDailyWorkload: 3,
          weeklyOffMode: rnd() < 0.3 ? "FLEXIBLE" : "FIXED",
        })),
        brands: Array.from({ length: brandCount }, (_, i) => ({
          id: `b${i + 1}`,
          name: `Brand ${i + 1}`,
          podId: "pod-1",
          active: true,
          ownerModel: "SINGLE_OWNER" as const,
        })),
        rules: Array.from({ length: brandCount }, (_, i) => ({
          id: `r${i + 1}`,
          brandId: `b${i + 1}`,
          processId: "p-cs",
          calendarId: rnd() < 0.35 ? "cal-365" : "cal-mon-sat-ex-ph",
          minHeadcount: 1 + (rnd() < 0.2 ? 1 : 0),
          isActive: true,
        })),
        assignments: Array.from({ length: brandCount }, (_, i) => ({
          id: `asg-${i + 1}`,
          employeeId: `e${(i % empCount) + 1}`,
          brandId: `b${i + 1}`,
          processId: "p-cs",
          isPrimary: true,
        })),
        leaves: Array.from({ length: 3 }, (_, i) => {
          const day = String(2 + Math.floor(rnd() * 25)).padStart(2, "0");
          return {
            id: `lv-${i + 1}`,
            employeeId: `e${1 + Math.floor(rnd() * empCount)}`,
            type: "PLANNED_LEAVE" as const,
            startDate: `2026-06-${day}`,
            endDate: `2026-06-${day}`,
            status: rnd() < 0.7 ? ("APPROVED" as const) : ("PENDING" as const),
            reason: "Seeded leave",
          };
        }),
        holidays: [{ id: "h1", date: "2026-06-15", name: "Mid-month Holiday", isActive: true }],
      });

      const snapshot = JSON.stringify(input);
      const r1 = generateRoster(input, "2026-06");
      const r2 = generateRoster(input, "2026-06");

      expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
      expect(r1.conflicts).toEqual(validateRoster(input, r1.entries, "2026-06"));
      expect(JSON.stringify(input)).toBe(snapshot);

      const avail = computeAvailability(input, "2026-06");
      const demand = expandDemand(input, "2026-06");
      const demandSet = new Set(demand.map((s) => `${s.date}|${s.brandId}|${s.processId}`));
      const asgSet = new Set(input.assignments.map((a) => `${a.employeeId}|${a.brandId}|${a.processId}`));

      const covMap = new Map<string, number>();
      for (const ent of r1.entries) {
        if (ent.status === "WORKING") {
          expect(avail.get(ent.employeeId)?.get(ent.date)).toBe("AVAILABLE");
          for (const alloc of ent.allocations) {
            expect(demandSet.has(`${ent.date}|${alloc.brandId}|${alloc.processId}`)).toBe(true);
            expect(asgSet.has(`${ent.employeeId}|${alloc.brandId}|${alloc.processId}`)).toBe(true);
            const k = `${ent.date}|${alloc.brandId}|${alloc.processId}`;
            covMap.set(k, (covMap.get(k) ?? 0) + 1);
          }
        }
      }

      const summary = summarizeMonth(input, r1.entries, "2026-06", r1.conflicts);
      const covRows = computeCoverage(input, r1.entries, "2026-06");
      expect(summary.slots).toBe(covRows.length);
      expect(summary.ok + summary.atMinimum + summary.gap).toBe(summary.slots);

      for (const slot of demand) {
        const cov = covMap.get(`${slot.date}|${slot.brandId}|${slot.processId}`) ?? 0;
        const covRow = covRows.find(
          (r) => r.date === slot.date && r.brandId === slot.brandId && r.processId === slot.processId
        );
        expect(covRow?.covered).toBe(cov);
        if (cov < slot.requiredHeadcount) {
          expect(covRow?.status).toBe("GAP");
          const expectedRule = cov === 0 ? "COVERAGE_GAP_ZERO" : "COVERAGE_UNDER_MINIMUM";
          expect(
            r1.conflicts.some(
              (c) =>
                c.date === slot.date &&
                c.brandId === slot.brandId &&
                c.processId === slot.processId &&
                c.ruleCode === expectedRule
            )
          ).toBe(true);
        }
      }
    }
  });
});

describe("Phase 2 Part A & B Engine Tests", () => {
  it("A1: COVER_SLOT is date-scoped, raises SOFT CROSS_COVER_USED for unassigned cover, and rejects leave", () => {
    const input = makeBaseInput({
      employees: [
        { id: "e1", name: "Riya Menon", email: "r@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
        { id: "e2", name: "Arjun Nair", email: "a@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
      ],
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2027-01-12", endDate: "2027-01-12", status: "APPROVED", reason: "Leave" },
      ],
    });
    const gen = generateRoster(input, "2027-01");
    const res = applyChange(
      input,
      gen.entries,
      { type: "COVER_SLOT", employeeId: "e2", date: "2027-01-12", brandId: "b1", processId: "p-cs" },
      "2027-01"
    );

    // Only e2 on 2027-01-12 changed
    for (let i = 0; i < gen.entries.length; i++) {
      const before = gen.entries[i];
      const after = res.entries[i];
      if (before.employeeId === "e2" && before.date === "2027-01-12") {
        expect(after.isManualOverride).toBe(true);
        expect(after.allocations.some((a) => a.isCover && a.brandId === "b1")).toBe(true);
      } else {
        expect(after).toEqual(before);
      }
    }

    // Raises SOFT CROSS_COVER_USED instead of HARD UNASSIGNED_ALLOCATION
    expect(res.conflicts.some((c) => c.date === "2027-01-12" && c.ruleCode === "CROSS_COVER_USED" && c.severity === "SOFT")).toBe(true);
    expect(res.conflicts.some((c) => c.date === "2027-01-12" && c.ruleCode === "UNASSIGNED_ALLOCATION")).toBe(false);

    // Rejects COVER_SLOT on approved leave
    expect(() =>
      applyChange(
        input,
        gen.entries,
        { type: "COVER_SLOT", employeeId: "e1", date: "2027-01-12", brandId: "b1", processId: "p-cs" },
        "2027-01"
      )
    ).toThrow(/approved/i);
  });

  it("A1 property: for 10 seeded conflicts, findBackups simulation equals applyChange(COVER_SLOT).diff", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const input = makeBaseInput({
        employees: [
          { id: "e1", name: "Riya Menon", email: "r@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
          { id: "e2", name: "Arjun Nair", email: "a@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [seed % 7], preferredOffDays: [seed % 7], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
          { id: "e3", name: "Kavya Rao", email: "k@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [(seed + 2) % 7], preferredOffDays: [(seed + 2) % 7], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
        ],
        assignments: [
          { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        ],
        leaves: [
          { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: `2027-01-${String(10 + seed).padStart(2, "0")}`, endDate: `2027-01-${String(10 + seed).padStart(2, "0")}`, status: "APPROVED", reason: "Leave" },
        ],
      });
      const gen = generateRoster(input, "2027-01");
      const gap = gen.conflicts.find((c) => c.ruleCode === "COVERAGE_GAP_ZERO")!;
      expect(gap).toBeDefined();
      const backups = findBackups(gap, input, gen.entries, "2027-01");
      expect(backups.length).toBeGreaterThan(0);

      for (const cand of backups) {
        const applied = applyChange(
          input,
          gen.entries,
          { type: "COVER_SLOT", employeeId: cand.employee.id, date: gap.date, brandId: gap.brandId!, processId: gap.processId! },
          "2027-01"
        );
        const simRaisedIds = cand.newConflictsIfApplied.map((c) => c.id).sort();
        const actualRaisedOnDateIds = applied.diff.raised
          .filter((c) => c.date === gap.date)
          .map((c) => c.id)
          .sort();
        expect(simRaisedIds).toEqual(actualRaisedOnDateIds);
        expect(cand.resolvesConflict).toBe(
          applied.diff.resolved.some((c) => c.id === gap.id)
        );
      }
    }
  });

  it("A2: Two-pass allocation uses non-primary backup ONLY when primary is off or on leave", () => {
    const input = makeBaseInput({
      employees: [
        { id: "e1", name: "Riya Menon", email: "r@x", podId: "pod-1", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
        { id: "e2", name: "Aarav Lead", email: "a@x", podId: "pod-1", isPodLead: true, active: true, weeklyOffDays: [6], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
      ],
      assignments: [
        { id: "a1", employeeId: "e1", brandId: "b1", processId: "p-cs", isPrimary: true },
        { id: "a2", employeeId: "e2", brandId: "b1", processId: "p-cs", isPrimary: false },
      ],
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2027-01-12", endDate: "2027-01-12", status: "APPROVED", reason: "Leave" },
      ],
    });
    const gen = generateRoster(input, "2027-01");
    // Normal Tuesday 2027-01-05: primary is working, backup NOT allocated
    const backupNormal = gen.entries.find((e) => e.employeeId === "e2" && e.date === "2027-01-05")!;
    expect(backupNormal.allocations).toHaveLength(0);
    // Leave Tuesday 2027-01-12: primary on leave, backup IS allocated
    const backupLeave = gen.entries.find((e) => e.employeeId === "e2" && e.date === "2027-01-12")!;
    expect(backupLeave.allocations).toHaveLength(1);
    // Sunday 2027-01-10: primary weekly off, backup IS allocated
    const backupSun = gen.entries.find((e) => e.employeeId === "e2" && e.date === "2027-01-10")!;
    expect(backupSun.allocations).toHaveLength(1);
  });

  it("B: Explanations contain no raw ids, end with a period, and contain the formatted date", () => {
    const input = makeBaseInput({
      leaves: [
        { id: "lv1", employeeId: "e1", type: "PLANNED_LEAVE", startDate: "2027-01-12", endDate: "2027-01-12", status: "APPROVED", reason: "Leave" },
      ],
    });
    const gen = generateRoster(input, "2027-01");
    expect(gen.conflicts.length).toBeGreaterThan(0);
    for (const c of gen.conflicts) {
      expect(c.explanation).not.toMatch(/\b(emp|brand|br|proc|pod)-/);
      expect(c.explanation.endsWith(".")).toBe(true);
      expect(c.explanation).toContain(formatIsoDateHuman(c.date));
    }
  });
});

describe("Performance & static purity checks", () => {
  it("generates and validates 200 employees and 80 brands in under 1 second", () => {
    const input = makeBaseInput({
      employees: Array.from({ length: 200 }, (_, i) => ({
        id: `e${i + 1}`,
        name: `Emp ${i + 1}`,
        email: `e${i + 1}@x.test`,
        podId: "pod-1",
        isPodLead: i === 0,
        active: true,
        weeklyOffDays: [i % 7],
        preferredOffDays: [i % 7],
        maxWorkingDaysPerWeek: 6,
        maxDailyWorkload: 3,
      })),
      brands: Array.from({ length: 80 }, (_, i) => ({
        id: `b${i + 1}`,
        name: `Brand ${i + 1}`,
        podId: "pod-1",
        active: true,
        ownerModel: "SINGLE_OWNER" as const,
      })),
      rules: Array.from({ length: 80 }, (_, i) => ({
        id: `r${i + 1}`,
        brandId: `b${i + 1}`,
        processId: "p-cs",
        calendarId: "cal-mon-sat-ex-ph",
        minHeadcount: 1,
        isActive: true,
      })),
      assignments: Array.from({ length: 80 }, (_, i) => ({
        id: `a${i + 1}`,
        employeeId: `e${(i % 200) + 1}`,
        brandId: `b${i + 1}`,
        processId: "p-cs",
        isPrimary: true,
      })),
    });

    const t0 = performance.now();
    const res = generateRoster(input, "2026-06");
    const elapsedMs = performance.now() - t0;
    console.log(`[PERF] 200 employees x 80 brands generated+validated in ${elapsedMs.toFixed(1)} ms`);
    expect(res.entries).toHaveLength(200 * 30);
    expect(elapsedMs).toBeLessThan(1000);
  });

  it("contains zero nondeterministic calls or React/Next/mock imports in src/engine", () => {
    const engineDir = path.resolve(__dirname, "..");
    const files = fs
      .readdirSync(engineDir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

    const forbidden = [
      /Math\.random/,
      /Date\.now/,
      /new\s+Date\(\s*\)/,
      /from\s+["']react["']/,
      /from\s+["']next/,
      /from\s+["'][^"']*mock/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(path.join(engineDir, file), "utf8");
      for (const re of forbidden) {
        expect(re.test(content), `Forbidden pattern ${re} in src/engine/${file}`).toBe(false);
      }
    }
  });
});
