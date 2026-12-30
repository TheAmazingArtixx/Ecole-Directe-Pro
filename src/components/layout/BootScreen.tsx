import { Sparkles } from "lucide-react";
import { Logo } from "../brand/Logo";

export function BootScreen({ label = "On prépare ton espace…" }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-white px-6 text-center">
      <Logo />
      <div className="relative flex h-16 w-16 items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-brand-100" aria-hidden="true" />
        <div
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-600"
          aria-hidden="true"
        />
        <Sparkles className="h-6 w-6 text-brand-600" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
