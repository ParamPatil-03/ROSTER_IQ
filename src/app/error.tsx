"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--status-gap-fg)]">
          Application Error
        </div>
        <h1 className="text-[18px] font-semibold text-[var(--text-primary)]">
          Something went wrong while rendering this page.
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)]">
          {error?.message || "Unexpected runtime failure."}
        </p>
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={reset}
            className="px-3.5 h-8 rounded-[var(--radius-sm)] bg-[var(--accent)] text-white text-[12px] font-medium hover:bg-[var(--accent-hover)]"
          >
            Try again
          </button>
          <Link
            href="/overview"
            className="px-3.5 h-8 inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Go to Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
