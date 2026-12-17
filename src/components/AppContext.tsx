"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { RoleView } from "@/mock/types";
import { MOCK_ACTIVE_MONTH, MOCK_PODS } from "@/mock/data";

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
  const [month, setMonth] = useState<string>(MOCK_ACTIVE_MONTH);
  const [role, setRole] = useState<RoleView>("OPS_MANAGER");
  const [activePodId, setActivePodId] = useState<string>(MOCK_PODS[0].id);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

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
