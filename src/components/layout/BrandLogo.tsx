"use client";

import React from "react";

export function BrandLogo({
  variant = "dark",
  showTagline = true,
  compact = false,
}: {
  variant?: "dark" | "light";
  showTagline?: boolean;
  compact?: boolean;
}) {
  const titleColor = variant === "dark" ? "text-white" : "text-slate-900";
  const taglineColor =
    variant === "dark" ? "text-slate-400" : "text-slate-500";

  return (
    <div className="flex items-center gap-2.5">
      <svg
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="8"
          fill="url(#briefready-grad)"
        />
        {/* Crisp document silhouette */}
        <path
          d="M11 9.5C11 8.67157 11.6716 8 12.5 8H20.5L25 12.5V26.5C25 27.3284 24.3284 28 23.5 28H12.5C11.6716 28 11 27.3284 11 26.5V9.5Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        {/* Folded corner */}
        <path d="M20.5 8L25 12.5H21.5C20.9477 12.5 20.5 12.0523 20.5 11.5V8Z" fill="#BFDBFE" />
        {/* Requirement lines */}
        <rect x="13.5" y="13.5" width="6.5" height="1.8" rx="0.9" fill="#1E293B" />
        <rect x="13.5" y="17.2" width="9" height="1.6" rx="0.8" fill="#64748B" />
        {/* Verification node + checkmark badge */}
        <circle cx="23.5" cy="24.5" r="5.5" fill="#0D9488" stroke="#0F172A" strokeWidth="1.5" />
        <path
          d="M21.2 24.5L22.8 26.1L26 22.8"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <defs>
          <linearGradient
            id="briefready-grad"
            x1="2"
            y1="2"
            x2="34"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#0D9488" />
          </linearGradient>
        </defs>
      </svg>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-bold tracking-tight ${
              compact ? "text-base" : "text-lg"
            } ${titleColor}`}
          >
            BriefReady
          </span>
          <span className="rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-400">
            R2
          </span>
        </div>
        {showTagline && (
          <p className={`truncate text-[11px] leading-tight ${taglineColor}`}>
            Detect project failures before development begins
          </p>
        )}
      </div>
    </div>
  );
}
