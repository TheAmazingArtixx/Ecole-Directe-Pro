import { clsx, type ClassValue } from "clsx";
import DOMPurify from "dompurify";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/* ------------------------------------------------------------------ */
/* Nombres                                                             */
/* ------------------------------------------------------------------ */

const FR_NUMBER = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number, digits?: number): string {
  if (!Number.isFinite(value)) return "—";
  if (digits === undefined) return FR_NUMBER.format(value);
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatGrade(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return formatNumber(value, digits);
}

export function formatSigned(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  const formatted = formatNumber(Math.abs(value), digits);
  if (Math.abs(value) < 0.05) return `± ${formatNumber(0, digits)}`;
  return `${value > 0 ? "+" : "−"} ${formatted}`;
}

/** Convertit "15,50", "15.5", 15.5 ou null en nombre (ou null). */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!cleaned || cleaned === "--" || cleaned.toUpperCase() === "ABS") return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getInitials(firstName = "", lastName = ""): string {
  const first = firstName.trim().charAt(0);
  const last = lastName.trim().charAt(0);
  const initials = `${first}${last}`.toUpperCase();
  return initials || "ED";
}

export function getFullName(firstName?: string, lastName?: string): string {
  return [firstName, lastName].filter(Boolean).join(" ").trim() || "Utilisateur";
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count > 1 ? plural : singular}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

/* ------------------------------------------------------------------ */
/* Base64 & HTML ÉcoleDirecte                                          */
/* ------------------------------------------------------------------ */

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export function decodeBase64Text(input: string): string {
  const cleaned = input.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = cleaned + "=".repeat((4 - (cleaned.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

/** Décode une chaîne si elle ressemble vraiment à du Base64 ; sinon la renvoie telle quelle. */
export function decodeMaybeBase64(input: string | null | undefined): string {
  if (!input) return "";
  const trimmed = input.trim();
  const cleaned = trimmed.replace(/\s/g, "");
  if (cleaned.length < 8 || cleaned.length % 4 !== 0 || !BASE64_PATTERN.test(cleaned)) {
    return input;
  }
  try {
    const decoded = decodeBase64Text(cleaned);
    if (!decoded || decoded.includes("\uFFFD")) return input;
    // Un texte lisible contient des espaces ou des balises ; du binaire décodé par erreur est peu imprimable.
    const printable = decoded.replace(/[^\x20-\x7E\u00A0-\u024F\u2010-\u203A\u20AC\n\r\t]/g, "");
    if (printable.length / decoded.length < 0.9) return input;
    return decoded;
  } catch {
    return input;
  }
}

/** Nettoie le HTML ÉcoleDirecte (couleurs, polices et scripts retirés) pour l'adapter au design. */
export function sanitizeEdHtml(rawHtml: string | null | undefined): string {
  if (!rawHtml) return "";
  const clean = DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS: [
      "style",
      "script",
      "iframe",
      "object",
      "embed",
      "form",
      "input",
      "button",
      "select",
      "textarea",
      "link",
      "meta",
      "base",
      "img",
      "svg",
      "video",
      "audio",
    ],
    FORBID_ATTR: ["style", "class", "id", "width", "height", "bgcolor", "color", "face", "size"],
    ALLOW_DATA_ATTR: false,
  });
  if (typeof document === "undefined") return clean;

  const container = document.createElement("div");
  container.innerHTML = clean;
  container.querySelectorAll("a").forEach((link) => {
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer nofollow");
  });
  container.querySelectorAll("font").forEach((font) => {
    font.replaceWith(...Array.from(font.childNodes));
  });
  return container.innerHTML;
}

/** Convertit un contenu Base64 ÉcoleDirecte en HTML sanitisé. */
export function decodeEdHtml(raw: string | null | undefined): string {
  if (!raw) return "";
  const decoded = decodeMaybeBase64(raw);
  return sanitizeEdHtml(decoded);
}

/** Texte brut d'un contenu HTML (aperçus, extraits). */
export function htmlToPlainText(html: string | null | undefined): string {
  if (!html) return "";
  if (typeof document === "undefined") return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const container = document.createElement("div");
  container.innerHTML = html;
  return (container.textContent ?? "").replace(/\s+/g, " ").trim();
}

/* ------------------------------------------------------------------ */
/* Couleurs des matières                                               */
/* ------------------------------------------------------------------ */

interface SubjectRule {
  pattern: RegExp;
  short: string;
  color: string;
}

const SUBJECT_RULES: SubjectRule[] = [
  { pattern: /MATH/i, short: "MA", color: "#2563EB" },
  { pattern: /FRAN|PHILO/i, short: "FR", color: "#7C3AED" },
  { pattern: /HIST|GEO|G%C3%89O|HG/i, short: "HG", color: "#D97706" },
  { pattern: /ANGL/i, short: "AN", color: "#0EA5E9" },
  { pattern: /ESPAG/i, short: "ES", color: "#EC4899" },
  { pattern: /SVT|S\.V\.T|VIE ET TERRE/i, short: "SV", color: "#10B981" },
  { pattern: /EPS|SPORT/i, short: "EP", color: "#14B8A6" },
  { pattern: /PHY|CHIM/i, short: "PC", color: "#F97316" },
  { pattern: /SES|ECON|SCIENCES? ECO/i, short: "SE", color: "#6366F1" },
  { pattern: /NSI|NUMER|INFO/i, short: "NS", color: "#8B5CF6" },
  { pattern: /EMC/i, short: "EM", color: "#0D9488" },
  { pattern: /ALLEM/i, short: "AL", color: "#64748B" },
  { pattern: /ITAL/i, short: "IT", color: "#16A34A" },
  { pattern: /CHINOIS|SINOIS/i, short: "ZH", color: "#EF4444" },
  { pattern: /LATIN/i, short: "LA", color: "#A16207" },
  { pattern: /MUSIQUE|ARTS? PLAST/i, short: "AR", color: "#DB2777" },
  { pattern: /TECHNO/i, short: "TE", color: "#475569" },
];

const FALLBACK_COLORS = ["#2563EB", "#7C3AED", "#0EA5E9", "#10B981", "#F59E0B", "#EC4899", "#6366F1", "#14B8A6"];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 100000;
  }
  return hash;
}

export interface SubjectStyle {
  short: string;
  color: string;
  soft: string;
  border: string;
}

export function getSubjectStyle(codeMatiere: string, subjectName = "", fallbackColor?: string): SubjectStyle {
  const haystack = `${codeMatiere} ${subjectName}`;
  const rule = SUBJECT_RULES.find((item) => item.pattern.test(haystack));
  let color = rule?.color;
  if (!color && fallbackColor && /^#[0-9a-f]{6}$/i.test(fallbackColor)) color = fallbackColor;
  if (!color) color = FALLBACK_COLORS[hashString(haystack) % FALLBACK_COLORS.length];

  let short = rule?.short;
  if (!short) {
    const letters = subjectName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z ]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    short = (letters.length >= 2 ? `${letters[0][0]}${letters[1][0]}` : (letters[0] ?? "MA").slice(0, 2)).toUpperCase();
  }

  return {
    short,
    color,
    soft: `${color}14`,
    border: `${color}2E`,
  };
}

/* ------------------------------------------------------------------ */
/* Notes : tons et mentions                                            */
/* ------------------------------------------------------------------ */

export type ScoreTone = "great" | "good" | "average" | "low" | "neutral";

export function scoreTone(value: number | null | undefined, sur = 20): ScoreTone {
  if (value === null || value === undefined || !Number.isFinite(value)) return "neutral";
  const scaled = (value / (sur || 20)) * 20;
  if (scaled >= 16) return "great";
  if (scaled >= 13) return "good";
  if (scaled >= 10) return "average";
  return "low";
}

export function mentionForAverage(average: number | null | undefined): string {
  if (average === null || average === undefined || !Number.isFinite(average)) return "—";
  if (average >= 16) return "Très bien";
  if (average >= 14) return "Bien";
  if (average >= 12) return "Assez bien";
  if (average >= 10) return "Passable";
  return "À consolider";
}

export function typeDevoirLabel(type: string): string {
  const map: Record<string, string> = {
    CONTROLE: "Contrôle",
    "DEVOIR SUR TABLE": "Devoir sur table",
    "INTERROGATION ECRITE": "Interrogation écrite",
    "INTERROGATION ORALE": "Interrogation orale",
    "DEVOIR MAISON": "Devoir maison",
    EXERCICE: "Exercice",
    "TRAVAUX PRATIQUES": "Travaux pratiques",
    "ENSEIGNEMENTS PRATIQUES DISCIPLINAIRES": "EPD",
  };
  return map[type?.toUpperCase()] ?? (type ? type.charAt(0) + type.slice(1).toLowerCase() : "Évaluation");
}

export function partyFullName(party?: { civilite?: string; prenom?: string; nom?: string; particule?: string }): string {
  if (!party) return "Inconnu";
  return [party.civilite, party.particule, party.prenom, party.nom].filter(Boolean).join(" ").trim() || "Inconnu";
}

export function partyInitials(party?: { prenom?: string; nom?: string }): string {
  return getInitials(party?.prenom ?? party?.nom ?? "?", "");
}

export function partyColor(party?: { prenom?: string; nom?: string }): string {
  const seed = `${party?.prenom ?? ""}${party?.nom ?? ""}`;
  return FALLBACK_COLORS[hashString(seed) % FALLBACK_COLORS.length];
}
