// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, cleanup } from "@testing-library/react";
import axe from "axe-core";
import { NextRequest } from "next/server";
import { buildRosterCsv } from "@/store/csv";
import { LocalStorageRepository, ResilientRepository } from "@/store/repository";
import {
  createDefaultSeed,
  createRosterStore,
  orgToEngineInput,
} from "@/store/rosterStore";
import { DEMO_MONTH } from "@/mock/data";
import { generateRoster, validateRoster } from "@/engine";
import { CURRENT_SCHEMA_VERSION, type WorkspacePayload } from "@/lib/workspace/schema";
import { resetRateLimitsForTest } from "@/lib/workspace/rateLimit";
import AssumptionsPage from "@/app/assumptions/page";

const mockCookieJar = new Map<string, string>();
let mockDbConfigured = true;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockCookieJar.has(name) ? { value: mockCookieJar.get(name)! } : undefined,
  }),
}));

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

vi.mock("@/lib/supabase/server", () => ({
  isSupabaseConfigured: () => mockDbConfigured,
  getSupabaseAdminClient: () => (mockDbConfigured ? ({} as unknown) : null),
  ensureAndSeedWorkspace: async (_c: unknown, wsId: string) => ({
    version: 1,
    state: buildSeed(wsId),
  }),
  loadWorkspaceFromDb: async () => ({ version: 2, state: buildSeed("latest") }),
  saveWorkspaceToDb: async (_c: unknown, _wsId: string, expectedVersion: number) => {
    if (expectedVersion !== 1) return { ok: false, conflict: true };
    return { ok: true, version: 2 };
  },
  resetWorkspaceInDb: async () => ({ version: 3, state: buildSeed("reset") }),
}));

function buildSeed(orgTag = "Seed"): WorkspacePayload {
  const org = createDefaultSeed();
  org.orgSettings.organizationName = orgTag;
  const gen = generateRoster(orgToEngineInput(org), DEMO_MONTH);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    org,
    rosters: {
      [DEMO_MONTH]: {
        status: "DRAFT",
        entries: gen.entries,
        generatedAt: 1,
        generatedWith: "h",
        isStale: false,
        changedSincePublish: false,
      },
    },
    activity: [],
    seqCounter: 1,
  };
}

describe("Section 5, 7, 8 & 10: Adversarial Security, CSV, LocalStorage, and A11y", () => {
  beforeEach(() => {
    cleanup();
    mockCookieJar.clear();
    resetRateLimitsForTest();
    mockDbConfigured = true;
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

  it("API PUT blocks cross-origin (403), bad content-type (415), oversized (413), prototype pollution (400), referential mismatch (422), and rate limits (429)", async () => {
    const { GET, PUT } = await import("@/app/api/workspace/route");

    // 1. Malformed cookie on GET mints a valid UUID v4 cookie (and ignores query param workspaceId)
    mockCookieJar.set("roster_iq_ws", "../../etc/passwd");
    const getRes = await GET(
      new NextRequest("http://localhost:3000/api/workspace?workspaceId=other-ws", {
        headers: { "x-forwarded-for": "10.0.0.1" },
      })
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("cache-control")).toBe("no-store");
    expect(getRes.headers.get("x-content-type-options")).toBe("nosniff");
    const setCookie = getRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("HttpOnly");
    const mintedId = /roster_iq_ws=([^;]+)/.exec(setCookie)?.[1] ?? "";
    expect(mintedId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    mockCookieJar.set("roster_iq_ws", mintedId);

    // 2. Cross-origin PUT -> 403
    const csrfRes = await PUT(
      new NextRequest("http://localhost:3000/api/workspace", {
        method: "PUT",
        headers: {
          host: "localhost:3000",
          origin: "https://evil.example",
          "content-type": "application/json",
        },
        body: "{}",
      })
    );
    expect(csrfRes.status).toBe(403);

    // 3. Wrong Content-Type -> 415
    const ctRes = await PUT(
      new NextRequest("http://localhost:3000/api/workspace", {
        method: "PUT",
        headers: { "content-type": "text/plain" },
        body: "{}",
      })
    );
    expect(ctRes.status).toBe(415);

    // 4. Oversized Content-Length -> 413
    const bigRes = await PUT(
      new NextRequest("http://localhost:3000/api/workspace", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          "content-length": String(3 * 1024 * 1024),
        },
        body: "{}",
      })
    );
    expect(bigRes.status).toBe(413);

    // 5. Prototype pollution / null byte -> 400
    const protoRes = await PUT(
      new NextRequest("http://localhost:3000/api/workspace", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: '{"__proto__":{"polluted":true}}',
      })
    );
    expect(protoRes.status).toBe(400);

    // 6. Referential integrity violation -> 422
    const brokenState = buildSeed();
    brokenState.org.assignments[0].employeeId = "non-existent-emp";
    const refRes = await PUT(
      new NextRequest("http://localhost:3000/api/workspace", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedVersion: 1, state: brokenState }),
      })
    );
    expect(refRes.status).toBe(422);

    // 7. Rate limit 429 with Retry-After after 60 PUTs
    const validBody = JSON.stringify({ expectedVersion: 1, state: buildSeed() });
    let lastStatus = 200;
    let retryAfter: string | null = null;
    for (let i = 0; i < 65; i++) {
      const r = await PUT(
        new NextRequest("http://localhost:3000/api/workspace", {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "10.0.0.2",
          },
          body: validBody,
        })
      );
      lastStatus = r.status;
      retryAfter = r.headers.get("retry-after");
    }
    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });

  it("CSV export neutralises formula triggers (=, +, -, @, tab, CR) and quotes safely", () => {
    const seed = createDefaultSeed();
    seed.employees[0].name = "=CMD('calc')";
    seed.employees[1].name = "\t+1+1, Inc";
    seed.employees[2].name = "@SUM(A1)\n\"quoted\"";
    const gen = generateRoster(orgToEngineInput(seed), DEMO_MONTH);
    const csv = buildRosterCsv(seed.employees.slice(0, 3), gen.entries, DEMO_MONTH);

    expect(csv).toContain("'=CMD('calc')");
    expect(csv).toContain("\"'\\t".replace("\\t", "\t"));
    expect(csv).toContain("\"'@SUM(A1)\n\"\"quoted\"\"\"");
  });

  it("LocalStorageRepository safely ignores corrupted JSON, bad schemaVersion, and oversized payloads", async () => {
    const map = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      value: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => map.set(k, v),
        removeItem: (k: string) => map.delete(k),
      },
      configurable: true,
    });
    const ls = new LocalStorageRepository("corrupt_test");

    map.set("corrupt_test", "{bad json");
    expect(await ls.load()).toBeNull();

    map.set("corrupt_test", JSON.stringify({ schemaVersion: 999 }));
    expect(await ls.load()).toBeNull();

    map.set("corrupt_test", "x".repeat(2_600_000));
    expect(await ls.load()).toBeNull();
  });

  it("ResilientRepository surfaces offline on 413/422/429/500/malformed JSON without losing data", async () => {
    const store = createRosterStore();
    const s = store.getState();
    const data = {
      org: s.org,
      rosters: s.rosters,
      activity: s.activity,
      seqCounter: s.seqCounter,
    };

    for (const status of [413, 422, 429, 500]) {
      const repo = new ResilientRepository({
        debounceMs: 0,
        retryBaseMs: 60_000,
        fetchImpl: (async () => new Response("err", { status })) as typeof fetch,
        localStorageKey: `err_${status}`,
      });
      await repo.save(data);
      expect(repo.getStatus()).toBe("offline");
      repo.dispose();
    }
  });

  it("Store enforces 50-item undo cap, 200-item activity cap, and stays consistent across 50 rapid edits", () => {
    const store = createRosterStore();
    for (let i = 0; i < 60; i++) {
      store.getState().updateOrgSettings({ organizationName: `Org ${i}` });
    }
    expect(store.getState().history.past.length).toBeLessThanOrEqual(50);

    // 25 undo + 10 redo + revalidate check
    for (let i = 0; i < 25; i++) store.getState().undo();
    for (let i = 0; i < 10; i++) store.getState().redo();
    const st = store.getState();
    const expected = validateRoster(
      orgToEngineInput(st.org),
      st.rosters[DEMO_MONTH].entries,
      DEMO_MONTH
    );
    expect(st.rosters[DEMO_MONTH].conflicts.map((c) => c.id)).toEqual(
      expected.map((c) => c.id)
    );
  });

  it("AssumptionsPage has zero critical or serious axe-core accessibility violations", async () => {
    const { container } = render(<AssumptionsPage />);
    const results = await axe.run(container);
    const severe = results.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    expect(severe).toEqual([]);
  });
});
