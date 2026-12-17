import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENGINE_SETTINGS,
  findBackups,
  findCoverPlans,
  type Employee,
} from "@/engine";
import { DEMO_MONTH } from "@/mock/data";
import {
  createDefaultSeed,
  createRosterStore,
  orgToEngineInput,
} from "../rosterStore";

describe("Roster Store (Part C8)", () => {
  it("1. Flow: add leave -> gap raised -> findBackups -> COVER_SLOT -> undo/redo deep equality", () => {
    const store = createRosterStore();
    const s0 = store.getState();
    expect(s0.getMonthStatus(DEMO_MONTH)).toBe("DRAFT");
    const preLeaveOrg = JSON.stringify(s0.org);
    const preLeaveRoster = JSON.stringify(s0.rosters[DEMO_MONTH]);

    // Add leave for Ananya Sharma (emp-02) on 2027-01-13
    const diff1 = s0.applyRosterChange(
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-test-1",
          employeeId: "emp-02",
          type: "PLANNED_LEAVE",
          startDate: "2027-01-13",
          endDate: "2027-01-13",
          status: "APPROVED",
          reason: "Test leave",
        },
      },
      DEMO_MONTH
    );
    const gap = diff1.raised.find(
      (c) =>
        c.ruleCode === "COVERAGE_GAP_ZERO" &&
        c.brandId === "br-01" &&
        c.processId === "proc-acc"
    );
    expect(gap).toBeDefined();

    const s1 = store.getState();
    const backups = findBackups(
      gap!,
      s1.getEngineInput(),
      s1.rosters[DEMO_MONTH].entries,
      DEMO_MONTH
    );
    expect(backups.length).toBeGreaterThan(0);
    const best = backups[0];

    const diff2 = s1.applyRosterChange(
      {
        type: "COVER_SLOT",
        employeeId: best.employee.id,
        date: gap!.date,
        brandId: gap!.brandId!,
        processId: gap!.processId!,
      },
      DEMO_MONTH
    );
    expect(diff2.resolved.some((c) => c.id === gap!.id)).toBe(true);
    expect(diff2.raised.filter((c) => c.severity === "HARD")).toHaveLength(0);

    // Undo twice -> exact prior state
    expect(store.getState().undo()).toBe(true);
    expect(store.getState().undo()).toBe(true);
    expect(JSON.stringify(store.getState().org)).toBe(preLeaveOrg);
    expect(JSON.stringify(store.getState().rosters[DEMO_MONTH])).toBe(
      preLeaveRoster
    );

    // Redo twice -> re-applies
    expect(store.getState().redo()).toBe(true);
    expect(store.getState().redo()).toBe(true);
    expect(
      store
        .getState()
        .rosters[DEMO_MONTH].conflicts.some((c) => c.id === gap!.id)
    ).toBe(false);
  });

  it("2. Staleness: changing calendar sets isStale; regenerate clears it and keeps manual edit", () => {
    const store = createRosterStore();
    store.getState().applyRosterChange(
      {
        type: "MANUAL_CELL_EDIT",
        employeeId: "emp-03",
        date: "2027-01-14",
        status: "WEEKLY_OFF",
        note: "Manual hold",
      },
      DEMO_MONTH
    );

    const cal = store.getState().org.calendars[1];
    store.getState().upsertCalendar({
      ...cal,
      excludePublicHolidays: !cal.excludePublicHolidays,
    });
    expect(store.getState().rosters[DEMO_MONTH].isStale).toBe(true);

    store.getState().regenerateMonth(DEMO_MONTH);
    expect(store.getState().rosters[DEMO_MONTH].isStale).toBe(false);
    const preserved = store
      .getState()
      .rosters[DEMO_MONTH].entries.find(
        (e) => e.employeeId === "emp-03" && e.date === "2027-01-14"
      );
    expect(preserved?.isManualOverride).toBe(true);
    expect(preserved?.status).toBe("WEEKLY_OFF");
  });

  it("3. Integrity: deleting referenced employee cleans assignments/leaves/entries; throwing action leaves state unchanged", () => {
    const store = createRosterStore();
    store.getState().deleteEmployee("emp-02");
    const s = store.getState();
    expect(s.org.employees.some((e) => e.id === "emp-02")).toBe(false);
    expect(s.org.assignments.some((a) => a.employeeId === "emp-02")).toBe(false);
    expect(s.org.leaves.some((l) => l.employeeId === "emp-02")).toBe(false);
    expect(
      s.rosters[DEMO_MONTH].entries.some((e) => e.employeeId === "emp-02")
    ).toBe(false);

    const beforeSnap = JSON.stringify(store.getState().org);
    expect(() => store.getState().deletePod("pod-alpha")).toThrow();
    expect(JSON.stringify(store.getState().org)).toBe(beforeSnap);
  });

  it("4. Publish gate: Pod Lead blocked, HARD conflicts require note, edit-after-publish flags roster", () => {
    const store = createRosterStore();
    store.getState().setRole("POD_LEAD", "pod-alpha");
    expect(() => store.getState().publishMonth(DEMO_MONTH, "ok")).toThrow(
      /Ops Manager/i
    );

    store.getState().setRole("OPS_MANAGER");
    expect(() => store.getState().publishMonth(DEMO_MONTH)).toThrow(
      /confirmation note/i
    );
    store.getState().publishMonth(DEMO_MONTH, "Approved with known gaps");
    expect(store.getState().getMonthStatus(DEMO_MONTH)).toBe("PUBLISHED");
    expect(store.getState().rosters[DEMO_MONTH].changedSincePublish).toBe(
      false
    );

    store.getState().applyRosterChange(
      {
        type: "MANUAL_CELL_EDIT",
        employeeId: "emp-03",
        date: "2027-01-15",
        status: "WEEKLY_OFF",
      },
      DEMO_MONTH
    );
    expect(store.getState().rosters[DEMO_MONTH].changedSincePublish).toBe(true);
  });

  it("5. Settings: STRICT vs OVERRIDE_WITH_WARNING flips HARD weekly-off gaps to SOFT warnings", () => {
    const seed = createDefaultSeed();
    // Create a clean single-owner 365-day brand with NO backup so Sunday is a HARD gap in STRICT
    seed.assignments = seed.assignments.filter(
      (a) => !(a.brandId === "br-01" && !a.isPrimary)
    );
    const store = createRosterStore({ org: seed });
    const strictSunHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter(
        (c) => c.date === "2027-01-03" && c.brandId === "br-01" && c.severity === "HARD"
      );
    expect(strictSunHard.length).toBeGreaterThan(0);

    store
      .getState()
      .updateSettings({ weeklyOffMode: "OVERRIDE_WITH_WARNING" });
    store.getState().regenerateMonth(DEMO_MONTH);
    const warnSunHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter(
        (c) => c.date === "2027-01-03" && c.brandId === "br-01" && c.severity === "HARD"
      );
    const warnSunSoft = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter(
        (c) =>
          c.date === "2027-01-03" &&
          c.ruleCode === "WEEKLY_OFF_OVERRIDDEN" &&
          c.severity === "SOFT"
      );
    expect(warnSunHard).toHaveLength(0);
    expect(warnSunSoft.length).toBeGreaterThan(0);
  });

  it("6. Month: non-demo month starts NONE and generates cleanly", () => {
    const store = createRosterStore();
    expect(store.getState().getMonthStatus("2027-02")).toBe("NONE");
    expect(store.getState().getMonthRoster("2027-02")).toBeNull();

    store.getState().generateMonth("2027-02");
    expect(store.getState().getMonthStatus("2027-02")).toBe("DRAFT");
    expect(store.getState().getMonthRoster("2027-02")?.entries.length).toBeGreaterThan(0);
  });

  it("7. Performance: ADD_LEAVE mutation on 200-employee, 80-brand seed completes in < 150 ms", () => {
    const seed = createDefaultSeed();
    const employees: Employee[] = Array.from({ length: 200 }, (_, i) => ({
      id: `perf-e${i + 1}`,
      name: `Perf Emp ${i + 1}`,
      email: `p${i + 1}@x.test`,
      podId: "pod-alpha",
      isPodLead: i === 0,
      active: true,
      weeklyOffDays: [i % 7],
      preferredOffDays: [i % 7],
      maxWorkingDaysPerWeek: 6,
      maxDailyWorkload: 3,
    }));
    const brands = Array.from({ length: 80 }, (_, i) => ({
      id: `perf-b${i + 1}`,
      name: `Perf Brand ${i + 1}`,
      podId: "pod-alpha",
      active: true,
      ownerModel: "SINGLE_OWNER" as const,
    }));
    const rules = brands.map((b, i) => ({
      id: `perf-r${i + 1}`,
      brandId: b.id,
      processId: "proc-cs",
      calendarId: "cal-mon-sat-ex-ph",
      minHeadcount: 1,
      isActive: true,
    }));
    const assignments = brands.map((b, i) => ({
      id: `perf-a${i + 1}`,
      employeeId: employees[i % 200].id,
      brandId: b.id,
      processId: "proc-cs",
      isPrimary: true,
    }));

    seed.employees = employees;
    seed.pods = [
      { id: "pod-alpha", name: "Pod Alpha", leadEmployeeId: "perf-e1", description: "Perf" },
    ];
    seed.brands = brands;
    seed.rules = rules;
    seed.overrides = [];
    seed.assignments = assignments;
    seed.leaves = [];
    seed.settings = { ...DEFAULT_ENGINE_SETTINGS };

    const store = createRosterStore({ org: seed });
    const t0 = performance.now();
    store.getState().applyRosterChange(
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-perf",
          employeeId: "perf-e1",
          type: "PLANNED_LEAVE",
          startDate: "2027-01-12",
          endDate: "2027-01-12",
          status: "APPROVED",
          reason: "Perf test",
        },
      },
      DEMO_MONTH
    );
    const elapsed = performance.now() - t0;
    console.log(`[STORE PERF] 200x80 ADD_LEAVE + validate + diff in ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(150);
    expect(orgToEngineInput(store.getState().org).leaves).toHaveLength(1);
  });

  it("8. Part A2 Scenario 1: bulk COVER_PLAN resolves all slots for absent sole owner, returns HARD to baseline 4, and only touches covering employee's date", () => {
    const store = createRosterStore();
    const baselineHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD").length;
    expect(baselineHard).toBe(4);

    store.getState().applyRosterChange(
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-sc1",
          employeeId: "emp-02",
          type: "PLANNED_LEAVE",
          startDate: "2027-01-13",
          endDate: "2027-01-13",
          status: "APPROVED",
          reason: "Scenario 1",
        },
      },
      DEMO_MONTH
    );
    const postLeaveEntries = store.getState().rosters[DEMO_MONTH].entries;
    const postLeaveHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD").length;
    expect(postLeaveHard).toBe(6);

    const plans = findCoverPlans(
      "emp-02",
      "2027-01-13",
      store.getState().getEngineInput(),
      postLeaveEntries,
      DEMO_MONTH
    );
    expect(plans.length).toBeGreaterThan(0);
    const bestPlan = plans[0];
    expect(bestPlan.resolvesAll).toBe(true);

    store.getState().applyRosterChange(
      { type: "COVER_PLAN", date: bestPlan.date, covers: bestPlan.covers },
      DEMO_MONTH
    );
    const afterPlanHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD").length;
    expect(afterPlanHard).toBe(baselineHard);

    // Verify ONLY the covering employee(s) on 2027-01-13 changed
    const coveringIds = new Set(bestPlan.covers.map((c) => c.employeeId));
    const afterEntries = store.getState().rosters[DEMO_MONTH].entries;
    for (let i = 0; i < postLeaveEntries.length; i++) {
      const b = postLeaveEntries[i];
      const a = afterEntries[i];
      if (b.date === "2027-01-13" && coveringIds.has(b.employeeId)) {
        expect(a.isManualOverride).toBe(true);
      } else {
        expect(a).toEqual(b);
      }
    }

    // Undo returns to post-leave count
    expect(store.getState().undo()).toBe(true);
    expect(
      store.getState().rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD")
        .length
    ).toBe(postLeaveHard);
  });

  it("9. Part A2 Scenario 2: 1 of 3 employees on multi-owner brand unavailable -> cover plan resolves back to baseline and Undo restores", () => {
    const store = createRosterStore();
    const baselineHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD").length;

    // emp-21 (Siddharth Verma) on Verve Athletics (3-employee brand br-25)
    store.getState().applyRosterChange(
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-sc2",
          employeeId: "emp-21",
          type: "PLANNED_LEAVE",
          startDate: "2027-01-13",
          endDate: "2027-01-13",
          status: "APPROVED",
          reason: "Scenario 2",
        },
      },
      DEMO_MONTH
    );
    const postLeaveHard = store
      .getState()
      .rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD").length;
    expect(postLeaveHard).toBeGreaterThan(baselineHard);

    const plans = findCoverPlans(
      "emp-21",
      "2027-01-13",
      store.getState().getEngineInput(),
      store.getState().rosters[DEMO_MONTH].entries,
      DEMO_MONTH
    );
    expect(plans.length).toBeGreaterThan(0);
    store.getState().applyRosterChange(
      { type: "COVER_PLAN", date: plans[0].date, covers: plans[0].covers },
      DEMO_MONTH
    );
    expect(
      store.getState().rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD")
        .length
    ).toBe(baselineHard);

    expect(store.getState().undo()).toBe(true);
    expect(
      store.getState().rosters[DEMO_MONTH].conflicts.filter((c) => c.severity === "HARD")
        .length
    ).toBe(postLeaveHard);
  });
});
