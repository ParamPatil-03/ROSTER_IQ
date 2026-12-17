"use client";

import React from "react";
import { PageContainer } from "@/components/PageContainer";
import { useAppContext } from "@/components/AppContext";
import { useRosterStore } from "@/store/rosterStore";

export default function SettingsPage() {
  const { requestConfirm, showToast } = useAppContext();
  const orgSettings = useRosterStore((s) => s.org.orgSettings);
  const engineSettings = useRosterStore((s) => s.org.settings);
  const updateOrgSettings = useRosterStore((s) => s.updateOrgSettings);
  const updateSettings = useRosterStore((s) => s.updateSettings);
  const resetDemoData = useRosterStore((s) => s.resetDemoData);

  return (
    <PageContainer size="document" className="space-y-4">
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 space-y-3">
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
          Organization &amp; Roster Defaults
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Organization name
            </label>
            <input
              type="text"
              value={orgSettings.organizationName}
              onChange={(e) =>
                updateOrgSettings({ organizationName: e.target.value })
              }
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Default max daily workload
            </label>
            <input
              type="number"
              min={1}
              value={engineSettings.defaultMaxDailyWorkload}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 1) {
                  updateSettings({ defaultMaxDailyWorkload: v });
                  updateOrgSettings({ defaultMaxDailyWorkload: v });
                }
              }}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] font-mono text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium mb-1">
              Unfair off distribution threshold (days)
            </label>
            <input
              type="number"
              min={1}
              value={engineSettings.unfairOffThreshold ?? 2}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 1) {
                  updateSettings({ unfairOffThreshold: v });
                }
              }}
              className="w-full h-9 px-2.5 bg-[var(--bg-subtle)] border border-[var(--border-default)] rounded-[var(--radius-sm)] font-mono text-[var(--text-primary)]"
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={orgSettings.publishRequiresZeroHardConflicts}
                onChange={(e) =>
                  updateOrgSettings({
                    publishRequiresZeroHardConflicts: e.target.checked,
                  })
                }
              />
              Require sign-off note when publishing with HARD conflicts
            </label>
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Reset demo dataset
          </h3>
          <p className="text-[12px] text-[var(--text-muted)]">
            Restores the initial January 2027 seed, clears undo history, and regenerates the baseline roster.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            requestConfirm({
              title: "Reset demo data?",
              message: "All local edits, leaves, and undo history will be reset to the January 2027 seed.",
              confirmLabel: "Reset",
              destructive: true,
              onConfirm: () => {
                resetDemoData();
                showToast("Demo data reset", "January 2027 baseline restored.", "neutral");
              },
            })
          }
          className="px-3 py-1.5 text-[12px] border border-[var(--status-gap-border)] text-[var(--status-gap-fg)] rounded-[var(--radius-sm)] shrink-0"
        >
          Reset demo data
        </button>
      </section>
    </PageContainer>
  );
}
