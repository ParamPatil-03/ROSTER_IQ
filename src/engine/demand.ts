import { monthDates, weekdayOf } from "./dates";
import type { BrandProcessRule, DemandSlot, EngineInput } from "./types";

/**
 * Resolves required headcount for a rule on a specific ISO date.
 * Precedence: SPECIFIC_DATE override > WEEKDAY override > base minHeadcount.
 * Returns 0 if the slot is closed on that date.
 */
export function resolveRequiredHeadcount(
  rule: BrandProcessRule,
  date: string,
  input: EngineInput
): number {
  const calendar = input.calendars.find((c) => c.id === rule.calendarId);
  if (!calendar) return 0;

  const wd = weekdayOf(date);
  if (!calendar.workingWeekdays.includes(wd)) return 0;

  if (calendar.excludePublicHolidays) {
    const isHoliday = input.holidays.some(
      (h) => h.isActive && h.date === date
    );
    if (isHoliday) return 0;
  }

  const specific = input.overrides.find(
    (o) =>
      o.brandProcessRuleId === rule.id &&
      o.overrideType === "SPECIFIC_DATE" &&
      o.specificDate === date
  );
  if (specific) return Math.max(0, specific.minHeadcount);

  const weekdayOv = input.overrides.find(
    (o) =>
      o.brandProcessRuleId === rule.id &&
      o.overrideType === "WEEKDAY" &&
      o.weekday === wd
  );
  if (weekdayOv) return Math.max(0, weekdayOv.minHeadcount);

  return Math.max(0, rule.minHeadcount);
}

/**
 * Expands all active brand-process rules for active brands across every date
 * in `month` ('YYYY-MM'). Closed days (headcount 0) produce no slot.
 * Output is deterministically sorted by (date, brandId, processId).
 */
export function expandDemand(input: EngineInput, month: string): DemandSlot[] {
  const activeBrandIds = new Set(
    input.brands.filter((b) => b.active).map((b) => b.id)
  );
  const activeRules = input.rules.filter(
    (r) => r.isActive && activeBrandIds.has(r.brandId)
  );
  const dates = monthDates(month);
  const slots: DemandSlot[] = [];

  for (const date of dates) {
    for (const rule of activeRules) {
      const requiredHeadcount = resolveRequiredHeadcount(rule, date, input);
      if (requiredHeadcount > 0) {
        slots.push({
          date,
          brandId: rule.brandId,
          processId: rule.processId,
          requiredHeadcount,
        });
      }
    }
  }

  slots.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.brandId !== b.brandId) return a.brandId < b.brandId ? -1 : 1;
    if (a.processId !== b.processId) return a.processId < b.processId ? -1 : 1;
    return 0;
  });

  return slots;
}
