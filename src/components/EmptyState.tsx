import React from "react";

export function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-4 py-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[14px] text-[var(--text-secondary)]">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-3 h-8 text-[12px] font-medium rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)]">
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono border rounded-[var(--radius-sm)] bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]">
          W
        </span>
        Working
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono border rounded-[var(--radius-sm)] bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-[var(--status-off-border)]">
          WO
        </span>
        Weekly off
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono border rounded-[var(--radius-sm)] pattern-holiday text-[var(--status-holiday-fg)] border-[var(--status-holiday-border)]">
          PH
        </span>
        Holiday
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono border rounded-[var(--radius-sm)] pattern-leave text-[var(--status-off-fg)] border-[var(--status-off-border)]">
          L
        </span>
        Leave
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono border border-dashed rounded-[var(--radius-sm)] bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-[var(--border-strong)]">
          CO
        </span>
        Comp-off
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="px-1.5 py-0.5 font-mono font-semibold border rounded-[var(--radius-sm)] bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)]">
          !
        </span>
        Conflict
      </span>
    </div>
  );
}
