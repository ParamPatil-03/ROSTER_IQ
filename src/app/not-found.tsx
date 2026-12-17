import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-3">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          404 — Route Not Found
        </div>
        <h1 className="text-[18px] font-semibold text-[var(--text-primary)]">
          This workspace route does not exist.
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)]">
          Return to the Operations Overview or the monthly Roster grid.
        </p>
        <div className="flex items-center gap-2 pt-2">
          <Link
            href="/overview"
            className="px-3.5 h-8 inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--accent)] text-white text-[12px] font-medium hover:bg-[var(--accent-hover)]"
          >
            Overview
          </Link>
          <Link
            href="/roster"
            className="px-3.5 h-8 inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Roster Grid
          </Link>
        </div>
      </div>
    </div>
  );
}
