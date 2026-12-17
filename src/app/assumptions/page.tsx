import React from "react";
import { getAssumptions } from "@/mock/helpers";

export default function AssumptionsPage() {
  const assumptions = getAssumptions();

  return (
    <div className="max-w-4xl space-y-4">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4">
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
          Documented Scheduling & Modeling Assumptions
        </h2>
        <p className="text-[13px] text-[var(--text-secondary)] mt-1">
          The operational brief intentionally leaves select business policies open. Every assumption below is explicitly modeled as configurable data rather than hardcoded rules.
        </p>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] divide-y divide-[var(--border-default)]">
        {assumptions.map((item) => (
          <article key={item.id} className="p-4 space-y-1.5">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {item.title}
            </h3>
            <p className="text-[13px] text-[var(--text-primary)]">
              <span className="font-medium">Decision: </span>
              {item.decision}
            </p>
            <p className="text-[12px] text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">Rationale: </span>
              {item.rationale}
            </p>
            <div className="text-[11px] font-mono text-[var(--text-muted)] pt-0.5">
              Configurable in: {item.configurableIn}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
