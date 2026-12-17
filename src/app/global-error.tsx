"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="bg-[#05070a] text-[#dfe7e0] min-h-screen flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-[12px] border border-[#dfe7e0]/20 bg-[#0a0e12] p-6 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#ff8e88]">
            Critical Application Error
          </div>
          <h1 className="text-[18px] font-semibold text-[#dfe7e0]">
            ROSTER-IQ encountered an unexpected error.
          </h1>
          <p className="text-[13px] text-[#aab4ad]">
            {error?.message || "A fatal rendering error occurred."}
          </p>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={reset}
              className="px-3.5 h-8 rounded-[6px] bg-[#e0231c] text-white text-[12px] font-medium"
            >
              Try again
            </button>
            <a
              href="/overview"
              className="px-3.5 h-8 inline-flex items-center rounded-[6px] border border-[#dfe7e0]/20 text-[12px] text-[#dfe7e0]"
            >
              Return to Overview
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
