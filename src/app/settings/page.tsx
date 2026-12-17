"use client";

import React, { useState } from "react";
import { useAppContext } from "@/components/AppContext";
import { getOrgSettings, WEEKDAY_FULL } from "@/mock/helpers";

export default function SettingsPage() {
  const { showToast } = useAppContext();
  const initial = getOrgSettings();

  const [orgName, setOrgName] = useState(initial.organizationName);
  const [maxWorkload, setMaxWorkload] = useState(initial.defaultMaxDailyWorkload);
  const [maxWorkDays, setMaxWorkDays] = useState(initial.defaultMaxWorkingDaysPerWeek);
  const [defaultOff, setDefaultOff] = useState(initial.defaultWeeklyOffDay);
  const [publishGate, setPublishGate] = useState(initial.publishRequiresZeroHardConflicts);

  return (
    <div className="max-w-2xl space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          showToast(
            "Settings saved (mock)",
            "Organization defaults updated in local view.",
            "success"
          );
        }}
        className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] divide-y divide-[var(--border-default)]"
      >
        <div className="px-4 py-3">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            Organization & Roster Defaults
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
            Baseline parameters applied when creating new employees or roster runs.
          </p>
        </div>

        <div className="p-4 space-y-3">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[var(--text-primary)]">
              Organization name
            </span>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full h-8 px-2.5 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                Default max daily workload
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={maxWorkload}
                onChange={(e) => setMaxWorkload(Number(e.target.value))}
                className="w-full h-8 px-2.5 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                Max working days / week
              </span>
              <input
                type="number"
                min={1}
                max={7}
                value={maxWorkDays}
                onChange={(e) => setMaxWorkDays(Number(e.target.value))}
                className="w-full h-8 px-2.5 text-[13px] font-mono bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                Default weekly off day
              </span>
              <select
                value={defaultOff}
                onChange={(e) => setDefaultOff(Number(e.target.value))}
                className="w-full h-8 px-2 text-[13px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)]"
              >
                {WEEKDAY_FULL.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-start gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={publishGate}
              onChange={(e) => setPublishGate(e.target.checked)}
              className="mt-1 accent-[var(--accent)]"
            />
            <div>
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                Block publishing when unresolved HARD conflicts exist
              </div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Ensures rosters never silently ship with coverage gaps or leave violations.
              </div>
            </div>
          </label>
        </div>

        <div className="px-4 py-3 bg-[var(--bg-subtle)] flex justify-end">
          <button
            type="submit"
            className="px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Save defaults
          </button>
        </div>
      </form>
    </div>
  );
}
