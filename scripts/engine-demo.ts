import {
  DEFAULT_ENGINE_SETTINGS,
  applyChange,
  findBackups,
  generateRoster,
  type EngineInput,
} from "../src/engine";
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
} from "../src/mock/data";

const input: EngineInput = {
  employees: MOCK_EMPLOYEES,
  pods: MOCK_PODS,
  brands: MOCK_BRANDS,
  processes: MOCK_PROCESSES,
  calendars: MOCK_CALENDARS,
  rules: MOCK_BRAND_PROCESS_RULES,
  overrides: MOCK_COVERAGE_OVERRIDES,
  assignments: MOCK_ASSIGNMENTS,
  leaves: MOCK_LEAVES,
  holidays: MOCK_PUBLIC_HOLIDAYS,
  settings: { ...DEFAULT_ENGINE_SETTINGS },
};

console.log(`=== ROSTER-IQ ENGINE DEMO (${DEMO_MONTH}) ===\n`);

// 1. Baseline generation
const baseline = generateRoster(input, DEMO_MONTH);
console.log("[1] Baseline Generation Stats:");
console.log(
  `  Slots: ${baseline.stats.slotsTotal} total | ${baseline.stats.slotsFullyCovered} covered (${baseline.stats.slotsAtMinimum} at min) | ${baseline.stats.slotsGap} gaps`
);
console.log(
  `  Conflicts: ${baseline.stats.hardConflictCount} HARD | ${baseline.stats.softConflictCount} SOFT`
);

for (const c of baseline.conflicts.filter((x) => x.severity === "HARD")) {
  console.log(`    [HARD ${c.ruleCode}] ${c.explanation}`);
}
for (const c of baseline.conflicts.filter((x) => x.severity === "SOFT").slice(0, 3)) {
  console.log(`    [SOFT ${c.ruleCode}] ${c.explanation}`);
}

// 2. Post-generation change: Ananya Sharma (emp-02, Kaveri Botanics 365-day single owner) takes leave on 2027-01-13
console.log("\n[2] Applying ADD_LEAVE for Ananya Sharma (emp-02) on 2027-01-13...");
const afterLeave = applyChange(
  input,
  baseline.entries,
  {
    type: "ADD_LEAVE",
    leave: {
      id: "demo-lv-ananya",
      employeeId: "emp-02",
      type: "PLANNED_LEAVE",
      startDate: "2027-01-13",
      endDate: "2027-01-13",
      status: "APPROVED",
      reason: "Medical appointment (demo)",
    },
  },
  DEMO_MONTH
);

console.log(
  `  Diff -> Raised: ${afterLeave.diff.raised.length}, Resolved: ${afterLeave.diff.resolved.length}, Unchanged: ${afterLeave.diff.unchanged}`
);
for (const c of afterLeave.diff.raised) {
  console.log(`    + [${c.severity} ${c.ruleCode}] ${c.explanation}`);
}

// 3. Find top 3 backup candidates for the raised Kaveri Botanics ACC gap
const targetGap = afterLeave.diff.raised.find(
  (c) => c.ruleCode === "COVERAGE_GAP_ZERO" && c.brandId === "br-01" && c.processId === "proc-acc"
);
if (!targetGap) {
  throw new Error("Expected COVERAGE_GAP_ZERO for Kaveri Botanics ACC on 2027-01-13");
}

const backups = findBackups(targetGap, afterLeave.input, afterLeave.entries, DEMO_MONTH);
console.log("\n[3] Top 3 Backup Candidates (simulated via COVER_SLOT):");
for (const cand of backups.slice(0, 3)) {
  console.log(
    `  - ${cand.employee.name} (${cand.employee.id}) | resolves=${cand.resolvesConflict} | netHardChange=${cand.netHardConflictChange} | newConflicts=${cand.newConflictsIfApplied.length} | reasons: ${cand.fitReasons.join(", ")}`
  );
}

// 4. Apply the best backup candidate via date-scoped COVER_SLOT
const best = backups[0];
console.log(`\n[4] Applying COVER_SLOT for ${best.employee.name} on ${targetGap.date}...`);
const afterCover = applyChange(
  afterLeave.input,
  afterLeave.entries,
  {
    type: "COVER_SLOT",
    employeeId: best.employee.id,
    date: targetGap.date,
    brandId: targetGap.brandId!,
    processId: targetGap.processId!,
  },
  DEMO_MONTH
);

console.log(
  `  Final Diff -> Raised: ${afterCover.diff.raised.length}, Resolved: ${afterCover.diff.resolved.length}, Unchanged: ${afterCover.diff.unchanged}`
);
for (const c of afterCover.diff.resolved) {
  console.log(`    - RESOLVED [${c.severity} ${c.ruleCode}] ${c.explanation}`);
}
for (const c of afterCover.diff.raised) {
  console.log(`    + RAISED [${c.severity} ${c.ruleCode}] ${c.explanation}`);
}
