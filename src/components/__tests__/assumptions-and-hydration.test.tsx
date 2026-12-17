// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEMO_MONTH, MOCK_ASSUMPTIONS } from "@/mock/data";
import {
  createDefaultSeed,
  createRosterStore,
  orgToEngineInput,
} from "@/store/rosterStore";
import { ResilientRepository } from "@/store/repository";
import { CURRENT_SCHEMA_VERSION, type WorkspacePayload } from "@/lib/workspace/schema";
import { generateRoster } from "@/engine";
import { HydrationGate } from "../HydrationGate";
import AssumptionsPage from "@/app/assumptions/page";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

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

function makeSeedPayload(customOrgName?: string): WorkspacePayload {
  const org = createDefaultSeed();
  if (customOrgName) {
    org.orgSettings.organizationName = customOrgName;
  }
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
    activity: [],
    seqCounter: 1,
  };
}

beforeEach(() => {
  const storage = makeMemoryStorage();
  Object.defineProperty(window, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: () => ({
      matches: true,
      media: "",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  cleanup();
});

describe("Assumptions Page & Seed Coverage (Issue 2)", () => {
  it("contains all store seed assumption ids with categories and renders grouped searchable document", async () => {
    const user = userEvent.setup();
    expect(MOCK_ASSUMPTIONS.length).toBe(8);
    for (const item of MOCK_ASSUMPTIONS) {
      expect(item.category).toBeTruthy();
      expect(item.status).toBeTruthy();
      expect(item.configHref).toBeTruthy();
    }

    render(<AssumptionsPage />);
    expect(screen.getByText("8 assumptions")).toBeTruthy();
    for (const item of MOCK_ASSUMPTIONS) {
      expect(screen.getByText(item.title)).toBeTruthy();
    }

    // Search filtering + empty state
    const search = screen.getByLabelText("Search assumptions");
    await user.type(search, "floaters");
    expect(screen.getByText(MOCK_ASSUMPTIONS[7].title)).toBeTruthy();
    expect(screen.queryByText(MOCK_ASSUMPTIONS[0].title)).toBeNull();

    await user.clear(search);
    await user.type(search, "xyznonexistent");
    expect(screen.getByText(/No assumptions match/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(screen.getByText(MOCK_ASSUMPTIONS[0].title)).toBeTruthy();

    // Show more / Show less toggle is keyboard accessible with aria-expanded
    const toggles = screen.getAllByRole("button", { name: "Show more" });
    expect(toggles.length).toBeGreaterThan(0);
    expect(toggles[0].getAttribute("aria-expanded")).toBe("false");
    await user.click(toggles[0]);
    expect(toggles[0].getAttribute("aria-expanded")).toBe("true");
  });
});

describe("Hydration Gate & Workspace Sync (Issue 3)", () => {
  it("starts loading, deduplicates concurrent hydrate calls, and transitions to ready with persisted data", async () => {
    let getCalls = 0;
    const persisted = makeSeedPayload("Saved Remote Org");

    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === "/api/workspace" && (!init?.method || init.method === "GET")) {
        getCalls += 1;
        return new Response(JSON.stringify({ version: 4, state: persisted }), {
          status: 200,
        });
      }
      return new Response("Not Found", { status: 404 });
    };

    const repo = new ResilientRepository({
      fetchImpl: mockFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_hydration_ready",
    });
    const store = createRosterStore({ repository: repo });

    expect(store.getState().hydration).toBe("loading");

    // Simulate Strict Mode calling hydrateFromRepository twice concurrently
    await Promise.all([
      store.getState().hydrateFromRepository(),
      store.getState().hydrateFromRepository(),
    ]);

    expect(getCalls).toBe(1);
    expect(store.getState().hydration).toBe("ready");
    expect(store.getState().org.orgSettings.organizationName).toBe("Saved Remote Org");
    repo.dispose();
  });

  it("transitions to fallback when API fails or times out", async () => {
    const failFetch = async () => new Response("Error", { status: 503 });
    const failRepo = new ResilientRepository({
      fetchImpl: failFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_hydration_fail",
    });
    const failStore = createRosterStore({ repository: failRepo });
    await failStore.getState().hydrateFromRepository();
    expect(failStore.getState().hydration).toBe("fallback");
    failRepo.dispose();

    const hangingFetch = () => new Promise<Response>(() => {});
    const timeoutRepo = new ResilientRepository({
      fetchImpl: hangingFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_hydration_timeout",
    });
    const timeoutStore = createRosterStore({
      repository: timeoutRepo,
      hydrateTimeoutMs: 25,
    });
    await timeoutStore.getState().hydrateFromRepository();
    expect(timeoutStore.getState().hydration).toBe("fallback");
    expect(timeoutStore.getState().syncStatus).toBe("offline");
    timeoutRepo.dispose();
  });

  it("reset-then-edit awaits reset version and avoids 409 conflict", async () => {
    const seed = makeSeedPayload();
    let serverVersion = 5;
    let putExpectedVersion: number | null = null;
    let putStatus = 200;

    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/workspace" && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify({ version: serverVersion, state: seed }), {
          status: 200,
        });
      }
      if (url === "/api/workspace/reset" && init?.method === "POST") {
        await new Promise((r) => setTimeout(r, 25));
        serverVersion = 10;
        return new Response(JSON.stringify({ version: serverVersion, state: seed }), {
          status: 200,
        });
      }
      if (url === "/api/workspace" && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as { expectedVersion: number };
        putExpectedVersion = body.expectedVersion;
        if (body.expectedVersion !== serverVersion) {
          putStatus = 409;
          return new Response(JSON.stringify({ error: "conflict", version: serverVersion }), {
            status: 409,
          });
        }
        serverVersion += 1;
        putStatus = 200;
        return new Response(JSON.stringify({ version: serverVersion }), {
          status: 200,
        });
      }
      return new Response("Not Found", { status: 404 });
    };

    const repo = new ResilientRepository({
      fetchImpl: mockFetch as typeof fetch,
      debounceMs: 0,
      localStorageKey: "test_reset_edit",
    });
    const store = createRosterStore({ repository: repo });
    await store.getState().hydrateFromRepository();

    // Trigger reset, then immediately edit before reset POST finishes
    store.getState().resetDemoData();
    store.getState().updateOrgSettings({ organizationName: "Post Reset Org" });
    await store.getState().flushPersistence();

    expect(putExpectedVersion).toBe(10);
    expect(putStatus).toBe(200);
    expect(store.getState().syncStatus).toBe("saved");
    repo.dispose();
  });

  it("HydrationGate renders skeleton with no seed numbers while loading", () => {
    render(
      <HydrationGate>
        <div>Real Workspace Content</div>
      </HydrationGate>
    );
    // In browser singleton without hydrateFromRepository, initial hydration is "loading"
    expect(screen.getByTestId("hydration-skeleton")).toBeTruthy();
    expect(screen.queryByText("Real Workspace Content")).toBeNull();
  });
});
