import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  GraduationCap,
  Inbox,
  Loader2,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSchoolData } from "../context/DataContext";
import { useToast } from "../components/ui/Toast";
import type { HomeworkItem } from "../types/school";
import {
  DAY_MS,
  addDays,
  formatDateLong,
  formatDateShort,
  formatMessageDate,
  formatTime,
  formatTimeRange,
  humanDuration,
  isSameDay,
  parseLocalDate,
  parseLocalDateTime,
  relativeDayLabel,
  relativeDayLabelWithWeekday,
  startOfDay,
  toISODate,
} from "../lib/date";
import {
  cn,
  formatGrade,
  formatNumber,
  formatSigned,
  getSubjectStyle,
  htmlToPlainText,
  mentionForAverage,
  partyFullName,
} from "../lib/utils";
import { defaultPeriod, selectablePeriods } from "../lib/grades";
import { friendlyMessage } from "../lib/errors";
import { Avatar } from "../components/ui/Avatar";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { Card, CardTitle } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { ScoreBadge } from "../components/ui/ScoreBadge";
import { Skeleton } from "../components/ui/Skeleton";
import { SubjectIcon } from "../components/ui/SubjectIcon";

function avatarToneFor(name: string): "brand" | "violet" | "emerald" | "amber" | "rose" {
  const tones = ["brand", "violet", "emerald", "amber", "rose"] as const;
  const hash = name.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
  return tones[hash % tones.length];
}

function dueMeta(date: string, now: Date): { label: string; tone: BadgeTone } {
  const diff = Math.round((parseLocalDate(date).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (diff < 0) return { label: "En retard", tone: "rose" };
  if (diff === 0) return { label: "Aujourd'hui", tone: "amber" };
  if (diff === 1) return { label: "Demain", tone: "blue" };
  return { label: formatDateShort(parseLocalDate(date)), tone: "slate" };
}

export function DashboardPage() {
  const { account } = useAuth();
  const {
    grades,
    gradesLoading,
    gradesError,
    loadGrades,
    homeworkDays,
    homeworkSummaries,
    homeworkDetailLoaded,
    homeworkDetailFailed,
    homeworkLoading,
    homeworkError,
    loadHomework,
    ensureHomeworkDetails,
    toggleHomework,
    timetableCache,
    timetableLoading,
    timetableErrors,
    loadTimetable,
    messagesLists,
    messagesLoading,
    messagesErrors,
    loadMessages,
    schoolLife,
    schoolLifeLoading,
    schoolLifeError,
    loadSchoolLife,
    refreshTick,
    unreadCount,
  } = useSchoolData();
  const { toast } = useToast();
  const [busyHomeworkId, setBusyHomeworkId] = useState<number | null>(null);

  const now = new Date();
  const todayISO = toISODate(now);
  const todayLabel = formatDateLong(now);

  // Les 8 prochains jours couvrent aujourd'hui et la semaine suivante en cas de week-end.
  const range = useMemo(() => {
    const base = startOfDay(new Date());
    return { start: toISODate(base), end: toISODate(addDays(base, 7)) };
  }, []);
  const rangeKey = `${range.start}_${range.end}`;

  useEffect(() => {
    void loadTimetable(range.start, range.end, refreshTick > 0);
  }, [range.start, range.end, refreshTick, loadTimetable]);

  const courses = timetableCache[rangeKey] ?? [];
  const coursesLoading = timetableLoading[rangeKey] ?? !timetableCache[rangeKey];
  const coursesError = timetableErrors[rangeKey];

  const inboxKey = "received:0";
  const inbox = messagesLists[inboxKey] ?? [];
  const inboxLoading = messagesLoading[inboxKey] ?? !messagesLists[inboxKey];
  const inboxError = messagesErrors[inboxKey];

  // Seuls les jours du résumé du cahier de textes comptent, même si d'autres jours ont été
  // chargés ailleurs (contenu de séance, détail d'un cours de l'emploi du temps).
  const allHomework = useMemo(
    () =>
      Object.keys(homeworkSummaries)
        .sort()
        .flatMap((date) =>
          (homeworkDays[date] ?? []).map((item) => (item.date === date ? item : { ...item, date })),
        ),
    [homeworkDays, homeworkSummaries],
  );
  const pendingHomework = useMemo(
    () => allHomework.filter((item) => item.hasTask && !item.effectue).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id),
    [allHomework],
  );
  const taskCount = allHomework.filter((item) => item.hasTask).length;

  // On charge le détail des devoirs réellement affichés (les 4 premiers de la liste).
  const displayedHomeworkDatesKey = useMemo(
    () => [...new Set(pendingHomework.slice(0, 4).map((item) => item.date))].sort().join(","),
    [pendingHomework],
  );
  useEffect(() => {
    if (displayedHomeworkDatesKey) void ensureHomeworkDetails(displayedHomeworkDatesKey.split(","));
  }, [displayedHomeworkDatesKey, ensureHomeworkDetails, refreshTick]);

  const homeworkSummaryCount = Object.keys(homeworkSummaries).length;
  const homeworkInitialLoading = homeworkLoading && homeworkSummaryCount === 0 && !homeworkError;
  const homeworkFatalError = Boolean(homeworkError) && homeworkSummaryCount === 0;

  const periods = useMemo(() => (grades ? selectablePeriods(grades) : []), [grades]);
  const period = useMemo(() => (grades ? defaultPeriod(grades) : null), [grades]);
  const periodIndex = period ? periods.findIndex((item) => item.codePeriode === period.codePeriode) : -1;
  const previousPeriod = periodIndex > 0 ? periods[periodIndex - 1] : null;
  const average = period?.moyenneGenerale ?? null;
  const averageDelta =
    average !== null && previousPeriod?.moyenneGenerale !== null && previousPeriod?.moyenneGenerale !== undefined
      ? average - previousPeriod.moyenneGenerale
      : null;

  const recentNotes = useMemo(
    () =>
      grades
        ? [...grades.notes]
            .filter((note) => note.valeur !== null)
            .sort((a, b) => (b.dateSaisie || b.date).localeCompare(a.dateSaisie || a.date))
            .slice(0, 4)
        : [],
    [grades],
  );

  const recentMessages = useMemo(() => [...inbox].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3), [inbox]);

  const nowMs = now.getTime();
  const upcomingCourses = courses
    .filter((course) => parseLocalDateTime(course.end).getTime() > nowMs)
    .sort((a, b) => a.start.localeCompare(b.start));
  const nextCourse = upcomingCourses.find((course) => !course.isAnnule) ?? null;
  const nextStart = nextCourse ? parseLocalDateTime(nextCourse.start) : null;
  const nextEnd = nextCourse ? parseLocalDateTime(nextCourse.end) : null;
  const nextOngoing = Boolean(nextStart && nextEnd && nextStart.getTime() <= nowMs && nextEnd.getTime() > nowMs);
  const nextLabel = nextCourse && nextStart
    ? nextOngoing
      ? "En cours"
      : isSameDay(nextStart, now)
        ? "Prochain cours"
        : relativeDayLabel(toISODate(nextStart), now)
    : "";
  const nextCountdown =
    nextCourse && nextStart && nextEnd
      ? nextOngoing
        ? `Jusqu'à ${formatTime(nextEnd)}`
        : humanDuration(now, nextStart)
      : "";

  const todayCourses = courses
    .filter((course) => course.start.slice(0, 10) === todayISO)
    .sort((a, b) => a.start.localeCompare(b.start));
  const agendaISO = todayCourses.length > 0 ? todayISO : upcomingCourses[0]?.start.slice(0, 10);
  const agendaCourses = agendaISO
    ? courses.filter((course) => course.start.slice(0, 10) === agendaISO).sort((a, b) => a.start.localeCompare(b.start))
    : [];
  const agendaLabel = !agendaISO ? "Agenda" : agendaISO === todayISO ? "Aujourd'hui" : relativeDayLabel(agendaISO, now);
  const agendaDateLabel = agendaISO ? formatDateShort(parseLocalDate(agendaISO)) : "";

  const absencesCount = schoolLife?.absences.length ?? 0;
  const retardsCount = schoolLife?.retards.length ?? 0;

  const handleToggleHomework = async (item: HomeworkItem) => {
    if (busyHomeworkId !== null) return;
    setBusyHomeworkId(item.id);
    try {
      await toggleHomework(item);
      toast(
        item.effectue ? "Devoir remis dans « À faire »." : "Devoir marqué comme fait.",
        item.effectue ? "info" : "success",
      );
    } catch (error) {
      toast(friendlyMessage(error), "error");
    } finally {
      setBusyHomeworkId(null);
    }
  };

  const heroLoading = coursesLoading && !timetableCache[rangeKey];

  const stats: {
    label: string;
    value: string;
    caption: string;
    icon: typeof GraduationCap;
    iconClass: string;
    to: string;
    trend?: { text: string; positive: boolean };
  }[] = [
    {
      label: "Moyenne générale",
      value: average !== null ? formatGrade(average, 2) : gradesLoading ? "…" : "—",
      caption: average !== null ? `${period?.periode ?? "Période"} · ${mentionForAverage(average)}` : gradesError ? "Notes indisponibles" : "Aucune moyenne publiée",
      icon: GraduationCap,
      iconClass: "bg-brand-50 text-brand-600",
      to: "/notes",
      trend:
        averageDelta !== null
          ? { text: formatSigned(averageDelta, 1), positive: averageDelta >= 0 }
          : undefined,
    },
    {
      label: "Devoirs à faire",
      value: String(pendingHomework.length),
      caption: taskCount > 0 ? `sur ${taskCount} devoir${taskCount > 1 ? "s" : ""} au total` : "Aucun devoir en attente",
      icon: BookOpenCheck,
      iconClass: "bg-amber-50 text-amber-600",
      to: "/devoirs",
    },
    {
      label: "Messages non lus",
      value: String(unreadCount),
      caption: unreadCount > 0 ? "dans ta boîte de réception" : "Ta messagerie est à jour",
      icon: Mail,
      iconClass: "bg-violet-50 text-violet-600",
      to: "/messagerie",
    },
    {
      label: "Vie scolaire",
      value: String(absencesCount + retardsCount),
      caption: `${absencesCount} absence${absencesCount > 1 ? "s" : ""} · ${retardsCount} retard${retardsCount > 1 ? "s" : ""}`,
      icon: ShieldCheck,
      iconClass: "bg-emerald-50 text-emerald-600",
      to: "/vie-scolaire",
    },
  ];

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-1">
        <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-brand-600">{todayLabel}</p>
        <h1 className="text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[38px]">
          Bonjour, {account?.firstName || "toi"}
          <span className="text-brand-600">.</span>
        </h1>
        <p className="text-[14.5px] text-slate-500">Voici l'essentiel de ta journée, sans perdre de temps.</p>
      </div>

      {/* Carte principale : prochain cours + agenda */}
      <section className="relative overflow-hidden rounded-[32px] border border-brand-100/80 bg-gradient-to-br from-[#F1F6FF] via-white to-[#E7F0FF] p-5 shadow-card sm:p-7">
        <div className="grid-dots pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/70 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-200/30 blur-3xl" aria-hidden="true" />

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
          <div className="min-w-0">
            {heroLoading ? (
              <div aria-hidden="true">
                <Skeleton className="h-8 w-40 rounded-full" />
                <Skeleton className="mt-5 h-11 w-3/4" />
                <Skeleton className="mt-4 h-4 w-2/3" />
                <div className="mt-7 flex gap-3">
                  <Skeleton className="h-11 w-52 rounded-full" />
                  <Skeleton className="h-11 w-40 rounded-full" />
                </div>
              </div>
            ) : coursesError && courses.length === 0 ? (
              <InlineError
                message={coursesError}
                onRetry={() => void loadTimetable(range.start, range.end, true)}
              />
            ) : nextCourse ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em]",
                      nextOngoing ? "bg-emerald-100 text-emerald-700" : "bg-brand-600 text-white",
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        nextOngoing ? "animate-pulse bg-emerald-500" : "bg-white",
                      )}
                      aria-hidden="true"
                    />
                    {nextLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[12px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
                    <Clock className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                    {nextCountdown}
                  </span>
                </div>

                <h2 className="mt-4 text-balance text-[30px] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900 sm:text-[38px]">
                  {nextCourse.matiere || nextCourse.text}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {relativeDayLabelWithWeekday(nextCourse.start.slice(0, 10), now)} ·{" "}
                    {formatTimeRange(nextCourse.start, nextCourse.end)}
                  </span>
                  {nextCourse.salle ? (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      Salle {nextCourse.salle}
                    </span>
                  ) : null}
                  {nextCourse.prof ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      {nextCourse.prof}
                    </span>
                  ) : null}
                </div>

                {nextCourse.isModifie || nextCourse.groupe ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {nextCourse.isModifie ? (
                      <Badge tone="amber" dot>
                        Horaire ou salle modifié
                      </Badge>
                    ) : null}
                    {nextCourse.groupe ? <Badge tone="slate">{nextCourse.groupe}</Badge> : null}
                  </div>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    to="/emploi-du-temps"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-600 px-5 text-sm font-semibold text-white shadow-button transition-all hover:bg-brand-700 hover:shadow-lift active:scale-[0.97]"
                  >
                    Voir l'emploi du temps
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/devoirs"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-brand-200 hover:text-brand-700 active:scale-[0.97]"
                  >
                    Cahier de textes
                  </Link>
                </div>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700 ring-1 ring-brand-100">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Journée libre
                </span>
                <h2 className="mt-4 text-[30px] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
                  Aucun cours à venir.
                </h2>
                <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-slate-500">
                  Rien n'est programmé dans les 7 prochains jours. C'est le moment idéal pour prendre une longueur
                  d'avance sur tes devoirs.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Link
                    to="/devoirs"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-600 px-5 text-sm font-semibold text-white shadow-button transition-all hover:bg-brand-700 hover:shadow-lift active:scale-[0.97]"
                  >
                    Ouvrir le cahier de textes
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Mini-agenda */}
          <div className="rounded-[26px] border border-white/90 bg-white/80 p-4 shadow-[0_18px_40px_-24px_rgba(27,100,242,0.35)] backdrop-blur-xl sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">{agendaLabel}</p>
                <p className="mt-0.5 font-display text-[17px] font-bold text-slate-900">
                  {agendaDateLabel || "Tes cours"}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-3.5 space-y-1.5">
              {heroLoading ? (
                <div className="space-y-2 py-1" aria-hidden="true">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-[52px] rounded-2xl" />
                  ))}
                </div>
              ) : agendaCourses.length > 0 ? (
                agendaCourses.slice(0, 4).map((course) => {
                  const style = getSubjectStyle(course.codeMatiere, course.matiere, course.color);
                  return (
                    <div
                      key={course.id}
                      className={cn(
                        "flex items-center gap-2.5 rounded-2xl px-2.5 py-2",
                        course.isAnnule ? "bg-rose-50/70" : "bg-white/75",
                      )}
                    >
                      <span className="w-[72px] shrink-0 text-[10.5px] font-bold tabular-nums text-slate-400">
                        {course.start.slice(11, 16)} – {course.end.slice(11, 16)}
                      </span>
                      <span
                        className="h-7 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: course.isAnnule ? "#FB7185" : style.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-[12.5px] font-bold leading-tight",
                            course.isAnnule
                              ? "text-rose-800 line-through decoration-rose-400"
                              : "text-slate-800",
                          )}
                        >
                          {course.matiere}
                        </p>
                        <p className="mt-0.5 truncate text-[10.5px] text-slate-400">
                          {course.isAnnule
                            ? "Cours annulé"
                            : `${course.salle ? `Salle ${course.salle}` : "Salle non précisée"}${
                                course.prof ? ` · ${course.prof}` : ""
                              }`}
                        </p>
                      </div>
                      {course.isModifie && !course.isAnnule ? <Badge tone="amber">Modifié</Badge> : null}
                    </div>
                  );
                })
              ) : (
                <p className="rounded-2xl bg-white/70 px-3 py-7 text-center text-[13px] text-slate-400">
                  {coursesError ? "Agenda indisponible pour le moment." : "Pas de cours sur cette journée."}
                </p>
              )}
            </div>

            {agendaCourses.length > 4 ? (
              <Link
                to="/emploi-du-temps"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 transition-colors hover:text-brand-700"
              >
                + {agendaCourses.length - 4} autre{agendaCourses.length - 4 > 1 ? "s" : ""} cours
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      {/* Statistiques clés */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Chiffres clés">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              to={stat.to}
              className="group relative flex flex-col rounded-[26px] border border-slate-200/80 bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className={cn("flex h-10 w-10 items-center justify-center rounded-2xl", stat.iconClass)}>
                  <Icon className="h-[19px] w-[19px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-slate-300 transition-colors group-hover:text-brand-500"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-[12px] font-semibold text-slate-500">{stat.label}</p>
              <div className="mt-1 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
                <p className="font-display text-[28px] font-bold leading-none tracking-tight text-slate-900 sm:text-[32px]">
                  {stat.value}
                </p>
                {stat.trend ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold",
                      stat.trend.positive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
                    )}
                  >
                    {stat.trend.positive ? (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    )}
                    {stat.trend.text}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-[11.5px] leading-snug text-slate-400">{stat.caption}</p>
            </Link>
          );
        })}
      </section>

      {/* Devoirs, notes et messages */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <Card className="p-5 sm:p-6">
            <CardTitle
              title="À faire pour bientôt"
              subtitle="Coche un devoir dès qu'il est terminé."
              icon={
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <BookOpenCheck className="h-[19px] w-[19px]" aria-hidden="true" />
                </span>
              }
              action={
                <Link
                  to="/devoirs"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50"
                >
                  Tout voir
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />

            <div className="mt-4">
              {homeworkError && !homeworkFatalError ? (
                <InlineError className="mb-3" message={homeworkError} onRetry={() => void loadHomework(true)} />
              ) : null}
              {homeworkFatalError ? (
                <InlineError
                  message={homeworkError ?? "Impossible de charger tes devoirs."}
                  onRetry={() => void loadHomework(true)}
                />
              ) : homeworkInitialLoading ? (
                <div className="space-y-3" aria-hidden="true">
                  <Skeleton className="h-[64px] rounded-2xl" />
                  <Skeleton className="h-[64px] rounded-2xl" />
                </div>
              ) : pendingHomework.length > 0 ? (
                <ul className="space-y-1">
                  {pendingHomework.slice(0, 4).map((item) => {
                    const due = dueMeta(item.date, now);
                    const preview = htmlToPlainText(item.contenu);
                    const detailLoaded = item.detailLoaded || Boolean(homeworkDetailLoaded[item.date]);
                    const detailFailed = Boolean(homeworkDetailFailed[item.date]) && !item.detailLoaded;
                    const isBusy = busyHomeworkId === item.id;
                    return (
                      <li
                        key={`${item.date}-${item.id}`}
                        className="flex items-start gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-slate-50/80"
                      >
                        <button
                          type="button"
                          onClick={() => void handleToggleHomework(item)}
                          disabled={busyHomeworkId !== null}
                          aria-label={`Marquer « ${item.matiere} » comme fait`}
                          aria-pressed={false}
                          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 bg-white text-transparent transition-all hover:border-brand-500 hover:bg-brand-50 active:scale-90 disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                          )}
                        </button>
                        <SubjectIcon code={item.codeMatiere} name={item.matiere} size="sm" className="mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="truncate text-[13.5px] font-bold text-slate-900">{item.matiere}</p>
                            {item.interrogation ? <Badge tone="amber">Interro</Badge> : null}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[12.5px] leading-relaxed text-slate-500">
                            {preview ||
                              (detailFailed
                                ? "Détail du devoir indisponible."
                                : detailLoaded
                                  ? "Aucun contenu détaillé."
                                  : "Chargement du contenu…")}
                          </p>
                        </div>
                        <Badge tone={due.tone} className="mt-0.5 shrink-0">
                          {due.label}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState
                  compact
                  icon={Check}
                  tone="green"
                  title="Tout est à jour"
                  description="Aucun devoir en attente. Prends une longueur d'avance en relisant tes notes."
                />
              )}
            </div>

            {pendingHomework.length > 4 ? (
              <Link
                to="/devoirs"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:text-brand-700"
              >
                Voir les {pendingHomework.length} devoirs à faire
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5 xl:col-span-5">
          {/* Dernières notes */}
          <Card className="p-5 sm:p-6">
            <CardTitle
              title="Dernières notes"
              subtitle={period?.periode ? `Période actuelle : ${period.periode}` : "Tes évaluations récentes"}
              icon={
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                  <GraduationCap className="h-[19px] w-[19px]" aria-hidden="true" />
                </span>
              }
              action={
                <Link
                  to="/notes"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50"
                >
                  Détails
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
            <div className="mt-3">
              {gradesLoading && !grades ? (
                <div className="space-y-3 py-1" aria-hidden="true">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-1/2 rounded-full" />
                        <Skeleton className="h-2.5 w-3/4 rounded-full" />
                      </div>
                      <Skeleton className="h-8 w-12 rounded-2xl" />
                    </div>
                  ))}
                </div>
              ) : gradesError && !grades ? (
                <InlineError message={gradesError} onRetry={() => void loadGrades(true)} />
              ) : recentNotes.length > 0 ? (
                <ul className="space-y-0.5">
                  {recentNotes.map((note) => (
                    <li key={note.id}>
                      <Link
                        to="/notes"
                        className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-slate-50"
                      >
                        <SubjectIcon code={note.codeMatiere} name={note.libelleMatiere} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-slate-800">{note.libelleMatiere}</p>
                          <p className="truncate text-[11.5px] text-slate-400">{note.devoir}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <ScoreBadge value={note.valeur} sur={note.noteSur} size="sm" />
                          <p className="mt-1 text-[10.5px] text-slate-400">
                            {formatDateShort(parseLocalDate(note.date))}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-2xl bg-slate-50/70 px-4 py-6 text-center text-[13px] text-slate-400">
                  Aucune note publiée pour le moment.
                </p>
              )}
            </div>
          </Card>

          {/* Derniers messages */}
          <Card className="p-5 sm:p-6">
            <CardTitle
              title="Derniers messages"
              subtitle={unreadCount > 0 ? `${formatNumber(unreadCount)} non lu${unreadCount > 1 ? "s" : ""}` : "Boîte de réception à jour"}
              icon={
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Mail className="h-[19px] w-[19px]" aria-hidden="true" />
                </span>
              }
              action={
                <Link
                  to="/messagerie"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50"
                >
                  Ouvrir
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
            <div className="mt-3">
              {inboxLoading && inbox.length === 0 ? (
                <div className="space-y-3 py-1" aria-hidden="true">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-1/3 rounded-full" />
                        <Skeleton className="h-2.5 w-2/3 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : inboxError && inbox.length === 0 ? (
                <InlineError message={inboxError} onRetry={() => void loadMessages(0, "received", true)} />
              ) : recentMessages.length > 0 ? (
                <ul className="space-y-0.5">
                  {recentMessages.map((message) => {
                    const sender = partyFullName(message.from);
                    return (
                      <li key={message.id}>
                        <Link
                          to={`/messagerie?message=${message.id}`}
                          className="flex items-start gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-slate-50"
                        >
                          <Avatar
                            firstName={message.from.prenom}
                            lastName={message.from.nom}
                            size="sm"
                            tone={avatarToneFor(sender)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p
                                className={cn(
                                  "truncate text-[13px]",
                                  message.read ? "font-semibold text-slate-600" : "font-bold text-slate-900",
                                )}
                              >
                                {sender}
                              </p>
                              {!message.read ? (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-label="Non lu" />
                              ) : null}
                            </div>
                            <p
                              className={cn(
                                "mt-0.5 truncate text-[12.5px]",
                                message.read ? "text-slate-500" : "font-semibold text-slate-700",
                              )}
                            >
                              {message.subject}
                            </p>
                          </div>
                          <span className="shrink-0 pt-0.5 text-[10.5px] font-medium text-slate-400">
                            {formatMessageDate(message.date, now)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50/70 px-4 py-6 text-center text-[13px] text-slate-400">
                  <Inbox className="h-5 w-5 text-slate-300" aria-hidden="true" />
                  Aucun message pour le moment.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Bandeau vie scolaire si des éléments sont en attente */}
      {schoolLife && !schoolLifeLoading && !schoolLifeError ? (
        (() => {
          const pendingRetards = schoolLife.retards.filter(
            (item) => !item.justifie || /attente/i.test(item.typeJustification ?? ""),
          );
          const pendingAbsences = schoolLife.absences.filter(
            (item) => !item.justifie || /attente/i.test(item.typeJustification ?? ""),
          );
          const pendingCount = pendingRetards.length + pendingAbsences.length;
          if (pendingCount === 0) return null;
          return (
            <Link
              to="/vie-scolaire"
              className="group flex items-center gap-3.5 rounded-[24px] border border-amber-200/70 bg-amber-50/60 px-4 py-3.5 transition-colors hover:bg-amber-50 sm:px-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-sm">
                <AlertCircle className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold text-amber-900">
                  {pendingCount} élément{pendingCount > 1 ? "s" : ""} à régulariser en vie scolaire
                </p>
                <p className="mt-0.5 text-xs text-amber-700/80">
                  {pendingAbsences.length > 0 ? `${pendingAbsences.length} absence` : ""}
                  {pendingAbsences.length > 0 && pendingRetards.length > 0 ? " · " : ""}
                  {pendingRetards.length > 0 ? `${pendingRetards.length} retard` : ""} en attente de justification.
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-amber-600 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          );
        })()
      ) : null}

      {/* Erreur vie scolaire isolée (non bloquante) */}
      {schoolLifeError && !schoolLife ? (
        <InlineError message={schoolLifeError} onRetry={() => void loadSchoolLife(true)} />
      ) : null}
    </div>
  );
}
