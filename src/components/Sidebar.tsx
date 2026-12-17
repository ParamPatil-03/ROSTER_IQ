"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarCog,
  CalendarRange,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  PlaneTakeoff,
  Settings,
  Users,
} from "lucide-react";
import { useAppContext } from "./AppContext";
import { getConflictsForMonth } from "@/mock/helpers";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function Sidebar() {
  const pathname = usePathname();
  const { month, sidebarCollapsed, setSidebarCollapsed } = useAppContext();

  const hardConflictCount = getConflictsForMonth(month).filter(
    (c) => c.severity === "HARD" && c.status === "UNRESOLVED"
  ).length;

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: "Plan",
      items: [
        { href: "/overview", label: "Overview", icon: Activity },
        { href: "/roster", label: "Roster", icon: CalendarRange },
        {
          href: "/conflicts",
          label: "Conflicts",
          icon: AlertTriangle,
          badge: hardConflictCount,
        },
      ],
    },
    {
      title: "Data",
      items: [
        { href: "/team", label: "Team", icon: Users },
        { href: "/brands", label: "Brands & Processes", icon: Building2 },
        { href: "/rules", label: "Calendars & Rules", icon: CalendarCog },
        { href: "/leaves", label: "Leaves & Holidays", icon: PlaneTakeoff },
      ],
    },
    {
      title: "System",
      items: [
        { href: "/assumptions", label: "Assumptions", icon: FileText },
        { href: "/settings", label: "Settings", icon: Settings },
        { href: "/", label: "Back to Landing", icon: ArrowLeft },
      ],
    },
  ];

  return (
    <aside
      className={`shrink-0 bg-[var(--bg-surface)] border-r border-[var(--border-default)] flex flex-col justify-between transition-[width] duration-150 ${
        sidebarCollapsed ? "w-[56px]" : "w-[220px]"
      }`}
    >
      <div>
        <div className="h-12 px-3 border-b border-[var(--border-default)] flex items-center justify-between gap-2">
          {!sidebarCollapsed && (
            <Link href="/" className="min-w-0 hover:opacity-80 transition-opacity">
              <div className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight font-mono">
                ROSTER-IQ
              </div>
              <div className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
                Datastraw Ops
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="py-3 px-2 space-y-4" aria-label="Primary">
          {groups.map((group) => (
            <div key={group.title}>
              {!sidebarCollapsed && (
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {group.title}
                </div>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`relative flex items-center justify-between gap-2 px-2 h-8 rounded-[var(--radius-sm)] text-[13px] transition-colors ${
                          active
                            ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-medium"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[var(--accent)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          {!sidebarCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {!sidebarCollapsed &&
                          item.badge !== undefined &&
                          item.badge > 0 && (
                            <span className="px-1.5 py-0 text-[11px] font-mono tabular-nums font-semibold rounded-[var(--radius-sm)] bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)] border border-[var(--status-gap-border)]">
                              {item.badge}
                            </span>
                          )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {!sidebarCollapsed && (
        <div className="px-3 py-2.5 border-t border-[var(--border-default)] text-[11px] text-[var(--text-muted)] font-mono">
          Scaffold v0.1 · Mock data
        </div>
      )}
    </aside>
  );
}
