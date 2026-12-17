"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AppProvider } from "./AppContext";
import { TopBar, WorkspaceCommandBand } from "./TopBar";
import { ToastViewport } from "./Toast";
import { ConfirmDialog } from "./ConfirmDialog";
import { ChangeImpactBanner } from "./ChangeImpactBanner";
import { ErrorBoundary } from "./ErrorBoundary";
import { HydrationGate } from "./HydrationGate";
import { TerminalLoader } from "./TerminalLoader";
import { getRosterStore } from "@/store/rosterStore";

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const [navLoading, setNavLoading] = useState(false);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear pending route loader once Next.js commits the new route
  useEffect(() => {
    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    setNavLoading(false);
  }, [pathname]);

  // Show terminal loader if a link click takes >100ms to transition
  useEffect(() => {
    const onClickCapture = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        anchor.hasAttribute("download") ||
        !rawHref.startsWith("/") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      const nextPath = rawHref.split("?")[0].split("#")[0];
      if (!nextPath || nextPath === pathname) return;

      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      navTimerRef.current = setTimeout(() => {
        setNavLoading(true);
      }, 350);
    };

    document.addEventListener("click", onClickCapture, true);
    return () => {
      document.removeEventListener("click", onClickCapture, true);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [pathname]);

  useEffect(() => {
    const store = getRosterStore().getState();
    void store.hydrateFromRepository();

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void getRosterStore().getState().flushPersistence();
      }
    };
    const onPageHide = () => {
      void getRosterStore().getState().flushPersistence();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  useEffect(() => {
    if (isLanding) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        const store = getRosterStore().getState();
        if (e.shiftKey) store.redo();
        else store.undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLanding]);

  const navOverlay = navLoading ? (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#05070a]/72 backdrop-blur-[2px] pointer-events-none">
      <TerminalLoader />
    </div>
  ) : null;

  if (isLanding) {
    return (
      <div className="min-h-screen w-full bg-[#05070a] text-[#dfe7e0] route-enter">
        {children}
        {navOverlay}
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

      <div className="relative z-10 flex-1 overflow-y-auto">
        <main className="px-5 py-6 max-w-[1620px] mx-auto">
          <ErrorBoundary>
            <HydrationGate>
              <WorkspaceCommandBand />
              <ChangeImpactBanner />
              <div key={pathname} className="route-enter">
                {children}
              </div>
            </HydrationGate>
          </ErrorBoundary>
        </main>
      </div>

      <ToastViewport />
      <ConfirmDialog />
      {navOverlay}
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
