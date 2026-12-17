"use client";

import React from "react";
import { X, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { useAppContext } from "./AppContext";

export function ToastViewport() {
  const { toasts, dismissToast } = useAppContext();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneStyles = {
          neutral: "border-[var(--border-default)] bg-[var(--bg-surface)]",
          success:
            "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-fg)]",
          warning:
            "border-[var(--status-soft-border)] bg-[var(--status-soft-bg)] text-[var(--status-soft-fg)]",
          danger:
            "border-[var(--status-gap-border)] bg-[var(--status-gap-bg)] text-[var(--status-gap-fg)]",
        }[toast.tone];

        const Icon =
          toast.tone === "success"
            ? CheckCircle2
            : toast.tone === "warning" || toast.tone === "danger"
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 p-3 border rounded-[var(--radius-md)] ${toneStyles}`}
            style={{ boxShadow: "var(--shadow-overlay)" }}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-semibold">{toast.title}</div>
              {toast.description && (
                <div className="text-[12px] opacity-85 mt-0.5">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
