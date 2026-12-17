"use client";

import React from "react";
import { Search } from "lucide-react";

export interface FilterSelectConfig {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  selects = [],
  toggle,
  rightSlot,
}: {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  selects?: FilterSelectConfig[];
  toggle?: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        {onSearchChange !== undefined && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-7 pl-7 pr-2.5 text-[12px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] w-48 focus:bg-[var(--bg-surface)]"
            />
          </div>
        )}

        {selects.map((sel) => (
          <label key={sel.id} className="inline-flex items-center gap-1.5 text-[12px]">
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
              {sel.label}
            </span>
            <select
              value={sel.value}
              onChange={(e) => sel.onChange(e.target.value)}
              className="h-7 px-2 text-[12px] bg-[var(--bg-app)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[var(--text-primary)]"
            >
              {sel.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        ))}

        {toggle && (
          <label className="inline-flex items-center gap-1.5 px-2 h-7 border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-app)] text-[12px] cursor-pointer select-none hover:bg-[var(--bg-subtle)]">
            <input
              type="checkbox"
              checked={toggle.checked}
              onChange={(e) => toggle.onChange(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span className="text-[var(--text-primary)]">{toggle.label}</span>
          </label>
        )}
      </div>

      {rightSlot && <div className="flex items-center">{rightSlot}</div>}
    </div>
  );
}
