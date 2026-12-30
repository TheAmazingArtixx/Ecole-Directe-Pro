import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useSchoolData } from "../context/DataContext";
import type { Course } from "../types/school";
import {
  addDays,
  formatDayLong,
  formatMonthShort,
  formatWeekRange,
  getWeekRange,
  isSameDay,
  parseLocalDateTime,
  relativeDayLabelWithWeekday,
  startOfDay,
  toISODate,
} from "../lib/date";
import { cn, getSubjectStyle } from "../lib/utils";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { Modal } from "../components/ui/Modal";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { Skeleton, SkeletonLines } from "../components/ui/Skeleton";
import { SubjectIcon } from "../components/ui/SubjectIcon";

type TimetableView = "week" | "day";

const HOUR_HEIGHT = 68;
const GRID_TOP = 14;
const GRID_BOTTOM = 14;

const WEEKDAY_SHORT = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const WEEKDAY_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long" });

function weekdayShort(date: Date): string {
  const value = WEEKDAY_SHORT.format(date).replace(".", "");
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function weekdayLong(date: Date): string {
  const value = WEEKDAY_LONG.format(date);
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function minutesOf(dateTime: string): number {
  const parsed = parseLocalDateTime(dateTime);
  return parsed.getHours() * 60 + parsed.getMinutes();
}

function blockPosition(course: Course, minHour: number): { top: number; height: number } {
  const start = minutesOf(course.start);
  const end = Math.max(minutesOf(course.end), start + 25);
  const top = GRID_TOP + ((start - minHour * 60) / 60) * HOUR_HEIGHT + 2;
  const height = Math.max(((end - start) / 60) * HOUR_HEIGHT - 4, 24);
  return { top, height };
}

function DayCourseCard({
  course,
  hasUndone,
  onOpen,
  extended = false,
}: {
  course: Course;
  hasUndone: boolean;
  onOpen: (course: Course) => void;
  extended?: boolean;
}) {
  const style = getSubjectStyle(course.codeMatiere, course.matiere, course.color);
  return (
    <button
      type="button"
      onClick={() => onOpen(course)}
      className={cn(
        "group flex w-full items-stretch overflow-hidden rounded-[24px] border border-slate-200/80 bg-white text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift active:scale-[0.995]",
        course.isAnnule && "border-rose-200/70",
      )}
    >
      <span
        className="flex w-[74px] shrink-0 flex-col items-center justify-center gap-0.5 px-2 py-3.5 sm:w-[92px]"
        style={{ backgroundColor: course.isAnnule ? "#FFF1F2" : style.soft }}
      >
        <span
          className="font-display text-[17px] font-bold leading-none"
          style={{ color: course.isAnnule ? "#BE123C" : style.color }}
        >
          {course.start.slice(11, 16)}
        </span>
        <span className="text-[10.5px] font-semibold text-slate-400">→ {course.end.slice(11, 16)}</span>
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-3.5 sm:px-4">
        <span
          className="h-10 w-1 shrink-0 rounded-full"
          style={{ backgroundColor: course.isAnnule ? "#FB7185" : style.color }}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "text-[14.5px] font-bold leading-snug",
                course.isAnnule ? "text-rose-800 line-through decoration-rose-400" : "text-slate-900",
              )}
            >
              {course.matiere || course.text}
            </span>
            {course.isAnnule ? (
              <Badge tone="rose">Annulé</Badge>
            ) : course.isModifie ? (
              <Badge tone="amber">Modifié</Badge>
            ) : null}
            {hasUndone && !course.isAnnule ? <Badge tone="blue">Devoir à faire</Badge> : null}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
            {course.salle ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {course.salle}
              </span>
            ) : null}
            {course.prof ? (
              <span className="inline-flex items-center gap-1">
                <UserRound className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {course.prof}
              </span>
            ) : null}
            {course.groupe ? <span className="text-slate-400">{course.groupe}</span> : null}
          </span>
          {extended && course.isModifie && !course.isAnnule ? (
            <span className="mt-1.5 block text-[11.5px] font-medium text-amber-700">
              Horaire ou salle modifié · vérifie les informations avant le cours.
            </span>
          ) : null}
        </span>
        <ChevronRight
          className="hidden h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-brand-500 sm:block"
          aria-hidden="true"
        />
      </span>
    </button>
  );
}

export function TimetablePage() {
  const navigate = useNavigate();
  const {
    timetableCache,
    timetableLoading,
    timetableErrors,
    loadTimetable,
    homeworkDays,
    ensureHomeworkDetails,
    homeworkDetailLoaded,
    homeworkDetailFailed,
    refreshTick,
  } = useSchoolData();

  const [view, setView] = useState<TimetableView>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const today = useMemo(() => startOfDay(new Date()), []);
  const todayISO = toISODate(today);
  const weekRange = useMemo(() => getWeekRange(anchorDate), [anchorDate]);
  const weekKey = `${weekRange.start}_${weekRange.end}`;

  useEffect(() => {
    void loadTimetable(weekRange.start, weekRange.end, refreshTick > 0);
  }, [weekRange.start, weekRange.end, refreshTick, loadTimetable]);

  const courses = timetableCache[weekKey] ?? [];
  const loading = timetableLoading[weekKey] ?? !timetableCache[weekKey];
  const error = timetableErrors[weekKey];

  const visibleDays = useMemo(
    () =>
      weekRange.days.filter(
        (day, index) => index < 5 || courses.some((course) => course.start.slice(0, 10) === toISODate(day)),
      ),
    [weekRange.days, courses],
  );

  const anchorISO = toISODate(anchorDate);
  const dayCourses = useMemo(
    () =>
      courses
        .filter((course) => course.start.slice(0, 10) === anchorISO)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [courses, anchorISO],
  );

  const isCurrentPeriod = view === "week" ? weekRange.days.some((day) => toISODate(day) === todayISO) : anchorISO === todayISO;
  const rangeLabel =
    view === "week"
      ? formatWeekRange(weekRange.start, weekRange.end)
      : `${formatDayLong(anchorDate)} ${anchorDate.getFullYear()}`;

  const hasUndoneHomework = (course: Course): boolean => {
    const date = course.start.slice(0, 10);
    return (homeworkDays[date] ?? []).some(
      (item) => item.codeMatiere === course.codeMatiere && item.hasTask && !item.effectue,
    );
  };

  const goPrev = () => setAnchorDate((date) => addDays(date, view === "week" ? -7 : -1));
  const goNext = () => setAnchorDate((date) => addDays(date, view === "week" ? 7 : 1));
  const goToday = () => setAnchorDate(startOfDay(new Date()));

  const openCourse = (course: Course) => {
    setSelectedCourse(course);
    void ensureHomeworkDetails([course.start.slice(0, 10)]);
  };

  /* ----------------------- Géométrie de la grille semaine ---------------------- */

  const grid = useMemo(() => {
    let minHour = 8;
    let maxHour = 18;
    for (const course of courses) {
      const start = minutesOf(course.start);
      const end = minutesOf(course.end);
      minHour = Math.min(minHour, Math.max(0, Math.floor(start / 60)));
      maxHour = Math.max(maxHour, Math.min(24, Math.ceil(end / 60)));
    }
    const hours = Array.from({ length: maxHour - minHour + 1 }, (_, index) => minHour + index);
    const totalHours = maxHour - minHour;
    const height = GRID_TOP + totalHours * HOUR_HEIGHT + GRID_BOTTOM;
    return { minHour, maxHour, hours, height };
  }, [courses]);

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= grid.minHour * 60 && nowMinutes <= grid.maxHour * 60;
  const nowTop = GRID_TOP + ((nowMinutes - grid.minHour * 60) / 60) * HOUR_HEIGHT;
  const gridTemplateColumns = `62px repeat(${visibleDays.length}, minmax(0, 1fr))`;

  /* ----------------------------- Détail d'un cours ---------------------------- */

  const selectedDate = selectedCourse?.start.slice(0, 10) ?? "";
  const relatedItems = selectedCourse
    ? (homeworkDays[selectedDate] ?? []).filter((item) => item.codeMatiere === selectedCourse.codeMatiere)
    : [];
  const taskItem = relatedItems.find((item) => item.hasTask) ?? null;
  const sessionItem =
    relatedItems.find((item) => item.contenuDeSeance) ?? relatedItems.find((item) => !item.hasTask) ?? null;
  const sessionHtml = sessionItem?.contenuDeSeance ?? null;
  const taskHtml = taskItem?.contenu ?? null;
  const selectedDetailLoaded = selectedDate ? Boolean(homeworkDetailLoaded[selectedDate]) : true;
  const selectedDetailFailed = selectedDate ? Boolean(homeworkDetailFailed[selectedDate]) : false;

  /* --------------------------------- Rendu ----------------------------------- */

  const renderContent = () => {
    if (loading && !timetableCache[weekKey]) {
      return (
        <div aria-hidden="true">
          <Card className="overflow-hidden p-5">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-6 w-48 rounded-full" />
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
            <div className="mt-6 grid grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, column) => (
                <div key={column} className="space-y-3">
                  <Skeleton className="h-14 rounded-2xl" />
                  <Skeleton className="h-24 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                  {column % 2 === 0 ? <Skeleton className="h-20 rounded-2xl" /> : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      );
    }

    if (error && courses.length === 0) {
      return (
        <Card className="p-4 sm:p-6">
          <EmptyState
            icon={AlertCircle}
            tone="amber"
            title="Impossible de charger l'emploi du temps"
            description={error}
            action={
              <Button
                onClick={() => void loadTimetable(weekRange.start, weekRange.end, true)}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Réessayer
              </Button>
            }
          />
        </Card>
      );
    }

    if (view === "week") {
      if (courses.length === 0) {
        return (
          <Card className="p-4 sm:p-6">
            <EmptyState
              icon={CalendarOff}
              title="Aucun cours cette semaine"
              description="Rien n'est programmé pour cette semaine. Tes prochains cours apparaîtront ici dès qu'ils seront publiés."
              action={
                !isCurrentPeriod ? (
                  <Button variant="secondary" onClick={goToday}>
                    Revenir à aujourd'hui
                  </Button>
                ) : undefined
              }
            />
          </Card>
        );
      }

      return (
        <>
          {/* Grille hebdomadaire (desktop) */}
          <div className="hidden lg:block">
            <Card className="overflow-hidden">
              <div
                className="grid border-b border-slate-100"
                style={{ gridTemplateColumns }}
                role="row"
              >
                <div className="border-r border-slate-100" aria-hidden="true" />
                {visibleDays.map((day) => {
                  const isToday = isSameDay(day, today);
                  return (
                    <div
                      key={toISODate(day)}
                      className="flex flex-col items-center justify-center gap-1.5 border-r border-slate-100 px-2 py-3.5 last:border-r-0"
                    >
                      <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
                        {weekdayShort(day)}
                      </span>
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-full font-display text-[18px] font-bold transition-colors",
                          isToday ? "bg-brand-600 text-white shadow-button" : "text-slate-900",
                        )}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid" style={{ gridTemplateColumns }}>
                {/* Gouttière des heures */}
                <div className="relative border-r border-slate-100" style={{ height: grid.height }} aria-hidden="true">
                  {grid.hours.map((hour) => (
                    <span
                      key={hour}
                      className="absolute right-2.5 -translate-y-1/2 text-[10.5px] font-bold tabular-nums text-slate-400"
                      style={{ top: GRID_TOP + (hour - grid.minHour) * HOUR_HEIGHT }}
                    >
                      {String(hour).padStart(2, "0")}:00
                    </span>
                  ))}
                </div>

                {visibleDays.map((day) => {
                  const iso = toISODate(day);
                  const isToday = isSameDay(day, today);
                  const dayCourses = courses
                    .filter((course) => course.start.slice(0, 10) === iso)
                    .sort((a, b) => a.start.localeCompare(b.start));

                  return (
                    <div
                      key={iso}
                      className={cn(
                        "relative border-r border-slate-100 last:border-r-0",
                        isToday && "bg-brand-50/25",
                      )}
                      style={{ height: grid.height }}
                    >
                      {grid.hours.map((hour) => (
                        <div
                          key={hour}
                          className="pointer-events-none absolute inset-x-0 border-t border-slate-100/90"
                          style={{ top: GRID_TOP + (hour - grid.minHour) * HOUR_HEIGHT }}
                          aria-hidden="true"
                        />
                      ))}

                      {isToday && showNowLine ? (
                        <div
                          className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                          style={{ top: nowTop }}
                          aria-hidden="true"
                        >
                          <span className="-ml-[5px] h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600 ring-2 ring-white" />
                          <span className="h-[2px] flex-1 rounded-full bg-brand-600/70" />
                        </div>
                      ) : null}

                      {dayCourses.map((course) => {
                        const style = getSubjectStyle(course.codeMatiere, course.matiere, course.color);
                        const pos = blockPosition(course, grid.minHour);
                        const undone = hasUndoneHomework(course);
                        return (
                          <button
                            key={course.id}
                            type="button"
                            onClick={() => openCourse(course)}
                            title={`${course.matiere} · ${course.start.slice(11, 16)}–${course.end.slice(11, 16)}${
                              course.salle ? ` · ${course.salle}` : ""
                            }`}
                            className="absolute left-1.5 right-1.5 flex flex-col overflow-hidden rounded-2xl border-l-[4px] px-2.5 py-1.5 text-left transition-all duration-200 hover:z-20 hover:-translate-y-0.5 hover:shadow-lift focus-visible:z-20"
                            style={{
                              top: pos.top,
                              height: pos.height,
                              backgroundColor: course.isAnnule ? "#FFF1F2" : style.soft,
                              borderLeftColor: course.isAnnule ? "#FB7185" : style.color,
                            }}
                          >
                            <span className="flex items-center justify-between gap-1">
                              <span
                                className="text-[10px] font-extrabold uppercase tracking-wide"
                                style={{ color: course.isAnnule ? "#BE123C" : style.color }}
                              >
                                {course.start.slice(11, 16)} – {course.end.slice(11, 16)}
                              </span>
                              {undone && !course.isAnnule ? (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
                              ) : null}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 text-[12px] font-bold leading-[1.2]",
                                pos.height < 78 ? "truncate" : "line-clamp-2",
                                course.isAnnule
                                  ? "text-rose-800 line-through decoration-rose-300"
                                  : "text-slate-900",
                              )}
                            >
                              {course.matiere || course.text}
                            </span>
                            {pos.height >= 54 ? (
                              <span
                                className={cn(
                                  "mt-1 truncate text-[10px] font-semibold",
                                  course.isAnnule
                                    ? "text-rose-600"
                                    : course.isModifie
                                      ? "text-amber-700"
                                      : "text-slate-500",
                                )}
                              >
                                {course.isAnnule
                                  ? "Cours annulé"
                                  : [
                                      course.isModifie ? "Modifié" : null,
                                      course.salle ? `Salle ${course.salle}` : course.groupe ?? null,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ") || "Cours"}
                              </span>
                            ) : null}
                            {pos.height >= 92 && course.prof ? (
                              <span className="mt-1 truncate text-[10px] text-slate-400">{course.prof}</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Agenda hebdomadaire (mobile / tablette) */}
          <div className="space-y-5 lg:hidden">
            {visibleDays.map((day) => {
              const iso = toISODate(day);
              const isToday = isSameDay(day, today);
              const dayCourses = courses
                .filter((course) => course.start.slice(0, 10) === iso)
                .sort((a, b) => a.start.localeCompare(b.start));
              return (
                <section key={iso} aria-label={weekdayLong(day)}>
                  <div className="mb-2.5 flex items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-2xl font-display text-[16px] font-bold leading-none",
                        isToday
                          ? "bg-brand-600 text-white shadow-button"
                          : "border border-slate-200/80 bg-white text-slate-900 shadow-sm",
                      )}
                    >
                      {day.getDate()}
                    </span>
                    <div>
                      <p className={cn("font-display text-[16px] font-bold leading-tight", isToday ? "text-brand-700" : "text-slate-900")}>
                        {weekdayLong(day)} {day.getDate()} {formatMonthShort(day)}
                      </p>
                      {isToday ? <p className="text-[11px] font-bold uppercase tracking-wide text-brand-600">Aujourd'hui</p> : null}
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {dayCourses.length > 0 ? (
                      dayCourses.map((course) => (
                        <DayCourseCard
                          key={course.id}
                          course={course}
                          hasUndone={hasUndoneHomework(course)}
                          onOpen={openCourse}
                        />
                      ))
                    ) : (
                      <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-[12.5px] text-slate-400">
                        Pas de cours ce jour.
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      );
    }

    // Vue Jour
    return (
      <div className="mx-auto max-w-3xl">
        {dayCourses.length === 0 ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              icon={CalendarOff}
              title="Pas de cours ce jour"
              description="Profite de ce temps libre ou prends de l'avance sur tes devoirs."
              action={
                <Button variant="secondary" onClick={goToday}>
                  Revenir à aujourd'hui
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {dayCourses.map((course) => (
              <DayCourseCard
                key={course.id}
                course={course}
                hasUndone={hasUndoneHomework(course)}
                onOpen={openCourse}
                extended
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* En-tête */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Planning</p>
          <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
            Emploi du temps
          </h1>
          <p className="mt-1.5 text-[14.5px] text-slate-500">Ta semaine en un coup d'œil, jour par jour.</p>
        </div>
        <SegmentedTabs<TimetableView>
          ariaLabel="Choisir la vue"
          value={view}
          onChange={setView}
          options={[
            { value: "week", label: "Semaine" },
            { value: "day", label: "Jour" },
          ]}
        />
      </div>

      {/* Barre d'outils */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label={view === "week" ? "Semaine précédente" : "Jour précédent"}
            >
              <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label={view === "week" ? "Semaine suivante" : "Jour suivant"}
            >
              <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          <h2 className="ml-1 font-display text-[18px] font-bold leading-tight text-slate-900 sm:text-[20px]">
            {rangeLabel}
          </h2>
          <button
            type="button"
            onClick={goToday}
            className={cn(
              "ml-1 inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
              isCurrentPeriod
                ? "border-brand-200 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700",
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Aujourd'hui
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" aria-hidden="true" /> Annulé
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" /> Modifié
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" /> Devoir à faire
          </span>
        </div>
      </div>

      {error && courses.length > 0 ? (
        <InlineError
          className="mt-4"
          message={error}
          onRetry={() => void loadTimetable(weekRange.start, weekRange.end, true)}
        />
      ) : null}

      <div className="mt-5">{renderContent()}</div>

      {/* Détail d'un cours */}
      <Modal
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        labelledBy="course-modal-title"
        panelClassName="sm:max-w-[580px]"
      >
        {selectedCourse
          ? (() => {
              const style = getSubjectStyle(selectedCourse.codeMatiere, selectedCourse.matiere, selectedCourse.color);
              return (
                <div>
                  <div
                    className="relative overflow-hidden px-6 pb-6 pt-7"
                    style={{ background: `linear-gradient(135deg, ${style.soft}, #FFFFFF 78%)` }}
                  >
                    <div className="flex items-start gap-3.5 pr-8">
                      <SubjectIcon
                        code={selectedCourse.codeMatiere}
                        name={selectedCourse.matiere}
                        size="lg"
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p
                          className="text-[10.5px] font-bold uppercase tracking-[0.16em]"
                          style={{ color: style.color }}
                        >
                          {relativeDayLabelWithWeekday(selectedDate)} · {selectedCourse.start.slice(11, 16)} –{" "}
                          {selectedCourse.end.slice(11, 16)}
                        </p>
                        <h2
                          id="course-modal-title"
                          className="mt-1 text-[24px] font-bold leading-[1.12] text-slate-900"
                        >
                          {selectedCourse.matiere || selectedCourse.text}
                        </h2>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] font-medium text-slate-600">
                          {selectedCourse.salle ? (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              Salle {selectedCourse.salle}
                            </span>
                          ) : null}
                          {selectedCourse.prof ? (
                            <span className="inline-flex items-center gap-1.5">
                              <UserRound className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              {selectedCourse.prof}
                            </span>
                          ) : null}
                          {selectedCourse.groupe ? <span>{selectedCourse.groupe}</span> : null}
                        </div>
                        {selectedCourse.isAnnule || selectedCourse.isModifie || selectedCourse.typeCours !== "COURS" ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {selectedCourse.isAnnule ? (
                              <Badge tone="rose" dot>
                                Annulé
                              </Badge>
                            ) : null}
                            {selectedCourse.isModifie ? (
                              <Badge tone="amber" dot>
                                Modifié
                              </Badge>
                            ) : null}
                            {selectedCourse.typeCours && selectedCourse.typeCours !== "COURS" ? (
                              <Badge tone="slate">{selectedCourse.typeCours}</Badge>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 px-6 pb-7 pt-1">
                    {selectedCourse.isAnnule ? (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-rose-100 bg-rose-50/70 px-4 py-3 text-[13px] font-medium leading-relaxed text-rose-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        Ce cours est annulé. Aucun travail n'est attendu pour cette séance.
                      </div>
                    ) : null}
                    {selectedCourse.isModifie && !selectedCourse.isAnnule ? (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-[13px] font-medium leading-relaxed text-amber-800">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        Ce cours a été modifié : vérifie la salle et l'horaire avant de t'y rendre.
                      </div>
                    ) : null}

                    <section>
                      <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                        <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                        Contenu de la séance
                      </h3>
                      <div className="mt-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                        {!selectedDetailLoaded && !selectedDetailFailed ? (
                          <SkeletonLines lines={2} />
                        ) : selectedDetailFailed ? (
                          <p className="text-[13px] text-slate-400">
                            Le contenu de la séance n'a pas pu être chargé.
                          </p>
                        ) : sessionHtml ? (
                          <div className="prose-ed" dangerouslySetInnerHTML={{ __html: sessionHtml }} />
                        ) : (
                          <p className="text-[13px] text-slate-400">
                            Aucun contenu de séance partagé pour ce cours.
                          </p>
                        )}
                      </div>
                    </section>

                    <section>
                      <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        Travail à faire
                      </h3>
                      <div className="mt-2.5 rounded-2xl border border-slate-200/80 bg-white p-4">
                        {!selectedDetailLoaded && !selectedDetailFailed ? (
                          <SkeletonLines lines={2} />
                        ) : selectedDetailFailed ? (
                          <p className="text-[13px] text-slate-400">Le travail à faire n'a pas pu être chargé.</p>
                        ) : taskItem ? (
                          <>
                            <div className="mb-2.5 flex flex-wrap items-center gap-2">
                              {taskItem.effectue ? (
                                <Badge tone="green">Fait</Badge>
                              ) : (
                                <Badge tone="blue">À faire</Badge>
                              )}
                              {taskItem.interrogation ? (
                                <Badge tone="amber" dot>
                                  Interrogation
                                </Badge>
                              ) : null}
                              {taskItem.rendreEnLigne ? <Badge tone="violet">À rendre en ligne</Badge> : null}
                            </div>
                            {taskHtml ? (
                              <div className="prose-ed" dangerouslySetInnerHTML={{ __html: taskHtml }} />
                            ) : (
                              <p className="text-[13px] text-slate-400">
                                Ce devoir n'a pas de contenu détaillé.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-[13px] text-slate-400">
                            Aucun travail à faire n'a été donné pour ce cours.
                          </p>
                        )}
                      </div>
                    </section>

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSelectedCourse(null);
                          navigate("/devoirs");
                        }}
                        rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                      >
                        Ouvrir le cahier de textes
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })()
          : null}
      </Modal>
    </div>
  );
}
