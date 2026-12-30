import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: "blue" | "green" | "amber" | "violet";
  className?: string;
  compact?: boolean;
}

const TONE_CLASSES: Record<NonNullable<EmptyStateProps["tone"]>, string> = {
  blue: "bg-brand-50 text-brand-600",
  green: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "blue",
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-4 text-center", compact ? "py-8" : "py-12", className)}>
      <div className="relative mb-5">
        <div className="absolute -inset-4 rounded-full bg-brand-50/70 blur-xl" aria-hidden="true" />
        <div
          className={cn(
            "relative flex h-16 w-16 items-center justify-center rounded-[22px] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]",
            TONE_CLASSES[tone],
          )}
        >
          <Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" />
        </div>
      </div>
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
