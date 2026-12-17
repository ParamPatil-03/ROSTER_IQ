"use client";

import React, { useState } from "react";
import { useAppContext } from "@/components/AppContext";
import {
  getBrandById,
  getBrandProcessRules,
  getCalendars,
  getCoverageOverrides,
  getGlobalRules,
  getProcessById,
  WEEKDAY_NAMES,
} from "@/mock/helpers";

export default function RulesPage() {
  const { showToast } = useAppContext();
  const calendars = getCalendars();
  const overrides = getCoverageOverrides();
  const brandRules = getBrandProcessRules();
  const initialGlobal = getGlobalRules();

  const [ruleModes, setRuleModes] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialGlobal.map((r) => [r.id, r.mode]))
  );

  const hardRules = initialGlobal.filter((r) => r.category === "HARD");
  const softRules = initialGlobal.filter((r) => r.category === "SOFT");

  return (
    <div className="space-y-5">
      {/* Reusable Operating Calendars */}
      <section className="space-y-2">
        <div>
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Operating Calendars (Demand Side)
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Data-driven weekday and holiday patterns shared across brand+process rules.
          </p>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] divide-y divide-[var(--border-subtle)]">
          {calendars.map((cal) => (
            <div
              key={cal.id}
              className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  {cal.name}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {cal.description}
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                {/* 7-day weekday strip */}
                <div className="flex items-center gap-1" aria-label="Working weekdays">
                  {WEEKDAY_NAMES.map((wd, idx) => {
                    const active = cal.workingWeekdays.includes(idx);
                    return (
                      <span
                        key={wd}
                        title={wd}
                        className={`w-7 h-6 inline-flex items-center justify-center text-[10px] font-mono border rounded-[3px] ${
                          active
                            ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)] font-semibold"
                            : "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)]"
                        }`}
                      >
                        {wd[0]}
                      </span>
                    );
                  })}
                </div>

                <span
                  className={`px-2 py-0.5 text-[11px] font-mono border rounded-[var(--radius-sm)] ${
                    cal.excludePublicHolidays
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-default)]"
                      : "bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border-[var(--status-soft-border)]"
                  }`}
                >
                  {cal.excludePublicHolidays ? "Excl. PH" : "Incl. PH"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Coverage Overrides */}
      <section className="space-y-2">
        <div>
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Day-Specific & Weekday Coverage Overrides
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Override base minimum headcount on peak weekdays or sale dates.
          </p>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="h-8 bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                <th className="px-3">Brand · Process</th>
                <th className="px-3">Scope</th>
                <th className="px-3 text-right">Override Headcount</th>
                <th className="px-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {overrides.map((ovr) => {
                const rule = brandRules.find(
                  (r) => r.id === ovr.brandProcessRuleId
                );
                const brand = rule ? getBrandById(rule.brandId) : undefined;
                const proc = rule ? getProcessById(rule.processId) : undefined;
                return (
                  <tr key={ovr.id} className="h-9 text-[12px]">
                    <td className="px-3 font-medium text-[var(--text-primary)]">
                      {brand?.name}{" "}
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        {proc?.code}
                      </span>
                    </td>
                    <td className="px-3 font-mono">
                      {ovr.overrideType === "WEEKDAY"
                        ? `Every ${WEEKDAY_NAMES[ovr.weekday ?? 0]}`
                        : ovr.specificDate}
                    </td>
                    <td className="px-3 text-right font-mono tabular-nums font-semibold">
                      {ovr.minHeadcount}
                    </td>
                    <td className="px-3 text-[var(--text-secondary)]">
                      {ovr.note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Global Scheduling Rules: Hard vs Soft */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
          <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--status-gap-bg)]/45 flex items-center justify-between">
            <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--status-gap-fg)]">
              Hard Constraints (Mandatory)
            </h2>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {hardRules.map((rule) => (
              <div key={rule.id} className="p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">
                    {rule.label}
                  </div>
                  {rule.options ? (
                    <select
                      value={ruleModes[rule.id]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRuleModes((prev) => ({ ...prev, [rule.id]: val }));
                        showToast(
                          `Policy updated: ${val}`,
                          "Applies on next roster generation/validation.",
                          "neutral"
                        );
                      }}
                      className="h-7 px-2 text-[11px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)] shrink-0"
                    >
                      <option value="STRICT">Strict (Flag HARD gap)</option>
                      <option value="OVERRIDE_WITH_WARNING">
                        Override with warning
                      </option>
                    </select>
                  ) : (
                    <span className="px-2 py-0.5 text-[11px] font-mono border border-[var(--status-gap-border)] bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] rounded-[var(--radius-sm)] shrink-0">
                      STRICT
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  {rule.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] overflow-hidden">
          <div className="px-3 py-2 border-b border-[var(--border-default)] bg-[var(--status-soft-bg)]/55">
            <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--status-soft-fg)]">
              Soft Preferences (Optimised)
            </h2>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {softRules.map((rule) => {
              const enabled = ruleModes[rule.id] === "ENABLED";
              return (
                <div key={rule.id} className="p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {rule.label}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = enabled ? "DISABLED" : "ENABLED";
                        setRuleModes((prev) => ({ ...prev, [rule.id]: next }));
                        showToast(`Rule ${next.toLowerCase()} (mock)`, rule.label, "neutral");
                      }}
                      className={`px-2 py-0.5 text-[11px] font-mono border rounded-[var(--radius-sm)] shrink-0 ${
                        enabled
                          ? "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-default)]"
                      }`}
                    >
                      {enabled ? "ENABLED" : "DISABLED"}
                    </button>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {rule.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
