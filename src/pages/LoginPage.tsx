import { useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { friendlyMessage } from "../lib/errors";
import { getRememberedIdentifier } from "../lib/storage";
import { cn } from "../lib/utils";
import { HeroVisual } from "../components/brand/HeroVisual";
import { Logo } from "../components/brand/Logo";
import { BootScreen } from "../components/layout/BootScreen";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    status,
    login,
    submitSecurityAnswer,
    cancelTwoFactor,
    twoFactor,
    loginDemo,
    notice,
    clearNotice,
  } = useAuth();

  const rememberedIdentifier = getRememberedIdentifier();
  const [identifiant, setIdentifiant] = useState(rememberedIdentifier);
  const [motdepasse, setMotdepasse] = useState("");
  const [remember, setRemember] = useState(Boolean(rememberedIdentifier));
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ identifiant?: string; motdepasse?: string }>({});

  const [qcmChoice, setQcmChoice] = useState<string | null>(null);
  const [qcmError, setQcmError] = useState<string | null>(null);
  const [qcmSubmitting, setQcmSubmitting] = useState(false);
  const identifiantRef = useRef<HTMLInputElement>(null);

  const from = (location.state as { from?: string } | null)?.from || "/";
  const displayError = error ?? notice;

  if (status === "loading") return <BootScreen label="Vérification de ta session…" />;
  if (status === "authenticated") return <Navigate to={from} replace />;

  const handleIdentifiantChange = (value: string) => {
    setIdentifiant(value);
    setError(null);
    if (notice) clearNotice();
    if (fieldErrors.identifiant) setFieldErrors((previous) => ({ ...previous, identifiant: undefined }));
  };

  const handlePasswordChange = (value: string) => {
    setMotdepasse(value);
    setError(null);
    if (notice) clearNotice();
    if (fieldErrors.motdepasse) setFieldErrors((previous) => ({ ...previous, motdepasse: undefined }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: { identifiant?: string; motdepasse?: string } = {};
    if (!identifiant.trim()) nextErrors.identifiant = "Renseigne ton identifiant ÉcoleDirecte.";
    if (!motdepasse) nextErrors.motdepasse = "Renseigne ton mot de passe.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      identifiantRef.current?.focus();
      return;
    }

    setError(null);
    if (notice) clearNotice();
    setSubmitting(true);

    try {
      const outcome = await login(identifiant, motdepasse, remember);
      if (outcome.status === "two-factor") {
        setQcmChoice(null);
        setQcmError(null);
      }
    } catch (loginError) {
      setError(friendlyMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    if (demoLoading) return;
    setError(null);
    if (notice) clearNotice();
    setDemoLoading(true);
    try {
      await loginDemo();
      navigate("/", { replace: true });
    } catch (demoError) {
      setError(friendlyMessage(demoError));
      setDemoLoading(false);
    }
  };

  const handleCloseQcm = () => {
    if (qcmSubmitting) return;
    cancelTwoFactor();
    setQcmChoice(null);
    setQcmError(null);
  };

  const handleQcmSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!qcmChoice || qcmSubmitting) return;
    setQcmSubmitting(true);
    setQcmError(null);
    try {
      await submitSecurityAnswer(qcmChoice);
    } catch (answerError) {
      setQcmError(friendlyMessage(answerError));
    } finally {
      setQcmSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-white lg:grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      {/* Colonne formulaire */}
      <div className="flex min-h-dvh flex-col px-5 pb-8 pt-6 sm:px-10 lg:px-12 lg:py-9 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <Logo />
          <a
            href="https://www.ecoledirecte.com"
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-50 hover:text-brand-600 sm:inline-flex"
          >
            Site officiel d'ÉcoleDirecte
            <span aria-hidden="true">↗</span>
          </a>
        </header>

        <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center py-7 lg:py-10">
          {/* Visuel compact mobile */}
          <div className="mb-6 lg:hidden">
            <div className="relative overflow-hidden rounded-[30px] border border-brand-100/80 bg-gradient-to-br from-brand-50 via-[#F7FAFF] to-[#DFECFF] px-5 pb-2 pt-5">
              <div className="grid-dots absolute inset-0 opacity-50" aria-hidden="true" />
              <div className="relative flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-600">
                    Espace élève & famille
                  </p>
                  <h1 className="mt-2.5 text-[30px] font-bold leading-[1.04] tracking-[-0.03em] text-slate-900">
                    Ta scolarité,
                    <br />
                    <span className="text-brand-600">en plus clair.</span>
                  </h1>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-500">
                    Notes, devoirs, cours et messages, réunis au même endroit.
                  </p>
                </div>
                <HeroVisual className="h-[164px] w-[164px] shrink-0" />
              </div>
            </div>
          </div>

          {/* Titre desktop */}
          <div className="hidden lg:block">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">Espace élève & famille</p>
            <h1 className="mt-3 text-[44px] font-bold leading-[1.02] tracking-[-0.035em] text-slate-900 xl:text-[52px]">
              Ta scolarité,
              <br />
              <span className="text-brand-600">en plus clair.</span>
            </h1>
            <p className="mt-4 max-w-[390px] text-[15px] leading-relaxed text-slate-500">
              Notes, devoirs, emploi du temps et messages réunis dans une interface rapide, lisible et pensée pour
              toi.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4 lg:mt-8" noValidate>
            <div>
              <label htmlFor="identifiant" className="mb-1.5 block text-[13px] font-semibold text-slate-700">
                Identifiant
              </label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={identifiantRef}
                  id="identifiant"
                  name="username"
                  type="text"
                  inputMode="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Ton identifiant ÉcoleDirecte"
                  value={identifiant}
                  onChange={(event) => handleIdentifiantChange(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.identifiant)}
                  aria-describedby={fieldErrors.identifiant ? "identifiant-error" : undefined}
                  className={cn(
                    "h-[54px] w-full rounded-2xl border bg-white pl-11 pr-4 text-[15px] font-medium text-slate-900 transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100",
                    fieldErrors.identifiant
                      ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                />
              </div>
              {fieldErrors.identifiant ? (
                <p id="identifiant-error" className="mt-1.5 text-xs font-medium text-rose-600">
                  {fieldErrors.identifiant}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="motdepasse" className="mb-1.5 block text-[13px] font-semibold text-slate-700">
                Mot de passe
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="motdepasse"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Ton mot de passe"
                  value={motdepasse}
                  onChange={(event) => handlePasswordChange(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.motdepasse)}
                  aria-describedby={fieldErrors.motdepasse ? "motdepasse-error" : undefined}
                  className={cn(
                    "h-[54px] w-full rounded-2xl border bg-white pl-11 pr-14 text-[15px] font-medium text-slate-900 transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100",
                    fieldErrors.motdepasse
                      ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.motdepasse ? (
                <p id="motdepasse-error" className="mt-1.5 text-xs font-medium text-rose-600">
                  {fieldErrors.motdepasse}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13px] font-medium text-slate-600">
                <span className="relative inline-flex h-5 w-5 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 peer-focus-visible:ring-offset-2",
                      remember ? "border-brand-600 bg-brand-600" : "border-slate-300 bg-white",
                    )}
                    aria-hidden="true"
                  >
                    {remember ? <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} /> : null}
                  </span>
                </span>
                Rester connecté
              </label>
              <a
                href="https://api.ecoledirecte.com/mot-de-passe-oublie.awp"
                target="_blank"
                rel="noreferrer"
                className="rounded-full text-[13px] font-semibold text-brand-600 transition-colors hover:text-brand-700"
              >
                Mot de passe oublié ?
              </a>
            </div>

            {displayError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-100 bg-rose-50/80 px-4 py-3 text-[13px] font-medium leading-relaxed text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{displayError}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              className="mt-1"
            >
              {submitting ? "Connexion en cours…" : "Se connecter"}
            </Button>

            <p className="flex items-start gap-2 px-1 text-[12px] leading-relaxed text-slate-400">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {remember
                  ? "Ta session sera chiffrée sur cet appareil. Ton mot de passe n'est jamais enregistré."
                  : "Ta session reste active uniquement dans cet onglet."}
              </span>
            </p>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200/80" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">ou</span>
            </div>
          </div>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            loading={demoLoading}
            onClick={handleDemo}
            leftIcon={<Sparkles className="h-4 w-4 text-brand-500" aria-hidden="true" />}
            rightIcon={<ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />}
          >
            {demoLoading ? "Préparation de la démo…" : "Explorer la démo"}
          </Button>
          <p className="mt-2 text-center text-xs text-slate-400">
            Sans compte · données fictives pour découvrir l'interface
          </p>
        </div>

        <footer className="mx-auto flex w-full max-w-[430px] flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-[11.5px] text-slate-400">
          <span>Projet indépendant, non affilié à ÉcoleDirecte.</span>
          <a
            href="https://www.ecoledirecte.com"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-slate-500 transition-colors hover:text-brand-600 sm:hidden"
          >
            Site officiel ↗
          </a>
        </footer>
      </div>

      {/* Panneau visuel desktop */}
      <div className="relative hidden p-4 lg:block">
        <div className="relative flex h-full min-h-[calc(100dvh-2rem)] items-center justify-center overflow-hidden rounded-[40px] bg-gradient-to-br from-[#F2F7FF] via-[#E9F2FF] to-[#DCEAFF]">
          <div className="grid-dots absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="absolute -left-24 top-16 h-72 w-72 rounded-full bg-white/60 blur-3xl" aria-hidden="true" />
          <div className="absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl" aria-hidden="true" />

          <div className="glass-panel absolute left-8 top-8 z-10 flex items-center gap-2.5 rounded-full px-4 py-2.5 text-[12px] font-semibold text-slate-700 xl:left-10 xl:top-10">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Lock className="h-3 w-3" aria-hidden="true" />
            </span>
            Connexion sécurisée · API officielle
          </div>

          <div className="relative z-[1] w-full max-w-[620px] px-6 py-14 xl:max-w-[680px]">
            <HeroVisual className="mx-auto" />
          </div>

          <div className="glass-panel absolute bottom-8 left-8 z-10 hidden max-w-[250px] rounded-[24px] p-4 xl:block">
            <p className="font-display text-[15px] font-bold leading-snug text-slate-900">
              Tout ce qui compte aujourd'hui, au même endroit.
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">
              Une interface claire pour gagner du temps et garder le cap.
            </p>
          </div>
        </div>
      </div>

      {/* QCM de sécurité ÉcoleDirecte */}
      <Modal
        open={Boolean(twoFactor)}
        onClose={handleCloseQcm}
        labelledBy="qcm-title"
        panelClassName="sm:max-w-[500px]"
        hideClose={qcmSubmitting}
      >
        <form onSubmit={handleQcmSubmit} className="p-6 pb-8 sm:p-8">
          <div className="flex items-start gap-3.5 pr-8">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-600">
                Vérification de sécurité
              </p>
              <h2 id="qcm-title" className="mt-1 text-[24px] font-bold leading-[1.12] text-slate-900">
                Confirme que c'est bien toi
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-500">
            ÉcoleDirecte demande une vérification, car tu te connectes depuis un nouvel appareil. Choisis la bonne
            réponse pour continuer.
          </p>

          {twoFactor ? (
            <>
              <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3.5 text-[15px] font-semibold leading-snug text-slate-900">
                {twoFactor.question}
              </div>

              <div role="radiogroup" aria-label="Réponses proposées" className="mt-4 space-y-2.5">
                {twoFactor.propositions.map((proposition, index) => {
                  const selected = qcmChoice === proposition;
                  return (
                    <button
                      key={`${index}-${proposition}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setQcmChoice(proposition);
                        setQcmError(null);
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition-all active:scale-[0.99]",
                        selected
                          ? "border-brand-500 bg-brand-50/70 text-brand-900 shadow-[0_0_0_3px_rgba(27,100,242,0.12)]"
                          : "border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:bg-slate-50",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          selected ? "border-brand-600 bg-brand-600" : "border-slate-300 bg-white",
                        )}
                        aria-hidden="true"
                      >
                        {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
                      </span>
                      <span>{proposition}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {qcmError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-100 bg-rose-50/80 px-4 py-3 text-[13px] font-medium leading-relaxed text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{qcmError}</span>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleCloseQcm}
              disabled={qcmSubmitting}
              className="inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              Annuler
            </button>
            <Button
              type="submit"
              size="md"
              loading={qcmSubmitting}
              disabled={!qcmChoice}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              className="sm:min-w-[190px]"
            >
              Valider la réponse
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
