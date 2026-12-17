"use client";

import React from "react";
import { useRosterStore } from "@/store/rosterStore";
import { TerminalLoader } from "./TerminalLoader";

export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydration = useRosterStore((s) => s.hydration);

  if (hydration === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading workspace"
        data-testid="hydration-skeleton"
        className="relative space-y-6 py-2"
      >
        <div className="flex justify-center py-4">
          <TerminalLoader />
        </div>
        <span className="sr-only">Loading workspace...</span>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] pb-4">
          <div className="space-y-2">
            <div className="h-5 w-56 rounded bg-[var(--bg-surface)] motion-safe:animate-pulse" />
            <div className="h-3.5 w-80 rounded bg-[var(--bg-surface)] motion-safe:animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-28 rounded-full bg-[var(--bg-surface)] motion-safe:animate-pulse" />
            <div className="h-8 w-24 rounded-full bg-[var(--bg-surface)] motion-safe:animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] motion-safe:animate-pulse"
            />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-64 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] motion-safe:animate-pulse" />
          <div className="h-64 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
