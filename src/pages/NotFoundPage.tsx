import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "../components/brand/Logo";

export function NotFoundPage() {
  const { status } = useAuth();
  const target = status === "authenticated" ? "/" : "/connexion";

  return (
    <div className="flex min-h-[70dvh] items-center justify-center py-8">
      <div className="relative w-full max-w-lg text-center">
        <div
          className="pointer-events-none absolute left-1/2 top-24 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-brand-100/70 blur-3xl"
          aria-hidden="true"
        />
        <div className="mx-auto inline-flex rounded-2xl">
          <Logo />
        </div>

        <div className="relative mx-auto mt-8 flex h-28 w-28 items-center justify-center">
          <span className="absolute inset-0 rounded-[34px] bg-gradient-to-br from-brand-50 to-brand-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_24px_40px_-24px_rgba(27,100,242,0.45)]" />
          <Compass className="relative h-12 w-12 text-brand-600" strokeWidth={1.7} aria-hidden="true" />
        </div>

        <p className="mt-6 font-display text-[72px] font-bold leading-none tracking-[-0.05em] text-brand-600">404</p>
        <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[30px]">
          Cette page a fait l'école buissonnière.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-slate-500">
          La page que tu cherches n'existe pas ou a été déplacée. Pas d'inquiétude : tout le reste t'attend au même
          endroit.
        </p>

        <Link
          to={target}
          className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-brand-600 px-6 text-sm font-semibold text-white shadow-button transition-all hover:bg-brand-700 hover:shadow-lift active:scale-[0.97]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {status === "authenticated" ? "Retour à l'accueil" : "Retour à la connexion"}
        </Link>
      </div>
    </div>
  );
}
