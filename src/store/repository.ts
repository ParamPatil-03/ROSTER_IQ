import type {
  AssumptionItem,
  Brand,
  BrandProcessRule,
  CoverageOverride,
  Employee,
  EmployeeAssignment,
  EngineConflict,
  EngineRosterEntry,
  EngineSettings,
  LeaveRecord,
  OperatingCalendar,
  OrgSettings,
  Pod,
  Process,
  PublicHoliday,
  RosterRunStatus,
} from "@/engine/types";
import {
  CURRENT_SCHEMA_VERSION,
  migrateWorkspacePayload,
  type WorkspacePayload,
} from "@/lib/workspace/schema";

export interface OrgState {
  employees: Employee[];
  pods: Pod[];
  brands: Brand[];
  processes: Process[];
  calendars: OperatingCalendar[];
  rules: BrandProcessRule[];
  overrides: CoverageOverride[];
  assignments: EmployeeAssignment[];
  leaves: LeaveRecord[];
  holidays: PublicHoliday[];
  settings: EngineSettings;
  orgSettings: OrgSettings;
  assumptions: AssumptionItem[];
}

export interface StoredMonthRoster {
  status: RosterRunStatus;
  entries: EngineRosterEntry[];
  conflicts: EngineConflict[];
  generatedAt: number;
  generatedWith: string;
  isStale: boolean;
  changedSincePublish: boolean;
  publishNote?: string;
}

export interface PersistedActivityItem {
  id: string;
  seq: number;
  actionType: string;
  roleLabel: string;
  summary: string;
  raisedCount: number;
  resolvedCount: number;
}

export interface PersistedRosterData {
  org: OrgState;
  rosters: Record<string, StoredMonthRoster>;
  activity?: PersistedActivityItem[];
  seqCounter?: number;
}

export type SyncStatus = "saved" | "saving" | "offline" | "conflict";

export interface ConflictSnapshot {
  version: number | null;
  state: PersistedRosterData | null;
}

export interface Repository {
  load(): Promise<PersistedRosterData | null>;
  save(data: PersistedRosterData): Promise<void>;
}

export class InMemoryRepository implements Repository {
  private snapshot: PersistedRosterData | null = null;

  async load(): Promise<PersistedRosterData | null> {
    return this.snapshot;
  }

  async save(data: PersistedRosterData): Promise<void> {
    this.snapshot = data;
  }
}

const LOCAL_STORAGE_KEY = "roster_iq_workspace_v1";

function toPayload(data: PersistedRosterData): WorkspacePayload {
  const strippedRosters: Record<string, Omit<StoredMonthRoster, "conflicts">> = {};
  for (const [m, r] of Object.entries(data.rosters)) {
    const { conflicts: _omit, ...rest } = r;
    void _omit;
    strippedRosters[m] = rest;
  }
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    org: data.org,
    rosters: strippedRosters,
    activity: data.activity ?? [],
    seqCounter: data.seqCounter ?? 1,
  };
}

function fromPayload(payload: WorkspacePayload): PersistedRosterData {
  const rosters: Record<string, StoredMonthRoster> = {};
  for (const [m, r] of Object.entries(payload.rosters)) {
    rosters[m] = {
      ...r,
      conflicts: [],
    };
  }
  return {
    org: payload.org,
    rosters,
    activity: payload.activity ?? [],
    seqCounter: payload.seqCounter ?? 1,
  };
}

export class LocalStorageRepository implements Repository {
  private key: string;

  constructor(key = LOCAL_STORAGE_KEY) {
    this.key = key;
  }

  async load(): Promise<PersistedRosterData | null> {
    if (typeof window === "undefined" || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw || raw.length > 2_500_000) return null;
      const parsed = JSON.parse(raw);
      const migrated = migrateWorkspacePayload(parsed);
      if (!migrated) return null;
      return fromPayload(migrated);
    } catch {
      return null;
    }
  }

  async save(data: PersistedRosterData): Promise<void> {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.key, JSON.stringify(toPayload(data)));
    } catch {
      // Ignore quota errors in private browsing
    }
  }

  clear(): void {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      window.localStorage.removeItem(this.key);
    } catch {
      // Ignore
    }
  }
}

export class ConflictError extends Error {
  readonly serverVersion: number | null;
  readonly serverState: PersistedRosterData | null;

  constructor(serverVersion: number | null, serverState: PersistedRosterData | null) {
    super("Workspace version conflict");
    this.name = "ConflictError";
    this.serverVersion = serverVersion;
    this.serverState = serverState;
  }
}

export type FetchLike = typeof fetch;

export class ApiRepository {
  private fetchImpl: FetchLike;
  version = 1;

  constructor(fetchImpl?: FetchLike) {
    this.fetchImpl = fetchImpl ?? ((...args) => fetch(...args));
  }

  async load(): Promise<PersistedRosterData> {
    const res = await this.fetchImpl("/api/workspace", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`API load failed with status ${res.status}`);
    }
    const json = (await res.json()) as { version: number; state: unknown };
    const migrated = migrateWorkspacePayload(json.state);
    if (!migrated) {
      throw new Error("Invalid workspace state from server");
    }
    this.version = typeof json.version === "number" ? json.version : 1;
    return fromPayload(migrated);
  }

  async save(data: PersistedRosterData, expectedVersion = this.version): Promise<number> {
    const res = await this.fetchImpl("/api/workspace", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion,
        state: toPayload(data),
      }),
    });

    if (res.status === 409) {
      const body = (await res.json().catch(() => ({}))) as {
        version?: number | null;
        state?: unknown;
      };
      const migrated = body.state ? migrateWorkspacePayload(body.state) : null;
      throw new ConflictError(
        typeof body.version === "number" ? body.version : null,
        migrated ? fromPayload(migrated) : null
      );
    }

    if (!res.ok) {
      throw new Error(`API save failed with status ${res.status}`);
    }

    const json = (await res.json()) as { version: number };
    this.version = json.version;
    return this.version;
  }

  async reset(): Promise<PersistedRosterData> {
    const res = await this.fetchImpl("/api/workspace/reset", {
      method: "POST",
      credentials: "same-origin",
    });
    if (!res.ok) {
      throw new Error(`API reset failed with status ${res.status}`);
    }
    const json = (await res.json()) as { version: number; state: unknown };
    const migrated = migrateWorkspacePayload(json.state);
    if (!migrated) {
      throw new Error("Invalid workspace state from reset");
    }
    this.version = typeof json.version === "number" ? json.version : 1;
    return fromPayload(migrated);
  }
}

export interface ResilientRepositoryOptions {
  debounceMs?: number;
  retryBaseMs?: number;
  fetchImpl?: FetchLike;
  localStorageKey?: string;
}

export class ResilientRepository implements Repository {
  private api: ApiRepository;
  private local: LocalStorageRepository;
  private debounceMs: number;
  private retryBaseMs: number;

  private status: SyncStatus = "saved";
  private conflictSnapshot: ConflictSnapshot | null = null;
  private listeners = new Set<(status: SyncStatus, conflict: ConflictSnapshot | null) => void>();

  private lastLoadSource: "api" | "local" | "seed" = "seed";
  private latestDirtyData: PersistedRosterData | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryAttempt = 0;
  private inFlight = false;
  private pendingAfterInFlight = false;
  private resetInFlight: Promise<PersistedRosterData> | null = null;

  constructor(options?: ResilientRepositoryOptions) {
    this.api = new ApiRepository(options?.fetchImpl);
    this.local = new LocalStorageRepository(options?.localStorageKey);
    this.debounceMs = options?.debounceMs ?? 600;
    this.retryBaseMs = options?.retryBaseMs ?? 1000;
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getLastLoadSource(): "api" | "local" | "seed" {
    return this.lastLoadSource;
  }

  getConflictSnapshot(): ConflictSnapshot | null {
    return this.conflictSnapshot;
  }

  subscribe(listener: (status: SyncStatus, conflict: ConflictSnapshot | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStatus(status: SyncStatus, conflict: ConflictSnapshot | null = null) {
    this.status = status;
    this.conflictSnapshot = conflict;
    for (const l of this.listeners) {
      l(status, conflict);
    }
  }

  async load(): Promise<PersistedRosterData | null> {
    try {
      const remote = await this.api.load();
      await this.local.save(remote);
      this.latestDirtyData = null;
      this.retryAttempt = 0;
      this.lastLoadSource = "api";
      this.setStatus("saved", null);
      return remote;
    } catch {
      const local = await this.local.load();
      this.lastLoadSource = local ? "local" : "seed";
      this.setStatus("offline", null);
      return local;
    }
  }

  async save(data: PersistedRosterData): Promise<void> {
    this.latestDirtyData = data;
    if (this.status !== "conflict") {
      this.setStatus("saving", null);
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    // Always persist locally immediately so edits never vanish on refresh
    await this.local.save(data);

    if (this.status === "conflict") {
      // Wait for user resolution (reload or overwrite)
      return;
    }

    if (this.debounceMs <= 0) {
      await this.executeSave();
      return;
    }

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.executeSave();
    }, this.debounceMs);
  }

  async flush(): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.latestDirtyData && this.status !== "conflict") {
      await this.executeSave();
    }
  }

  private async executeSave(): Promise<void> {
    if (this.resetInFlight) {
      try {
        await this.resetInFlight;
      } catch {
        // Ignore reset failure; proceed with current version
      }
    }
    if (!this.latestDirtyData) return;
    if (this.inFlight) {
      this.pendingAfterInFlight = true;
      return;
    }

    const payloadToSave = this.latestDirtyData;
    this.inFlight = true;
    this.pendingAfterInFlight = false;
    this.setStatus("saving", null);

    try {
      await this.api.save(payloadToSave);
      // Only clear dirty if no newer edit arrived while in-flight
      if (this.latestDirtyData === payloadToSave) {
        this.latestDirtyData = null;
        this.retryAttempt = 0;
        this.setStatus("saved", null);
      } else {
        this.pendingAfterInFlight = true;
      }
    } catch (err) {
      if (err instanceof ConflictError) {
        this.setStatus("conflict", {
          version: err.serverVersion,
          state: err.serverState,
        });
      } else {
        this.setStatus("offline", null);
        this.scheduleRetry();
      }
    } finally {
      this.inFlight = false;
      if (this.pendingAfterInFlight && this.status !== "conflict") {
        this.pendingAfterInFlight = false;
        void this.executeSave();
      }
    }
  }

  private scheduleRetry() {
    if (this.retryTimer || !this.latestDirtyData) return;
    const delay = Math.min(this.retryBaseMs * Math.pow(2, this.retryAttempt), 15_000);
    this.retryAttempt += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.latestDirtyData && this.status !== "conflict") {
        void this.executeSave();
      }
    }, delay);
  }

  async overwriteRemote(data: PersistedRosterData): Promise<boolean> {
    const targetVersion = this.conflictSnapshot?.version ?? this.api.version;
    this.latestDirtyData = data;
    await this.local.save(data);
    this.setStatus("saving", null);
    try {
      await this.api.save(data, targetVersion);
      this.latestDirtyData = null;
      this.retryAttempt = 0;
      this.setStatus("saved", null);
      return true;
    } catch (err) {
      if (err instanceof ConflictError) {
        this.setStatus("conflict", {
          version: err.serverVersion,
          state: err.serverState,
        });
      } else {
        this.setStatus("offline", null);
      }
      return false;
    }
  }

  async reloadLatest(): Promise<PersistedRosterData | null> {
    this.latestDirtyData = null;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    return this.load();
  }

  async reset(fallbackSeed: PersistedRosterData): Promise<PersistedRosterData> {
    this.latestDirtyData = null;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const runReset = async (): Promise<PersistedRosterData> => {
      try {
        const resetState = await this.api.reset();
        await this.local.save(resetState);
        this.setStatus("saved", null);
        return resetState;
      } catch {
        await this.local.save(fallbackSeed);
        this.setStatus("offline", null);
        return fallbackSeed;
      } finally {
        this.resetInFlight = null;
      }
    };
    this.resetInFlight = runReset();
    return this.resetInFlight;
  }

  dispose(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.listeners.clear();
  }
}
