"use client";

import React, { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { useAppContext } from "./AppContext";

export function ConfirmDialog() {
  const { confirmRequest, closeConfirm } = useAppContext();

  useEffect(() => {
    if (!confirmRequest) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmRequest, closeConfirm]);

  if (!confirmRequest) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeConfirm();
      }}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4"
        style={{ boxShadow: "var(--shadow-overlay)" }}
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className={`w-4 h-4 mt-0.5 shrink-0 ${
              confirmRequest.destructive
                ? "text-[var(--status-gap-fg)]"
                : "text-[var(--status-min-fg)]"
            }`}
          />
          <div className="min-w-0 flex-1">
            <h3
              id="confirm-title"
              className="text-[14px] font-semibold text-[var(--text-primary)]"
            >
              {confirmRequest.title}
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)] mt-1">
              {confirmRequest.message}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeConfirm}
            className="px-3 h-7 text-[12px] font-medium border border-[var(--border-default)] rounded-[var(--radius-sm)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              confirmRequest.onConfirm();
              closeConfirm();
            }}
            className={`px-3 h-7 text-[12px] font-medium rounded-[var(--radius-sm)] text-white ${
              confirmRequest.destructive
                ? "bg-[var(--status-gap-fg)] hover:opacity-90"
                : "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
            }`}
          >
            {confirmRequest.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
