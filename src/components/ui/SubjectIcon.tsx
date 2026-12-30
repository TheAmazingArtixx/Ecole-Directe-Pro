import { cn, getSubjectStyle } from "../../lib/utils";

interface SubjectIconProps {
  code: string;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SubjectIconProps["size"]>, string> = {
  xs: "h-7 w-7 text-[10px] rounded-lg",
  sm: "h-9 w-9 text-[11px] rounded-xl",
  md: "h-11 w-11 text-xs rounded-[14px]",
  lg: "h-14 w-14 text-sm rounded-2xl",
};

export function SubjectIcon({ code, name = "", size = "md", className }: SubjectIconProps) {
  const style = getSubjectStyle(code, name);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-display font-bold uppercase tracking-tight",
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundColor: style.soft, color: style.color, boxShadow: `inset 0 0 0 1px ${style.border}` }}
      aria-hidden="true"
    >
      {style.short}
    </span>
  );
}
