import { useId, useMemo, useState } from "react";
import type { GradeNote } from "../../types/school";
import type { SubjectStats } from "../../lib/grades";
import { isUsableNote, noteOn20 } from "../../lib/grades";
import { formatDateShortYear, parseLocalDate } from "../../lib/date";
import { clamp, cn, formatGrade, getSubjectStyle } from "../../lib/utils";

function formatRounded(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return formatGrade(value, Math.abs(value - rounded) < 0.005 ? (Number.isInteger(rounded) ? 0 : 1) : 2);
}

interface ChartPoint {
  note: GradeNote;
  value: number;
  x: number;
  y: number;
}

function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return path;
}

/**
 * Courbe d'évolution des notes (sur 20) avec survol interactif.
 * Chaque point correspond à une évaluation ; le détail s'affiche au-dessus du graphique.
 */
export function NoteEvolutionChart({
  notes,
  accentColor = "#1B64F2",
  className,
}: {
  notes: GradeNote[];
  accentColor?: string;
  className?: string;
}) {
  const gradientId = `note-area-${useId().replace(/:/g, "")}`;
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 640;
  const height = 252;
  const pad = { top: 16, right: 18, bottom: 34, left: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const points = useMemo<ChartPoint[]>(() => {
    const usable = notes
      .filter(isUsableNote)
      .map((note) => ({ note, value: noteOn20(note) }))
      .filter((entry): entry is { note: GradeNote; value: number } => entry.value !== null)
      .sort((a, b) => (a.note.date || a.note.dateSaisie).localeCompare(b.note.date || b.note.dateSaisie));

    return usable.map((entry, index) => {
      const ratioX = usable.length === 1 ? 0.5 : index / (usable.length - 1);
      const ratioY = clamp(entry.value, 0, 20) / 20;
      return {
        ...entry,
        x: pad.left + ratioX * innerW,
        y: pad.top + innerH - ratioY * innerH,
      };
    });
  }, [notes, innerH, innerW, pad.left, pad.top]);

  const safeIndex = points.length > 0 ? Math.min(Math.max(activeIndex ?? points.length - 1, 0), points.length - 1) : 0;
  const active = points[safeIndex];

  const linePath = useMemo(() => smoothPath(points), [points]);
  const areaPath = useMemo(() => {
    if (points.length < 2) return "";
    const baseline = pad.top + innerH;
    return `${linePath} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`;
  }, [linePath, points, innerH, pad.top]);

  const xLabelIndexes = useMemo(() => {
    if (points.length === 0) return [];
    const indexes = new Set<number>([0, points.length - 1]);
    const steps = Math.min(4, points.length - 1);
    for (let step = 1; step < steps; step += 1) indexes.add(Math.round((step * (points.length - 1)) / steps));
    return [...indexes].sort((a, b) => a - b);
  }, [points]);

  const yTicks = [20, 15, 10, 5, 0];

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-2 flex min-h-[62px] flex-wrap items-end justify-between gap-3">
        {active ? (
          <>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-[30px] font-bold leading-none" style={{ color: accentColor }}>
                  {formatRounded(active.value)}
                </span>
                <span className="text-sm font-semibold text-slate-400">/20</span>
                {active.note.moyenneClasse !== null ? (
                  <span className="ml-2 text-[12px] font-medium text-slate-400">
                    classe {formatGrade(active.note.moyenneClasse, 1)}
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 truncate text-[13px] font-semibold text-slate-800">{active.note.devoir}</p>
              <p className="truncate text-[12px] text-slate-400">
                {active.note.libelleMatiere} · {formatDateShortYear(parseLocalDate(active.note.date))} · coef.{" "}
                {formatRounded(active.note.coef)}
              </p>
            </div>
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline-flex">
              {points.length} évaluation{points.length > 1 ? "s" : ""}
            </span>
          </>
        ) : (
          <p className="text-sm text-slate-400">Aucune évaluation sur cette période.</p>
        )}
      </div>

      {points.length > 0 ? (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full overflow-visible"
            role="group"
            aria-label={`Évolution des notes : ${points.length} évaluations, de ${formatRounded(points[0].value)} à ${formatRounded(points[points.length - 1].value)} sur 20.`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {yTicks.map((tick) => {
              const y = pad.top + innerH - (tick / 20) * innerH;
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y}
                    y2={y}
                    stroke={tick === 0 ? "#CBD5E1" : "#E8EEF7"}
                    strokeWidth="1"
                    strokeDasharray={tick === 0 ? undefined : "4 6"}
                  />
                  <text x={pad.left - 10} y={y + 3.5} textAnchor="end" fontSize="10.5" fontWeight="600" fill="#94A3B8">
                    {tick}
                  </text>
                </g>
              );
            })}

            {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
            {points.length > 1 ? (
              <path
                d={linePath}
                fill="none"
                stroke={accentColor}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {/* Ligne et point actifs */}
            {active ? (
              <g pointerEvents="none">
                <line
                  x1={active.x}
                  x2={active.x}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  stroke={accentColor}
                  strokeOpacity="0.25"
                  strokeWidth="1.5"
                  strokeDasharray="3 5"
                />
                <circle cx={active.x} cy={active.y} r="10" fill={accentColor} opacity="0.14" />
                <circle cx={active.x} cy={active.y} r="6" fill="#FFFFFF" stroke={accentColor} strokeWidth="3.2" />
              </g>
            ) : null}

            {points.map((point, index) => (
              <circle
                key={`dot-${point.note.id}`}
                cx={point.x}
                cy={point.y}
                r={index === safeIndex ? 5.5 : 4}
                fill={index === safeIndex ? accentColor : "#FFFFFF"}
                stroke={index === safeIndex ? "#FFFFFF" : accentColor}
                strokeWidth={index === safeIndex ? 2.5 : 2.2}
                pointerEvents="none"
              />
            ))}

            {xLabelIndexes.map((index) => (
              <text
                key={`x-${index}`}
                x={points[index].x}
                y={height - 10}
                textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
                fontSize="10.5"
                fontWeight="600"
                fill="#94A3B8"
              >
                {formatDateShortYear(parseLocalDate(points[index].note.date))}
              </text>
            ))}

            {/* Zones de survol / focus */}
            {points.map((point, index) => {
              const zoneWidth = innerW / points.length;
              const zoneX =
                points.length === 1
                  ? pad.left
                  : clamp(point.x - zoneWidth / 2, pad.left, pad.left + innerW - zoneWidth);
              return (
                <rect
                  key={`zone-${point.note.id}`}
                  x={zoneX}
                  y={pad.top}
                  width={zoneWidth}
                  height={innerH}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${point.note.devoir} : ${formatRounded(point.value)} sur 20`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onBlur={() => setActiveIndex(null)}
                  className="cursor-pointer stroke-transparent outline-none transition-[stroke] duration-150 focus-visible:stroke-brand-500 focus-visible:stroke-2"
                />
              );
            })}
          </svg>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Comparaison par matière : moyenne de l'élève (couleur de la matière) et moyenne de classe (gris).
 */
export function ClassComparisonChart({ stats, className }: { stats: SubjectStats[]; className?: string }) {
  const rows = useMemo(
    () =>
      stats
        .filter((stat) => stat.average !== null)
        .sort((a, b) => b.discipline.coef - a.discipline.coef || (b.average ?? 0) - (a.average ?? 0)),
    [stats],
  );

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Aucune moyenne à comparer pour cette période.</p>;
  }

  return (
    <div className={cn("thin-scrollbar max-h-[286px] space-y-4 overflow-y-auto pr-1.5", className)}>
      <div className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" /> Toi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" /> Classe
        </span>
      </div>
      {rows.map((stat) => {
        const style = getSubjectStyle(stat.discipline.codeMatiere, stat.discipline.discipline);
        const you = stat.average ?? 0;
        const classAvg = stat.classAverage;
        return (
          <div key={stat.discipline.codeMatiere || stat.discipline.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] font-semibold text-slate-700">{stat.discipline.discipline}</span>
              <span className="shrink-0 font-display text-[14px] font-bold text-slate-900">
                {formatRounded(you)}
                <span className="ml-1 font-sans text-[11px] font-medium text-slate-400">
                  {classAvg !== null ? `classe ${formatRounded(classAvg)}` : ""}
                </span>
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-out"
                  style={{ width: `${clamp((you / 20) * 100, 3, 100)}%`, backgroundColor: style.color }}
                />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-50">
                <div
                  className="h-full rounded-full bg-slate-300 transition-[width] duration-700 ease-out"
                  style={{ width: `${clamp(((classAvg ?? 0) / 20) * 100, 3, 100)}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
