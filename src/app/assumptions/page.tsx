"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import type { AssumptionCategory, AssumptionItem } from "@/engine/types";
import { useRosterStore } from "@/store/rosterStore";

const CATEGORY_ORDER: AssumptionCategory[] = [
  "Scheduling rules",
  "Coverage and demand",
  "Leaves and holidays",
  "Allocation and backups",
  "Data and system",
];

function inferCategory(item: AssumptionItem): AssumptionCategory {
  if (item.category) return item.category;
  const text = `${item.title} ${item.decision}`.toLowerCase();
  if (text.includes("holiday") || text.includes("leave")) return "Leaves and holidays";
  if (text.includes("backup") || text.includes("primary") || text.includes("workload")) {
    return "Allocation and backups";
  }
  if (text.includes("demand") || text.includes("calendar")) return "Coverage and demand";
  if (text.includes("role") || text.includes("login")) return "Data and system";
  return "Scheduling rules";
}

function inferHref(item: AssumptionItem): string {
  if (item.configHref) return item.configHref;
  const cfg = item.configurableIn.toLowerCase();
  if (cfg.includes("leave") || cfg.includes("holiday")) return "/leaves";
  if (cfg.includes("brand")) return "/brands";
  if (cfg.includes("team")) return "/team";
  if (cfg.includes("rule") || cfg.includes("settings")) return "/rules";
  return "/overview";
}

export default function AssumptionsPage() {
  const assumptions = useRosterStore((s) => s.org.assumptions);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assumptions.filter((item) => {
      const cat = inferCategory(item);
      if (categoryFilter !== "ALL" && cat !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.decision.toLowerCase().includes(q) ||
        item.rationale.toLowerCase().includes(q) ||
        item.configurableIn.toLowerCase().includes(q)
      );
    });
  }, [assumptions, query, categoryFilter]);

  const grouped = useMemo(() => {
    const map = new Map<AssumptionCategory, AssumptionItem[]>();
    for (const cat of CATEGORY_ORDER) {
      map.set(cat, []);
    }
    for (const item of filtered) {
      const cat = inferCategory(item);
      map.get(cat)?.push(item);
    }
    return Array.from(map.entries()).filter(([, items]) => items.length > 0);
  }, [filtered]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <PageContainer size="document" className="space-y-6 pb-8">
      {/* Header */}
      <header className="space-y-2 border-b border-[var(--border-default)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
            System &amp; Scheduling Assumptions
          </h1>
          <span className="px-2.5 py-0.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {assumptions.length} assumptions
          </span>
        </div>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed max-w-[68ch]">
          Explicit operational policies modeled in the engine and documented so every constraint can be inspected or adjusted without code changes.
        </p>
      </header>

      {/* Search + Category filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assumptions, decisions, or configuration locations..."
            aria-label="Search assumptions"
            className="w-full h-9 pl-9 pr-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            aria-pressed={categoryFilter === "ALL"}
            className={`px-2.5 h-7 rounded-full text-[11px] font-mono transition-colors ${
              categoryFilter === "ALL"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            All ({assumptions.length})
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const count = assumptions.filter((a) => inferCategory(a) === cat).length;
            if (count === 0) return null;
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={active}
                className={`px-2.5 h-7 rounded-full text-[11px] font-mono transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped list */}
      {grouped.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
          <p className="text-[13px] font-medium text-[var(--text-primary)]">
            No assumptions match &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategoryFilter("ALL");
            }}
            className="text-[12px] text-[var(--accent)] hover:underline"
          >
            Clear search and filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([category, items]) => (
            <section key={category} className="space-y-3" aria-label={category}>
              <h2 className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {category}
              </h2>

              <div className="divide-y divide-[var(--border-default)] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)]">
                {items.map((item) => {
                  const status = item.status ?? "Configurable";
                  const href = inferHref(item);
                  const isLong = item.rationale.length > 135;
                  const isExpanded = Boolean(expandedIds[item.id]);

                  return (
                    <article key={item.id} className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-[14px] font-semibold text-[var(--text-primary)] leading-snug">
                          {item.title}
                        </h3>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded text-[11px] font-mono ${
                            status === "Fixed"
                              ? "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-default)]"
                              : status === "Planned"
                                ? "bg-[var(--status-min-bg)] text-[var(--status-min-fg)]"
                                : "bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]"
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <p className="text-[13px] font-medium text-[var(--text-primary)] leading-relaxed">
                        {item.decision}
                      </p>

                      <div className="space-y-1">
                        <p
                          className={`text-[13px] text-[var(--text-secondary)] leading-relaxed ${
                            isLong && !isExpanded ? "line-clamp-2" : ""
                          }`}
                        >
                          {item.rationale}
                        </p>
                        {isLong && (
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpanded(item.id)}
                            className="text-[12px] font-mono text-[var(--accent)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded"
                          >
                            {isExpanded ? "Show less" : "Show more"}
                          </button>
                        )}
                      </div>

                      <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                        <span>Where:</span>
                        <Link
                          href={href}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                        >
                          {item.configurableIn}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
