import type {
  Brand,
  Employee,
  EngineConflict,
  EngineRosterEntry,
  Process,
} from "@/engine/types";
import { monthDates } from "@/engine/dates";

function csvEscape(val: string | number): string {
  let s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function statusToShortCode(status: EngineRosterEntry["status"]): string {
  switch (status) {
    case "WORKING":
      return "W";
    case "WEEKLY_OFF":
      return "WO";
    case "PUBLIC_HOLIDAY":
      return "PH";
    case "PLANNED_LEAVE":
      return "L";
    case "COMP_OFF":
      return "CO";
    case "UNAVAILABLE":
      return "UA";
  }
}

export function buildRosterCsv(
  employees: Employee[],
  entries: EngineRosterEntry[],
  month: string
): string {
  const dates = monthDates(month);
  const byKey = new Map<string, EngineRosterEntry>();
  for (const e of entries) {
    byKey.set(`${e.employeeId}|${e.date}`, e);
  }

  const header = ["Employee", "Pod", ...dates, "Working Days", "Offs"].map(
    csvEscape
  );
  const rows = [header.join(",")];

  for (const emp of employees) {
    if (!emp.active) continue;
    let work = 0;
    let off = 0;
    const cells = dates.map((d) => {
      const ent = byKey.get(`${emp.id}|${d}`);
      if (!ent) return "-";
      if (ent.status === "WORKING") work += 1;
      else off += 1;
      return statusToShortCode(ent.status);
    });
    rows.push([emp.name, emp.podId, ...cells, work, off].map(csvEscape).join(","));
  }

  return rows.join("\n");
}

export function buildConflictsCsv(
  conflicts: EngineConflict[],
  brands: Brand[],
  processes: Process[],
  employees: Employee[]
): string {
  const brandMap = new Map(brands.map((b) => [b.id, b.name]));
  const procMap = new Map(processes.map((p) => [p.id, p.name]));
  const empMap = new Map(employees.map((e) => [e.id, e.name]));

  const header = [
    "Severity",
    "Rule",
    "Date",
    "Brand",
    "Process",
    "Affected Employees",
    "Explanation",
  ].map(csvEscape);

  const rows = [header.join(",")];
  for (const c of conflicts) {
    rows.push(
      [
        c.severity,
        c.ruleCode,
        c.date,
        c.brandId ? brandMap.get(c.brandId) ?? c.brandId : "",
        c.processId ? procMap.get(c.processId) ?? c.processId : "",
        c.affectedEmployeeIds.map((id) => empMap.get(id) ?? id).join("; "),
        c.explanation,
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return rows.join("\n");
}

export function triggerCsvDownload(filename: string, content: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
