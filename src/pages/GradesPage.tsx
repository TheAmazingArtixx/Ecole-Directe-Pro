import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  Calculator,
  ChevronDown,
  GraduationCap,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSchoolData } from "../context/DataContext";
import type { SimulatedGrade } from "../types/school";
import {
  buildSubjectStats,
  defaultPeriod,
  isUsableNote,
  notesForPeriod,
  selectablePeriods,
  simulateAverage,
} from "../lib/grades";
import {
  formatDateLong,
  formatDateShort,
  formatDateShortYear,
  getSchoolYear,
  parseLocalDate,
} from "../lib/date";
import {
  cn,
  formatGrade,
  formatNumber,
  formatSigned,
  getSubjectStyle,
  mentionForAverage,
  parseNumber,
  typeDevoirLabel,
} from "../lib/utils";
import { ClassComparisonChart, NoteEvolutionChart } from "../components/charts/GradeCharts";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardTitle } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { Modal } from "../components/ui/Modal";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { Skeleton } from "../components/ui/Skeleton";
import { SubjectIcon } from "../components/ui/SubjectIcon";

type ChartTab = "evolution" | "comparison";

const INPUT_CLASS =
  "h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 placeholder:font-normal placeholder:text-slate-400 transition-colors focus:border-brand-400";

function mentionTone(average: number | null | undefined): BadgeTone {
  if (average === null || average === undefined) return "slate";
  if (average >= 16) return "green";
  if (average >= 14) return "blue";
  if (average >= 12) return "sky";
  if (average >= 10) return "amber";
  return "rose";
}

export function GradesPage() {
  const { account } = useAuth();
  const { grades, gradesLoading, gradesError, loadGrades } = useSchoolData();

  const [periodCode, setPeriodCode] = useState("");
  const [chartTab, setChartTab] = useState<ChartTab>("evolution");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const [bulletinOpen, setBulletinOpen] = useState(false);

  const [simSubject, setSimSubject] = useState("");
  const [simValue, setSimValue] = useState("");
  const [simCoef, setSimCoef] = useState("1");
  const [simError, setSimError] = useState<string | null>(null);
  const [simulated, setSimulated] = useState<SimulatedGrade[]>([]);

  useEffect(() => {
    document.body.classList.toggle("printing-bulletin", bulletinOpen);
    return () => {
      document.body.classList.remove("printing-bulletin");
    };
  }, [bulletinOpen]);

  const periods = useMemo(() => (grades ? selectablePeriods(grades) : []), [grades]);
  const period = useMemo(
    () => (grades ? periods.find((item) => item.codePeriode === periodCode) ?? defaultPeriod(grades) : null),
    [periods, periodCode, grades],
  );
  const periodIndex = period ? periods.findIndex((item) => item.codePeriode === period.codePeriode) : -1;
  const previousPeriod = periodIndex > 0 ? periods[periodIndex - 1] : null;

  const notes = useMemo(() => (grades && period ? notesForPeriod(grades, period) : []), [grades, period]);
  const stats = useMemo(() => (period ? buildSubjectStats(period, notes) : []), [period, notes]);
  const sortedStats = useMemo(
    () =>
      [...stats].sort(
        (a, b) =>
          b.discipline.coef - a.discipline.coef ||
          a.discipline.discipline.localeCompare(b.discipline.discipline, "fr"),
      ),
    [stats],
  );

  const simulation = useMemo(
    () => (period ? simulateAverage(period, notes, simulated) : null),
    [period, notes, simulated],
  );

  const baseAverage = simulation?.baseline ?? period?.moyenneGenerale ?? null;
  const displayAverage = simulated.length > 0 ? simulation?.average ?? baseAverage : baseAverage;
  const simulatedDelta = simulated.length > 0 ? simulation?.delta ?? 0 : 0;
  const hasSimulation = simulated.length > 0;
  const changedSubjects = simulation?.subjects.filter((item) => item.fakeCount > 0 && item.before !== item.after) ?? [];

  const periodDelta =
    period?.moyenneGenerale !== null &&
    period?.moyenneGenerale !== undefined &&
    previousPeriod?.moyenneGenerale !== null &&
    previousPeriod?.moyenneGenerale !== undefined
      ? period.moyenneGenerale - previousPeriod.moyenneGenerale
      : null;

  const usableCount = notes.filter(isUsableNote).length;
  const chartNotes = useMemo(
    () => (subjectFilter === "all" ? notes : notes.filter((note) => note.codeMatiere === subjectFilter)),
    [notes, subjectFilter],
  );
  const chartAccent =
    subjectFilter === "all"
      ? "#1B64F2"
      : getSubjectStyle(
          subjectFilter,
          sortedStats.find((item) => item.discipline.codeMatiere === subjectFilter)?.discipline.discipline ?? "",
        ).color;

  const selectPeriod = (code: string) => {
    setPeriodCode(code);
    setSubjectFilter("all");
    setSimulated([]);
    setSimError(null);
    setSimValue("");
    setSimSubject("");
  };

  const toggleSubject = (key: string) => {
    setExpandedSubjects((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleAddSimulation = (event: FormEvent) => {
    event.preventDefault();
    if (!simSubject) {
      setSimError("Choisis une matière.");
      return;
    }
    const value = parseNumber(simValue);
    const coef = parseNumber(simCoef);
    if (value === null || value < 0 || value > 20) {
      setSimError("Entre une note comprise entre 0 et 20.");
      return;
    }
    if (coef === null || coef <= 0 || coef > 10) {
      setSimError("Entre un coefficient compris entre 0,5 et 10.");
      return;
    }
    const stat = stats.find((item) => item.discipline.codeMatiere === simSubject);
    setSimulated((previous) => [
      ...previous,
      {
        id: `${Date.now()}-${previous.length}`,
        codeMatiere: simSubject,
        libelleMatiere: stat?.discipline.discipline ?? "Matière",
        valeur: value,
        coef,
      },
    ]);
    setSimValue("");
    setSimError(null);
  };

  const resetSimulation = () => {
    setSimulated([]);
    setSimError(null);
  };

  const handlePrintBulletin = () => {
    window.setTimeout(() => window.print(), 60);
  };

  /* --------------------------------- En-tête -------------------------------- */

  const header = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Résultats scolaires</p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
          Notes &amp; bulletins
        </h1>
        <p className="mt-1.5 max-w-xl text-[14.5px] text-slate-500">
          Tes moyennes, tes évaluations et un simulateur pour tester l'effet d'une future note.
        </p>
      </div>
      {period ? (
        <Button
          variant="secondary"
          onClick={() => setBulletinOpen(true)}
          leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
          className="no-print w-fit shrink-0"
        >
          Voir le bulletin
        </Button>
      ) : null}
    </div>
  );

  /* ------------------------------ Chargement -------------------------------- */

  if (gradesLoading && !grades) {
    return (
      <div className="space-y-6">
        {header}
        <div className="flex gap-2" aria-hidden="true">
          <Skeleton className="h-10 w-28 rounded-full" />
          <Skeleton className="h-10 w-28 rounded-full" />
          <Skeleton className="h-10 w-32 rounded-full" />
        </div>
        <Skeleton className="h-[280px] rounded-[32px]" />
        <div className="grid gap-5 xl:grid-cols-12">
          <Skeleton className="h-[360px] rounded-[28px] xl:col-span-8" />
          <Skeleton className="h-[360px] rounded-[28px] xl:col-span-4" />
        </div>
      </div>
    );
  }

  if (gradesError && !grades) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-4 sm:p-6">
          <EmptyState
            icon={AlertCircle}
            tone="amber"
            title="Impossible de charger tes notes"
            description={gradesError}
            action={
              <Button onClick={() => void loadGrades(true)} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Réessayer
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (!grades || !period) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-4 sm:p-6">
          <EmptyState
            icon={GraduationCap}
            title="Aucune note publiée"
            description="Tes professeurs n'ont pas encore publié de notes. Elles apparaîtront ici dès leur publication."
            action={
              <Button variant="secondary" onClick={() => void loadGrades(true)} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Actualiser
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const hasAnyGrades = stats.some((item) => item.average !== null) || baseAverage !== null;

  return (
    <div className="print-area-on-screen space-y-5">
      {header}

      {gradesError ? <InlineError message={gradesError} onRetry={() => void loadGrades(true)} /> : null}

      {/* Sélecteur de période */}
      {periods.length > 1 ? (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5" role="tablist" aria-label="Périodes scolaires">
          {periods.map((item) => {
            const active = item.codePeriode === period.codePeriode;
            return (
              <button
                key={item.codePeriode}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectPeriod(item.codePeriode)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all duration-200",
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-button"
                    : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700",
                )}
              >
                {item.periode}
                {item.annuel ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide",
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    Année
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Carte héro : moyenne générale */}
      <section className="relative overflow-hidden rounded-[32px] border border-brand-100/80 bg-gradient-to-br from-[#F1F6FF] via-white to-[#E7F0FF] p-5 shadow-card sm:p-7">
        <div className="grid-dots pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/70 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-200/30 blur-3xl" aria-hidden="true" />

        <div className="relative grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-600">
              {period.periode}
              {period.dateDebut && period.dateFin
                ? ` · ${formatDateShort(parseLocalDate(period.dateDebut))} – ${formatDateShort(parseLocalDate(period.dateFin))}`
                : ""}
            </p>

            <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2">
              <span className="font-display text-[62px] font-bold leading-[0.88] tracking-[-0.045em] text-slate-900 sm:text-[76px]">
                {formatGrade(displayAverage, 2)}
              </span>
              <span className="pb-2 text-lg font-semibold text-slate-400">/20</span>
              {hasSimulation ? (
                <span
                  className={cn(
                    "mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold",
                    simulatedDelta > 0.004
                      ? "bg-emerald-100 text-emerald-700"
                      : simulatedDelta < -0.004
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 text-slate-600",
                  )}
                >
                  {simulatedDelta > 0.004 ? (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : simulatedDelta < -0.004 ? (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {formatSigned(simulatedDelta, 2)} simulé
                </span>
              ) : null}
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Badge tone={mentionTone(displayAverage)}>{mentionForAverage(displayAverage)}</Badge>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
                {hasSimulation ? "Moyenne simulée" : "Moyenne générale"}
              </span>
              {periodDelta !== null ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold",
                    periodDelta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
                  )}
                >
                  {periodDelta >= 0 ? (
                    <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3 w-3" aria-hidden="true" />
                  )}
                  {formatSigned(periodDelta, 2)} vs {previousPeriod?.periode ?? "période précédente"}
                </span>
              ) : null}
            </div>

            <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-slate-500">
              {usableCount > 0
                ? `Calculée à partir de ${usableCount} note${usableCount > 1 ? "s" : ""} dans ${
                    stats.filter((item) => item.average !== null).length
                  } matière${stats.filter((item) => item.average !== null).length > 1 ? "s" : ""}.`
                : "Aucune note détaillée pour cette période."}
              {period.moyenneClasse !== null
                ? ` Moyenne de la classe : ${formatGrade(period.moyenneClasse, 2)}.`
                : ""}
              {hasSimulation ? " La moyenne affichée tient compte de tes notes simulées." : ""}
            </p>
          </div>

          <div className="relative mx-auto hidden w-[188px] shrink-0 md:block lg:w-[212px]">
            <div className="absolute inset-4 rounded-full bg-brand-200/45 blur-3xl" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-[32px] border border-white/90 bg-white/80 p-2 shadow-[0_26px_50px_-28px_rgba(27,100,242,0.5)] backdrop-blur">
              <img
                src="/images/medal-3d.png"
                alt=""
                className="pointer-events-none w-full select-none rounded-[24px]"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {!hasAnyGrades ? (
        <Card className="p-4 sm:p-6">
          <EmptyState
            compact
            icon={BookOpen}
            title="Pas encore de moyenne"
            description="Aucune note n'est disponible pour cette période. Essaie une autre période ou ajoute une note simulée."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
          {/* Colonne principale */}
          <div className="space-y-5 xl:col-span-8">
            {/* Graphiques */}
            <Card className="p-5 sm:p-6">
              <CardTitle
                title="Analyse de tes résultats"
                subtitle="Visualise ta progression et compare tes moyennes à celles de la classe."
                icon={
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <TrendingUp className="h-[19px] w-[19px]" aria-hidden="true" />
                  </span>
                }
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <SegmentedTabs<ChartTab>
                  ariaLabel="Type de graphique"
                  size="sm"
                  value={chartTab}
                  onChange={setChartTab}
                  options={[
                    { value: "evolution", label: "Évolution" },
                    { value: "comparison", label: "Face à la classe" },
                  ]}
                />
                {chartTab === "evolution" ? (
                  <select
                    value={subjectFilter}
                    onChange={(event) => setSubjectFilter(event.target.value)}
                    aria-label="Filtrer le graphique par matière"
                    className="h-9 max-w-[220px] rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600"
                  >
                    <option value="all">Toutes les matières</option>
                    {sortedStats.map((item) => (
                      <option key={item.discipline.codeMatiere || item.discipline.id} value={item.discipline.codeMatiere}>
                        {item.discipline.discipline}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              <div className="mt-5">
                {chartTab === "evolution" ? (
                  <NoteEvolutionChart notes={chartNotes} accentColor={chartAccent} />
                ) : (
                  <ClassComparisonChart stats={stats} />
                )}
              </div>
            </Card>

            {/* Matières */}
            <section>
              <div className="mb-3.5 flex items-center justify-between gap-3">
                <h2 className="font-display text-[20px] font-bold leading-tight text-slate-900">
                  Matières &amp; coefficients
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                  {sortedStats.length} matière{sortedStats.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="space-y-3">
                {sortedStats.length === 0 ? (
                  <Card className="p-4 sm:p-6">
                    <EmptyState
                      compact
                      icon={BookOpen}
                      title="Aucune matière"
                      description="Aucune moyenne par matière n'est disponible pour cette période."
                    />
                  </Card>
                ) : (
                  sortedStats.map((stat) => {
                    const key = stat.discipline.codeMatiere || String(stat.discipline.id);
                    const expanded = expandedSubjects.has(key);
                    const hasDetails = stat.notes.length > 0;
                    const subjectStyle = getSubjectStyle(
                      stat.discipline.codeMatiere,
                      stat.discipline.discipline,
                    );
                    const profNames = stat.discipline.professeurs.map((item) => item.nom).filter(Boolean).join(", ");
                    const sortedNotes = [...stat.notes].sort((a, b) =>
                      (b.date || b.dateSaisie).localeCompare(a.date || a.dateSaisie),
                    );

                    return (
                      <Card key={key} className="overflow-hidden">
                        <button
                          type="button"
                          onClick={() => hasDetails && toggleSubject(key)}
                          aria-expanded={hasDetails ? expanded : undefined}
                          disabled={!hasDetails}
                          className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-slate-50/70 disabled:cursor-default disabled:hover:bg-transparent sm:px-5"
                        >
                          <SubjectIcon code={stat.discipline.codeMatiere} name={stat.discipline.discipline} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-[14.5px] font-bold text-slate-900">
                                {stat.discipline.discipline}
                              </p>
                              <Badge tone="slate">Coef. {formatNumber(stat.discipline.coef)}</Badge>
                            </div>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-slate-500">
                              <span>
                                {stat.noteCount > 0
                                  ? `${stat.noteCount} note${stat.noteCount > 1 ? "s" : ""}`
                                  : stat.averageSource === "ed"
                                    ? "Moyenne établissement"
                                    : "Aucune note"}
                              </span>
                              {profNames ? <span className="truncate">· {profNames}</span> : null}
                              {stat.classAverage !== null ? (
                                <span className="whitespace-nowrap">
                                  · Classe {formatGrade(stat.classAverage, 2)}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <ScoreBadge value={stat.average} sur={20} size="md" />
                            {hasDetails ? (
                              <ChevronDown
                                className={cn(
                                  "h-4 w-4 text-slate-400 transition-transform duration-200",
                                  expanded && "rotate-180",
                                )}
                                aria-hidden="true"
                              />
                            ) : null}
                          </div>
                        </button>

                        {expanded && hasDetails ? (
                          <div className="animate-fade-in border-t border-slate-100 px-4 pb-5 pt-3.5 sm:px-5">
                            {stat.averageSource === "ed" && stat.noteCount === 0 ? (
                              <p className="mb-3 text-[12px] text-slate-400">
                                Moyenne communiquée par l'établissement (aucune note détaillée disponible).
                              </p>
                            ) : null}
                            <ul className="divide-y divide-slate-100/80">
                              {sortedNotes.map((note) => {
                                const on20 =
                                  note.valeur !== null && note.noteSur > 0
                                    ? (note.valeur / note.noteSur) * 20
                                    : null;
                                return (
                                  <li key={note.id} className="flex items-start justify-between gap-3 py-3">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[13px] font-semibold leading-snug text-slate-800">
                                        {note.devoir || typeDevoirLabel(note.typeDevoir)}
                                      </p>
                                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-400">
                                        <span>{typeDevoirLabel(note.typeDevoir)}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>{formatDateShortYear(parseLocalDate(note.date))}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>Coef. {formatNumber(note.coef)}</span>
                                        {note.moyenneClasse !== null ? (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span>Classe {formatGrade(note.moyenneClasse, 1)}</span>
                                          </>
                                        ) : null}
                                      </p>
                                      {note.commentaire ? (
                                        <p className="mt-1.5 text-[12px] italic leading-relaxed text-slate-500">
                                          {note.commentaire}
                                        </p>
                                      ) : null}
                                    </div>
                                    <div className="shrink-0 text-right">
                                      {note.valeur === null || note.nonSignificatif ? (
                                        <Badge tone="slate">
                                          {note.nonSignificatif ? "Non significatif" : "Non noté"}
                                        </Badge>
                                      ) : (
                                        <ScoreBadge value={note.valeur} sur={note.noteSur} size="sm" />
                                      )}
                                      {on20 !== null && note.noteSur !== 20 && !note.nonSignificatif ? (
                                        <p className="mt-1 text-[10px] font-medium text-slate-400">
                                          soit {formatGrade(on20, 1)}/20
                                        </p>
                                      ) : null}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                            {stat.discipline.appreciation ? (
                              <blockquote
                                className="mt-3 rounded-2xl border-l-[3px] px-4 py-3 text-[12.5px] italic leading-relaxed text-slate-600"
                                style={{
                                  backgroundColor: subjectStyle.soft,
                                  borderLeftColor: subjectStyle.color,
                                }}
                              >
                                {stat.discipline.appreciation}
                              </blockquote>
                            ) : null}
                          </div>
                        ) : null}
                      </Card>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Colonne simulateur */}
          <div className="xl:col-span-4">
            <Card className="p-5 sm:p-6 xl:sticky xl:top-24">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Calculator className="h-[19px] w-[19px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[19px] font-bold leading-tight text-slate-900">Simulateur de moyenne</h2>
                  <p className="mt-1 text-[13px] leading-snug text-slate-500">
                    Ajoute une note fictive pour mesurer son effet sur ta moyenne générale.
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddSimulation} className="mt-4 space-y-3" noValidate>
                <div>
                  <label
                    htmlFor="sim-subject"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-400"
                  >
                    Matière
                  </label>
                  <select
                    id="sim-subject"
                    value={simSubject}
                    onChange={(event) => {
                      setSimSubject(event.target.value);
                      setSimError(null);
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="" disabled>
                      Choisir une matière
                    </option>
                    {sortedStats.map((item) => (
                      <option key={item.discipline.codeMatiere || item.discipline.id} value={item.discipline.codeMatiere}>
                        {item.discipline.discipline}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sim-value"
                      className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-400"
                    >
                      Note / 20
                    </label>
                    <input
                      id="sim-value"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="15,5"
                      value={simValue}
                      onChange={(event) => {
                        setSimValue(event.target.value);
                        setSimError(null);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sim-coef"
                      className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-400"
                    >
                      Coefficient
                    </label>
                    <input
                      id="sim-coef"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="2"
                      value={simCoef}
                      onChange={(event) => {
                        setSimCoef(event.target.value);
                        setSimError(null);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                {simError ? (
                  <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-rose-600">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {simError}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  fullWidth
                  leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                  disabled={sortedStats.length === 0}
                >
                  Ajouter la note simulée
                </Button>
              </form>

              {hasSimulation && simulation ? (
                <div className="mt-4 rounded-[24px] border border-brand-100 bg-gradient-to-br from-brand-50/80 to-white p-4">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand-600">
                    Moyenne simulée
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-end gap-x-2.5 gap-y-1.5">
                    <span className="font-display text-[38px] font-bold leading-none tracking-tight text-slate-900">
                      {formatGrade(simulation.average, 2)}
                    </span>
                    <span className="pb-1 text-sm font-semibold text-slate-400">/20</span>
                    {simulation.delta !== null ? (
                      <span
                        className={cn(
                          "mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold",
                          simulation.delta > 0.004
                            ? "bg-emerald-100 text-emerald-700"
                            : simulation.delta < -0.004
                              ? "bg-rose-100 text-rose-700"
                              : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {simulation.delta > 0.004 ? (
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                        ) : simulation.delta < -0.004 ? (
                          <TrendingDown className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        )}
                        {formatSigned(simulation.delta, 2)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[12px] text-slate-500">
                    Moyenne actuelle :{" "}
                    <strong className="font-semibold text-slate-700">{formatGrade(simulation.baseline, 2)}</strong>
                  </p>
                  {changedSubjects.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 border-t border-brand-100/70 pt-3">
                      {changedSubjects.map((item) => (
                        <li key={item.codeMatiere} className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="truncate text-slate-500">{item.discipline}</span>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-700">
                            {formatGrade(item.before, 2)} → {formatGrade(item.after, 2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {simulated.length > 0 ? (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      Notes fictives ({simulated.length})
                    </p>
                    <button
                      type="button"
                      onClick={resetSimulation}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Réinitialiser
                    </button>
                  </div>
                  {simulated.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3 py-2.5">
                      <SubjectIcon code={item.codeMatiere} name={item.libelleMatiere} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold text-slate-700">{item.libelleMatiere}</p>
                        <p className="text-[10.5px] text-slate-400">
                          Coef. {formatNumber(item.coef)} · simulée
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] font-bold tabular-nums text-slate-800">
                        {formatGrade(item.valeur, 2)}/20
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimulated((previous) => previous.filter((entry) => entry.id !== item.id))}
                        aria-label={`Supprimer la note simulée en ${item.libelleMatiere}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              <p className="mt-4 text-[11.5px] leading-relaxed text-slate-400">
                Simulation locale et temporaire : tes notes réelles ne sont jamais modifiées.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* Bulletin imprimable */}
      <Modal
        open={bulletinOpen}
        onClose={() => setBulletinOpen(false)}
        hideClose
        labelledBy="bulletin-title"
        panelClassName="sm:max-w-3xl"
        closeLabel="Fermer le bulletin"
      >
        <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-5 py-3.5 backdrop-blur sm:px-7">
          <p className="text-[13px] font-bold text-slate-700">Aperçu du bulletin</p>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handlePrintBulletin}
              leftIcon={<Printer className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Imprimer / PDF
            </Button>
            <button
              type="button"
              onClick={() => setBulletinOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
              aria-label="Fermer le bulletin"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="print-area bg-white px-5 py-6 sm:px-9 sm:py-8">
          {/* En-tête du bulletin */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-brand-600">École Directe Pro</p>
              <h1 id="bulletin-title" className="mt-1 font-display text-[26px] font-bold leading-tight text-slate-900">
                Bulletin scolaire
              </h1>
              <p className="mt-1 text-[13px] font-semibold text-slate-600">{period.periode}</p>
            </div>
            <div className="text-[12px] leading-relaxed text-slate-500 sm:text-right">
              {account?.schoolName ? <p className="font-semibold text-slate-700">{account.schoolName}</p> : null}
              <p>Année scolaire {getSchoolYear(new Date())}</p>
              <p>Édité le {formatDateLong(new Date()).toLowerCase()}</p>
            </div>
          </div>

          {/* Élève */}
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-400">Élève</p>
              <p className="mt-0.5 text-[17px] font-bold text-slate-900">
                {[account?.firstName, account?.lastName].filter(Boolean).join(" ") || "Élève"}
              </p>
              <p className="text-[12.5px] text-slate-500">
                {[account?.className, account?.schoolName].filter(Boolean).join(" · ")}
              </p>
            </div>
            {period.dateDebut && period.dateFin ? (
              <p className="text-[12px] font-medium text-slate-500">
                Période du {formatDateShort(parseLocalDate(period.dateDebut))} au{" "}
                {formatDateShort(parseLocalDate(period.dateFin))}
              </p>
            ) : null}
          </div>

          {/* Synthèse */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Moyenne générale</p>
              <p className="mt-1 font-display text-[26px] font-bold leading-none text-slate-900">
                {formatGrade(baseAverage, 2)}
                <span className="ml-0.5 text-[13px] font-semibold text-slate-400">/20</span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Mention</p>
              <p className="mt-1 text-[17px] font-bold leading-tight text-brand-700">
                {mentionForAverage(baseAverage)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Moyenne de la classe</p>
              <p className="mt-1 font-display text-[26px] font-bold leading-none text-slate-900">
                {formatGrade(period.moyenneClasse, 2)}
                <span className="ml-0.5 text-[13px] font-semibold text-slate-400">/20</span>
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Matières évaluées</p>
              <p className="mt-1 font-display text-[26px] font-bold leading-none text-slate-900">
                {stats.filter((item) => item.average !== null).length}
              </p>
            </div>
          </div>

          {/* Tableau des matières */}
          <table className="mt-6 w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-slate-800 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Matière</th>
                <th className="w-14 py-2 pr-3 text-center">Coef.</th>
                <th className="w-24 py-2 pr-3 text-right">Élève</th>
                <th className="w-24 py-2 text-right">Classe</th>
              </tr>
            </thead>
            <tbody>
              {sortedStats.map((stat) => (
                <tr key={stat.discipline.codeMatiere || stat.discipline.id} className="border-b border-slate-200 align-top">
                  <td className="py-2.5 pr-3">
                    <p className="text-[13px] font-bold text-slate-900">{stat.discipline.discipline}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {stat.discipline.professeurs.map((item) => item.nom).filter(Boolean).join(", ") || "—"}
                      {stat.noteCount > 0
                        ? ` · ${stat.noteCount} note${stat.noteCount > 1 ? "s" : ""}`
                        : stat.averageSource === "ed"
                          ? " · moyenne établissement"
                          : ""}
                    </p>
                    {stat.discipline.appreciation ? (
                      <p className="mt-1 max-w-md text-[11.5px] italic leading-snug text-slate-500">
                        {stat.discipline.appreciation}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 text-center text-[12.5px] font-semibold tabular-nums text-slate-700">
                    {formatNumber(stat.discipline.coef)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-display text-[15px] font-bold tabular-nums text-slate-900">
                    {formatGrade(stat.average, 2)}
                  </td>
                  <td className="py-2.5 text-right text-[12.5px] font-semibold tabular-nums text-slate-500">
                    {formatGrade(stat.classAverage, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Appréciation générale */}
          {period.appreciation || period.decisionDuConseil ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {period.appreciation ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Appréciation du conseil de classe
                  </p>
                  <p className="mt-1.5 text-[13px] italic leading-relaxed text-slate-700">{period.appreciation}</p>
                </div>
              ) : null}
              {period.decisionDuConseil ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Décision du conseil</p>
                  <p className="mt-1.5 text-[13px] font-semibold leading-relaxed text-slate-700">
                    {period.decisionDuConseil}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-end justify-between gap-6 text-[11.5px] text-slate-500">
            <div>
              <p>Professeur principal : {period.nomPP || "—"}</p>
              <p className="mt-0.5">Document généré à titre indicatif depuis École Directe Pro.</p>
            </div>
            <div className="w-52 text-center">
              <p className="border-b border-slate-300 pb-10">Signature du responsable</p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
