import React from "react";

export function BrandLogo({ compact = false, lightText = false }: { compact?: boolean; lightText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="var(--accent)" />
        <path
          d="M16 26C16 20.4772 20.4772 16 26 16H38C43.5228 16 48 20.4772 48 26"
          stroke="var(--accent-soft)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M14 34H42C45.3137 34 48 31.3137 48 28"
          stroke="var(--on-accent)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M18 42H36C39.3137 42 42 44.6863 42 48"
          stroke="var(--accent-soft)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="48" cy="42" r="4" fill="var(--on-accent)" />
      </svg>
      {!compact && (
        <span className={`text-[15px] font-semibold tracking-tight ${lightText ? "text-[#F8F6F1]" : "text-[var(--text-primary)]"}`}>
          ClearAir <span className={lightText ? "text-[#9FC8E8]" : "text-[var(--accent)]"}>AI</span>
        </span>
      )}
    </span>
  );
}
