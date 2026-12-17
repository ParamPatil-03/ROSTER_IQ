"use client";

import React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

export function PodGroupRow({
  podName,
  leadName,
  memberCount,
  colSpan,
  collapsed,
  onToggle,
}: {
  podName: string;
  leadName: string;
  memberCount: number;
  colSpan: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <tr className="bg-[var(--bg-subtle)] border-y border-[var(--border-default)] h-7">
      <td
        colSpan={colSpan}
        className="px-2.5 py-0 text-[12px] font-semibold text-[var(--text-primary)]"
      >
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-2 w-full text-left py-1 hover:text-[var(--accent)]"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          )}
          <span>{podName}</span>
          <span className="text-[11px] font-normal text-[var(--text-secondary)]">
            Lead: {leadName}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            ({memberCount})
          </span>
        </button>
      </td>
    </tr>
  );
}
