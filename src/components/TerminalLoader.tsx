/*
 * From Uiverse.io by jeremyssocial - https://uiverse.io/jeremyssocial/ugly-bullfrog-62
 * MIT License, Copyright (c) jeremyssocial (nr.bln)
 */
"use client";

import React from "react";

export function TerminalLoader({
  title = "Status",
  label = "Loading...",
}: {
  title?: string;
  label?: string;
}) {
  return (
    <div className="riq-terminal-loader" role="status" aria-live="polite">
      <div className="riq-terminal-header">
        <div className="riq-terminal-title">{title}</div>
        <div className="riq-terminal-controls" aria-hidden="true">
          <div className="riq-terminal-control riq-terminal-close" />
          <div className="riq-terminal-control riq-terminal-minimize" />
          <div className="riq-terminal-control riq-terminal-maximize" />
        </div>
      </div>
      <div className="riq-terminal-text">{label}</div>
    </div>
  );
}
