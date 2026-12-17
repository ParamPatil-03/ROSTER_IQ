"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { RoleView } from "@/engine/types";
import { useRosterStore } from "@/store/rosterStore";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: "neutral" | "success" | "warning" | "danger";
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface AppContextValue {
  month: string;
  setMonth: (month: string) => void;
  role: RoleView;
  setRole: (role: RoleView) => void;
  activePodId: string;
  setActivePodId: (podId: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  toasts: ToastItem[];
  showToast: (
    title: string,
    description?: string,
    tone?: ToastItem["tone"]
  ) => void;
  dismissToast: (id: string) => void;
  confirmRequest: ConfirmRequest | null;
  requestConfirm: (req: ConfirmRequest) => void;
  closeConfirm: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const month = useRosterStore((s) => s.selectedMonth);
  const setSelectedMonth = useRosterStore((s) => s.setSelectedMonth);
  const role = useRosterStore((s) => s.role);
  const activePodId = useRosterStore((s) => s.activePodId);
  const setStoreRole = useRosterStore((s) => s.setRole);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  const setMonth = useCallback(
    (m: string) => {
      setSelectedMonth(m);
    },
    [setSelectedMonth]
  );

  const setRole = useCallback(
    (r: RoleView) => {
      setStoreRole(r);
    },
    [setStoreRole]
  );

  const setActivePodId = useCallback(
    (podId: string) => {
      setStoreRole(role, podId);
    },
    [setStoreRole, role]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, description?: string, tone: ToastItem["tone"] = "neutral") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const requestConfirm = useCallback((req: ConfirmRequest) => {
    setConfirmRequest(req);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmRequest(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        month,
        setMonth,
        role,
        setRole,
        activePodId,
        setActivePodId,
        sidebarCollapsed,
        setSidebarCollapsed,
        toasts,
        showToast,
        dismissToast,
        confirmRequest,
        requestConfirm,
        closeConfirm,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
