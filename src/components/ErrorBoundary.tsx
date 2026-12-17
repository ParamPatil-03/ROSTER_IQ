"use client";

import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "An unexpected workspace error occurred.",
    };
  }

  override componentDidCatch(error: Error) {
    console.error("[Workspace ErrorBoundary]", error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="my-8 max-w-xl mx-auto rounded-[var(--radius-md)] border border-[var(--status-gap-border)] bg-[var(--status-gap-bg)] p-6 space-y-3">
          <h2 className="text-[15px] font-semibold text-[var(--status-gap-fg)]">
            Workspace view encountered an error
          </h2>
          <p className="text-[13px] text-[var(--text-primary)]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="px-3 h-8 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Retry render
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
