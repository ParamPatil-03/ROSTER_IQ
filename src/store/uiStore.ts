import { create } from "zustand";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: "neutral" | "ok" | "warning" | "error";
}

interface UiState {
  toasts: ToastMessage[];
  toastSeq: number;
  showToast: (title: string, description?: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],
  toastSeq: 0,
  showToast: (title, description, tone = "neutral") => {
    const nextSeq = get().toastSeq + 1;
    const id = `toast-${nextSeq}`;
    set((s) => ({
      toastSeq: nextSeq,
      toasts: [...s.toasts, { id, title, description, tone }],
    }));
    if (typeof window !== "undefined") {
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    }
  },
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
