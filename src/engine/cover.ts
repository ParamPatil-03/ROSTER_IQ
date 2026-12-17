import { computeAvailability } from "./availability";
import type { EngineInput, EngineRosterEntry } from "./types";

export interface CoverSlotParams {
  employeeId: string;
  date: string;
  brandId: string;
  processId: string;
}

/**
 * Shared immutable helper used by BOTH `applyChange(COVER_SLOT)` and `findBackups`.
 * Adds a single date-scoped cover allocation (`isCover: true`, `isManualOverride: true`)
 * to `employeeId` on `date`. Rejects with an explicit Error if the employee is on
 * approved leave, comp-off, or unavailable.
 */
export function applyCoverSlotToEntries(
  input: EngineInput,
  entries: EngineRosterEntry[],
  params: CoverSlotParams,
  month: string
): EngineRosterEntry[] {
  const { employeeId, date, brandId, processId } = params;
  const emp = input.employees.find((e) => e.id === employeeId && e.active);
  if (!emp) {
    throw new Error(`Active employee "${employeeId}" not found.`);
  }

  const availability = computeAvailability(input, month);
  const avail = availability.get(employeeId)?.get(date) ?? "AVAILABLE";
  if (avail !== "AVAILABLE") {
    throw new Error(
      `Cannot assign cover to ${emp.name} on ${date}: employee is on approved ${avail.toLowerCase().replace("_", " ")}.`
    );
  }

  const idx = entries.findIndex(
    (e) => e.employeeId === employeeId && e.date === date
  );
  if (idx < 0) {
    throw new Error(`No roster entry found for ${emp.name} on ${date}.`);
  }

  const target = entries[idx];
  if (
    target.status === "PLANNED_LEAVE" ||
    target.status === "COMP_OFF" ||
    target.status === "UNAVAILABLE"
  ) {
    throw new Error(
      `Cannot assign cover to ${emp.name} on ${date}: entry status is ${target.status}.`
    );
  }

  if (
    target.status === "WORKING" &&
    target.allocations.some(
      (a) => a.brandId === brandId && a.processId === processId
    )
  ) {
    throw new Error(
      `${emp.name} is already covering this brand-process on ${date}.`
    );
  }

  const activeHoliday = input.holidays.some(
    (h) => h.isActive && h.date === date
  );

  return entries.map((item, i) => {
    if (i !== idx) return item;
    const wasHoliday = item.status === "PUBLIC_HOLIDAY" || activeHoliday;
    return {
      ...item,
      status: "WORKING",
      isManualOverride: true,
      compOffEligible: item.compOffEligible || wasHoliday,
      allocations: [
        ...item.allocations.map((a) => ({ ...a })),
        { brandId, processId, isCover: true },
      ],
      note: item.note
        ? `${item.note}; Cover shift`
        : "Cover shift assigned",
    };
  });
}
