import { describe, it, expect, beforeEach } from "vitest";
import { DEMO_MONTH } from "@/mock/data";
import {
  createDefaultSeed,
  createRosterStore,
  orgToEngineInput,
} from "@/store/rosterStore";
import {
  ResilientRepository,
  type PersistedRosterData,
} from "@/store/repository";
import { generateRoster, validateRoster } from "@/engine";
import { stateToDbPayload, dbRowsToState } from "../mappers";
import {
  CURRENT_SCHEMA_VERSION,
  PutWorkspaceBodySchema,
  migrateWorkspacePayload,
  type WorkspacePayload,
} from "../schema";

function buildSeedPayload(): WorkspacePayload {
  const org = createDefaultSeed();
  const gen = generateRoster(orgToEngineInput(org), DEMO_MONTH);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    org,
    rosters: {
      [DEMO_MONTH]: {
        status: "DRAFT",
        entries: gen.entries,
        generatedAt: 1,
        generatedWith: "seed-hash",
        isStale: false,
        changedSincePublish: false,
      },
    },
    activity: [
      {
        id: "act-1",
        seq: 1,
        actionType: "INIT",
        roleLabel: "Ops Manager",
        summary: "Seeded workspace",
        raisedCount: 0,
        resolvedCount: 0,
      },
    ],
    seqCounter: 1,
  };
}

function buildSeedPersisted(): PersistedRosterData {
  const org = createDefaultSeed();
  const gen = generateRoster(orgToEngineInput(org), DEMO_MONTH);
  return {
    org,
    rosters: {
      [DEMO_MONTH]: {
        status: "DRAFT",
        entries: gen.entries,
        conflicts: gen.conflicts,
        generatedAt: 1,
        generatedWith: "seed-hash",
        isStale: false,
        changedSincePublish: false,
      },
    },
    activity: [
      {
        id: "act-1",
        seq: 1,
        actionType: "INIT",
        roleLabel: "Ops Manager",
        summary: "Seeded workspace",
        raisedCount: 0,
        resolvedCount: 0,
      },
    ],
    seqCounter: 1,
  };
}

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe("Workspace Persistence (Schema, Mappers, ResilientRepository)", () => {
  beforeEach(() => {
    const storage = makeMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: storage },
      configurable: true,
      writable: true,
    });
  });

  it("mapper round-trips seed payload and recomputes exact conflicts on load", () => {
    const seed = buildSeedPayload();
    const db = stateToDbPayload(seed);
    const { payload, rostersWithConflicts } = dbRowsToState(db);

    expect(payload.org.employees).toHaveLength(seed.org.employees.length);
    expect(payload.org.brands).toHaveLength(seed.org.brands.length);
    expect(payload.org.assignments).toHaveLength(seed.org.assignments.length);
    expect(payload.activity).toHaveLength(1);

    const expectedConflicts = validateRoster(
      orgToEngineInput(payload.org),
      rostersWithConflicts[DEMO_MONTH].entries,
      DEMO_MONTH
    );
    expect(rostersWithConflicts[DEMO_MONTH].conflicts.map((c) => c.id)).toEqual(
      expectedConflicts.map((c) => c.id)
    );
  });

  it("mapper round-trips after store mutations (add leave + apply cover plan)", () => {
    const store = createRosterStore();
    store.getState().applyRosterChange(
      {
        type: "ADD_LEAVE",
        leave: {
          id: "lv-persist-test",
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
    const s = store.getState();
    const stripped: Record<string, Omit<(typeof s.rosters)[string], "conflicts">> = {};
    for (const [m, r] of Object.entries(s.rosters)) {
      const { conflicts: _omit, ...rest } = r;
      void _omit;
      stripped[m] = rest;
    }
    const payload: WorkspacePayload = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      org: s.org,
      rosters: stripped,
      activity: s.activity,
      seqCounter: s.seqCounter,
    };
    const db = stateToDbPayload(payload);
    const { payload: loadedPayload, rostersWithConflicts } = dbRowsToState(db);

    expect(loadedPayload.org.leaves.some((l) => l.id === "lv-persist-test")).toBe(true);
    expect(rostersWithConflicts[DEMO_MONTH].conflicts.map((c) => c.id)).toEqual(
      s.rosters[DEMO_MONTH].conflicts.map((c) => c.id)
    );
  });

  it("Zod PutWorkspaceBodySchema accepts valid payload and rejects malformed/unknown shapes", () => {
    const seed = buildSeedPayload();
    const valid = PutWorkspaceBodySchema.safeParse({
      expectedVersion: 1,
      state: seed,
    });
    expect(valid.success).toBe(true);

    const badVersion = PutWorkspaceBodySchema.safeParse({
      expectedVersion: -1,
      state: seed,
    });
    expect(badVersion.success).toBe(false);

    const unknownField = PutWorkspaceBodySchema.safeParse({
      expectedVersion: 1,
      extraHack: true,
      state: seed,
    });
    expect(unknownField.success).toBe(false);

    const invalidDate = structuredClone(seed);
    invalidDate.org.holidays[0].date = "not-a-date";
    expect(
      PutWorkspaceBodySchema.safeParse({
        expectedVersion: 1,
        state: invalidDate,
      }).success
    ).toBe(false);

    expect(migrateWorkspacePayload({ schemaVersion: 99 })).toBeNull();
  });

  it("ResilientRepository saves to API -> saved, falls back to localStorage -> offline on 503", async () => {
    const seed = buildSeedPayload();
    const data = buildSeedPersisted();

    let putCalls = 0;
    const okFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/workspace" && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify({ version: 1, state: seed }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/workspace" && init?.method === "PUT") {
        putCalls += 1;
        return new Response(JSON.stringify({ version: 2 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    };

    const repo = new ResilientRepository({
      fetchImpl: okFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_ws_ok",
    });

    const loaded = await repo.load();
    expect(loaded).not.toBeNull();
    expect(repo.getStatus()).toBe("saved");

    await repo.save(data);
    expect(putCalls).toBe(1);
    expect(repo.getStatus()).toBe("saved");

    const failFetch = async () =>
      new Response(JSON.stringify({ error: "DB down" }), { status: 503 });

    const offlineRepo = new ResilientRepository({
      fetchImpl: failFetch as typeof fetch,
      debounceMs: 0,
      retryBaseMs: 5000,
      localStorageKey: "test_ws_ok",
    });

    const offlineLoaded = await offlineRepo.load();
    expect(offlineLoaded).not.toBeNull();
    expect(offlineRepo.getStatus()).toBe("offline");

    await offlineRepo.save(data);
    expect(offlineRepo.getStatus()).toBe("offline");
    offlineRepo.dispose();
    repo.dispose();
  });

  it("ResilientRepository coalesces rapid edits during debounce and flushes on demand", async () => {
    const seed = buildSeedPayload();
    const base = buildSeedPersisted();
    const putBodies: unknown[] = [];

    const mockFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        putBodies.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify({ version: putBodies.length + 1 }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ version: 1, state: seed }), {
        status: 200,
      });
    };

    const repo = new ResilientRepository({
      fetchImpl: mockFetch as typeof fetch,
      debounceMs: 50,
      localStorageKey: "test_ws_debounce",
    });

    await repo.load();
    const d1: PersistedRosterData = {
      ...base,
      activity: [{ id: "a1", seq: 1, actionType: "T", roleLabel: "Ops", summary: "first", raisedCount: 0, resolvedCount: 0 }],
    };
    const d2: PersistedRosterData = {
      ...base,
      activity: [{ id: "a2", seq: 2, actionType: "T", roleLabel: "Ops", summary: "second", raisedCount: 0, resolvedCount: 0 }],
    };

    void repo.save(d1);
    void repo.save(d2);
    expect(putBodies).toHaveLength(0);

    await repo.flush();
    expect(putBodies).toHaveLength(1);
    const savedState = (putBodies[0] as { state: WorkspacePayload }).state;
    expect(savedState.activity?.[0]?.summary).toBe("second");
    expect(repo.getStatus()).toBe("saved");
    repo.dispose();
  });

  it("ResilientRepository surfaces 409 conflict and allows overwriteRemote", async () => {
    const seed = buildSeedPayload();
    const base = buildSeedPersisted();
    let mode: "conflict" | "ok" = "conflict";

    const mockFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") {
        if (mode === "conflict") {
          return new Response(
            JSON.stringify({ error: "conflict", version: 5, state: seed }),
            { status: 409 }
          );
        }
        return new Response(JSON.stringify({ version: 6 }), { status: 200 });
      }
      return new Response(JSON.stringify({ version: 1, state: seed }), { status: 200 });
    };

    const repo = new ResilientRepository({
      fetchImpl: mockFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_ws_conflict",
    });

    await repo.load();
    await repo.save(base);
    expect(repo.getStatus()).toBe("conflict");
    expect(repo.getConflictSnapshot()?.version).toBe(5);

    mode = "ok";
    const ok = await repo.overwriteRemote(base);
    expect(ok).toBe(true);
    expect(repo.getStatus()).toBe("saved");
    repo.dispose();
  });

  it("Store hydrateFromRepository revalidates conflicts on load", async () => {
    const seed = buildSeedPayload();
    const mockFetch = async () =>
      new Response(JSON.stringify({ version: 1, state: seed }), { status: 200 });

    const repo = new ResilientRepository({
      fetchImpl: mockFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_ws_hydrate",
    });

    const store = createRosterStore({ repository: repo });
    await store.getState().hydrateFromRepository();

    const loadedRoster = store.getState().rosters[DEMO_MONTH];
    expect(loadedRoster.conflicts.length).toBeGreaterThan(0);
    expect(store.getState().hydrated).toBe(true);
    repo.dispose();
  });
});
