"use client";

import React, { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { useAppContext } from "./AppContext";

export function ConfirmDialog() {
  const { confirmRequest, closeConfirm } = useAppContext();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeConfirmRef = useRef(closeConfirm);
  closeConfirmRef.current = closeConfirm;
  const isOpen = Boolean(confirmRequest);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (dialog) {
      const firstFormField = dialog.querySelector<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])'
      );
      const firstFocusable = dialog.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      (firstFormField ?? firstFocusable ?? dialog).focus();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeConfirmRef.current();
        return;
      }
      if (e.key === "Tab" && dialog) {
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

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
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[var(--radius-md)] p-4 focus:outline-none"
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
