import { cn, formatGrade, scoreTone } from "../../lib/utils";

interface ScoreBadgeProps {
  value: number | null | undefined;
  sur?: number;
  size?: "sm" | "md" | "lg";
  showSur?: boolean;
  className?: string;
}

const TONE_CLASSES = {
  great: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  good: "bg-brand-50 text-brand-700 ring-brand-100",
  average: "bg-amber-50 text-amber-700 ring-amber-100",
  low: "bg-rose-50 text-rose-700 ring-rose-100",
  neutral: "bg-slate-100 text-slate-500 ring-slate-200",
} as const;

const SIZE_CLASSES = {
  sm: "h-8 min-w-[42px] px-2.5 text-[13px]",
  md: "h-10 min-w-[56px] px-3 text-[15px]",
  lg: "h-14 min-w-[78px] px-4 text-2xl",
} as const;

function formatScore(value: number): string {
  const roundedOne = Math.round(value * 10) / 10;
  if (Math.abs(value - roundedOne) < 0.005) {
    return formatGrade(value, Number.isInteger(roundedOne) ? 0 : 1);
  }
  return formatGrade(value, 2);
}

export function ScoreBadge({ value, sur = 20, size = "md", showSur = false, className }: ScoreBadgeProps) {
  const tone = scoreTone(value, sur);
  const hasValue = value !== null && value !== undefined && Number.isFinite(value);
  return (
    <span
      className={cn(
        "inline-flex items-baseline justify-center gap-0.5 rounded-2xl font-display font-bold ring-1 ring-inset",
        TONE_CLASSES[tone],
        SIZE_CLASSES[size],
        className,
      )}
    >
      {hasValue ? formatScore(value as number) : "—"}
      {showSur && hasValue ? <span className="text-[0.62em] font-semibold opacity-60">/{sur}</span> : null}
    </span>
  );
}
