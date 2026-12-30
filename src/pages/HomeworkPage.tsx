import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  Check,
  CheckCheck,
  ChevronDown,
  Download,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSchoolData } from "../context/DataContext";
import { useToast } from "../components/ui/Toast";
import type { HomeworkDocument, HomeworkItem } from "../types/school";
import {
  DAY_MS,
  formatDateLongNoYear,
  formatDateShort,
  parseLocalDate,
  relativeDayLabelWithWeekday,
  startOfDay,
} from "../lib/date";
import { cn, formatFileSize } from "../lib/utils";
import { friendlyMessage } from "../lib/errors";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { Skeleton, SkeletonLines } from "../components/ui/Skeleton";
import { SubjectIcon } from "../components/ui/SubjectIcon";

type HomeworkFilter = "todo" | "done" | "all";

function matchesFilter(item: HomeworkItem, filter: HomeworkFilter): boolean {
  if (filter === "todo") return item.hasTask && !item.effectue;
  if (filter === "done") return item.hasTask && item.effectue;
  return true;
}

function dayHeading(date: string, count: number): { title: string; subtitle: string } {
  const parsed = parseLocalDate(date);
  const today = startOfDay(new Date());
  const diff = Math.round((parsed.getTime() - today.getTime()) / DAY_MS);
  const title = relativeDayLabelWithWeekday(date);
  if (diff >= -1 && diff <= 1) {
    return { title, subtitle: formatDateLongNoYear(parsed) };
  }
  return { title, subtitle: `${count} devoir${count > 1 ? "s" : ""} · ${formatDateShort(parsed)}` };
}

export function HomeworkPage() {
  const { client } = useAuth();
  const {
    homeworkDays,
    homeworkDetailLoaded,
    homeworkDetailFailed,
    homeworkLoading,
    homeworkError,
    loadHomework,
    ensureHomeworkDetails,
    toggleHomework,
    refreshTick,
  } = useSchoolData();
  const { toast } = useToast();

  const [filter, setFilter] = useState<HomeworkFilter>("todo");
  const [expandedSessions, setExpandedSessions] = useState<Set<number>>(new Set());
  const [busyId, setBusyId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const sortedDates = useMemo(() => Object.keys(homeworkDays).sort(), [homeworkDays]);
  const datesKey = sortedDates.join(",");

  useEffect(() => {
    if (datesKey) void ensureHomeworkDetails(datesKey.split(","));
  }, [datesKey, ensureHomeworkDetails, refreshTick]);

  const allItems = useMemo(
    () =>
      sortedDates.flatMap((date) =>
        (homeworkDays[date] ?? []).map((item) => (item.date === date ? item : { ...item, date })),
      ),
    [sortedDates, homeworkDays],
  );

  const taskItems = useMemo(() => allItems.filter((item) => item.hasTask), [allItems]);
  const todoCount = taskItems.filter((item) => !item.effectue).length;
  const doneCount = taskItems.filter((item) => item.effectue).length;

  const groups = useMemo(() => {
    const dates = sortedDates.filter((date) => (homeworkDays[date] ?? []).some((item) => matchesFilter(item, filter)));
    const ordered = filter === "done" ? [...dates].reverse() : dates;
    return ordered.map((date) => ({
      date,
      items: (homeworkDays[date] ?? [])
        .filter((item) => matchesFilter(item, filter))
        .map((item) => (item.date === date ? item : { ...item, date })),
    }));
  }, [sortedDates, homeworkDays, filter]);

  const initialLoading = homeworkLoading && Object.keys(homeworkDays).length === 0;
  const fatalError = Boolean(homeworkError) && Object.keys(homeworkDays).length === 0;

  const toggleSession = (id: number) => {
    setExpandedSessions((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggle = async (item: HomeworkItem) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      await toggleHomework(item);
      toast(
        item.effectue ? "Devoir remis dans « À faire »." : "Bravo, devoir marqué comme fait !",
        item.effectue ? "info" : "success",
      );
    } catch (error) {
      toast(friendlyMessage(error), "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (item: HomeworkItem, doc: HomeworkDocument) => {
    if (!client || downloadingId !== null) return;
    setDownloadingId(doc.id);
    try {
      const blob = await client.downloadFile({
        id: doc.id,
        libelle: doc.libelle,
        type: doc.type,
        idDevoir: doc.idDevoir ?? item.id,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = doc.libelle;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("Téléchargement lancé.", "info");
    } catch (error) {
      toast(friendlyMessage(error), "error");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div>
      {/* En-tête */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Travail à faire</p>
          <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
            Cahier de textes
          </h1>
          <p className="mt-1.5 text-[14.5px] text-slate-500">
            Tous tes devoirs, classés par jour. Coche-les au fur et à mesure.
          </p>
        </div>

        {!initialLoading && !fatalError && taskItems.length > 0 ? (
          <div className="flex items-center gap-3 rounded-[22px] border border-slate-200/80 bg-white px-4 py-3 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCheck className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-[16px] font-bold leading-none text-slate-900">
                {doneCount} / {taskItems.length} faits
              </p>
              <p className="mt-1 text-[11.5px] text-slate-400">devoirs terminés</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Filtres */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar min-w-0 max-w-full overflow-x-auto">
          <SegmentedTabs<HomeworkFilter>
            ariaLabel="Filtrer les devoirs"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "todo", label: "À faire", count: todoCount },
              { value: "done", label: "Terminés", count: doneCount },
              { value: "all", label: "Tous", count: allItems.length },
            ]}
          />
        </div>
        {homeworkError && !fatalError ? (
          <span className="text-xs font-medium text-rose-600">Certaines données n'ont pas pu être actualisées.</span>
        ) : null}
      </div>

      {homeworkError && !fatalError ? (
        <InlineError className="mt-4" message={homeworkError} onRetry={() => void loadHomework(true)} />
      ) : null}

      {/* Contenu */}
      <div className="mt-5">
        {initialLoading ? (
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
        ) : fatalError ? (
          <Card className="p-4 sm:p-6">
            <EmptyState
              icon={AlertCircle}
              tone="amber"
              title="Impossible de charger tes devoirs"
              description={homeworkError}
              action={
                <Button onClick={() => void loadHomework(true)} leftIcon={<RefreshCw className="h-4 w-4" />}>
                  Réessayer
                </Button>
              }
            />
          </Card>
        ) : groups.length === 0 ? (
          <Card className="p-4 sm:p-6">
            {filter === "todo" ? (
              <EmptyState
                icon={Check}
                tone="green"
                title="Tout est à jour !"
                description="Aucun devoir en attente pour le moment. Prends une longueur d'avance en relisant tes notes."
              />
            ) : filter === "done" ? (
              <EmptyState
                icon={CheckCheck}
                tone="blue"
                title="Aucun devoir terminé pour l'instant"
                description="Coche un devoir dans l'onglet « À faire » pour le retrouver ici."
                action={
                  <Button variant="secondary" onClick={() => setFilter("todo")}>
                    Voir les devoirs à faire
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={BookOpenCheck}
                tone="blue"
                title="Aucun devoir pour le moment"
                description="Les devoirs donnés par tes professeurs apparaîtront ici automatiquement."
              />
            )}
          </Card>
        ) : (
          <div className="space-y-7">
            {groups.map((group) => {
              const heading = dayHeading(group.date, group.items.length);
              const parsedDate = parseLocalDate(group.date);
              const isToday = heading.title === "Aujourd'hui";
              return (
                <section key={group.date} aria-label={`Devoirs — ${heading.title}`}>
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
                        {new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(parsedDate).replace(".", "")}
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
                    {group.items.map((item) => {
                      const isBusy = busyId === item.id;
                      const detailLoaded = item.detailLoaded || Boolean(homeworkDetailLoaded[group.date]);
                      const detailFailed = Boolean(homeworkDetailFailed[group.date]) && !item.detailLoaded;
                      const sessionOpen = expandedSessions.has(item.id);
                      const mainHtml = item.hasTask ? item.contenu : item.contenuDeSeance;
                      return (
                        <Card
                          key={`${group.date}-${item.id}`}
                          className={cn(
                            "p-4 transition-all sm:p-5",
                            item.effectue && item.hasTask && "border-slate-200/60 bg-slate-50/40",
                          )}
                        >
                          <div className="flex items-start gap-3.5">
                            {item.hasTask ? (
                              <button
                                type="button"
                                onClick={() => void handleToggle(item)}
                                disabled={busyId !== null}
                                aria-pressed={item.effectue}
                                aria-label={
                                  item.effectue
                                    ? `Remettre « ${item.matiere} » dans les devoirs à faire`
                                    : `Marquer « ${item.matiere} » comme fait`
                                }
                                className={cn(
                                  "mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 disabled:opacity-60",
                                  item.effectue
                                    ? "border-emerald-500 bg-emerald-500 text-white shadow-[0_6px_14px_-6px_rgba(16,185,129,0.6)]"
                                    : "border-slate-300 bg-white text-transparent hover:border-brand-500 hover:bg-brand-50",
                                )}
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" aria-hidden="true" />
                                ) : (
                                  <Check
                                    className={cn("h-4 w-4", item.effectue && "check-path")}
                                    strokeWidth={3}
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            ) : (
                              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                                <div className="flex min-w-0 items-center gap-3">
                                  <SubjectIcon code={item.codeMatiere} name={item.matiere} size="sm" />
                                  <div className="min-w-0">
                                    <h3
                                      className={cn(
                                        "truncate text-[15px] font-bold leading-tight",
                                        item.effectue && item.hasTask
                                          ? "text-slate-500 line-through decoration-slate-300"
                                          : "text-slate-900",
                                      )}
                                    >
                                      {item.matiere}
                                    </h3>
                                    <p className="mt-0.5 truncate text-[12px] text-slate-400">
                                      {item.nomProf ?? "Professeur"}
                                      {item.donneLe
                                        ? ` · donné le ${formatDateShort(parseLocalDate(item.donneLe))}`
                                        : ""}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {!item.hasTask ? <Badge tone="slate">Séance</Badge> : null}
                                  {item.interrogation ? <Badge tone="amber" dot>Interrogation</Badge> : null}
                                  {item.rendreEnLigne ? <Badge tone="violet">À rendre en ligne</Badge> : null}
                                  {item.effectue && item.hasTask ? <Badge tone="green">Fait</Badge> : null}
                                </div>
                              </div>

                              <div className="mt-3.5">
                                {!detailLoaded && !detailFailed ? (
                                  <SkeletonLines lines={2} />
                                ) : detailFailed ? (
                                  <p className="text-[13px] text-slate-400">
                                    Le détail de ce devoir n'a pas pu être chargé. Le devoir reste visible et peut être
                                    coché.
                                  </p>
                                ) : mainHtml ? (
                                  <div className="prose-ed" dangerouslySetInnerHTML={{ __html: mainHtml }} />
                                ) : item.hasTask ? (
                                  <p className="text-[13px] text-slate-400">Aucun contenu détaillé pour ce devoir.</p>
                                ) : (
                                  <p className="text-[13px] text-slate-400">Aucun contenu de séance partagé.</p>
                                )}
                              </div>

                              {/* Contenu de séance repliable pour les devoirs */}
                              {item.hasTask && detailLoaded && item.contenuDeSeance ? (
                                <div className="mt-3.5">
                                  <button
                                    type="button"
                                    onClick={() => toggleSession(item.id)}
                                    aria-expanded={sessionOpen}
                                    className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
                                  >
                                    <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                    Contenu de la séance
                                    <ChevronDown
                                      className={cn("h-3.5 w-3.5 transition-transform", sessionOpen && "rotate-180")}
                                      aria-hidden="true"
                                    />
                                  </button>
                                  {sessionOpen ? (
                                    <div className="mt-2.5 animate-fade-in rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
                                      <div
                                        className="prose-ed"
                                        dangerouslySetInnerHTML={{ __html: item.contenuDeSeance }}
                                      />
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}

                              {/* Pièces jointes */}
                              {item.documents.length > 0 ? (
                                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
                                  {item.documents.map((doc) => (
                                    <button
                                      key={doc.id}
                                      type="button"
                                      onClick={() => void handleDownload(item, doc)}
                                      disabled={downloadingId !== null}
                                      className="inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-semibold text-slate-600 transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
                                      title={`Télécharger ${doc.libelle}`}
                                    >
                                      <FileText className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                                      <span className="max-w-[220px] truncate">{doc.libelle}</span>
                                      {doc.taille ? (
                                        <span className="hidden text-[10.5px] font-medium text-slate-400 sm:inline">
                                          {formatFileSize(doc.taille)}
                                        </span>
                                      ) : null}
                                      {downloadingId === doc.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                      ) : (
                                        <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                      )}
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
