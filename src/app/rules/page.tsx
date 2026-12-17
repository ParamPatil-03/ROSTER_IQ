"use client";

import React, { useMemo, useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { Drawer } from "@/components/Drawer";
import { WEEKDAY_NAMES } from "@/mock/helpers";
import { useRosterStore } from "@/store/rosterStore";

export default function RulesPage() {
  const { showToast } = useAppContext();
  const org = useRosterStore((s) => s.org);
  const updateSettings = useRosterStore((s) => s.updateSettings);
  const upsertCalendar = useRosterStore((s) => s.upsertCalendar);
  const deleteCalendar = useRosterStore((s) => s.deleteCalendar);
  const upsertOverride = useRosterStore((s) => s.upsertOverride);
  const deleteOverride = useRosterStore((s) => s.deleteOverride);

  const [calDrawerOpen, setCalDrawerOpen] = useState(false);
  const [calName, setCalName] = useState("");
  const [calDays, setCalDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [calExPh, setCalExPh] = useState(true);
  const [calError, setCalError] = useState("");

  const [ovDrawerOpen, setOvDrawerOpen] = useState(false);
  const [ovRuleId, setOvRuleId] = useState(org.rules[0]?.id ?? "bpr-01");
  const [ovType, setOvType] = useState<"WEEKDAY" | "SPECIFIC_DATE">("WEEKDAY");
  const [ovWeekday, setOvWeekday] = useState(1);
  const [ovDate, setOvDate] = useState("2027-01-20");
  const [ovMin, setOvMin] = useState(2);
  const [ovNote, setOvNote] = useState("");

  const ruleMap = useMemo(
    () => new Map(org.rules.map((r) => [r.id, r])),
    [org.rules]
  );
  const brandMap = useMemo(
    () => new Map(org.brands.map((b) => [b.id, b])),
    [org.brands]
  );
  const procMap = useMemo(
    () => new Map(org.processes.map((p) => [p.id, p])),
    [org.processes]
  );

  return (
    <div className="space-y-6">
      {/* Operating calendars */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
              Reusable operating calendars (Demand)
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Data-driven weekday &amp; public-holiday rules attached to Brand+Process combinations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCalName("");
              setCalDays([1, 2, 3, 4, 5, 6]);
              setCalExPh(true);
              setCalError("");
              setCalDrawerOpen(true);
            }}
            className="h-8 px-3 text-[12px] font-medium bg-[var(--accent)] text-white rounded-[var(--radius-sm)]"
          >
            Add calendar
          </button>
        </div>
        <div className="divide-y divide-[var(--border-default)]">
          {org.calendars.map((cal) => (
            <div
              key={cal.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-[240px]">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  {cal.name}
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">
                  {cal.description}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1" aria-label="Working weekdays">
                  {WEEKDAY_NAMES.map((day, idx) => {
                    const active = cal.workingWeekdays.includes(idx);
                    return (
                      <span
                        key={day}
                        className={`w-7 h-6 flex items-center justify-center rounded-[3px] font-mono text-[10px] border ${
                          active
                            ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)] font-semibold"
                            : "bg-[var(--bg-muted)] text-[var(--text-muted)] border-[var(--border-default)]"
                        }`}
                      >
                        {day.slice(0, 2)}
                      </span>
                    );
                  })}
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[var(--text-secondary)]">
                  {cal.excludePublicHolidays ? "Excl. PH" : "Incl. PH"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      deleteCalendar(cal.id);
                      showToast("Calendar deleted", cal.name, "warning");
                    } catch (err) {
                      showToast("Cannot delete calendar", (err as Error).message, "danger");
                    }
                  }}
                  className="text-[11px] text-[var(--status-gap-fg)] hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Coverage overrides */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
              Day-specific &amp; weekday coverage overrides
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Precedence: Specific Date &gt; Weekday &gt; Base minHeadcount.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOvDrawerOpen(true)}
            className="h-8 px-3 text-[12px] font-medium bg-[var(--bg-subtle)] border border-[var(--border-strong)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
          >
            Add override
          </button>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <th className="py-2 px-3 font-medium">Brand · Process</th>
              <th className="py-2 px-3 font-medium">Type</th>
              <th className="py-2 px-3 font-medium">Target</th>
              <th className="py-2 px-3 font-medium">Min</th>
              <th className="py-2 px-3 font-medium">Note</th>
              <th className="py-2 px-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)] text-[12px]">
            {org.overrides.map((ov) => {
              const rule = ruleMap.get(ov.brandProcessRuleId);
              const brand = rule ? brandMap.get(rule.brandId) : undefined;
              const proc = rule ? procMap.get(rule.processId) : undefined;
              return (
                <tr key={ov.id}>
                  <td className="py-2 px-3 font-medium text-[var(--text-primary)]">
                    {brand?.name ?? "—"} ·{" "}
                    <span className="font-mono text-[11px]">{proc?.code}</span>
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {ov.overrideType}
                  </td>
                  <td className="py-2 px-3 font-mono">
                    {ov.overrideType === "WEEKDAY"
                      ? WEEKDAY_NAMES[ov.weekday ?? 0]
                      : ov.specificDate}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums font-semibold">
                    {ov.minHeadcount}
                  </td>
                  <td className="py-2 px-3 text-[var(--text-secondary)]">
                    {ov.note}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteOverride(ov.id)}
                      className="text-[11px] text-[var(--status-gap-fg)] hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Global engine settings */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 space-y-3">
        <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
          Global Engine Settings (Hard vs. Soft policy)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-[12px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Weekly off vs. coverage
            </label>
            <select
              value={org.settings.weeklyOffMode}
              onChange={(e) => {
                updateSettings({
                  weeklyOffMode: e.target.value as
                    | "STRICT"
                    | "OVERRIDE_WITH_WARNING",
                });
                showToast("Updated weekly-off policy", e.target.value, "success");
              }}
              className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              <option value="STRICT">STRICT (HARD gap)</option>
              <option value="OVERRIDE_WITH_WARNING">
                OVERRIDE_WITH_WARNING (SOFT warning)
              </option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Min weekly offs / 7 days
            </label>
            <input
              type="number"
              min={0}
              value={org.settings.minWeeklyOffsPer7Days}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 0) {
                  updateSettings({ minWeeklyOffsPer7Days: v });
                }
              }}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Max consecutive work days
            </label>
            <input
              type="number"
              min={1}
              value={org.settings.maxConsecutiveWorkingDays}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 1) {
                  updateSettings({ maxConsecutiveWorkingDays: v });
                }
              }}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Default max daily workload
            </label>
            <input
              type="number"
              min={1}
              value={org.settings.defaultMaxDailyWorkload}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 1) {
                  updateSettings({ defaultMaxDailyWorkload: v });
                }
              }}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
        </div>
      </section>

      {/* Add Calendar Drawer */}
      <Drawer
        open={calDrawerOpen}
        onClose={() => setCalDrawerOpen(false)}
        title="Add operating calendar"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setCalError("");
            try {
              upsertCalendar({
                id: `cal-${Date.now().toString(36)}`,
                name: calName,
                workingWeekdays: calDays,
                excludePublicHolidays: calExPh,
                description: `${calDays.length} days/week`,
              });
              setCalDrawerOpen(false);
              showToast("Calendar created", calName, "success");
            } catch (err) {
              setCalError((err as Error).message);
            }
          }}
          className="space-y-3 text-[13px]"
        >
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Calendar name
            </label>
            <input
              type="text"
              value={calName}
              onChange={(e) => setCalName(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Working weekdays
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_NAMES.map((d, idx) => {
                const checked = calDays.includes(idx);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setCalDays((prev) =>
                        checked
                          ? prev.filter((x) => x !== idx)
                          : [...prev, idx].sort()
                      )
                    }
                    className={`px-2.5 py-1 text-[11px] font-mono rounded border ${
                      checked
                        ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]"
                        : "border-[var(--border-default)] text-[var(--text-muted)]"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-[12px]">
            <input
              type="checkbox"
              checked={calExPh}
              onChange={(e) => setCalExPh(e.target.checked)}
            />
            Exclude configured public holidays
          </label>
          {calError && (
            <p className="text-xs text-[var(--status-gap-fg)]">{calError}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCalDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save calendar
            </button>
          </div>
        </form>
      </Drawer>

      {/* Add Override Drawer */}
      <Drawer
        open={ovDrawerOpen}
        onClose={() => setOvDrawerOpen(false)}
        title="Add coverage override"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              upsertOverride({
                id: `ovr-${Date.now().toString(36)}`,
                brandProcessRuleId: ovRuleId,
                overrideType: ovType,
                weekday: ovType === "WEEKDAY" ? ovWeekday : undefined,
                specificDate: ovType === "SPECIFIC_DATE" ? ovDate : undefined,
                minHeadcount: Math.max(0, Math.floor(ovMin)),
                note: ovNote.trim() || undefined,
              });
              setOvDrawerOpen(false);
              showToast("Override added", undefined, "success");
            } catch (err) {
              showToast("Invalid override", (err as Error).message, "danger");
            }
          }}
          className="space-y-3 text-[13px]"
        >
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Brand · Process rule
            </label>
            <select
              value={ovRuleId}
              onChange={(e) => setOvRuleId(e.target.value)}
              className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              {org.rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {brandMap.get(r.brandId)?.name} · {procMap.get(r.processId)?.code}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Type
              </label>
              <select
                value={ovType}
                onChange={(e) =>
                  setOvType(e.target.value as "WEEKDAY" | "SPECIFIC_DATE")
                }
                className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
              >
                <option value="WEEKDAY">WEEKDAY</option>
                <option value="SPECIFIC_DATE">SPECIFIC_DATE</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                {ovType === "WEEKDAY" ? "Weekday" : "Date"}
              </label>
              {ovType === "WEEKDAY" ? (
                <select
                  value={ovWeekday}
                  onChange={(e) => setOvWeekday(Number(e.target.value))}
                  className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                >
                  {WEEKDAY_NAMES.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="date"
                  value={ovDate}
                  onChange={(e) => setOvDate(e.target.value)}
                  className="w-full h-9 px-2 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
                />
              )}
            </div>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Min headcount (0 closes slot)
            </label>
            <input
              type="number"
              min={0}
              value={ovMin}
              onChange={(e) => setOvMin(Number(e.target.value))}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Note
            </label>
            <input
              type="text"
              value={ovNote}
              onChange={(e) => setOvNote(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOvDrawerOpen(false)}
              className="px-3 py-1.5 text-[12px] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-[12px] bg-[var(--accent)] text-white rounded-[var(--radius-sm)] font-medium"
            >
              Save override
            </button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
