import { useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CalendarX,
  CheckCircle2,
  Clock,
  FileText,
  Gavel,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useSchoolData } from "../context/DataContext";
import type { SchoolLifeItem } from "../types/school";
import { formatDateShortYear, parseLocalDate } from "../lib/date";
import { cn } from "../lib/utils";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { Skeleton } from "../components/ui/Skeleton";

type SchoolLifeTab = "attendance" | "behavior";

function visualFor(kind: SchoolLifeItem["kind"]): { icon: LucideIcon; iconClass: string } {
  switch (kind) {
    case "absence":
      return { icon: CalendarX, iconClass: "bg-rose-50 text-rose-600" };
    case "retard":
      return { icon: Clock, iconClass: "bg-amber-50 text-amber-600" };
    case "sanction":
      return { icon: Gavel, iconClass: "bg-violet-50 text-violet-600" };
    case "encouragement":
      return { icon: Award, iconClass: "bg-emerald-50 text-emerald-600" };
    default:
      return { icon: FileText, iconClass: "bg-slate-100 text-slate-500" };
  }
}

function kindLabel(kind: SchoolLifeItem["kind"]): string {
  switch (kind) {
    case "sanction":
      return "Sanction";
    case "encouragement":
      return "Encouragement";
    case "incident":
      return "Incident";
    case "absence":
      return "Absence";
    case "retard":
      return "Retard";
    default:
      return "Vie scolaire";
  }
}

function kindTone(kind: SchoolLifeItem["kind"]): BadgeTone {
  switch (kind) {
    case "encouragement":
      return "green";
    case "sanction":
      return "rose";
    case "incident":
      return "amber";
    default:
      return "slate";
  }
}

function statusFor(item: SchoolLifeItem): { label: string; tone: BadgeTone } {
  const feminine = item.kind === "absence";
  if (/attente/i.test(item.typeJustification ?? "")) {
    return { label: "En attente", tone: "amber" };
  }
  if (item.justifie) {
    return { label: feminine ? "Justifiée" : "Justifié", tone: "green" };
  }
  return { label: feminine ? "Non justifiée" : "Non justifié", tone: "rose" };
}

function fullDate(item: SchoolLifeItem): string {
  if (item.displayDate) return item.displayDate;
  if (!item.date) return "";
  return formatDateShortYear(parseLocalDate(item.date));
}

export function SchoolLifePage() {
  const { schoolLife, schoolLifeLoading, schoolLifeError, loadSchoolLife } = useSchoolData();
  const [tab, setTab] = useState<SchoolLifeTab>("attendance");

  const attendance = useMemo(
    () =>
      [...(schoolLife?.absences ?? []), ...(schoolLife?.retards ?? [])].sort((a, b) =>
        (b.date || "").localeCompare(a.date || ""),
      ),
    [schoolLife],
  );

  const behavior = useMemo(
    () =>
      [...(schoolLife?.sanctions ?? []), ...(schoolLife?.encouragements ?? []), ...(schoolLife?.autres ?? [])].sort(
        (a, b) => (b.date || "").localeCompare(a.date || ""),
      ),
    [schoolLife],
  );

  const header = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Suivi éducatif</p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
          Vie scolaire
        </h1>
        <p className="mt-1.5 max-w-xl text-[14.5px] text-slate-500">
          Absences, retards, sanctions et encouragements : tout le suivi de ta scolarité.
        </p>
      </div>
      {schoolLife?.justificationEnLigne ? (
        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Justification en ligne disponible
        </span>
      ) : null}
    </div>
  );

  if (schoolLifeLoading && !schoolLife) {
    return (
      <div className="space-y-5">
        {header}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[150px] rounded-[26px]" />
          ))}
        </div>
        <Skeleton className="h-10 w-72 rounded-full" />
        <div className="space-y-3" aria-hidden="true">
          <Skeleton className="h-[136px] rounded-[28px]" />
          <Skeleton className="h-[136px] rounded-[28px]" />
        </div>
      </div>
    );
  }

  if (schoolLifeError && !schoolLife) {
    return (
      <div className="space-y-5">
        {header}
        <Card className="p-4 sm:p-6">
          <EmptyState
            icon={AlertCircle}
            tone="amber"
            title="Impossible de charger la vie scolaire"
            description={schoolLifeError}
            action={
              <Button onClick={() => void loadSchoolLife(true)} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Réessayer
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (!schoolLife) {
    return (
      <div className="space-y-5">
        {header}
        <Card className="p-4 sm:p-6">
          <EmptyState
            compact
            icon={ShieldCheck}
            title="Aucune donnée de vie scolaire"
            description="Les absences, retards et sanctions apparaîtront ici dès qu'ils seront enregistrés."
            action={
              <Button variant="secondary" onClick={() => void loadSchoolLife(true)} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Actualiser
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const absencesCount = schoolLife.absences.length;
  const retardsCount = schoolLife.retards.length;
  const sanctionsCount = schoolLife.sanctions.length;
  const encouragementsCount = schoolLife.encouragements.length;

  const tiles: {
    label: string;
    value: number;
    caption: string;
    icon: LucideIcon;
    iconClass: string;
    target: SchoolLifeTab;
  }[] = [
    {
      label: "Absences",
      value: absencesCount,
      caption: "journées ou demi-journées",
      icon: CalendarX,
      iconClass: "bg-rose-50 text-rose-600",
      target: "attendance",
    },
    {
      label: "Retards",
      value: retardsCount,
      caption: "arrivées après l'heure",
      icon: Clock,
      iconClass: "bg-amber-50 text-amber-600",
      target: "attendance",
    },
    {
      label: "Sanctions",
      value: sanctionsCount,
      caption: "punitions et mesures",
      icon: Gavel,
      iconClass: "bg-violet-50 text-violet-600",
      target: "behavior",
    },
    {
      label: "Encouragements",
      value: encouragementsCount,
      caption: "encouragements et félicitations",
      icon: Award,
      iconClass: "bg-emerald-50 text-emerald-600",
      target: "behavior",
    },
  ];

  return (
    <div className="space-y-5">
      {header}

      {schoolLifeError ? (
        <InlineError message={schoolLifeError} onRetry={() => void loadSchoolLife(true)} />
      ) : null}

      {/* Tuiles de synthèse */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Résumé de la vie scolaire">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          const activeGroup = tile.target === tab;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => setTab(tile.target)}
              aria-pressed={activeGroup}
              className={cn(
                "group rounded-[26px] border bg-white p-4 text-left shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5",
                activeGroup ? "border-brand-200 ring-1 ring-brand-100" : "border-slate-200/80",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className={cn("flex h-10 w-10 items-center justify-center rounded-2xl", tile.iconClass)}>
                  <Icon className="h-[19px] w-[19px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <span
                  className={cn(
                    "mt-1.5 h-2 w-2 rounded-full transition-colors",
                    activeGroup ? "bg-brand-500" : "bg-slate-200 group-hover:bg-brand-300",
                  )}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 font-display text-[30px] font-bold leading-none tracking-tight text-slate-900 sm:text-[32px]">
                {tile.value}
              </p>
              <p className="mt-1.5 text-[12.5px] font-semibold text-slate-700">{tile.label}</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-slate-400">{tile.caption}</p>
            </button>
          );
        })}
      </section>

      {/* Onglets */}
      <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1">
        <div
          className="inline-flex items-center gap-1 rounded-full border border-slate-200/70 bg-slate-50/80 p-1"
          role="tablist"
          aria-label="Catégories de vie scolaire"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "attendance"}
            onClick={() => setTab("attendance")}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-200",
              tab === "attendance"
                ? "bg-white text-brand-700 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_6px_14px_-8px_rgba(27,100,242,0.35)]"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            Absences &amp; retards
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                tab === "attendance" ? "bg-brand-50 text-brand-700" : "bg-slate-200/70 text-slate-500",
              )}
            >
              {attendance.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "behavior"}
            onClick={() => setTab("behavior")}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-200",
              tab === "behavior"
                ? "bg-white text-brand-700 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_6px_14px_-8px_rgba(27,100,242,0.35)]"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            Sanctions &amp; encouragements
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                tab === "behavior" ? "bg-brand-50 text-brand-700" : "bg-slate-200/70 text-slate-500",
              )}
            >
              {behavior.length}
            </span>
          </button>
        </div>
      </div>

      {/* Contenu de l'onglet */}
      {tab === "attendance" ? (
        attendance.length === 0 ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              compact
              icon={CheckCircle2}
              tone="green"
              title="Rien à signaler"
              description="Aucune absence ni retard n'a été enregistré pour le moment."
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {attendance.map((item) => {
              const visual = visualFor(item.kind);
              const Icon = visual.icon;
              const status = statusFor(item);
              const isAbsence = item.kind === "absence";
              const justifyDetail =
                item.typeJustification &&
                item.typeJustification.trim().toLowerCase() !== status.label.trim().toLowerCase()
                  ? item.typeJustification
                  : null;
              return (
                <Card key={`${item.kind}-${item.id}`} className="p-4 sm:p-5">
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                        visual.iconClass,
                      )}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                        <div className="min-w-0">
                          <h2 className="text-[15px] font-bold leading-snug text-slate-900">
                            {item.libelle || (isAbsence ? "Absence" : "Retard")}
                          </h2>
                          <p className="mt-0.5 text-[12px] font-medium text-slate-400">
                            {isAbsence ? "Absence" : "Retard"}
                            {item.par ? ` · ${item.par}` : ""}
                          </p>
                        </div>
                        <Badge tone={status.tone} dot>
                          {status.label}
                        </Badge>
                      </div>

                      <p className="mt-2 text-[13px] font-medium text-slate-600">{fullDate(item)}</p>

                      {item.motif ? (
                        <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                          <span className="font-semibold text-slate-700">Motif : </span>
                          {item.motif}
                        </p>
                      ) : null}

                      {justifyDetail ? (
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500">
                          <span className="font-semibold text-slate-600">Justification : </span>
                          {justifyDetail}
                        </p>
                      ) : null}

                      {item.commentaire ? (
                        <p className="mt-2.5 rounded-2xl bg-slate-50/80 px-3.5 py-2.5 text-[12.5px] italic leading-relaxed text-slate-500">
                          {item.commentaire}
                        </p>
                      ) : null}

                      {item.aFaire || item.dateDeroulement ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.aFaire ? (
                            <span className="inline-flex items-start gap-1.5 rounded-2xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-[12px] font-semibold leading-snug text-amber-800">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {item.aFaire}
                            </span>
                          ) : null}
                          {item.dateDeroulement ? (
                            <span className="inline-flex items-start gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-[12px] font-medium leading-snug text-slate-600">
                              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              {item.dateDeroulement}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : behavior.length === 0 ? (
        <Card className="p-4 sm:p-6">
          <EmptyState
            compact
            icon={Award}
            tone="green"
            title="Aucun élément disciplinaire"
            description="Aucune sanction ni encouragement n'a été enregistré pour le moment."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {behavior.map((item) => {
            const visual = visualFor(item.kind);
            const Icon = visual.icon;
            const name = item.libelle || item.typeElement || kindLabel(item.kind);
            return (
              <Card key={`${item.kind}-${item.id}`} className="p-4 sm:p-5">
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                      visual.iconClass,
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-bold leading-snug text-slate-900">{name}</h2>
                        <p className="mt-0.5 text-[12px] font-medium text-slate-400">
                          {item.par ? item.par : kindLabel(item.kind)}
                        </p>
                      </div>
                      <Badge tone={kindTone(item.kind)}>{item.typeElement || kindLabel(item.kind)}</Badge>
                    </div>

                    <p className="mt-2 text-[13px] font-medium text-slate-600">{fullDate(item)}</p>

                    {item.motif && item.motif !== "Non renseigné" ? (
                      <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                        <span className="font-semibold text-slate-700">Motif : </span>
                        {item.motif}
                      </p>
                    ) : null}

                    {item.commentaire ? (
                      <p className="mt-2.5 rounded-2xl bg-slate-50/80 px-3.5 py-2.5 text-[12.5px] italic leading-relaxed text-slate-500">
                        {item.commentaire}
                      </p>
                    ) : null}

                    {item.aFaire || item.dateDeroulement ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {item.aFaire ? (
                          <span className="inline-flex items-start gap-1.5 rounded-2xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-[12px] font-semibold leading-snug text-amber-800">
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {item.aFaire}
                          </span>
                        ) : null}
                        {item.dateDeroulement ? (
                          <span className="inline-flex items-start gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-[12px] font-medium leading-snug text-slate-600">
                            <CalendarX className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                            {item.dateDeroulement}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
