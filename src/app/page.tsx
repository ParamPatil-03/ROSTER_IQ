"use client";

import React, { memo, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  AlertTriangle,
  ArrowDownRight,
  CalendarRange,
  Layers,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import "@/styles/kage-landing.css";
import { RosterIqMark } from "@/components/RosterIqMark";
import { useRosterStore } from "@/store/rosterStore";

declare global {
  interface Window {
    THREE?: unknown;
    __kageInit?: (opts?: { skipIntro?: boolean }) => void;
    __kageCleanup?: () => void;
    __rosterScrollTo?: (selector: string) => void;
  }
}

// Tracks whether the intro preloader already played in this browser session load.
// Resets on full page load / reload; stays true across client-side route navigation.
let hasPlayedLandingIntro = false;

const PIPELINE_STAGES: {
  num: string;
  title: string;
  tag: string;
  desc: string;
  href: string;
  wide?: boolean;
}[] = [
  {
    num: "01",
    title: "Calendar Expansion",
    tag: "DEMAND",
    desc: "Expand 365-day, PH-excluded, and weekday or date-specific headcount overrides into daily coverage slots.",
    href: "/rules",
    wide: true,
  },
  {
    num: "02",
    title: "Unavailability Lock",
    tag: "SUPPLY",
    desc: "Lock approved Planned Leaves and Comp-Offs before assigning any brand or process shift.",
    href: "/leaves",
    wide: true,
  },
  {
    num: "03",
    title: "Scarcity Assignment",
    tag: "SOLVER",
    desc: "Allocate single-owner brands first, then multi-brand and shared teams within daily load caps.",
    href: "/roster",
  },
  {
    num: "04",
    title: "Conflict & Ripple Audit",
    tag: "HARD",
    desc: "Detect zero-coverage days, under-minimum staffing, double-booking, and multi-brand cascades.",
    href: "/conflicts",
  },
  {
    num: "05",
    title: "Ranked Local Repair",
    tag: "REPAIR",
    desc: "Rank free same-pod specialists with matching skills whenever post-generation leaves hit coverage.",
    href: "/assumptions",
  },
];

const PEEK_MATRIX = [
  ["W", "W", "W", "W", "W", "W", "WO", "W", "W", "W", "W", "W", "W", "WO"],
  ["W", "W", "W", "W", "W", "W", "GAP", "W", "W", "GAP", "L", "W", "W", "WO"],
  ["W", "W", "W", "W", "W", "W", "WO", "W", "W", "W", "W", "W", "W", "WO"],
  ["W", "W", "W", "W", "W", "W", "WO", "GAP", "W", "W", "W", "W", "W", "WO"],
  ["W", "W", "WO", "W", "W", "W", "W", "GAP", "W", "WO", "W", "W", "W", "WO"],
  ["W", "W", "W", "W", "W", "W", "WO", "W", "W", "W", "L", "W", "W", "WO"],
];

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (
      (src.includes("three.min.js") && window.THREE) ||
      (src.includes("kage-world.js") && window.__kageInit)
    ) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => {
      s.dataset.loaded = "true";
      resolve();
    };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(s);
  });
}

const LandingHeroAndStory = memo(function LandingHeroAndStory({
  hardConflictCount,
  onNavigate,
}: {
  hardConflictCount: number;
  onNavigate: (selector: string) => void;
}) {
  return (
    <>
      {/* ============================================================ hero */}
      <section className="hero" id="hero" data-cam="0">
        <div className="hero-top">
          <div className="eyebrow" data-rv="fade">
            <span className="dot" /> System 00 — Demand Meets Supply
          </div>
          <h1 className="display h-hero">
            <span className="mask-line">
              <span>Where rules</span>
            </span>
            <span className="mask-line">
              <span>
                resolve <span className="serif-em">every</span>
              </span>
            </span>
            <span className="mask-line">
              <span>shift gap.</span>
            </span>
          </h1>
          <p className="hero-sub body" data-rv="up">
            Deterministic monthly rostering for 32 specialists across 25 D2C brands.
            Zero silent conflicts, clear coverage proof.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/roster"
              className="inline-flex items-center gap-2 rounded-full bg-[#e0231c] px-5 py-2.5 text-xs font-mono font-medium uppercase tracking-wider text-white hover:bg-[#c81d17] transition-colors"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Open workspace</span>
            </Link>
          </div>
        </div>

        <div className="hero-spacer" />

        <div className="hero-foot">
          <div className="hero-cue" data-rv="fade">
            <span>Scroll to inspect</span>
            <span className="track">
              <i />
            </span>
          </div>
          <div className="chapters" id="chips">
            <button
              type="button"
              onClick={() => onNavigate("#gate")}
              className="chip text-left"
              data-chip="0"
              data-rv="up"
              data-cursor
            >
              <span className="num">01</span>
              <span className="tx">
                <b>Demand</b>
                <p>Brand operating calendars</p>
              </span>
            </button>
            <Link
              href="/roster"
              className="chip text-left"
              data-chip="1"
              data-rv="up"
              data-cursor
            >
              <span className="num">02</span>
              <span className="tx">
                <b>Supply</b>
                <p>Specialist schedules</p>
              </span>
            </Link>
            <Link
              href="/conflicts"
              className="chip text-left"
              data-chip="2"
              data-rv="up"
              data-cursor
            >
              <span className="num">03</span>
              <span className="tx">
                <b>Conflicts</b>
                <p>Hard vs soft audit</p>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => onNavigate("#lessons")}
              className="chip text-left"
              data-chip="3"
              data-rv="up"
              data-cursor
            >
              <span className="num">04</span>
              <span className="tx">
                <b>Repair</b>
                <p>Same-pod backups</p>
              </span>
            </button>
          </div>
        </div>

        {/* Interactive ROSTER-IQ 32x30 matrix preview card */}
        <Link
          className="peek group"
          href="/roster"
          data-rv="fade"
          data-cursor
          aria-label="Open June 2026 Roster Matrix"
        >
          <span className="peek-fr !bg-[#0a0e12]/92 !bg-none rounded-[10px] p-3 flex flex-col justify-between border border-[#dfe7e0]/20 shadow-[0_28px_60px_-24px_rgba(0,0,0,0.9)]">
            <span className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#aab4ad]">
                JUNE 2026 MATRIX
              </span>
              <ArrowDownRight className="w-3.5 h-3.5 text-[#ff5a3c]" />
            </span>
            <span
              className="grid gap-[3px] p-1.5 rounded-[5px] bg-[#05070a] border border-[#dfe7e0]/10"
              style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}
            >
              {PEEK_MATRIX.flatMap((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <span
                    key={`${rIdx}-${cIdx}`}
                    className={`h-2 rounded-[1px] ${
                      cell === "GAP"
                        ? "bg-[#e0231c]"
                        : cell === "L"
                          ? "bg-[#f59e0b]/80"
                          : cell === "WO"
                            ? "bg-[#dfe7e0]/15"
                            : "bg-[#34d399]/55"
                    }`}
                  />
                ))
              )}
            </span>
          </span>
          <span className="peek-cap">
            <b className="jp">32×30</b>
            <i>June 2026 — Open Roster</i>
          </span>
        </Link>

        <div className="word-fb" aria-hidden="true">
          ROSTER-IQ
        </div>

        <div className="hero-side" data-rv="up">
          <span className="v jp">OPS · 2026</span>
        </div>
      </section>

      {/* ============================================================ chapter I: Core Model */}
      <section className="sec" id="gate" data-cam="1">
        <div className="sec-head" data-rv="fade">
          <span className="k">
            <b>01</b> — Demand vs. Supply
          </span>
          <span className="rule" />
          <span className="k jp">CORE MODEL</span>
        </div>
        <div className="gate-grid">
          <h2 className="display h-sec" data-rv="up">
            Client SLAs stay separate from <span className="serif-em">team</span> schedules.
          </h2>
          <div className="gate-copy">
            <p className="lead" data-rv="up">
              Brand operating calendars define when coverage is needed (demand), while
              specialist working schedules define when each person works (supply).
            </p>
            <p className="body" data-rv="up">
              Whether a brand runs 365 days with one dedicated owner or splits CS, ACC, and
              NDR across three specialists, every constraint lives as configurable
              data—never hardcoded.
            </p>
            <Link
              className="arrowlink"
              href="/roster"
              data-rv="fade"
              data-cursor
            >
              <span>Open June 2026 Roster</span>
              <span className="ar">
                <svg viewBox="0 0 14 14" fill="none">
                  <path d="M3 11 11 3M5 3h6v6" stroke="#dfe7e0" strokeWidth="1.3" />
                </svg>
              </span>
            </Link>
          </div>
        </div>
        <div className="gate-stats" data-rv="up">
          <div>
            <div className="mb-2">
              <Users className="w-4 h-4 text-[#78837c]" />
            </div>
            <b>32</b>
            <span>Specialists</span>
          </div>
          <div>
            <div className="mb-2">
              <Layers className="w-4 h-4 text-[#78837c]" />
            </div>
            <b>25</b>
            <span>D2C Brands</span>
          </div>
          <div>
            <div className="mb-2">
              <SlidersHorizontal className="w-4 h-4 text-[#78837c]" />
            </div>
            <b>05</b>
            <span>Ops Pods</span>
          </div>
          <div>
            <div className="mb-2">
              <AlertTriangle className="w-4 h-4 text-[#e0231c]" />
            </div>
            <b>{String(hardConflictCount).padStart(2, "0")}</b>
            <span>Hard Conflicts</span>
          </div>
        </div>
      </section>

      {/* ============================================================ chapter II: Constraint Pipeline */}
      <section className="sec" id="lessons" data-cam="2">
        <div className="sec-head" data-rv="fade">
          <span className="k">
            <b>02</b> — Constraint Pipeline
          </span>
          <span className="rule" />
          <span className="k jp">DETERMINISTIC</span>
        </div>
        <div className="cur-head">
          <h2 className="display h-sec" data-rv="up">
            Five deterministic stages. <span className="serif-em">Zero</span> silent gaps.
          </h2>
          <p className="body-lg" data-rv="up">
            Click any stage to glide straight into its live console view in the
            integrated workspace below.
          </p>
        </div>
        <div className="cur" id="cur">
          {PIPELINE_STAGES.map((stage, idx) => (
            <Link
              key={stage.num}
              href={stage.href}
              className="les"
              data-les={idx}
              data-cursor
            >
              <span className="k">{stage.num}</span>
              <h3>
                {stage.title}
                <em className="jp">{stage.tag}</em>
              </h3>
              <p>{stage.desc}</p>
              <span className="t">Open route →</span>
              <i className="bar" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
});

export default function HomePage() {
  const month = useRosterStore((s) => s.selectedMonth);
  const monthRoster = useRosterStore((s) => s.rosters[month]);
  const lenisRef = useRef<Lenis | null>(null);

  const hardConflictCount = (monthRoster?.conflicts ?? []).filter(
    (c) => c.severity === "HARD"
  ).length;

  useEffect(() => {
    document.body.setAttribute("data-layout-hero", "b");
    document.body.setAttribute("data-layout-story", "b");
    document.body.setAttribute("data-layout-gallery", "b");
    document.body.setAttribute("data-layout-curriculum", "b");
    document.body.setAttribute("data-layout-closing", "b");
    document.body.setAttribute("data-layout-footer", "b");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let lenisRaf = 0;
    function tick(t: number) {
      lenis.raf(t);
      lenisRaf = requestAnimationFrame(tick);
    }
    if (!reduced) lenisRaf = requestAnimationFrame(tick);

    window.__rosterScrollTo = (selector: string) => {
      const target = document.querySelector<HTMLElement>(selector);
      if (!target) return;
      if (lenisRef.current && !reduced) {
        lenisRef.current.scrollTo(target, { offset: -84, duration: 1.15 });
      } else {
        const y = selector === "#top" ? 0 : target.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
      }
    };

    let cancelled = false;
    const revealFallback = () => {
      document.documentElement.classList.add("no-webgl");
      document.body.classList.add("no-webgl");
      document.getElementById("pre")?.classList.add("done");
      document.body.classList.remove("is-locked");
      document.querySelectorAll<HTMLElement>("[data-rv], .mask-line").forEach((element) => {
        element.classList.add("rv-in");
      });
    };

    const hasWebgl = (() => {
      try {
        const c = document.createElement("canvas");
        return !!(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        return false;
      }
    })();

    if (hasPlayedLandingIntro) {
      document.getElementById("pre")?.classList.add("done");
      document.body.classList.remove("is-locked");
      document.querySelectorAll<HTMLElement>("[data-rv], .mask-line").forEach((element) => {
        element.classList.add("rv-in");
      });
    }

    let bootRaf = 0;
    let bootTimer: ReturnType<typeof setTimeout> | null = null;
    let failsafeTimer: ReturnType<typeof setTimeout> | null = null;
    if (reduced || !hasWebgl) {
      revealFallback();
      hasPlayedLandingIntro = true;
    } else {
      // Never allow #pre to hang at 0% if WebGL or script loading stalls
      failsafeTimer = setTimeout(() => {
        if (!cancelled && !document.getElementById("pre")?.classList.contains("done")) {
          revealFallback();
          hasPlayedLandingIntro = true;
        }
      }, 4000);

      // Lazy-load Three.js after first paint so hero text & CTA render immediately
      const delayMs = hasPlayedLandingIntro ? 180 : 0;
      bootRaf = requestAnimationFrame(() => {
        bootTimer = setTimeout(async () => {
          try {
            if (!window.THREE) {
              await loadScript("/landing-pages/secret-pathways-assets/three.min.js");
            }
            if (cancelled) return;
            if (!window.__kageInit) {
              await loadScript("/landing-pages/kage-world.js");
            }
            if (!cancelled && window.__kageInit) {
              const skipIntro = hasPlayedLandingIntro;
              hasPlayedLandingIntro = true;
              window.__kageInit({ skipIntro });
            }
          } catch (err) {
            console.error("Failed to boot Kage WebGL backdrop", err);
            revealFallback();
          }
        }, delayMs);
      });
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(bootRaf);
      if (bootTimer) clearTimeout(bootTimer);
      if (failsafeTimer) clearTimeout(failsafeTimer);
      cancelAnimationFrame(lenisRaf);
      lenis.destroy();
      lenisRef.current = null;
      window.__kageCleanup?.();
      delete window.__rosterScrollTo;
      [
        "data-layout-hero",
        "data-layout-story",
        "data-layout-gallery",
        "data-layout-curriculum",
        "data-layout-closing",
        "data-layout-footer",
      ].forEach((attr) => document.body.removeAttribute(attr));
    };
  }, []);

  const handleNavigate = useCallback((selector: string) => {
    window.__rosterScrollTo?.(selector);
  }, []);

  return (
    <div className="kage-root kage-shell">
      <canvas id="gl" aria-hidden="true" />
      <div id="gl-veil" aria-hidden="true" />
      <div id="vignette" />
      <div id="grain" />
      <div className="cur-dot" id="cursor" />

      {/* ============================================================ preloader */}
      <div id="pre">
        <div className="pre-in">
          <div className="pre-mark">
            <RosterIqMark className="w-11 h-11" />
          </div>
          <div className="pre-jp jp">ROSTER-IQ · DATASTRAW OPS</div>
          <div className="pre-bar">
            <i id="pre-fill" />
          </div>
          <div className="pre-meta">
            <span>Initializing scheduling matrix</span>
            <b>
              <span id="pre-pct">0</span>%
            </b>
          </div>
        </div>
      </div>

      {/* ============================================================ nav */}
      <header className="nav" id="nav">
        <a
          className="brand"
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate("#top");
          }}
          data-cursor
        >
          <RosterIqMark className="w-[34px] h-[34px]" />
          <span className="brand-tx">
            <b>ROSTER-IQ</b>
            <i>DATASTRAW OPS</i>
          </span>
        </a>
        <nav className="nav-links" id="navlinks">
          <Link className="nav-link" href="/overview" data-cursor>
            <span>Overview</span>
            <span className="alt">Command Deck</span>
          </Link>
          <Link className="nav-link" href="/roster" data-cursor>
            <span>Roster</span>
            <span className="alt">32×30 Grid</span>
          </Link>
          <Link className="nav-link" href="/conflicts" data-cursor>
            <span>Conflicts ({hardConflictCount})</span>
            <span className="alt">Hard Audit</span>
          </Link>
          <Link className="nav-link" href="/team" data-cursor>
            <span>Team</span>
            <span className="alt">Pods &amp; Leads</span>
          </Link>
        </nav>
        <Link
          className="nav-cta inline-flex items-center gap-2"
          href="/roster"
          data-cursor
        >
          <CalendarRange className="w-3.5 h-3.5" />
          <span>Open workspace</span>
        </Link>
        <button className="nav-burger" aria-label="Menu" data-cursor>
          <i />
          <i />
        </button>
      </header>

      <div className="page" id="top">
        <LandingHeroAndStory
          hardConflictCount={hardConflictCount}
          onNavigate={handleNavigate}
        />

        {/* ============================================================ chapter III: Workspace Directory */}
        <section id="workspace" className="sec" data-cam="4">
          <div className="sec-head" data-rv="fade">
            <span className="k">
              <b>03</b> — Operations Console
            </span>
            <span className="rule" />
            <span className="k jp">WORKSPACE</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <h2 className="font-['Bricolage_Grotesque'] text-2xl sm:text-4xl font-semibold text-[#dfe7e0] tracking-tight">
                Six operational views. One deterministic core.
              </h2>
              <p className="mt-2 text-sm text-[#aab4ad] max-w-xl">
                Open any module directly — every view reads from the same rules, calendars, and conflict validator.
              </p>
            </div>
            <Link
              href="/roster"
              className="inline-flex items-center gap-2 rounded-full bg-[#e0231c] px-5 py-2.5 text-xs font-mono uppercase tracking-wider text-white hover:bg-[#c81d17] transition-colors shrink-0 self-start sm:self-auto"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Open workspace</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[
              { num: "01", href: "/overview", title: "Overview", meta: "COMMAND DECK", desc: "Monthly health strip, coverage heatmap, pod progress, and top unresolved conflicts." },
              { num: "02", href: "/roster", title: "Roster Grid", meta: "32 × 30 MATRIX", desc: "Company, Pod, Brand, Process, and Employee schedules with sticky coverage proof." },
              { num: "03", href: "/conflicts", title: `Conflicts (${hardConflictCount})`, meta: "HARD + SOFT", desc: "Plain-English gap explanations, multi-brand ripple impact, and ranked backups." },
              { num: "04", href: "/team", title: "Team & Pods", meta: "32 SPECIALISTS", desc: "Pod leads, weekly-off modes, workload caps, and brand-process assignments." },
              { num: "05", href: "/brands", title: "Brands & Processes", meta: "25 ACCOUNTS", desc: "Single-owner vs. multi-owner rules, operating calendars, and headcount minimums." },
              { num: "06", href: "/rules", title: "Calendars & Rules", meta: "CONSTRAINTS", desc: "365-day & PH-excluded calendars, overrides, and Strict vs. Override toggles." },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-[10px] border border-[#dfe7e0]/15 bg-[#0a0e12]/78 hover:bg-[#0e1419]/92 hover:border-[#e0231c]/55 p-5 transition-all duration-200 flex flex-col justify-between gap-4"
                data-cursor
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono tracking-[0.14em] text-[#78837c]">
                    <span>{item.num} / {item.meta}</span>
                    <ArrowDownRight className="w-3.5 h-3.5 text-[#aab4ad] group-hover:text-[#e0231c] group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-transform" />
                  </div>
                  <h3 className="mt-3 font-['Bricolage_Grotesque'] text-lg font-semibold text-[#dfe7e0] group-hover:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#aab4ad]">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-mono text-[#aab4ad]">
            <span className="text-[#78837c] uppercase tracking-wider">Also in workspace:</span>
            <Link href="/leaves" className="px-3 py-1.5 rounded-full border border-[#dfe7e0]/15 hover:border-[#dfe7e0]/40 hover:text-[#dfe7e0] transition-colors">
              Leaves &amp; Holidays
            </Link>
            <Link href="/assumptions" className="px-3 py-1.5 rounded-full border border-[#dfe7e0]/15 hover:border-[#dfe7e0]/40 hover:text-[#dfe7e0] transition-colors">
              Assumptions
            </Link>
            <Link href="/settings" className="px-3 py-1.5 rounded-full border border-[#dfe7e0]/15 hover:border-[#dfe7e0]/40 hover:text-[#dfe7e0] transition-colors">
              Settings
            </Link>
          </div>
        </section>

        {/* ============================================================ footer */}
        <footer className="foot" data-cam="5">
          <div className="foot-grid">
            <div className="foot-brand">
              <RosterIqMark className="w-11 h-11" />
              <p>
                ROSTER-IQ — Rule-driven Operations Scheduling &amp; Team Eligibility Resolver
                for Datastraw D2C operations.
              </p>
            </div>
            <div>
              <h4>Plan</h4>
              <ul>
                <li>
                  <Link href="/overview" data-cursor>
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/roster" data-cursor>
                    Roster Grid
                  </Link>
                </li>
                <li>
                  <Link href="/conflicts" data-cursor>
                    Conflicts ({hardConflictCount})
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Data</h4>
              <ul>
                <li>
                  <Link href="/team" data-cursor>
                    Team &amp; Pods
                  </Link>
                </li>
                <li>
                  <Link href="/brands" data-cursor>
                    Brands &amp; Processes
                  </Link>
                </li>
                <li>
                  <Link href="/rules" data-cursor>
                    Calendars &amp; Rules
                  </Link>
                </li>
                <li>
                  <Link href="/leaves" data-cursor>
                    Leaves &amp; Holidays
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>System</h4>
              <ul>
                <li>
                  <Link href="/assumptions" data-cursor>
                    Assumptions
                  </Link>
                </li>
                <li>
                  <Link href="/settings" data-cursor>
                    Settings
                  </Link>
                </li>
                <li>
                  <a
                    href="#top"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavigate("#top");
                    }}
                    data-cursor
                  >
                    Back to top
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="foot-base">
            <span>© 2026 ROSTER-IQ — Datastraw Ops</span>
            <span className="jp">RELIABLE SCHEDULING · ZERO SILENT GAPS</span>
            <span>Three.js · Next.js · TypeScript</span>
          </div>
        </footer>
      </div>

      <div className="rail" id="rail" />
    </div>
  );
}
