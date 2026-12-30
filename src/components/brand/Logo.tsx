import { cn } from "../../lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={cn("h-10 w-10", className)} aria-hidden="true">
      <defs>
        <linearGradient id="edp-logo-bg" x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82FF" />
          <stop offset="1" stopColor="#1552D6" />
        </linearGradient>
        <linearGradient id="edp-logo-page" x1="45" y1="20" x2="34" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#CFE0FF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#edp-logo-bg)" />
      <rect x="1" y="1" width="62" height="62" rx="17" stroke="white" strokeOpacity="0.22" strokeWidth="2" />
      <path d="M17 21.5c5.6-1.9 10.8-1.2 15 2.3v22c-4.2-3.5-9.4-4.2-15-2.3v-22Z" fill="#FFFFFF" />
      <path d="M47 21.5c-5.6-1.9-10.8-1.2-15 2.3v22c4.2-3.5 9.4-4.2 15-2.3v-22Z" fill="url(#edp-logo-page)" />
      <path d="M32 23.8v22" stroke="#1B64F2" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M21 27.5c2.4-.5 4.8-.2 7 1M21 32.5c2.4-.5 4.8-.2 7 1M21 37.5c2.4-.5 4.8-.2 7 1" stroke="#94BAFF" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="47.5" cy="17.5" r="4.5" fill="#93C5FD" />
    </svg>
  );
}

export function Logo({
  className,
  compact = false,
  invert = false,
}: {
  className?: string;
  compact?: boolean;
  invert?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={compact ? "h-8 w-8" : "h-10 w-10"} />
      {!compact ? (
        <span className={cn("font-display text-[19px] font-bold leading-none tracking-tight", invert ? "text-white" : "text-slate-900")}>
          École Directe
          <span className={cn("ml-1 rounded-lg px-1.5 py-0.5 text-[12px] font-extrabold uppercase tracking-wider", invert ? "bg-white/20 text-white" : "bg-brand-600 text-white")}>
            Pro
          </span>
        </span>
      ) : null}
    </span>
  );
}
