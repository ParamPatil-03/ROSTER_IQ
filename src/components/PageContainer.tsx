import React from "react";

interface PageContainerProps {
  size?: "document" | "standard" | "full";
  children: React.ReactNode;
  className?: string;
}

export function PageContainer({
  size = "standard",
  children,
  className = "",
}: PageContainerProps) {
  const widthClass =
    size === "document"
      ? "w-full max-w-[880px] mx-auto"
      : "w-full";

  return <div className={`${widthClass} ${className}`}>{children}</div>;
}
