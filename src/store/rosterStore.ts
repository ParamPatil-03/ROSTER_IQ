import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import {
  DEFAULT_ENGINE_SETTINGS,
  applyChange,
  computeConflictDiff,
  generateRoster,
  regenerateRoster,
  validateRoster,
  type AssumptionItem,
  type Brand,
  type BrandProcessRule,
  type Change,
  type CoverageOverride,
  type Employee,
  type EngineInput,
  type EngineRosterEntry,
  type EngineSettings,
  type OperatingCalendar,
  type OrgSettings,
  type Pod,
  type Process,
  type PublicHoliday,
  type RoleView,
  type RosterDiff,
  type RosterRunStatus,
} from "@/engine";
import {
  DEMO_MONTH,
  MOCK_ASSIGNMENTS,
  MOCK_ASSUMPTIONS,
  MOCK_BRAND_PROCESS_RULES,
  MOCK_BRANDS,
  MOCK_CALENDARS,
  MOCK_COVERAGE_OVERRIDES,
  MOCK_EMPLOYEES,
  MOCK_LEAVES,
  MOCK_ORG_SETTINGS,
  MOCK_PODS,
  MOCK_PROCESSES,
  MOCK_PUBLIC_HOLIDAYS,
} from "@/mock/data";
import {
  ResilientRepository,
  type ConflictSnapshot,
  type OrgState,
  type PersistedRosterData,
  type Repository,
  type StoredMonthRoster,
  type SyncStatus,
} from "./repository";

const MAX_HISTORY = 50;
const MAX_ACTIVITY = 200;

export interface ActivityEntry {
  id: string;
  seq: number;
  actionType: string;
  roleLabel: string;
  summary: string;
  raisedCount: number;
  resolvedCount: number;
}

export interface HistorySnapshot {
  org: OrgState;
  rosters: Record<string, StoredMonthRoster>;
}

export interface LastImpact {
  actionLabel: string;
  month: string;
  diff: RosterDiff;
}

export type HydrationStatus = "loading" | "ready" | "fallback";

export interface RosterStoreState {
  org: OrgState;
  rosters: Record<string, StoredMonthRoster>;
  selectedMonth: string;
  role: RoleView;
  activePodId: string;
  history: {
    past: HistorySnapshot[];
    future: HistorySnapshot[];
  };
  activity: ActivityEntry[];
  lastImpact: LastImpact | null;
  seqCounter: number;
  mutationCounter: number;
  syncStatus: SyncStatus;
  conflictSnapshot: ConflictSnapshot | null;
  hydrated: boolean;
  hydration: HydrationStatus;

  // Selectors
  getMonthStatus: (month: string) => RosterRunStatus;
  getMonthRoster: (month: string) => StoredMonthRoster | null;
  getEngineInput: () => EngineInput;

  // Navigation / Role
  setSelectedMonth: (month: string) => void;
  setRole: (role: RoleView, podId?: string) => void;

  // Roster actions
  generateMonth: (month: string) => { hardCount: number; softCount: number };
  regenerateMonth: (month: string) => { hardCount: number; softCount: number };
  validateMonth: (month: string) => { hardCount: number; softCount: number };
  applyRosterChange: (change: Change, month?: string, label?: string) => RosterDiff;
  publishMonth: (month: string, note?: string) => void;
  unpublishMonth: (month: string) => void;

  // CRUD actions (referential integrity + validation)
  upsertEmployee: (employee: Employee) => void;
  deleteEmployee: (employeeId: string) => void;
  upsertPod: (pod: Pod) => void;
  deletePod: (podId: string) => void;
  upsertBrand: (brand: Brand) => void;
  deleteBrand: (brandId: string) => void;
  upsertProcess: (proc: Process) => void;
  deleteProcess: (processId: string) => void;
  upsertCalendar: (cal: OperatingCalendar) => void;
  deleteCalendar: (calendarId: string) => void;
  upsertRule: (rule: BrandProcessRule) => void;
  deleteRule: (ruleId: string) => void;
  upsertOverride: (override: CoverageOverride) => void;
  deleteOverride: (overrideId: string) => void;
  upsertHoliday: (holiday: PublicHoliday) => void;
  deleteHoliday: (holidayId: string) => void;
  updateSettings: (partial: Partial<EngineSettings>) => void;
  updateOrgSettings: (partial: Partial<OrgSettings>) => void;
  updateAssumptions: (assumptions: AssumptionItem[]) => void;

  // History & Reset
  undo: () => boolean;
  redo: () => boolean;
  clearLastImpact: () => void;
  resetDemoData: () => void;

  // Persistence & Sync
  hydrateFromRepository: () => Promise<void>;
  reloadLatest: () => Promise<boolean>;
  overwriteRemote: () => Promise<boolean>;
  flushPersistence: () => Promise<void>;
}

export function orgToEngineInput(org: OrgState): EngineInput {
  return {
    employees: org.employees,
    pods: org.pods,
    brands: org.brands,
    processes: org.processes,
    calendars: org.calendars,
    rules: org.rules,
    overrides: org.overrides,
    assignments: org.assignments,
    leaves: org.leaves,
    holidays: org.holidays,
    settings: org.settings,
  };
}

/** Deterministic string hash of generation-relevant org state for staleness detection. */
export function computeOrgInputHash(org: OrgState): string {
  const payload = JSON.stringify({
    employees: org.employees,
    brands: org.brands,
    processes: org.processes,
    calendars: org.calendars,
    rules: org.rules,
    overrides: org.overrides,
    assignments: org.assignments,
    leaves: org.leaves,
    holidays: org.holidays,
    settings: org.settings,
  });
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function cloneOrg(org: OrgState): OrgState {
  return structuredClone(org);
}

function cloneRosters(
  rosters: Record<string, StoredMonthRoster>
): Record<string, StoredMonthRoster> {
  return structuredClone(rosters);
}

export function createDefaultSeed(): OrgState {
  return cloneOrg({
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
    orgSettings: { ...MOCK_ORG_SETTINGS },
    assumptions: MOCK_ASSUMPTIONS,
  });
}

function buildInitialRosters(org: OrgState, demoMonth: string): Record<string, StoredMonthRoster> {
  const input = orgToEngineInput(org);
  const gen = generateRoster(input, demoMonth);
  return {
    [demoMonth]: {
      status: "DRAFT",
      entries: gen.entries,
      conflicts: gen.conflicts,
      generatedAt: 1,
      generatedWith: computeOrgInputHash(org),
      isStale: false,
      changedSincePublish: false,
    },
  };
}

export function createRosterStore(seed?: {
  org?: OrgState;
  demoMonth?: string;
  repository?: Repository;
  hydrateTimeoutMs?: number;
}) {
  const initialOrg = seed?.org ? cloneOrg(seed.org) : createDefaultSeed();
  const demoMonth = seed?.demoMonth ?? DEMO_MONTH;
  const initialRosters = buildInitialRosters(initialOrg, demoMonth);
  const repo = seed?.repository;
  const hydrateTimeoutMs = seed?.hydrateTimeoutMs ?? 8000;
  let hydratePromise: Promise<void> | null = null;

  return createStore<RosterStoreState>((set, get) => {
    if (repo && repo instanceof ResilientRepository) {
      repo.subscribe((syncStatus, conflictSnapshot) => {
        set({ syncStatus, conflictSnapshot });
      });
    }

    const persistCurrentState = () => {
      if (!repo) return;
      const s = get();
      const payload: PersistedRosterData = {
        org: s.org,
        rosters: s.rosters,
        activity: s.activity,
        seqCounter: s.seqCounter,
      };
      void repo.save(payload);
    };

    const roleDisplay = () => {
      const s = get();
      if (s.role === "OPS_MANAGER") return "Ops Manager";
      const pod = s.org.pods.find((p) => p.id === s.activePodId);
      return `Pod Lead (${pod?.name ?? s.activePodId})`;
    };

    const pushHistoryAndCommit = (
      nextOrg: OrgState,
      nextRosters: Record<string, StoredMonthRoster>,
      actionType: string,
      summary: string,
      diffForSelected?: RosterDiff,
      impactMonth?: string
    ) => {
      const s = get();
      const snap: HistorySnapshot = {
        org: cloneOrg(s.org),
        rosters: cloneRosters(s.rosters),
      };
      const past = [...s.history.past, snap].slice(-MAX_HISTORY);
      const nextSeq = s.seqCounter + 1;
      const act: ActivityEntry = {
        id: `act-${nextSeq}`,
        seq: nextSeq,
        actionType,
        roleLabel: roleDisplay(),
        summary,
        raisedCount: diffForSelected?.raised.length ?? 0,
        resolvedCount: diffForSelected?.resolved.length ?? 0,
      };
      set({
        org: nextOrg,
        rosters: nextRosters,
        history: { past, future: [] },
        activity: [act, ...s.activity].slice(0, MAX_ACTIVITY),
        lastImpact:
          diffForSelected && impactMonth
            ? { actionLabel: summary, month: impactMonth, diff: diffForSelected }
            : s.lastImpact,
        seqCounter: nextSeq,
        mutationCounter: s.mutationCounter + 1,
      });
      persistCurrentState();
    };

    /** Re-validates all stored rosters after an org mutation and updates staleness + publish flags. */
    const revalidateAllRosters = (
      nextOrg: OrgState,
      baseRosters: Record<string, StoredMonthRoster>,
      focusMonth: string
    ): {
      nextRosters: Record<string, StoredMonthRoster>;
      focusDiff: RosterDiff | undefined;
    } => {
      const nextHash = computeOrgInputHash(nextOrg);
      const input = orgToEngineInput(nextOrg);
      const nextRosters: Record<string, StoredMonthRoster> = {};
      let focusDiff: RosterDiff | undefined;

      for (const [m, roster] of Object.entries(baseRosters)) {
        const nextConflicts = validateRoster(input, roster.entries, m);
        const diff = computeConflictDiff(roster.conflicts, nextConflicts);
        if (m === focusMonth) focusDiff = diff;
        nextRosters[m] = {
          ...roster,
          conflicts: nextConflicts,
          isStale: roster.generatedWith !== nextHash,
          changedSincePublish:
            roster.status === "PUBLISHED" ? true : roster.changedSincePublish,
        };
      }
      return { nextRosters, focusDiff };
    };

    return {
      org: initialOrg,
      rosters: initialRosters,
      selectedMonth: demoMonth,
      role: "OPS_MANAGER",
      activePodId: initialOrg.pods[0]?.id ?? "pod-alpha",
      history: { past: [], future: [] },
      activity: [],
      lastImpact: null,
      seqCounter: 1,
      mutationCounter: 0,
      syncStatus: "saved",
      conflictSnapshot: null,
      hydrated: !repo,
      hydration: repo ? "loading" : "ready",

      getMonthStatus: (month) => {
        const r = get().rosters[month];
        if (!r || r.entries.length === 0) return "NONE";
        return r.status;
      },

      getMonthRoster: (month) => {
        const r = get().rosters[month];
        if (!r || r.entries.length === 0) return null;
        return r;
      },

      getEngineInput: () => orgToEngineInput(get().org),

      setSelectedMonth: (month) => set({ selectedMonth: month }),

      setRole: (role, podId) =>
        set((s) => ({
          role,
          activePodId: podId ?? s.activePodId,
        })),

      generateMonth: (month) => {
        const s = get();
        const input = orgToEngineInput(s.org);
        const prev = s.rosters[month];
        const gen = generateRoster(input, month);
        const nextSeq = s.seqCounter + 1;
        const nextRoster: StoredMonthRoster = {
          status: "DRAFT",
          entries: gen.entries,
          conflicts: gen.conflicts,
          generatedAt: nextSeq,
          generatedWith: computeOrgInputHash(s.org),
          isStale: false,
          changedSincePublish: false,
        };
        const diff = computeConflictDiff(prev?.conflicts ?? [], gen.conflicts);
        const nextRosters = { ...s.rosters, [month]: nextRoster };
        pushHistoryAndCommit(
          cloneOrg(s.org),
          nextRosters,
          "GENERATE_ROSTER",
          `Generated roster for ${month}`,
          diff,
          month
        );
        return {
          hardCount: gen.stats.hardConflictCount,
          softCount: gen.stats.softConflictCount,
        };
      },

      regenerateMonth: (month) => {
        const s = get();
        const input = orgToEngineInput(s.org);
        const prev = s.rosters[month];
        const gen = prev
          ? regenerateRoster(input, prev.entries, month)
          : generateRoster(input, month);
        const nextSeq = s.seqCounter + 1;
        const nextRoster: StoredMonthRoster = {
          status: prev?.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          entries: gen.entries,
          conflicts: gen.conflicts,
          generatedAt: nextSeq,
          generatedWith: computeOrgInputHash(s.org),
          isStale: false,
          changedSincePublish: prev?.status === "PUBLISHED",
          publishNote: prev?.publishNote,
        };
        const diff = computeConflictDiff(prev?.conflicts ?? [], gen.conflicts);
        const nextRosters = { ...s.rosters, [month]: nextRoster };
        pushHistoryAndCommit(
          cloneOrg(s.org),
          nextRosters,
          "REGENERATE_ROSTER",
          `Regenerated ${month} (manual edits preserved)`,
          diff,
          month
        );
        return {
          hardCount: gen.stats.hardConflictCount,
          softCount: gen.stats.softConflictCount,
        };
      },

      validateMonth: (month) => {
        const s = get();
        const existing = s.rosters[month];
        if (!existing || existing.entries.length === 0) {
          return { hardCount: 0, softCount: 0 };
        }
        const input = orgToEngineInput(s.org);
        const conflicts = validateRoster(input, existing.entries, month);
        const nextRosters = {
          ...s.rosters,
          [month]: { ...existing, conflicts },
        };
        set({
          rosters: nextRosters,
          mutationCounter: s.mutationCounter + 1,
        });
        persistCurrentState();
        return {
          hardCount: conflicts.filter((c) => c.severity === "HARD").length,
          softCount: conflicts.filter((c) => c.severity === "SOFT").length,
        };
      },

      applyRosterChange: (change, monthArg, label) => {
        const s = get();
        const month = monthArg ?? s.selectedMonth;
        const existing = s.rosters[month];
        const entries: EngineRosterEntry[] = existing?.entries ?? [];
        const input = orgToEngineInput(s.org);

        // Compute everything before committing (atomic: exception leaves state unchanged)
        const result = applyChange(input, entries, change, month, {
          beforeConflicts: existing?.conflicts,
        });
        const nextOrg: OrgState = {
          ...cloneOrg(s.org),
          employees: result.input.employees,
          rules: result.input.rules,
          assignments: result.input.assignments,
          leaves: result.input.leaves,
        };
        const nextHash = computeOrgInputHash(nextOrg);
        const nextRosters = cloneRosters(s.rosters);

        if (existing) {
          nextRosters[month] = {
            ...existing,
            entries: result.entries,
            conflicts: result.conflicts,
            isStale: existing.generatedWith !== nextHash,
            changedSincePublish:
              existing.status === "PUBLISHED"
                ? true
                : existing.changedSincePublish,
          };
        }

        // Revalidate other stored months if org-level data changed
        for (const [m, r] of Object.entries(nextRosters)) {
          if (m === month) continue;
          const reval = validateRoster(result.input, r.entries, m);
          nextRosters[m] = {
            ...r,
            conflicts: reval,
            isStale: r.generatedWith !== nextHash,
            changedSincePublish:
              r.status === "PUBLISHED" ? true : r.changedSincePublish,
          };
        }

        const summary = label ?? `${change.type} (${month})`;
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          change.type,
          summary,
          result.diff,
          month
        );
        return result.diff;
      },

      publishMonth: (month, note) => {
        const s = get();
        if (s.role !== "OPS_MANAGER") {
          throw new Error("Only Ops Manager can publish a roster.");
        }
        const existing = s.rosters[month];
        if (!existing || existing.entries.length === 0) {
          throw new Error(`No generated roster exists for ${month}.`);
        }
        const hardCount = existing.conflicts.filter(
          (c) => c.severity === "HARD"
        ).length;
        if (hardCount > 0 && (!note || !note.trim())) {
          throw new Error(
            `Roster has ${hardCount} unresolved HARD conflict(s). Provide a confirmation note to publish.`
          );
        }
        const nextRosters = cloneRosters(s.rosters);
        nextRosters[month] = {
          ...nextRosters[month],
          status: "PUBLISHED",
          changedSincePublish: false,
          publishNote: note?.trim() || undefined,
        };
        pushHistoryAndCommit(
          cloneOrg(s.org),
          nextRosters,
          "PUBLISH_ROSTER",
          `Published ${month}${note?.trim() ? ` (${note.trim()})` : ""}`
        );
      },

      unpublishMonth: (month) => {
        const s = get();
        if (s.role !== "OPS_MANAGER") {
          throw new Error("Only Ops Manager can unpublish a roster.");
        }
        const existing = s.rosters[month];
        if (!existing) return;
        const nextRosters = cloneRosters(s.rosters);
        nextRosters[month] = {
          ...nextRosters[month],
          status: "DRAFT",
        };
        pushHistoryAndCommit(
          cloneOrg(s.org),
          nextRosters,
          "UNPUBLISH_ROSTER",
          `Reverted ${month} to Draft`
        );
      },

      upsertEmployee: (employee) => {
        const name = employee.name.trim();
        if (!name) throw new Error("Employee name is required.");
        if (!employee.email.trim()) throw new Error("Employee email is required.");
        const cap =
          employee.maxDailyWorkload ?? get().org.settings.defaultMaxDailyWorkload;
        if (!Number.isInteger(cap) || cap < 1) {
          throw new Error("Daily workload cap must be an integer >= 1.");
        }

        const s = get();
        const duplicate = s.org.employees.some(
          (e) =>
            e.id !== employee.id &&
            e.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (duplicate) {
          throw new Error(`An employee named "${name}" already exists.`);
        }

        const nextOrg = cloneOrg(s.org);
        const cleanEmp: Employee = { ...employee, name };
        const idx = nextOrg.employees.findIndex((e) => e.id === cleanEmp.id);
        if (idx >= 0) nextOrg.employees[idx] = cleanEmp;
        else nextOrg.employees.push(cleanEmp);

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_EMPLOYEE" : "ADD_EMPLOYEE",
          `${idx >= 0 ? "Updated" : "Added"} employee ${name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteEmployee: (employeeId) => {
        const s = get();
        const emp = s.org.employees.find((e) => e.id === employeeId);
        if (!emp) return;
        const nextOrg = cloneOrg(s.org);
        nextOrg.employees = nextOrg.employees.filter((e) => e.id !== employeeId);
        nextOrg.assignments = nextOrg.assignments.filter(
          (a) => a.employeeId !== employeeId
        );
        nextOrg.leaves = nextOrg.leaves.filter(
          (l) => l.employeeId !== employeeId
        );
        // If employee was pod lead, clear lead reference safely if another member exists
        nextOrg.pods = nextOrg.pods.map((p) => {
          if (p.leadEmployeeId !== employeeId) return p;
          const fallbackMember = nextOrg.employees.find((e) => e.podId === p.id);
          return { ...p, leadEmployeeId: fallbackMember?.id ?? "" };
        });

        const nextRosters = cloneRosters(s.rosters);
        for (const r of Object.values(nextRosters)) {
          r.entries = r.entries.filter((e) => e.employeeId !== employeeId);
        }
        const { nextRosters: validated, focusDiff } = revalidateAllRosters(
          nextOrg,
          nextRosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          validated,
          "DELETE_EMPLOYEE",
          `Removed employee ${emp.name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      upsertPod: (pod) => {
        const name = pod.name.trim();
        if (!name) throw new Error("Pod name is required.");
        const s = get();
        if (pod.leadEmployeeId) {
          const lead = s.org.employees.find((e) => e.id === pod.leadEmployeeId);
          if (!lead || lead.podId !== pod.id) {
            throw new Error("A Pod Lead must belong to that pod.");
          }
        }
        const nextOrg = cloneOrg(s.org);
        const cleanPod: Pod = { ...pod, name };
        const idx = nextOrg.pods.findIndex((p) => p.id === cleanPod.id);
        if (idx >= 0) nextOrg.pods[idx] = cleanPod;
        else nextOrg.pods.push(cleanPod);
        nextOrg.employees = nextOrg.employees.map((e) =>
          e.podId === cleanPod.id
            ? { ...e, isPodLead: e.id === cleanPod.leadEmployeeId }
            : e
        );
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          idx >= 0 ? "UPDATE_POD" : "ADD_POD",
          `${idx >= 0 ? "Updated" : "Added"} pod ${name}`
        );
      },

      deletePod: (podId) => {
        const s = get();
        const members = s.org.employees.filter((e) => e.podId === podId);
        if (members.length > 0) {
          throw new Error(
            `Cannot delete pod: ${members.length} employee(s) still belong to it. Reassign them first.`
          );
        }
        const brands = s.org.brands.filter((b) => b.podId === podId);
        if (brands.length > 0) {
          throw new Error(
            `Cannot delete pod: ${brands.length} brand(s) are assigned to it.`
          );
        }
        const pod = s.org.pods.find((p) => p.id === podId);
        const nextOrg = cloneOrg(s.org);
        nextOrg.pods = nextOrg.pods.filter((p) => p.id !== podId);
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          "DELETE_POD",
          `Removed pod ${pod?.name ?? podId}`
        );
      },

      upsertBrand: (brand) => {
        const name = brand.name.trim();
        if (!name) throw new Error("Brand name is required.");
        const s = get();
        const dup = s.org.brands.some(
          (b) => b.id !== brand.id && b.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (dup) throw new Error(`Brand "${name}" already exists.`);

        const nextOrg = cloneOrg(s.org);
        const cleanBrand: Brand = { ...brand, name };
        const idx = nextOrg.brands.findIndex((b) => b.id === cleanBrand.id);
        if (idx >= 0) nextOrg.brands[idx] = cleanBrand;
        else nextOrg.brands.push(cleanBrand);

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_BRAND" : "ADD_BRAND",
          `${idx >= 0 ? "Updated" : "Added"} brand ${name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteBrand: (brandId) => {
        const s = get();
        const brand = s.org.brands.find((b) => b.id === brandId);
        if (!brand) return;
        const nextOrg = cloneOrg(s.org);
        const removedRuleIds = new Set(
          nextOrg.rules.filter((r) => r.brandId === brandId).map((r) => r.id)
        );
        nextOrg.brands = nextOrg.brands.filter((b) => b.id !== brandId);
        nextOrg.rules = nextOrg.rules.filter((r) => r.brandId !== brandId);
        nextOrg.overrides = nextOrg.overrides.filter(
          (o) => !removedRuleIds.has(o.brandProcessRuleId)
        );
        nextOrg.assignments = nextOrg.assignments.filter(
          (a) => a.brandId !== brandId
        );
        const nextRosters = cloneRosters(s.rosters);
        for (const r of Object.values(nextRosters)) {
          for (const ent of r.entries) {
            ent.allocations = ent.allocations.filter((a) => a.brandId !== brandId);
          }
        }
        const { nextRosters: validated, focusDiff } = revalidateAllRosters(
          nextOrg,
          nextRosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          validated,
          "DELETE_BRAND",
          `Removed brand ${brand.name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      upsertProcess: (proc) => {
        const name = proc.name.trim();
        const code = proc.code.trim().toUpperCase();
        if (!name || !code) throw new Error("Process code and name are required.");
        const s = get();
        const dup = s.org.processes.some(
          (p) => p.id !== proc.id && p.code.trim().toUpperCase() === code
        );
        if (dup) throw new Error(`Process code "${code}" already exists.`);

        const nextOrg = cloneOrg(s.org);
        const cleanProc: Process = { ...proc, name, code };
        const idx = nextOrg.processes.findIndex((p) => p.id === cleanProc.id);
        if (idx >= 0) nextOrg.processes[idx] = cleanProc;
        else nextOrg.processes.push(cleanProc);
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          idx >= 0 ? "UPDATE_PROCESS" : "ADD_PROCESS",
          `${idx >= 0 ? "Updated" : "Added"} process ${code}`
        );
      },

      deleteProcess: (processId) => {
        const s = get();
        const proc = s.org.processes.find((p) => p.id === processId);
        if (!proc) return;
        const nextOrg = cloneOrg(s.org);
        const removedRuleIds = new Set(
          nextOrg.rules.filter((r) => r.processId === processId).map((r) => r.id)
        );
        nextOrg.processes = nextOrg.processes.filter((p) => p.id !== processId);
        nextOrg.rules = nextOrg.rules.filter((r) => r.processId !== processId);
        nextOrg.overrides = nextOrg.overrides.filter(
          (o) => !removedRuleIds.has(o.brandProcessRuleId)
        );
        nextOrg.assignments = nextOrg.assignments.filter(
          (a) => a.processId !== processId
        );
        const nextRosters = cloneRosters(s.rosters);
        for (const r of Object.values(nextRosters)) {
          for (const ent of r.entries) {
            ent.allocations = ent.allocations.filter(
              (a) => a.processId !== processId
            );
          }
        }
        const { nextRosters: validated, focusDiff } = revalidateAllRosters(
          nextOrg,
          nextRosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          validated,
          "DELETE_PROCESS",
          `Removed process ${proc.code}`,
          focusDiff,
          s.selectedMonth
        );
      },

      upsertCalendar: (cal) => {
        const name = cal.name.trim();
        if (!name) throw new Error("Calendar name is required.");
        if (cal.workingWeekdays.length === 0) {
          throw new Error("Select at least one working weekday.");
        }
        const s = get();
        const nextOrg = cloneOrg(s.org);
        const cleanCal: OperatingCalendar = { ...cal, name };
        const idx = nextOrg.calendars.findIndex((c) => c.id === cleanCal.id);
        if (idx >= 0) nextOrg.calendars[idx] = cleanCal;
        else nextOrg.calendars.push(cleanCal);

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_CALENDAR" : "ADD_CALENDAR",
          `${idx >= 0 ? "Updated" : "Added"} calendar ${name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteCalendar: (calendarId) => {
        const s = get();
        const usingRules = s.org.rules.filter((r) => r.calendarId === calendarId);
        if (usingRules.length > 0) {
          throw new Error(
            `Cannot delete calendar: ${usingRules.length} brand-process rule(s) still reference it.`
          );
        }
        const cal = s.org.calendars.find((c) => c.id === calendarId);
        const nextOrg = cloneOrg(s.org);
        nextOrg.calendars = nextOrg.calendars.filter((c) => c.id !== calendarId);
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          "DELETE_CALENDAR",
          `Removed calendar ${cal?.name ?? calendarId}`
        );
      },

      upsertRule: (rule) => {
        if (!Number.isInteger(rule.minHeadcount) || rule.minHeadcount < 0) {
          throw new Error("Minimum headcount must be an integer >= 0.");
        }
        const s = get();
        const nextOrg = cloneOrg(s.org);
        const idx = nextOrg.rules.findIndex((r) => r.id === rule.id);
        if (idx >= 0) nextOrg.rules[idx] = { ...rule };
        else nextOrg.rules.push({ ...rule });

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_RULE" : "ADD_RULE",
          `${idx >= 0 ? "Updated" : "Added"} brand-process rule`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteRule: (ruleId) => {
        const s = get();
        const nextOrg = cloneOrg(s.org);
        nextOrg.rules = nextOrg.rules.filter((r) => r.id !== ruleId);
        nextOrg.overrides = nextOrg.overrides.filter(
          (o) => o.brandProcessRuleId !== ruleId
        );
        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          "DELETE_RULE",
          "Removed brand-process rule",
          focusDiff,
          s.selectedMonth
        );
      },

      upsertOverride: (override) => {
        if (!Number.isInteger(override.minHeadcount) || override.minHeadcount < 0) {
          throw new Error("Override headcount must be an integer >= 0.");
        }
        const s = get();
        const nextOrg = cloneOrg(s.org);
        const idx = nextOrg.overrides.findIndex((o) => o.id === override.id);
        if (idx >= 0) nextOrg.overrides[idx] = { ...override };
        else nextOrg.overrides.push({ ...override });

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_OVERRIDE" : "ADD_OVERRIDE",
          `${idx >= 0 ? "Updated" : "Added"} coverage override`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteOverride: (overrideId) => {
        const s = get();
        const nextOrg = cloneOrg(s.org);
        nextOrg.overrides = nextOrg.overrides.filter((o) => o.id !== overrideId);
        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          "DELETE_OVERRIDE",
          "Removed coverage override",
          focusDiff,
          s.selectedMonth
        );
      },

      upsertHoliday: (holiday) => {
        if (!holiday.name.trim() || !holiday.date) {
          throw new Error("Holiday name and date are required.");
        }
        const s = get();
        const nextOrg = cloneOrg(s.org);
        const cleanHol: PublicHoliday = { ...holiday, name: holiday.name.trim() };
        const idx = nextOrg.holidays.findIndex((h) => h.id === cleanHol.id);
        if (idx >= 0) nextOrg.holidays[idx] = cleanHol;
        else nextOrg.holidays.push(cleanHol);

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          idx >= 0 ? "UPDATE_HOLIDAY" : "ADD_HOLIDAY",
          `${idx >= 0 ? "Updated" : "Added"} holiday ${cleanHol.name}`,
          focusDiff,
          s.selectedMonth
        );
      },

      deleteHoliday: (holidayId) => {
        const s = get();
        const hol = s.org.holidays.find((h) => h.id === holidayId);
        const nextOrg = cloneOrg(s.org);
        nextOrg.holidays = nextOrg.holidays.filter((h) => h.id !== holidayId);
        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          "DELETE_HOLIDAY",
          `Removed holiday ${hol?.name ?? holidayId}`,
          focusDiff,
          s.selectedMonth
        );
      },

      updateSettings: (partial) => {
        const s = get();
        const nextSettings = { ...s.org.settings, ...partial };
        if (nextSettings.defaultMaxDailyWorkload < 1) {
          throw new Error("Default max daily workload must be >= 1.");
        }
        if (nextSettings.minWeeklyOffsPer7Days < 0) {
          throw new Error("Min weekly offs per 7 days must be >= 0.");
        }
        if (nextSettings.maxConsecutiveWorkingDays < 1) {
          throw new Error("Max consecutive working days must be >= 1.");
        }
        const nextOrg = cloneOrg(s.org);
        nextOrg.settings = nextSettings;

        const { nextRosters, focusDiff } = revalidateAllRosters(
          nextOrg,
          s.rosters,
          s.selectedMonth
        );
        pushHistoryAndCommit(
          nextOrg,
          nextRosters,
          "UPDATE_SETTINGS",
          "Updated scheduling settings",
          focusDiff,
          s.selectedMonth
        );
      },

      updateOrgSettings: (partial) => {
        const s = get();
        const nextOrg = cloneOrg(s.org);
        nextOrg.orgSettings = { ...nextOrg.orgSettings, ...partial };
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          "UPDATE_ORG_SETTINGS",
          "Updated organization defaults"
        );
      },

      updateAssumptions: (assumptions) => {
        const s = get();
        const nextOrg = cloneOrg(s.org);
        nextOrg.assumptions = assumptions.map((a) => ({ ...a }));
        pushHistoryAndCommit(
          nextOrg,
          cloneRosters(s.rosters),
          "UPDATE_ASSUMPTIONS",
          "Updated documented assumptions"
        );
      },

      undo: () => {
        const s = get();
        if (s.history.past.length === 0) return false;
        const previous = s.history.past[s.history.past.length - 1];
        const nextPast = s.history.past.slice(0, -1);
        const currentSnap: HistorySnapshot = {
          org: cloneOrg(s.org),
          rosters: cloneRosters(s.rosters),
        };
        const nextSeq = s.seqCounter + 1;
        set({
          org: previous.org,
          rosters: previous.rosters,
          history: {
            past: nextPast,
            future: [currentSnap, ...s.history.future].slice(0, MAX_HISTORY),
          },
          activity: [
            {
              id: `act-${nextSeq}`,
              seq: nextSeq,
              actionType: "UNDO",
              roleLabel: roleDisplay(),
              summary: "Undid last change",
              raisedCount: 0,
              resolvedCount: 0,
            },
            ...s.activity,
          ].slice(0, MAX_ACTIVITY),
          lastImpact: null,
          seqCounter: nextSeq,
          mutationCounter: s.mutationCounter + 1,
        });
        persistCurrentState();
        return true;
      },

      redo: () => {
        const s = get();
        if (s.history.future.length === 0) return false;
        const nextSnap = s.history.future[0];
        const nextFuture = s.history.future.slice(1);
        const currentSnap: HistorySnapshot = {
          org: cloneOrg(s.org),
          rosters: cloneRosters(s.rosters),
        };
        const nextSeq = s.seqCounter + 1;
        set({
          org: nextSnap.org,
          rosters: nextSnap.rosters,
          history: {
            past: [...s.history.past, currentSnap].slice(-MAX_HISTORY),
            future: nextFuture,
          },
          activity: [
            {
              id: `act-${nextSeq}`,
              seq: nextSeq,
              actionType: "REDO",
              roleLabel: roleDisplay(),
              summary: "Redid change",
              raisedCount: 0,
              resolvedCount: 0,
            },
            ...s.activity,
          ].slice(0, MAX_ACTIVITY),
          lastImpact: null,
          seqCounter: nextSeq,
          mutationCounter: s.mutationCounter + 1,
        });
        persistCurrentState();
        return true;
      },

      clearLastImpact: () => set({ lastImpact: null }),

      resetDemoData: () => {
        const freshOrg = createDefaultSeed();
        const freshRosters = buildInitialRosters(freshOrg, DEMO_MONTH);
        set({
          org: freshOrg,
          rosters: freshRosters,
          selectedMonth: DEMO_MONTH,
          history: { past: [], future: [] },
          activity: [],
          lastImpact: null,
          seqCounter: 1,
          mutationCounter: 0,
        });
        if (repo && repo instanceof ResilientRepository) {
          void repo
            .reset({ org: freshOrg, rosters: freshRosters, activity: [] })
            .then((resetData) => {
              const { nextRosters } = revalidateAllRosters(
                resetData.org,
                resetData.rosters,
                DEMO_MONTH
              );
              set({
                org: resetData.org,
                rosters: nextRosters,
                activity: (resetData.activity ?? []) as ActivityEntry[],
                history: { past: [], future: [] },
                lastImpact: null,
              });
            });
        } else if (repo) {
          void repo.save({ org: freshOrg, rosters: freshRosters, activity: [] });
        }
      },

      hydrateFromRepository: async () => {
        if (!repo) {
          set({ hydrated: true, hydration: "ready" });
          return;
        }
        if (hydratePromise) {
          return hydratePromise;
        }

        hydratePromise = (async () => {
          let timeoutId: ReturnType<typeof setTimeout> | null = null;
          try {
            const loaded = await Promise.race([
              repo.load(),
              new Promise<"TIMEOUT">((resolve) => {
                timeoutId = setTimeout(() => resolve("TIMEOUT"), hydrateTimeoutMs);
              }),
            ]);
            if (timeoutId) clearTimeout(timeoutId);

            if (loaded === "TIMEOUT") {
              set({
                hydrated: true,
                hydration: "fallback",
                syncStatus: "offline",
              });
              return;
            }

            if (!loaded) {
              set({
                hydrated: true,
                hydration: "fallback",
              });
              return;
            }

            const { nextRosters } = revalidateAllRosters(
              loaded.org,
              loaded.rosters,
              get().selectedMonth
            );
            const loadedActivity = (loaded.activity ?? []) as ActivityEntry[];
            const maxSeq = loadedActivity.reduce(
              (mx, item) => (item.seq > mx ? item.seq : mx),
              1
            );
            const isFallback =
              repo instanceof ResilientRepository &&
              repo.getLastLoadSource() !== "api";
            set({
              org: loaded.org,
              rosters: nextRosters,
              history: { past: [], future: [] },
              activity: loadedActivity,
              lastImpact: null,
              seqCounter: maxSeq,
              hydrated: true,
              hydration: isFallback ? "fallback" : "ready",
            });
          } catch {
            if (timeoutId) clearTimeout(timeoutId);
            set({
              hydrated: true,
              hydration: "fallback",
              syncStatus: "offline",
            });
          }
        })();

        return hydratePromise;
      },

      reloadLatest: async () => {
        if (!repo || !(repo instanceof ResilientRepository)) return false;
        const loaded = await repo.reloadLatest();
        if (!loaded) return false;
        const { nextRosters } = revalidateAllRosters(
          loaded.org,
          loaded.rosters,
          get().selectedMonth
        );
        const loadedActivity = (loaded.activity ?? []) as ActivityEntry[];
        set({
          org: loaded.org,
          rosters: nextRosters,
          history: { past: [], future: [] },
          activity: loadedActivity,
          lastImpact: null,
        });
        return true;
      },

      overwriteRemote: async () => {
        if (!repo || !(repo instanceof ResilientRepository)) return false;
        const s = get();
        return repo.overwriteRemote({
          org: s.org,
          rosters: s.rosters,
          activity: s.activity,
          seqCounter: s.seqCounter,
        });
      },

      flushPersistence: async () => {
        if (repo && repo instanceof ResilientRepository) {
          await repo.flush();
        }
      },
    };
  });
}

let singletonStore: ReturnType<typeof createRosterStore> | null = null;

export function getRosterStore() {
  if (!singletonStore) {
    singletonStore = createRosterStore({
      repository:
        typeof window !== "undefined" ? new ResilientRepository() : undefined,
    });
  }
  return singletonStore;
}

export function useRosterStore<T>(selector: (state: RosterStoreState) => T): T {
  return useStore(getRosterStore(), selector);
}
