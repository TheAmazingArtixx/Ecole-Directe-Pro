/**
 * Utilitaires de dates.
 * Les dates ÉcoleDirecte ("YYYY-MM-DD" et "YYYY-MM-DD HH:mm") sont des dates
 * locales d'établissement : on les parse toujours manuellement pour éviter
 * les décalages de fuseau horaire.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function parseLocalDateTime(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(value);
  if (!match) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
  }
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
  );
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalDateTimeString(date: Date): string {
  return `${toISODate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes());
  next.setDate(next.getDate() + days);
  return next;
}

export function addDaysISO(iso: string, days: number): string {
  return toISODate(addDays(parseLocalDate(iso), days));
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfWeek(date: Date, weekStartsOn = 1): Date {
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  const monday = addDays(startOfDay(date), -diff);
  return monday;
}

export function endOfWeek(date: Date, weekStartsOn = 1): Date {
  return addDays(startOfWeek(date, weekStartsOn), 6);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

export function isSameISO(a: string, b: string): boolean {
  return a.slice(0, 10) === b.slice(0, 10);
}

export function isWeekend(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

export function weekdayIndexMondayFirst(date: Date): number {
  return (date.getDay() + 6) % 7; // 0 = lundi … 6 = dimanche
}

/** Renvoie le prochain jour avec cours (lundi → samedi) à partir d'aujourd'hui inclus. */
export function nextSchoolDay(from: Date = new Date(), includeToday = true): Date {
  let cursor = includeToday ? startOfDay(from) : addDays(startOfDay(from), 1);
  for (let i = 0; i < 8; i += 1) {
    if (cursor.getDay() !== 0) return cursor;
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

export function getSchoolYear(date: Date = new Date()): string {
  const year = date.getFullYear();
  const start = date.getMonth() >= 7 ? year : year - 1; // août = mois 7
  return `${start}-${start + 1}`;
}

const DATE_LONG = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const DATE_LONG_NO_YEAR = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const DATE_SHORT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const DATE_SHORT_YEAR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const DATE_DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const MONTH_SHORT = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat("fr-FR", { month: "long" });
const TIME = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateLong(date: Date): string {
  return capitalize(DATE_LONG.format(date));
}

export function formatDateLongNoYear(date: Date): string {
  return capitalize(DATE_LONG_NO_YEAR.format(date));
}

export function formatDateShort(date: Date): string {
  return DATE_SHORT.format(date).replace(".", "");
}

export function formatDateShortYear(date: Date): string {
  return DATE_SHORT_YEAR.format(date).replace(".", "");
}

export function formatDayLong(date: Date): string {
  return capitalize(DATE_DAY.format(date));
}

export function formatMonthShort(date: Date): string {
  return MONTH_SHORT.format(date).replace(".", "");
}

export function formatMonthLong(date: Date): string {
  return MONTH_LONG.format(date);
}

export function formatTime(date: Date): string {
  return TIME.format(date);
}

export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${start.slice(11, 16)} – ${end.slice(11, 16)}`;
}

/** "Aujourd'hui", "Demain", "Hier" ou "lundi 5 janvier". */
export function relativeDayLabel(iso: string | Date, today: Date = new Date()): string {
  const date = typeof iso === "string" ? parseLocalDate(iso) : startOfDay(iso);
  const base = startOfDay(today);
  const diff = Math.round((date.getTime() - base.getTime()) / DAY_MS);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  if (diff === -1) return "Hier";
  if (diff > 1 && diff < 7) return formatDayLong(date);
  return formatDateShortYear(date);
}

export function relativeDayLabelWithWeekday(iso: string | Date, today: Date = new Date()): string {
  const date = typeof iso === "string" ? parseLocalDate(iso) : startOfDay(iso);
  const base = startOfDay(today);
  const diff = Math.round((date.getTime() - base.getTime()) / DAY_MS);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  if (diff === -1) return "Hier";
  return formatDayLong(date);
}

/** "il y a 5 min", "il y a 2 h", "hier", "12 déc." */
export function formatRelativeTime(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === "string" ? parseLocalDateTime(value) : value;
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1 && diffMin > -1) return "à l'instant";
  if (diffMin >= 1 && diffMin < 60) return `il y a ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours >= 1 && diffHours < 24 && isSameDay(date, now)) {
    return `il y a ${diffHours} h`;
  }
  const diffDays = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY_MS);
  if (diffDays === 0) return formatTime(date);
  if (diffDays === 1) return "hier";
  if (date.getFullYear() === now.getFullYear()) return formatDateShort(date);
  return formatDateShortYear(date);
}

export function formatMessageDate(value: string, now: Date = new Date()): string {
  const date = parseLocalDateTime(value);
  if (Number.isNaN(date.getTime())) return value;
  if (isSameDay(date, now)) return formatTime(date);
  const diffDays = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY_MS);
  if (diffDays > 0 && diffDays < 7) return capitalize(formatDayLong(date).split(" ")[0]);
  if (date.getFullYear() === now.getFullYear()) return formatDateShort(date);
  return formatDateShortYear(date);
}

export function formatMessageDateLong(value: string): string {
  const date = parseLocalDateTime(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${formatDayLong(date)} à ${formatTime(date)}`;
}

/** Bornes d'une semaine (lundi → dimanche) au format ISO. */
export function getWeekRange(reference: Date): { start: string; end: string; days: Date[] } {
  const monday = startOfWeek(reference);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  return { start: toISODate(monday), end: toISODate(days[6]), days };
}

export function formatWeekRange(startISO: string, endISO: string): string {
  const start = parseLocalDate(startISO);
  const end = parseLocalDate(endISO);
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${start.getDate()} – ${end.getDate()} ${formatMonthLong(end)} ${end.getFullYear()}`;
  }
  if (sameYear) {
    return `${start.getDate()} ${formatMonthLong(start)} – ${end.getDate()} ${formatMonthLong(end)} ${end.getFullYear()}`;
  }
  return `${formatDateShortYear(start)} – ${formatDateShortYear(end)}`;
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function humanDuration(from: Date, to: Date): string {
  const totalMinutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60000));
  if (totalMinutes < 1) return "maintenant";
  if (totalMinutes < 60) return `dans ${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return minutes === 0 ? `dans ${hours} h` : `dans ${hours} h ${pad2(minutes)}`;
  const days = Math.round(hours / 24);
  return days <= 1 ? "demain" : `dans ${days} jours`;
}

/** "le vendredi 19 novembre 2026 de 08:30 à 12:30" */
export function formatDisplayDate(startISO: string, endISO?: string): string {
  const start = parseLocalDateTime(startISO);
  const base = `le ${formatDayLong(start).toLowerCase()} ${start.getFullYear()}`;
  if (!endISO) return base;
  const end = parseLocalDateTime(endISO);
  if (isSameDay(start, end)) {
    return `${base} de ${formatClock(start)} à ${formatClock(end)}`;
  }
  return `${base} à ${formatTime(start)} – le ${formatDayLong(end).toLowerCase()} ${end.getFullYear()} à ${formatTime(end)}`;
}
