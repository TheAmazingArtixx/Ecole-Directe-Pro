import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpenText,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useSchoolData } from "../context/DataContext";
import type { HomeworkDocument } from "../types/school";
import {
  addDays,
  DAY_MS,
  formatDateLongNoYear,
  formatDayLong,
  formatMonthShort,
  formatWeekRange,
  getWeekRange,
  parseLocalDate,
  relativeDayLabelWithWeekday,
  startOfDay,
  toISODate,
} from "../lib/date";
import { cn } from "../lib/utils";
import { useDocumentDownload } from "../lib/hooks";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { DocumentButton } from "../components/ui/DocumentButton";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { Skeleton } from "../components/ui/Skeleton";
import { SubjectIcon } from "../components/ui/SubjectIcon";

type SessionView = "day" | "subject";

interface SessionEntry {
  key: string;
  date: string;
  id: number;
  matiere: string;
  codeMatiere: string;
  nomProf?: string;
  contenu: string;
  documents: HomeworkDocument[];
}

interface DayGroup {
  date: string;
  entries: SessionEntry[];
}

interface SubjectGroup {
  key: string;
  matiere: string;
  codeMatiere: string;
  entries: SessionEntry[];
}

function dayHeading(date: string, count: number): { title: string; subtitle: string } {
  const parsed = parseLocalDate(date);
  const today = startOfDay(new Date());
  const diff = Math.round((parsed.getTime() - today.getTime()) / DAY_MS);
  const title = relativeDayLabelWithWeekday(date);
  const countLabel = `${count} contenu${count > 1 ? "s" : ""} de séance`;
  if (diff >= -1 && diff <= 1) {
    return { title, subtitle: `${formatDateLongNoYear(parsed)} · ${countLabel}` };
  }
  return { title, subtitle: countLabel };
}

function SessionCard({
  entry,
  subjectView,
  downloadingId,
  onDownload,
}: {
  entry: SessionEntry;
  subjectView: boolean;
  downloadingId: number | null;
  onDownload: (entry: SessionEntry, doc: HomeworkDocument) => void;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        {subjectView ? null : (
          <SubjectIcon code={entry.codeMatiere} name={entry.matiere} size="md" className="mt-0.5" />
        )}
        <div className="min-w-0 flex-1">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-tight text-slate-900">
              {subjectView ? formatDayLong(parseLocalDate(entry.date)) : entry.matiere}
            </h3>
            <p className="mt-0.5 text-[12px] text-slate-400">{entry.nomProf ?? "Professeur"}</p>
          </div>

          <div className="prose-ed mt-3" dangerouslySetInnerHTML={{ __html: entry.contenu }} />

          {entry.documents.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
              {entry.documents.map((doc) => (
                <DocumentButton
                  key={doc.id}
                  doc={doc}
                  downloading={downloadingId === doc.id}
                  disabled={downloadingId !== null}
                  onDownload={() => onDownload(entry, doc)}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export function SessionContentPage() {
  const {
    homeworkDays,
    homeworkSummaries,
    homeworkDetailLoaded,
    homeworkDetailFailed,
    ensureHomeworkDetails,
    timetableCache,
    timetableErrors,
    loadTimetable,
    refreshTick,
  } = useSchoolData();
  const { downloadingId, downloadDocument } = useDocumentDownload();

  const [view, setView] = useState<SessionView>("day");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [retrying, setRetrying] = useState(false);

  const today = useMemo(() => startOfDay(new Date()), []);
  const todayISO = toISODate(today);
  const weekRange = useMemo(() => getWeekRange(anchorDate), [anchorDate]);
  const weekKey = `${weekRange.start}_${weekRange.end}`;
  const isCurrentWeek = weekRange.start <= todayISO && todayISO <= weekRange.end;
  const weekFallbackDates = useMemo(() => weekRange.days.slice(0, 6).map(toISODate), [weekRange]);

  const courses = timetableCache[weekKey];
  const timetableFailed = Boolean(timetableErrors[weekKey]);
  const waitingSchedule = courses === undefined && !timetableFailed;

  useEffect(() => {
    void loadTimetable(weekRange.start, weekRange.end, refreshTick > 0);
  }, [weekRange.start, weekRange.end, refreshTick, loadTimetable]);

  // Jours à interroger : jours de cours de la semaine (ou lundi–samedi si l'emploi du temps
  // est indisponible), plus les jours signalés par le cahier de textes.
  const weekDates = useMemo(() => {
    if (waitingSchedule) return [];
    const dates = new Set<string>();
    if (courses && courses.length > 0) {
      for (const course of courses) {
        const date = course.start.slice(0, 10);
        if (date >= weekRange.start && date <= weekRange.end) dates.add(date);
      }
    } else {
      for (const date of weekFallbackDates) dates.add(date);
    }
    for (const date of Object.keys(homeworkSummaries)) {
      if (date >= weekRange.start && date <= weekRange.end) dates.add(date);
    }
    return [...dates].sort();
  }, [waitingSchedule, courses, weekRange.start, weekRange.end, weekFallbackDates, homeworkSummaries]);
  const weekDatesKey = weekDates.join(",");
  const overviewDatesInWeek = useMemo(
    () => Object.keys(homeworkSummaries).some((date) => date >= weekRange.start && date <= weekRange.end),
    [homeworkSummaries, weekRange.start, weekRange.end],
  );
  const scheduleEmpty = courses !== undefined && courses.length === 0 && !overviewDatesInWeek;

  useEffect(() => {
    const dates = weekDatesKey ? weekDatesKey.split(",") : [];
    if (dates.length > 0) void ensureHomeworkDetails(dates);
  }, [weekDatesKey, ensureHomeworkDetails, refreshTick]);

  const entries = useMemo<SessionEntry[]>(() => {
    const result: SessionEntry[] = [];
    for (const date of weekDates) {
      (homeworkDays[date] ?? []).forEach((item, index) => {
        if (!item.contenuDeSeance) return;
        result.push({
          key: `${date}-${item.id}-${item.codeMatiere}-${index}`,
          date,
          id: item.id,
          matiere: item.matiere,
          codeMatiere: item.codeMatiere,
          nomProf: item.nomProf,
          contenu: item.contenuDeSeance,
          documents: item.sessionDocuments ?? [],
        });
      });
    }
    return result;
  }, [weekDates, homeworkDays]);

  const dayGroups = useMemo<DayGroup[]>(
    () =>
      weekDates
        .map((date) => ({ date, entries: entries.filter((entry) => entry.date === date) }))
        .filter((group) => group.entries.length > 0),
    [weekDates, entries],
  );

  const subjectGroups = useMemo<SubjectGroup[]>(() => {
    const groups = new Map<string, SubjectGroup>();
    for (const entry of entries) {
      const key = entry.codeMatiere || entry.matiere;
      const existing = groups.get(key);
      if (existing) {
        existing.entries.push(entry);
      } else {
        groups.set(key, {
          key,
          matiere: entry.matiere,
          codeMatiere: entry.codeMatiere,
          entries: [entry],
        });
      }
    }
    return [...groups.values()]
      .map((group) => ({
        ...group,
        entries: [...group.entries].sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .sort((a, b) => a.matiere.localeCompare(b.matiere, "fr"));
  }, [entries]);

  const pendingDates = useMemo(
    () => weekDates.filter((date) => !homeworkDetailLoaded[date] && !homeworkDetailFailed[date]),
    [weekDates, homeworkDetailLoaded, homeworkDetailFailed],
  );
  const failedDates = useMemo(
    () => weekDates.filter((date) => homeworkDetailFailed[date] && !homeworkDetailLoaded[date]),
    [weekDates, homeworkDetailLoaded, homeworkDetailFailed],
  );

  const hasEntries = entries.length > 0;
  const loading = waitingSchedule || pendingDates.length > 0;
  const failed = !loading && failedDates.length > 0 && !hasEntries && !scheduleEmpty;
  const partialFailure = !loading && failedDates.length > 0 && hasEntries;
  const weekLabel = formatWeekRange(weekRange.start, weekRange.end);

  const goPrev = () => setAnchorDate((date) => addDays(date, -7));
  const goNext = () => setAnchorDate((date) => addDays(date, 7));
  const goToday = () => setAnchorDate(startOfDay(new Date()));

  const retryFailed = async () => {
    if (failedDates.length === 0 || retrying) return;
    setRetrying(true);
    try {
      await ensureHomeworkDetails(failedDates);
    } finally {
      setRetrying(false);
    }
  };

  const handleDownload = (entry: SessionEntry, doc: HomeworkDocument) => {
    void downloadDocument({
      id: doc.id,
      libelle: doc.libelle,
      type: doc.type,
      idDevoir: doc.idDevoir ?? entry.id,
    });
  };

  return (
    <div>
      {/* En-tête */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Cahier de textes</p>
          <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
            Contenu de séance
          </h1>
          <p className="mt-1.5 text-[14.5px] text-slate-500">
            Ce qui a été fait en cours, par jour ou par matière.
          </p>
        </div>

        {!loading && hasEntries ? (
          <div className="flex items-center gap-3 rounded-[22px] border border-slate-200/80 bg-white px-4 py-3 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <BookOpenText className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-[16px] font-bold leading-none text-slate-900">
                {entries.length} contenu{entries.length > 1 ? "s" : ""}
              </p>
              <p className="mt-1 text-[11.5px] text-slate-400">cette semaine</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Semaine et affichage */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label="Semaine précédente"
            >
              <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label="Semaine suivante"
            >
              <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          <h2 className="ml-1 font-display text-[17px] font-bold leading-tight text-slate-900 sm:text-[19px]">
            {weekLabel}
          </h2>
          {!isCurrentWeek ? (
            <button
              type="button"
              onClick={goToday}
              className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Cette semaine
            </button>
          ) : null}
        </div>

        <SegmentedTabs<SessionView>
          ariaLabel="Grouper les contenus de séance"
          size="sm"
          value={view}
          onChange={setView}
          options={[
            {
              value: "day",
              label: "Par jour",
              icon: <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />,
              count: !loading && hasEntries ? dayGroups.length : undefined,
            },
            {
              value: "subject",
              label: "Par matière",
              icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
              count: !loading && hasEntries ? subjectGroups.length : undefined,
            },
          ]}
        />
      </div>

      {loading && hasEntries ? (
        <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Chargement des autres jours…
        </p>
      ) : null}

      {partialFailure ? (
        <InlineError
          className="mt-4"
          message="Certains jours de la semaine n'ont pas pu être chargés."
          onRetry={() => void retryFailed()}
        />
      ) : null}

      {/* Contenu */}
      <div className="mt-5">
        {loading && !hasEntries ? (
          <div className="space-y-6" aria-hidden="true">
            {[0, 1].map((group) => (
              <div key={group} className="flex gap-4">
                <Skeleton className="hidden h-11 w-11 shrink-0 rounded-2xl sm:block" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-5 w-44 rounded-full" />
                  <Skeleton className="h-[148px] rounded-[28px]" />
                </div>
              </div>
            ))}
          </div>
        ) : failed ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              icon={AlertCircle}
              tone="amber"
              title="Impossible de charger les contenus de séance"
              description="ÉcoleDirecte n'a pas répondu pour cette semaine. Réessaie dans un instant."
              action={
                <Button onClick={() => void retryFailed()} loading={retrying} leftIcon={<RefreshCw className="h-4 w-4" />}>
                  Réessayer
                </Button>
              }
            />
          </Card>
        ) : !hasEntries ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              icon={BookOpenText}
              tone="violet"
              title="Aucun contenu de séance cette semaine"
              description="Les professeurs publient ici le résumé de ce qui a été fait en cours. Consulte une autre semaine ou reviens plus tard."
              action={
                isCurrentWeek ? (
                  <Button variant="secondary" onClick={goPrev} leftIcon={<ChevronLeft className="h-4 w-4" />}>
                    Voir la semaine précédente
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={goToday} leftIcon={<CalendarDays className="h-4 w-4" />}>
                    Revenir à cette semaine
                  </Button>
                )
              }
            />
          </Card>
        ) : view === "day" ? (
          <div className="space-y-7">
            {dayGroups.map((group) => {
              const heading = dayHeading(group.date, group.entries.length);
              const parsedDate = parseLocalDate(group.date);
              const isToday = heading.title === "Aujourd'hui";
              return (
                <section key={group.date} aria-label={`Contenu de séance — ${heading.title}`}>
                  <div className="mb-3.5 flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border bg-white shadow-sm",
                        isToday ? "border-brand-200 bg-brand-50" : "border-slate-200/80",
                      )}
                    >
                      <span
                        className={cn(
                          "font-display text-[17px] font-bold leading-none",
                          isToday ? "text-brand-700" : "text-slate-900",
                        )}
                      >
                        {parsedDate.getDate()}
                      </span>
                      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                        {formatMonthShort(parsedDate)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-[20px] font-bold leading-tight text-slate-900">
                        {heading.title}
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-slate-400">{heading.subtitle}</p>
                    </div>
                  </div>

                  <div className="space-y-3 sm:pl-14">
                    {group.entries.map((entry) => (
                      <SessionCard
                        key={entry.key}
                        entry={entry}
                        subjectView={false}
                        downloadingId={downloadingId}
                        onDownload={handleDownload}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="space-y-7">
            {subjectGroups.map((group) => (
              <section key={group.key} aria-label={`Contenu de séance — ${group.matiere}`}>
                <div className="mb-3.5 flex items-center gap-3">
                  <SubjectIcon code={group.codeMatiere} name={group.matiere} size="md" />
                  <div className="min-w-0">
                    <h2 className="font-display text-[20px] font-bold leading-tight text-slate-900">
                      {group.matiere}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-400">
                      {group.entries.length} séance{group.entries.length > 1 ? "s" : ""} cette semaine
                    </p>
                  </div>
                </div>

                <div className="space-y-3 sm:pl-14">
                  {group.entries.map((entry) => (
                    <SessionCard
                      key={entry.key}
                      entry={entry}
                      subjectView
                      downloadingId={downloadingId}
                      onDownload={handleDownload}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
