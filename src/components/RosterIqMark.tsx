import React from "react";

export function RosterIqMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="7"
        fill="#0a0e12"
        stroke="rgba(223,231,224,0.2)"
        strokeWidth="1.2"
      />
      {/* Row 1: Covered multi-day bar */}
      <rect x="7" y="9" width="14" height="4" rx="1.2" fill="#dfe7e0" />
      <rect x="23" y="9" width="6" height="4" rx="1.2" fill="#dfe7e0" fillOpacity="0.28" />
      {/* Row 2: Shift gap highlight in vermilion */}
      <rect x="7" y="16" width="8" height="4" rx="1.2" fill="#dfe7e0" fillOpacity="0.45" />
      <rect x="17" y="16" width="12" height="4" rx="1.2" fill="#e0231c" />
      {/* Row 3: Pod continuity bar */}
      <rect x="7" y="23" width="22" height="4" rx="1.2" fill="#dfe7e0" fillOpacity="0.72" />
    </svg>
  );
}
