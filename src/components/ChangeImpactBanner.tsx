"use client";

import React from "react";
import { RotateCcw, X } from "lucide-react";
import { useRosterStore } from "@/store/rosterStore";

export function ChangeImpactBanner() {
  const lastImpact = useRosterStore((s) => s.lastImpact);
  const canUndo = useRosterStore((s) => s.history.past.length > 0);
  const undo = useRosterStore((s) => s.undo);
  const clearLastImpact = useRosterStore((s) => s.clearLastImpact);

  if (!lastImpact) return null;
  const { actionLabel, diff } = lastImpact;
  if (diff.raised.length === 0 && diff.resolved.length === 0) return null;

  return (
    <div
      role="status"
      className="mb-4 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono uppercase tracking-wider text-[10px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            Change impact
          </span>
          <span className="font-medium text-[var(--text-primary)]">
            {actionLabel}
          </span>
          <span className="font-mono text-[11px] text-[var(--status-gap-fg)]">
            +{diff.raised.length} raised
          </span>
          <span className="font-mono text-[11px] text-[var(--status-ok-fg)]">
            -{diff.resolved.length} resolved
          </span>
        </div>
        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={() => undo()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] font-mono text-[11px]"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={clearLastImpact}
            aria-label="Dismiss change impact"
            className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(diff.raised.length > 0 || diff.resolved.length > 0) && (
        <ul className="mt-2 space-y-1 border-t border-[var(--border-default)] pt-2">
          {diff.raised.slice(0, 4).map((c) => (
            <li key={c.id} className="text-[var(--status-gap-fg)]">
              <span className="font-mono text-[10px] mr-1.5">
                [+ {c.severity} {c.ruleCode}]
              </span>
              {c.explanation}
            </li>
          ))}
          {diff.resolved.slice(0, 4).map((c) => (
            <li key={c.id} className="text-[var(--status-ok-fg)]">
              <span className="font-mono text-[10px] mr-1.5">
                [- RESOLVED {c.ruleCode}]
              </span>
              {c.explanation}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
