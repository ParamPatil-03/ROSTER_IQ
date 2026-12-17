"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthLabel, shiftMonth } from "@/mock/helpers";
import { useAppContext } from "./AppContext";

export function MonthSwitcher() {
  const { month, setMonth } = useAppContext();

  return (
    <div
      className="inline-flex items-center border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-surface)] h-7"
      role="group"
      aria-label="Month selector"
    >
      <button
        type="button"
        onClick={() => setMonth(shiftMonth(month, -1))}
        className="px-1.5 h-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] border-r border-[var(--border-default)] transition-colors"
        aria-label="Previous month"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span className="px-2.5 text-[12px] font-mono font-medium tabular-nums text-[var(--text-primary)] min-w-[108px] text-center">
        {formatMonthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => setMonth(shiftMonth(month, 1))}
        className="px-1.5 h-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] border-l border-[var(--border-default)] transition-colors"
        aria-label="Next month"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
