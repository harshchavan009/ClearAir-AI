"use client";

import React from "react";
import { Loader2, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium transition-colors rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 disabled:opacity-55 disabled:pointer-events-none cursor-pointer";
  const variants = {
    primary: "bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]",
    secondary: "bg-[var(--accent-soft)] text-[var(--text-primary)] hover:opacity-90",
    outline:
      "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]",
    ghost: "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]",
    danger: "bg-[var(--alert)] text-white hover:opacity-90",
  };
  const sizes = {
    sm: "h-9 px-3 text-sm min-h-[36px]",
    md: "h-10 px-4 text-sm min-h-[40px]",
    lg: "h-11 px-5 text-sm min-h-[44px]",
  };
  return (
    <button
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export type CardElevation = "base" | "raised" | "overlay" | "subtle";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: CardElevation;
}

export function Card({
  elevation = "base",
  className,
  children,
  ...props
}: CardProps) {
  const styles: Record<CardElevation, string> = {
    base: "border border-[var(--border-neutral)] bg-[var(--surface-base)] shadow-[var(--shadow-base)]",
    raised:
      "border border-[var(--border-strong)] bg-[var(--surface-raised)] shadow-[var(--shadow-raised)] [box-shadow:inset_0_1px_0_var(--inner-highlight),var(--shadow-raised)]",
    overlay:
      "border border-[var(--border-strong)] bg-[var(--surface-overlay)] shadow-[var(--shadow-overlay)] [box-shadow:inset_0_1px_0_var(--inner-highlight),var(--shadow-overlay)]",
    subtle: "border border-[var(--border-neutral)] bg-[var(--surface-subtle)]",
  };
  return (
    <div
      className={cn("min-w-0 rounded-[12px]", styles[elevation], className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  variant = "neutral",
  className,
  children,
}: {
  variant?: "neutral" | "accent" | "sage" | "good" | "warning" | "danger" | "outline";
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral: "bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border)]",
    sage: "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border)]",
    good: "bg-[var(--aqi-good-bg)] text-[var(--aqi-good)] border border-[var(--aqi-good)]/30",
    warning: "bg-[var(--aqi-moderate-bg)] text-[var(--aqi-moderate)] border border-[var(--aqi-moderate)]/35",
    danger: "bg-[var(--aqi-very-poor-bg)] text-[var(--aqi-very-poor)] border border-[var(--aqi-very-poor)]/35",
    outline: "border border-[var(--border-strong)] text-[var(--text-secondary)] bg-transparent",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  max = 100,
  color = "var(--brand-teal)",
  label,
}: {
  value: number;
  max?: number;
  color?: string;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="w-full" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="h-2 w-full overflow-hidden rounded-[6px] bg-[var(--surface-subtle)] border border-[var(--border-neutral)]">
        <div
          className="h-full rounded-[6px] transition-[width] duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[10px] bg-[var(--surface-subtle)] border border-[var(--border-neutral)]/60",
        className
      )}
    />
  );
}

export const Skeleton = SkeletonBlock;

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50",
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[88px] w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);

export function EmptyStatePanel({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/70 p-6 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3.5 max-w-xl">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-neutral)] bg-[var(--surface-base)] text-[var(--brand-teal)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
