import { describe, it, expect } from "vitest";
import {
  applyChange,
  daysInMonth,
  expandDemand,
  generateRoster,
  validateRoster,
} from "@/engine";
import type { EngineInput } from "@/engine/types";
import { createDefaultSeed, orgToEngineInput } from "@/store/rosterStore";

function emptyInput(): EngineInput {
  return {
    employees: [],
    pods: [],
    brands: [],
    processes: [],
    calendars: [],
    rules: [],
    overrides: [],
    assignments: [],
    leaves: [],
    holidays: [],
    settings: {
      weeklyOffMode: "STRICT",
      minWeeklyOffsPer7Days: 1,
      maxConsecutiveWorkingDays: 6,
      defaultMaxDailyWorkload: 3,
    },
  };
}

describe("Section 6: Engine Calendar & Degenerate Edge Cases", () => {
  it("handles 28, 29 (leap 2028-02), 30, 31 day months and year boundaries", () => {
    expect(daysInMonth("2027-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2027-04")).toBe(30);
    expect(daysInMonth("2027-01")).toBe(31);
    expect(daysInMonth("2026-12")).toBe(31);

    const seed = orgToEngineInput(createDefaultSeed());
    const dec = generateRoster(seed, "2026-12");
    const jan = generateRoster(seed, "2027-01");
    const febLeap = generateRoster(seed, "2028-02");

    expect(dec.entries.length).toBe(seed.employees.filter((e) => e.active).length * 31);
    expect(jan.entries.length).toBe(seed.employees.filter((e) => e.active).length * 31);
    expect(febLeap.entries.length).toBe(seed.employees.filter((e) => e.active).length * 29);
  });

  it("handles duplicate/out-of-month holidays and holidays on weekly offs", () => {
    const seed = orgToEngineInput(createDefaultSeed());
    seed.holidays.push(
      { id: "h-dup", date: "2027-01-01", name: "Duplicate NYD", isActive: true },
      { id: "h-outside", date: "2027-06-15", name: "Outside Month", isActive: true },
      // Sunday 2027-01-03 (matches Sunday weekly offs)
      { id: "h-sun", date: "2027-01-03", name: "Sunday Holiday", isActive: true }
    );
    const res = generateRoster(seed, "2027-01");
    expect(res.conflicts).toEqual(validateRoster(seed, res.entries, "2027-01"));
  });

  it("handles degenerate inputs (0 employees, 0 brands, 0 headcount, inactive all, no working days) without crashing", () => {
    const empty = emptyInput();
    expect(generateRoster(empty, "2027-01").entries).toHaveLength(0);
    expect(validateRoster(empty, [], "2027-01")).toHaveLength(0);

    // Brand + rule with 0 assignments raises HARD gap on open days
    const orphanRuleInput: EngineInput = {
      ...empty,
      pods: [{ id: "pod-1", name: "Pod", leadEmployeeId: "", description: "" }],
      brands: [{ id: "br-1", name: "Solo", podId: "pod-1", active: true, ownerModel: "SINGLE_OWNER" }],
      processes: [{ id: "pr-1", code: "CS", name: "Support", description: "" }],
      calendars: [{ id: "cal-1", name: "All", workingWeekdays: [1, 2, 3, 4, 5], excludePublicHolidays: false, description: "" }],
      rules: [{ id: "r-1", brandId: "br-1", processId: "pr-1", calendarId: "cal-1", minHeadcount: 1, isActive: true }],
    };
    const orphanRes = generateRoster(orphanRuleInput, "2027-01");
    expect(orphanRes.conflicts.some((c) => c.ruleCode === "COVERAGE_GAP_ZERO")).toBe(true);

    // Closed calendar / 0 headcount produces 0 demand slots
    orphanRuleInput.calendars[0].workingWeekdays = [];
    expect(expandDemand(orphanRuleInput, "2027-01")).toHaveLength(0);
  });

  it("handles full-month leave, cross-month leaves, and workload cap = 1 on 10 slots", () => {
    const base = emptyInput();
    base.pods = [{ id: "p1", name: "P1", leadEmployeeId: "e1", description: "" }];
    base.employees = [
      {
        id: "e1",
        name: "Solo",
        email: "e1@example.com",
        podId: "p1",
        isPodLead: true,
        active: true,
        weeklyOffDays: [0],
        preferredOffDays: [0],
        maxWorkingDaysPerWeek: 6,
        maxDailyWorkload: 1,
        weeklyOffMode: "FIXED",
      },
    ];
    base.processes = [{ id: "pr1", code: "CS", name: "CS", description: "" }];
    base.calendars = [{ id: "c1", name: "C1", workingWeekdays: [1], excludePublicHolidays: false, description: "" }];
    for (let i = 0; i < 10; i++) {
      base.brands.push({ id: `b${i}`, name: `B${i}`, podId: "p1", active: true, ownerModel: "SINGLE_OWNER" });
      base.rules.push({ id: `r${i}`, brandId: `b${i}`, processId: "pr1", calendarId: "c1", minHeadcount: 1, isActive: true });
      base.assignments.push({ id: `a${i}`, employeeId: "e1", brandId: `b${i}`, processId: "pr1", isPrimary: true });
    }
    const capped = generateRoster(base, "2027-01");
    // Workload cap of 1 means max 1 slot per Monday, remaining 9 slots per Monday are gaps
    for (const ent of capped.entries) {
      expect(ent.allocations.length).toBeLessThanOrEqual(1);
    }

    // Cross-month approved leave
    base.leaves.push({
      id: "l1",
      employeeId: "e1",
      type: "PLANNED_LEAVE",
      startDate: "2026-12-28",
      endDate: "2027-02-02",
      status: "APPROVED",
      reason: "Extended leave",
    });
    const onLeave = generateRoster(base, "2027-01");
    expect(onLeave.entries.every((e) => e.status === "PLANNED_LEAVE")).toBe(true);
  });

  it("produces byte-identical output across 3 runs and preserves ADD_LEAVE -> REMOVE_LEAVE symmetry", () => {
    const seed = orgToEngineInput(createDefaultSeed());
    const r1 = JSON.stringify(generateRoster(seed, "2027-01"));
    const r2 = JSON.stringify(generateRoster(seed, "2027-01"));
    const r3 = JSON.stringify(generateRoster(seed, "2027-01"));
    expect(r1).toBe(r2);
    expect(r2).toBe(r3);

    const base = generateRoster(seed, "2027-01");
    const added = applyChange(
      seed,
      base.entries,
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-sym",
          employeeId: "emp-02",
          type: "PLANNED_LEAVE",
          startDate: "2027-01-13",
          endDate: "2027-01-13",
          status: "APPROVED",
          reason: "Symmetry",
        },
      },
      "2027-01"
    );
    const removed = applyChange(
      added.input,
      added.entries,
      { type: "REMOVE_LEAVE", leaveId: "lv-sym" },
      "2027-01"
    );
    expect(removed.conflicts.map((c) => c.id)).toEqual(base.conflicts.map((c) => c.id));
  });

  it("scales to 500 employees x 300 brands under 2500 ms", () => {
    const large = emptyInput();
    large.pods = [{ id: "pod-0", name: "Pod 0", leadEmployeeId: "emp-0", description: "" }];
    large.processes = [{ id: "proc-0", code: "CS", name: "Support", description: "" }];
    large.calendars = [{ id: "cal-0", name: "7d", workingWeekdays: [0, 1, 2, 3, 4, 5, 6], excludePublicHolidays: false, description: "" }];

    for (let i = 0; i < 500; i++) {
      large.employees.push({
        id: `emp-${i}`,
        name: `Emp ${i}`,
        email: `emp${i}@example.com`,
        podId: "pod-0",
        isPodLead: i === 0,
        active: true,
        weeklyOffDays: [i % 7],
        preferredOffDays: [i % 7],
        maxWorkingDaysPerWeek: 6,
        maxDailyWorkload: 3,
        weeklyOffMode: "FIXED",
      });
    }
    for (let b = 0; b < 300; b++) {
      large.brands.push({
        id: `br-${b}`,
        name: `Brand ${b}`,
        podId: "pod-0",
        active: true,
        ownerModel: "SINGLE_OWNER",
      });
      large.rules.push({
        id: `rule-${b}`,
        brandId: `br-${b}`,
        processId: "proc-0",
        calendarId: "cal-0",
        minHeadcount: 1,
        isActive: true,
      });
      large.assignments.push({
        id: `asgn-${b}`,
        employeeId: `emp-${b % 500}`,
        brandId: `br-${b}`,
        processId: "proc-0",
        isPrimary: true,
      });
    }

    const t0 = performance.now();
    const res = generateRoster(large, "2027-01");
    const elapsed = performance.now() - t0;
    console.log(`[SCALE 500x300] generated+validated in ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(2500);
    expect(res.entries.length).toBe(500 * 31);
  });
});
