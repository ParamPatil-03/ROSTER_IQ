import React from "react";
import type {
  ConflictSeverity,
  ConflictStatus,
  CoverageStatus,
  RosterCellCode,
  RosterRunStatus,
} from "@/mock/types";

export function StatusPill({
  status,
  label,
}: {
  status: RosterRunStatus | "APPROVED" | "PENDING" | "REJECTED" | "ACTIVE" | "INACTIVE";
  label?: string;
}) {
  const styles: Record<string, string> = {
    PUBLISHED:
      "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
    APPROVED:
      "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
    ACTIVE:
      "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
    DRAFT:
      "bg-[var(--status-min-bg)] text-[var(--status-min-fg)] border-[var(--status-min-border)]",
    NONE:
      "bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-[var(--status-off-border)]",
    PENDING:
      "bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border-[var(--status-soft-border)]",
    REJECTED:
      "bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)]",
    INACTIVE:
      "bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-[var(--status-off-border)]",
  };

  const labels: Record<string, string> = {
    PUBLISHED: "Published",
    DRAFT: "Draft",
    NONE: "No roster",
    APPROVED: "Approved",
    PENDING: "Pending",
    REJECTED: "Rejected",
    ACTIVE: "Active",
    INACTIVE: "Inactive",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide border rounded-[var(--radius-sm)] font-mono ${styles[status] ?? styles.DRAFT}`}
    >
      <span
        className="w-1.5 h-1.5 rounded-full bg-current opacity-80"
        aria-hidden="true"
      />
      {label ?? labels[status] ?? status}
    </span>
  );
}

export function SeverityChip({ severity }: { severity: ConflictSeverity }) {
  if (severity === "HARD") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide rounded-[var(--radius-sm)] border bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)] font-mono">
        HARD
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide rounded-[var(--radius-sm)] border bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border-[var(--status-soft-border)] font-mono">
      SOFT
    </span>
  );
}

export function ConflictStatusChip({ status }: { status: ConflictStatus }) {
  const map: Record<ConflictStatus, string> = {
    UNRESOLVED:
      "bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)]",
    ACKNOWLEDGED:
      "bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)] border-[var(--status-soft-border)]",
    RESOLVED:
      "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
  };
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded-[var(--radius-sm)] border font-mono ${map[status]}`}
    >
      {status}
    </span>
  );
}

export function CodeBadge({
  code,
  hasConflict = false,
  conflictSeverity,
  compact = false,
}: {
  code: RosterCellCode;
  hasConflict?: boolean;
  conflictSeverity?: ConflictSeverity;
  compact?: boolean;
}) {
  const styleMap: Record<RosterCellCode, string> = {
    W: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
    WO: "bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-[var(--status-off-border)]",
    PH: "pattern-holiday text-[var(--status-holiday-fg)] border-[var(--status-holiday-border)]",
    L: "pattern-leave text-[var(--status-off-fg)] border-[var(--status-off-border)]",
    CO: "bg-[var(--status-off-bg)] text-[var(--status-off-fg)] border-dashed border-[var(--border-strong)]",
  };

  const titleMap: Record<RosterCellCode, string> = {
    W: "Working",
    WO: "Weekly Off",
    PH: "Public Holiday",
    L: "Planned Leave",
    CO: "Compensatory Off",
  };

  const conflictBorder = hasConflict
    ? conflictSeverity === "HARD"
      ? "ring-1 ring-[var(--status-gap-dot)] border-[var(--status-gap-border)]"
      : "ring-1 ring-[var(--status-soft-dot)] border-[var(--status-soft-border)]"
    : "";

  return (
    <span
      title={titleMap[code] + (hasConflict ? " — Conflict flagged" : "")}
      className={`relative inline-flex items-center justify-center font-mono font-medium rounded-[var(--radius-sm)] border tabular-nums select-none ${
        compact ? "w-8 h-6 text-[11px]" : "px-2 py-0.5 text-[11px]"
      } ${styleMap[code]} ${conflictBorder}`}
    >
      {code}
      {hasConflict && (
        <span
          aria-label="Conflict"
          className={`ml-0.5 font-bold ${
            conflictSeverity === "HARD"
              ? "text-[var(--status-gap-fg)]"
              : "text-[var(--status-soft-fg)]"
          }`}
        >
          !
        </span>
      )}
    </span>
  );
}

export function CoverageCell({
  assigned,
  required,
  status,
}: {
  assigned: number;
  required: number;
  status: CoverageStatus;
}) {
  if (status === "OFF" || required === 0) {
    return (
      <span
        title="Brand/process not operating"
        className="inline-flex items-center justify-center w-9 h-6 text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-sm)]"
      >
        —
      </span>
    );
  }

  const map: Record<Exclude<CoverageStatus, "OFF">, string> = {
    OK: "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)] border-[var(--status-ok-border)]",
    MIN: "bg-[var(--status-min-bg)] text-[var(--status-min-fg)] border-[var(--status-min-border)]",
    GAP: "bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border-[var(--status-gap-border)] font-semibold",
  };

  const labelSuffix =
    status === "GAP" ? "Gap" : status === "MIN" ? "At minimum" : "Covered";

  return (
    <span
      title={`${assigned}/${required} (${labelSuffix})`}
      className={`inline-flex items-center justify-center w-9 h-6 text-[11px] font-mono tabular-nums border rounded-[var(--radius-sm)] ${map[status]}`}
    >
      {assigned}/{required}
    </span>
  );
}
