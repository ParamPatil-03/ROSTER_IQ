import { describe, expect, it } from "vitest";
import {
  addDays,
  dateInMonth,
  daysInMonth,
  isSunday,
  isValidIsoDate,
  isValidMonth,
  weekdayOf,
} from "../../engine/dates";
import {
  DEMO_MONTH,
  MOCK_ASSIGNMENTS,
  MOCK_BRAND_PROCESS_RULES,
  MOCK_BRANDS,
  MOCK_CALENDARS,
  MOCK_COVERAGE_OVERRIDES,
  MOCK_EMPLOYEES,
  MOCK_LEAVES,
  MOCK_PODS,
  MOCK_PROCESSES,
  MOCK_PUBLIC_HOLIDAYS,
} from "../data";

function assertUniqueIds(items: { id: string }[], label: string) {
  const seen = new Set<string>();
  for (const item of items) {
    expect(seen.has(item.id), `Duplicate ${label} id: ${item.id}`).toBe(false);
    seen.add(item.id);
  }
}

describe("UTC date helpers", () => {
  it("computes daysInMonth, weekdayOf, isSunday, and addDays deterministically", () => {
    expect(daysInMonth("2027-01")).toBe(31);
    expect(daysInMonth("2026-06")).toBe(30);
    expect(daysInMonth("2024-02")).toBe(29);
    expect(weekdayOf("2027-01-03")).toBe(0);
    expect(isSunday("2027-01-03")).toBe(true);
    expect(isSunday("2027-01-04")).toBe(false);
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});

describe("Mock data integrity", () => {
  it("targets DEMO_MONTH = 2027-01 with expected scale (32 employees, 5 pods, 25 brands, 80% single-owner)", () => {
    expect(DEMO_MONTH).toBe("2027-01");
    expect(MOCK_EMPLOYEES).toHaveLength(32);
    expect(MOCK_PODS).toHaveLength(5);
    expect(MOCK_BRANDS).toHaveLength(25);
    expect(MOCK_LEAVES).toHaveLength(6);
    expect(MOCK_PUBLIC_HOLIDAYS.length).toBeGreaterThanOrEqual(5);

    const singleOwnerCount = MOCK_BRANDS.filter(
      (b) => b.ownerModel === "SINGLE_OWNER"
    ).length;
    const singleOwnerPct = (singleOwnerCount / MOCK_BRANDS.length) * 100;
    expect(singleOwnerPct).toBe(80);
  });

  it("has no duplicate ids across all collections", () => {
    assertUniqueIds(MOCK_PODS, "pod");
    assertUniqueIds(MOCK_EMPLOYEES, "employee");
    assertUniqueIds(MOCK_BRANDS, "brand");
    assertUniqueIds(MOCK_PROCESSES, "process");
    assertUniqueIds(MOCK_CALENDARS, "calendar");
    assertUniqueIds(MOCK_BRAND_PROCESS_RULES, "brandProcessRule");
    assertUniqueIds(MOCK_COVERAGE_OVERRIDES, "coverageOverride");
    assertUniqueIds(MOCK_ASSIGNMENTS, "assignment");
    assertUniqueIds(MOCK_PUBLIC_HOLIDAYS, "holiday");
    assertUniqueIds(MOCK_LEAVES, "leave");
  });

  it("resolves every foreign key cleanly", () => {
    const podIds = new Set(MOCK_PODS.map((p) => p.id));
    const empIds = new Set(MOCK_EMPLOYEES.map((e) => e.id));
    const brandIds = new Set(MOCK_BRANDS.map((b) => b.id));
    const processIds = new Set(MOCK_PROCESSES.map((p) => p.id));
    const calIds = new Set(MOCK_CALENDARS.map((c) => c.id));
    const ruleIds = new Set(MOCK_BRAND_PROCESS_RULES.map((r) => r.id));

    for (const emp of MOCK_EMPLOYEES) {
      expect(podIds.has(emp.podId), `Missing pod ${emp.podId} for ${emp.id}`).toBe(true);
    }
    for (const brand of MOCK_BRANDS) {
      expect(podIds.has(brand.podId), `Missing pod ${brand.podId} for ${brand.id}`).toBe(true);
    }
    for (const asg of MOCK_ASSIGNMENTS) {
      expect(empIds.has(asg.employeeId), `Missing emp ${asg.employeeId}`).toBe(true);
      expect(brandIds.has(asg.brandId), `Missing brand ${asg.brandId}`).toBe(true);
      expect(processIds.has(asg.processId), `Missing process ${asg.processId}`).toBe(true);
    }
    for (const rule of MOCK_BRAND_PROCESS_RULES) {
      expect(brandIds.has(rule.brandId), `Missing brand ${rule.brandId}`).toBe(true);
      expect(processIds.has(rule.processId), `Missing process ${rule.processId}`).toBe(true);
      expect(calIds.has(rule.calendarId), `Missing calendar ${rule.calendarId}`).toBe(true);
    }
    for (const ov of MOCK_COVERAGE_OVERRIDES) {
      expect(ruleIds.has(ov.brandProcessRuleId), `Missing rule ${ov.brandProcessRuleId}`).toBe(true);
    }
    for (const leave of MOCK_LEAVES) {
      expect(empIds.has(leave.employeeId), `Missing emp ${leave.employeeId}`).toBe(true);
    }
  });

  it("ensures every active brand-process rule has at least one assignment", () => {
    for (const rule of MOCK_BRAND_PROCESS_RULES) {
      if (!rule.isActive) continue;
      const matches = MOCK_ASSIGNMENTS.filter(
        (a) => a.brandId === rule.brandId && a.processId === rule.processId
      );
      expect(
        matches.length,
        `Rule ${rule.id} (${rule.brandId}/${rule.processId}) has 0 assignments`
      ).toBeGreaterThan(0);
    }
  });

  it("enforces backup assignment integrity (same pod, no primary+backup overlap, <= 3 brands per backup)", () => {
    const empById = new Map(MOCK_EMPLOYEES.map((e) => [e.id, e]));
    const brandById = new Map(MOCK_BRANDS.map((b) => [b.id, b]));
    const primaryKeys = new Set(
      MOCK_ASSIGNMENTS.filter((a) => a.isPrimary).map(
        (a) => `${a.employeeId}|${a.brandId}|${a.processId}`
      )
    );
    const backupBrandsByEmp = new Map<string, Set<string>>();

    for (const asg of MOCK_ASSIGNMENTS) {
      if (asg.isPrimary) continue;
      const key = `${asg.employeeId}|${asg.brandId}|${asg.processId}`;
      expect(primaryKeys.has(key), `Employee ${asg.employeeId} is both primary and backup on ${asg.brandId}/${asg.processId}`).toBe(false);

      const emp = empById.get(asg.employeeId)!;
      const brand = brandById.get(asg.brandId)!;
      expect(emp.podId, `Backup ${emp.id} is not in ${brand.podId}`).toBe(brand.podId);

      if (!backupBrandsByEmp.has(asg.employeeId)) {
        backupBrandsByEmp.set(asg.employeeId, new Set());
      }
      backupBrandsByEmp.get(asg.employeeId)!.add(asg.brandId);
    }

    expect(backupBrandsByEmp.size).toBeGreaterThanOrEqual(4);
    for (const [eid, brands] of backupBrandsByEmp.entries()) {
      expect(brands.size, `Backup ${eid} is on more than 3 brands`).toBeLessThanOrEqual(3);
    }
  });

  it("ensures every pod has exactly one lead who belongs to that pod", () => {
    for (const pod of MOCK_PODS) {
      const lead = MOCK_EMPLOYEES.find((e) => e.id === pod.leadEmployeeId);
      expect(lead, `Pod ${pod.id} lead ${pod.leadEmployeeId} not found`).toBeDefined();
      expect(lead?.podId).toBe(pod.id);
      expect(lead?.isPodLead).toBe(true);

      const podLeads = MOCK_EMPLOYEES.filter((e) => e.podId === pod.id && e.isPodLead);
      expect(podLeads).toHaveLength(1);
    }
  });

  it("validates ISO dates for holidays and Jan 2027 leaves", () => {
    for (const h of MOCK_PUBLIC_HOLIDAYS) {
      expect(isValidIsoDate(h.date), `Invalid holiday date: ${h.date}`).toBe(true);
    }
    for (const l of MOCK_LEAVES) {
      expect(isValidIsoDate(l.startDate)).toBe(true);
      expect(isValidIsoDate(l.endDate)).toBe(true);
      expect(l.startDate <= l.endDate).toBe(true);
      expect(isValidMonth(DEMO_MONTH)).toBe(true);
      expect(dateInMonth(l.startDate, DEMO_MONTH)).toBe(true);
      expect(dateInMonth(l.endDate, DEMO_MONTH)).toBe(true);
    }
  });
});
