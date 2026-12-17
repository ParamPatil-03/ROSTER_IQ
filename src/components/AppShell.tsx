"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { AppProvider } from "./AppContext";
import { TopBar, WorkspaceCommandBand } from "./TopBar";
import { ToastViewport } from "./Toast";
import { ConfirmDialog } from "./ConfirmDialog";

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const scrollRef = useRef<HTMLDivElement>(null);
  const isLanding = pathname === "/";

  useEffect(() => {
    if (isLanding) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const container = scrollRef.current;
    if (reduced || !container) return;

    const lenis = new Lenis({
      wrapper: container,
      content: container.firstElementChild as HTMLElement | undefined,
      duration: 0.85,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [isLanding]);

  if (isLanding) {
    return (
      <div className="min-h-screen w-full bg-[#05070a] text-[#dfe7e0]">
        {children}
        <ToastViewport />
        <ConfirmDialog />
      </div>
    );
  }

  return (
    <div className="relative flex flex-col h-screen w-full overflow-hidden bg-[#05070a] text-[#dfe7e0]">
      {/* Subtle vermilion moonlit dusk glow matching the dark landing atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[340px] z-0"
        style={{
          background:
            "radial-gradient(62% 240px at 78% -25px, rgba(224, 35, 28, 0.16), transparent 72%), radial-gradient(68% 220px at 18% 0px, rgba(170, 180, 173, 0.07), transparent 70%)",
        }}
      />

      <TopBar />

      <div ref={scrollRef} className="relative z-10 flex-1 overflow-y-auto">
        <main className="px-5 py-6 max-w-[1620px] mx-auto">
          <WorkspaceCommandBand />
          {children}
        </main>
      </div>

      <ToastViewport />
      <ConfirmDialog />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <ShellFrame>{children}</ShellFrame>
    </AppProvider>
  );
}
