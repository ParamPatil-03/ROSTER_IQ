import { NextRequest, NextResponse } from "next/server";
import type { WorkspacePayload } from "./schema";

export const WORKSPACE_COOKIE = "roster_iq_ws";
const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuidV4(val: string | undefined | null): val is string {
  return typeof val === "string" && UUID_V4_RE.test(val);
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim() ?? "";
    if (/^[a-fA-F0-9:.]{3,45}$/.test(first)) {
      return first;
    }
  }
  const realIp = req.headers.get("x-real-ip")?.trim() ?? "";
  if (/^[a-fA-F0-9:.]{3,45}$/.test(realIp)) {
    return realIp;
  }
  return "local";
}

export function validateSameOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const expectedHost = (
        req.headers.get("x-forwarded-host") ??
        req.headers.get("host") ??
        ""
      )
        .split(",")[0]
        ?.trim()
        .toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Guards against prototype-pollution keys, excessive nesting depth, and null bytes.
 */
export function inspectJsonSafety(
  rawText: string,
  maxDepth = 20
): { ok: true; parsed: unknown } | { ok: false; reason: string } {
  if (rawText.includes("\u0000")) {
    return { ok: false, reason: "Null bytes are not permitted." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden key: ${key}`);
      }
      return value;
    });
  } catch {
    return { ok: false, reason: "Malformed or unsafe JSON payload." };
  }

  const checkDepth = (node: unknown, depth: number): boolean => {
    if (depth > maxDepth) return false;
    if (node === null || typeof node !== "object") return true;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (!checkDepth(item, depth + 1)) return false;
      }
      return true;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) return false;
      if (!checkDepth(v, depth + 1)) return false;
    }
    return true;
  };

  if (!checkDepth(parsed, 0)) {
    return { ok: false, reason: "JSON nesting depth exceeded." };
  }
  return { ok: true, parsed };
}

/**
 * Server-side referential integrity validation for PUT /api/workspace.
 */
export function validateWorkspaceReferentialIntegrity(
  state: WorkspacePayload
): string | null {
  const { org } = state;

  const checkUnique = (items: Array<{ id: string }>, label: string): string | null => {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.id)) {
        return `Duplicate ${label} id detected.`;
      }
      seen.add(item.id);
    }
    return null;
  };

  for (const [list, label] of [
    [org.pods, "pod"],
    [org.employees, "employee"],
    [org.processes, "process"],
    [org.brands, "brand"],
    [org.calendars, "calendar"],
    [org.rules, "rule"],
    [org.overrides, "override"],
    [org.assignments, "assignment"],
    [org.leaves, "leave"],
    [org.holidays, "holiday"],
  ] as const) {
    const err = checkUnique(list, label);
    if (err) return err;
  }

  const podIds = new Set(org.pods.map((p) => p.id));
  const empMap = new Map(org.employees.map((e) => [e.id, e]));
  const brandIds = new Set(org.brands.map((b) => b.id));
  const processIds = new Set(org.processes.map((p) => p.id));
  const calendarIds = new Set(org.calendars.map((c) => c.id));
  const ruleIds = new Set(org.rules.map((r) => r.id));

  for (const emp of org.employees) {
    if (!podIds.has(emp.podId)) {
      return "Employee references an unknown pod.";
    }
  }
  for (const pod of org.pods) {
    if (pod.leadEmployeeId) {
      const lead = empMap.get(pod.leadEmployeeId);
      if (!lead || lead.podId !== pod.id) {
        return "Pod lead must exist and belong to the pod.";
      }
    }
  }
  for (const brand of org.brands) {
    if (!podIds.has(brand.podId)) {
      return "Brand references an unknown pod.";
    }
  }
  for (const rule of org.rules) {
    if (
      !brandIds.has(rule.brandId) ||
      !processIds.has(rule.processId) ||
      !calendarIds.has(rule.calendarId)
    ) {
      return "Brand-process rule references an unknown brand, process, or calendar.";
    }
  }
  for (const ov of org.overrides) {
    if (!ruleIds.has(ov.brandProcessRuleId)) {
      return "Coverage override references an unknown rule.";
    }
  }
  for (const asgn of org.assignments) {
    if (
      !empMap.has(asgn.employeeId) ||
      !brandIds.has(asgn.brandId) ||
      !processIds.has(asgn.processId)
    ) {
      return "Assignment references an unknown employee, brand, or process.";
    }
  }
  for (const lv of org.leaves) {
    if (!empMap.has(lv.employeeId)) {
      return "Leave record references an unknown employee.";
    }
    if (lv.endDate < lv.startDate) {
      return "Leave end date cannot precede start date.";
    }
  }
  return null;
}

export function withApiHeaders(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Content-Type-Options", "nosniff");
  return res;
}

export function apiJson(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): NextResponse {
  const res = NextResponse.json(body, { status });
  withApiHeaders(res);
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.headers.set(k, v);
    }
  }
  return res;
}

export function setWorkspaceCookie(res: NextResponse, workspaceId: string) {
  res.cookies.set(WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}
