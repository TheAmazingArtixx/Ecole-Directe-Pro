import type {
  Course,
  Discipline,
  GradeNote,
  GradePeriod,
  GradesData,
  HomeworkDocument,
  HomeworkItem,
  MessageDetail,
  MessageFile,
  MessageFolder,
  MessageFolderType,
  MessageParty,
  MessageSummary,
  SchoolLifeData,
  SchoolLifeItem,
} from "../../types/school";
import {
  addDays,
  formatDayLong,
  formatDisplayDate,
  getSchoolYear,
  parseLocalDate,
  startOfDay,
  startOfWeek,
  toISODate,
  toLocalDateTimeString,
} from "../date";
import { weightedNotesAverage } from "../grades";
import { clamp, getSubjectStyle } from "../utils";

export const DEMO_STUDENT = {
  id: 1042,
  firstName: "Léa",
  lastName: "Martin",
  email: "lea.martin@exemple.fr",
  schoolName: "Lycée Victor Hugo",
  className: "Première 2",
  classCode: "1RE2",
  identifiant: "lea.martin",
  teachers: {
    MATHS: "M. Laurent",
    FRANC: "Mme Moreau",
    HIST: "M. Petit",
    ANGL: "Mrs. Clark",
    ESP: "Sra. Garcia",
    SVT: "Mme Dubois",
    PHCH: "M. Bernard",
    SES: "Mme Robert",
    NSI: "Mme Leroy",
    EPS: "M. Thomas",
  } as Record<string, string>,
};

export interface DemoSubject {
  code: string;
  name: string;
  teacher: string;
  coef: number;
  room: string;
  color: string;
  short: string;
}

export const DEMO_SUBJECTS: DemoSubject[] = [
  { code: "MATHS", name: "Mathématiques", teacher: "M. Laurent", coef: 6, room: "S204", color: "#2563EB", short: "MA" },
  { code: "FRANC", name: "Français", teacher: "Mme Moreau", coef: 4, room: "B112", color: "#7C3AED", short: "FR" },
  { code: "HIST", name: "Histoire-Géographie", teacher: "M. Petit", coef: 3, room: "B108", color: "#D97706", short: "HG" },
  { code: "ANGL", name: "Anglais LVA", teacher: "Mrs. Clark", coef: 3, room: "A203", color: "#0EA5E9", short: "AN" },
  { code: "ESP", name: "Espagnol LVB", teacher: "Sra. Garcia", coef: 3, room: "A205", color: "#EC4899", short: "ES" },
  { code: "SVT", name: "Sciences de la vie et de la Terre", teacher: "Mme Dubois", coef: 3, room: "S105", color: "#10B981", short: "SV" },
  { code: "PHCH", name: "Physique-Chimie", teacher: "M. Bernard", coef: 3, room: "S112", color: "#F97316", short: "PC" },
  { code: "SES", name: "Sciences économiques et sociales", teacher: "Mme Robert", coef: 3, room: "B201", color: "#6366F1", short: "SE" },
  { code: "NSI", name: "Numérique et sciences informatiques", teacher: "Mme Leroy", coef: 3, room: "S301", color: "#8B5CF6", short: "NS" },
  { code: "EPS", name: "Éducation physique et sportive", teacher: "M. Thomas", coef: 2, room: "Gymnase", color: "#14B8A6", short: "EP" },
];

export function demoSubject(code: string): DemoSubject {
  return (
    DEMO_SUBJECTS.find((subject) => subject.code === code) ?? {
      code,
      name: code || "Matière",
      teacher: "Équipe pédagogique",
      coef: 1,
      room: "Salle de classe",
      color: getSubjectStyle(code).color,
      short: getSubjectStyle(code).short,
    }
  );
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

interface NoteSeed {
  code: string;
  devoir: string;
  type: string;
  valeur: number;
  coef: number;
  classAvg: number;
  daysAgo: number;
  commentaire?: string;
}

const T1_SEEDS: NoteSeed[] = [
  { code: "MATHS", devoir: "DS n°1 — Second degré", type: "DEVOIR SUR TABLE", valeur: 12.5, coef: 2, classAvg: 11.2, daysAgo: 108, commentaire: "Des erreurs de calcul évitables. La méthode est là." },
  { code: "MATHS", devoir: "Interrogation — Dérivation", type: "INTERROGATION ECRITE", valeur: 13, coef: 1, classAvg: 11.8, daysAgo: 94 },
  { code: "FRANC", devoir: "Dissertation — Le romantisme", type: "DEVOIR SUR TABLE", valeur: 12, coef: 2, classAvg: 11.4, daysAgo: 112, commentaire: "Une copie sérieuse, mais l'argumentation gagnerait à être plus personnelle." },
  { code: "FRANC", devoir: "Lecture analytique", type: "INTERROGATION ORALE", valeur: 13.5, coef: 1, classAvg: 12.2, daysAgo: 95 },
  { code: "HIST", devoir: "Composition — Révolutions", type: "DEVOIR SUR TABLE", valeur: 11.5, coef: 2, classAvg: 11.0, daysAgo: 105 },
  { code: "HIST", devoir: "Repères chronologiques", type: "INTERROGATION ECRITE", valeur: 12, coef: 1, classAvg: 11.4, daysAgo: 88 },
  { code: "ANGL", devoir: "Listening comprehension", type: "INTERROGATION ECRITE", valeur: 14, coef: 1, classAvg: 12.8, daysAgo: 110 },
  { code: "ANGL", devoir: "Creative writing", type: "DEVOIR MAISON", valeur: 13, coef: 1.5, classAvg: 12.1, daysAgo: 86 },
  { code: "ESP", devoir: "Vocabulaire — La famille", type: "INTERROGATION ECRITE", valeur: 11.5, coef: 1, classAvg: 12.0, daysAgo: 107 },
  { code: "ESP", devoir: "Expresión oral", type: "INTERROGATION ORALE", valeur: 13, coef: 1.5, classAvg: 12.4, daysAgo: 82 },
  { code: "SVT", devoir: "DS — La Terre et la vie", type: "DEVOIR SUR TABLE", valeur: 13.5, coef: 2, classAvg: 12.0, daysAgo: 104 },
  { code: "SVT", devoir: "Compte rendu de TP", type: "TRAVAUX PRATIQUES", valeur: 15, coef: 1, classAvg: 13.6, daysAgo: 84 },
  { code: "PHCH", devoir: "DS — Ondes et signaux", type: "DEVOIR SUR TABLE", valeur: 11, coef: 2, classAvg: 10.7, daysAgo: 103, commentaire: "Les formules sont connues, mais il faut davantage justifier les étapes." },
  { code: "PHCH", devoir: "TP — Mesures et incertitudes", type: "TRAVAUX PRATIQUES", valeur: 13, coef: 1, classAvg: 12.8, daysAgo: 85 },
  { code: "SES", devoir: "DS — Le marché", type: "DEVOIR SUR TABLE", valeur: 12.5, coef: 2, classAvg: 11.5, daysAgo: 101 },
  { code: "NSI", devoir: "Projet — Jeu du pendu", type: "DEVOIR MAISON", valeur: 15, coef: 2, classAvg: 13.7, daysAgo: 106, commentaire: "Un projet propre et bien documenté. Beau travail !" },
  { code: "NSI", devoir: "Interro — Représentation des données", type: "INTERROGATION ECRITE", valeur: 14, coef: 1, classAvg: 12.9, daysAgo: 90 },
  { code: "EPS", devoir: "Cycle 1 — Demi-fond", type: "TRAVAUX PRATIQUES", valeur: 15, coef: 2, classAvg: 14.0, daysAgo: 98 },
];

const T2_SEEDS: NoteSeed[] = [
  { code: "MATHS", devoir: "DS n°2 — Suites numériques", type: "DEVOIR SUR TABLE", valeur: 16, coef: 2, classAvg: 12.4, daysAgo: 28, commentaire: "Très bonne maîtrise du cours et des raisonnements par récurrence." },
  { code: "MATHS", devoir: "Interrogation — Probabilités", type: "INTERROGATION ECRITE", valeur: 15.5, coef: 1, classAvg: 12.9, daysAgo: 19 },
  { code: "MATHS", devoir: "DS n°3 — Produit scalaire", type: "DEVOIR SUR TABLE", valeur: 14.5, coef: 2, classAvg: 11.8, daysAgo: 6 },
  { code: "FRANC", devoir: "Commentaire — La Peste", type: "DEVOIR SUR TABLE", valeur: 13, coef: 2, classAvg: 11.6, daysAgo: 24, commentaire: "Une analyse fine, encore un peu timide dans l'interprétation." },
  { code: "FRANC", devoir: "Oral blanc", type: "INTERROGATION ORALE", valeur: 15, coef: 1, classAvg: 12.8, daysAgo: 12 },
  { code: "HIST", devoir: "Composition — Métropolisation", type: "DEVOIR SUR TABLE", valeur: 12.5, coef: 2, classAvg: 11.2, daysAgo: 26 },
  { code: "HIST", devoir: "Croquis — Espaces maritimes", type: "EXERCICE", valeur: 14, coef: 1, classAvg: 11.9, daysAgo: 14 },
  { code: "ANGL", devoir: "Compréhension orale", type: "INTERROGATION ECRITE", valeur: 16, coef: 1, classAvg: 13.1, daysAgo: 27 },
  { code: "ANGL", devoir: "Essay — Social networks", type: "DEVOIR MAISON", valeur: 14.5, coef: 1.5, classAvg: 12.3, daysAgo: 16 },
  { code: "ESP", devoir: "Interrogation — Subjonctif", type: "INTERROGATION ECRITE", valeur: 13.5, coef: 1, classAvg: 11.8, daysAgo: 22 },
  { code: "ESP", devoir: "Expresión oral — Ciudades", type: "INTERROGATION ORALE", valeur: 12, coef: 1.5, classAvg: 12.1, daysAgo: 9 },
  { code: "SVT", devoir: "DS — Génétique", type: "DEVOIR SUR TABLE", valeur: 15, coef: 2, classAvg: 12.1, daysAgo: 21, commentaire: "Des schémas clairs et des explications précises. Continue ainsi !" },
  { code: "SVT", devoir: "TP — Photosynthèse", type: "TRAVAUX PRATIQUES", valeur: 16.5, coef: 1, classAvg: 14.2, daysAgo: 11 },
  { code: "PHCH", devoir: "DS — Transformations de la matière", type: "DEVOIR SUR TABLE", valeur: 12, coef: 2, classAvg: 10.9, daysAgo: 25, commentaire: "En progrès. Soigne la rédaction des calculs." },
  { code: "PHCH", devoir: "TP — Dosage colorimétrique", type: "TRAVAUX PRATIQUES", valeur: 14.5, coef: 1, classAvg: 13.0, daysAgo: 8 },
  { code: "SES", devoir: "DS — Financement des entreprises", type: "DEVOIR SUR TABLE", valeur: 13.5, coef: 2, classAvg: 11.5, daysAgo: 20 },
  { code: "SES", devoir: "Interrogation — Création de richesse", type: "INTERROGATION ECRITE", valeur: 15, coef: 1, classAvg: 12.0, daysAgo: 7 },
  { code: "NSI", devoir: "Projet — Arbres binaires", type: "DEVOIR MAISON", valeur: 17, coef: 2, classAvg: 14.4, daysAgo: 18, commentaire: "Excellent projet, algorithme optimal et code très lisible." },
  { code: "NSI", devoir: "Interro — Bases de données", type: "INTERROGATION ECRITE", valeur: 15, coef: 1, classAvg: 13.2, daysAgo: 5 },
  { code: "EPS", devoir: "Cycle 2 — Badminton", type: "TRAVAUX PRATIQUES", valeur: 16, coef: 2, classAvg: 14.2, daysAgo: 15 },
];

function buildAppreciation(average: number): string {
  if (average >= 16) return "Excellent niveau, travail rigoureux et régulier. Continue ainsi !";
  if (average >= 14.5) return "Très bon trimestre, marqué par une réelle progression et de la curiosité.";
  if (average >= 13) return "Ensemble satisfaisant. Les acquis sont solides et le travail est régulier.";
  if (average >= 12) return "Trimestre correct. Encore un peu plus de régularité permettrait de progresser davantage.";
  return "Des bases fragiles à consolider. Un travail plus méthodique est attendu.";
}

function weightedAvg(entries: { average: number | null; coef: number }[]): number | null {
  let total = 0;
  let weights = 0;
  for (const entry of entries) {
    if (entry.average === null) continue;
    const coef = entry.coef > 0 ? entry.coef : 1;
    total += entry.average * coef;
    weights += coef;
  }
  return weights > 0 ? total / weights : null;
}

export function buildDemoGrades(today: Date = new Date()): GradesData {
  const todayStart = startOfDay(today);
  let idCounter = 3000;

  const makeNotes = (seeds: NoteSeed[], codePeriode: string): GradeNote[] =>
    seeds.map((seed) => {
      idCounter += 1;
      const subject = demoSubject(seed.code);
      const minClasse = clamp(Math.min(seed.valeur, seed.classAvg) - 5.5, 2, 19);
      const maxClasse = clamp(Math.max(seed.valeur, seed.classAvg) + 3.4, 8, 19.5);
      return {
        id: idCounter,
        devoir: seed.devoir,
        codePeriode,
        codeMatiere: seed.code,
        libelleMatiere: subject.name,
        typeDevoir: seed.type,
        commentaire: seed.commentaire ?? "",
        coef: seed.coef,
        noteSur: 20,
        valeur: seed.valeur,
        nonSignificatif: false,
        date: toISODate(addDays(todayStart, -seed.daysAgo)),
        dateSaisie: toISODate(addDays(todayStart, -seed.daysAgo + 2)),
        moyenneClasse: seed.classAvg,
        minClasse,
        maxClasse,
      };
    });

  const t1Notes = makeNotes(T1_SEEDS, "A001");
  const t2Notes = makeNotes(T2_SEEDS, "A002");
  const notes = [...t1Notes, ...t2Notes].sort((a, b) => a.date.localeCompare(b.date));

  const buildPeriod = (
    codePeriode: string,
    periode: string,
    periodNotes: GradeNote[],
    options: { dateDebut: string; dateFin: string; cloture: boolean; dateConseil?: string; decision?: string; appreciation?: string },
  ): GradePeriod => {
    const disciplines: Discipline[] = [];

    for (const subject of DEMO_SUBJECTS) {
      const subjectNotes = periodNotes.filter((note) => note.codeMatiere === subject.code);
      if (subjectNotes.length === 0) continue;

      const average = weightedNotesAverage(subjectNotes);
      const classAverage = weightedAvg(
        subjectNotes.map((note) => ({ average: note.moyenneClasse, coef: note.coef })),
      );
      if (average === null) continue;

      const classAvg = classAverage ?? average;
      disciplines.push({
        id: 100 + disciplines.length,
        codeMatiere: subject.code,
        discipline: subject.name,
        moyenne: Math.round(average * 100) / 100,
        moyenneClasse: Math.round(classAvg * 100) / 100,
        moyenneMin: Math.round(clamp(classAvg - 4.1, 4, 19) * 100) / 100,
        moyenneMax: Math.round(clamp(classAvg + 4.2, 8, 19.5) * 100) / 100,
        coef: subject.coef,
        effectif: subjectNotes.length,
        rang: average >= classAvg ? 3 + disciplines.length : 12 + disciplines.length,
        professeurs: [{ id: 500 + disciplines.length, nom: subject.teacher }],
        appreciation: buildAppreciation(average),
      });
    }

    const moyenneGenerale = weightedAvg(
      disciplines.map((discipline) => ({ average: discipline.moyenne, coef: discipline.coef })),
    );
    const moyenneClasse = weightedAvg(
      disciplines.map((discipline) => ({ average: discipline.moyenneClasse, coef: discipline.coef })),
    );

    return {
      idPeriode: codePeriode,
      codePeriode,
      periode,
      annuel: false,
      dateDebut: options.dateDebut,
      dateFin: options.dateFin,
      cloture: options.cloture,
      dateConseil: options.dateConseil,
      moyenneGenerale: moyenneGenerale !== null ? Math.round(moyenneGenerale * 100) / 100 : null,
      moyenneClasse: moyenneClasse !== null ? Math.round(moyenneClasse * 100) / 100 : null,
      moyenneMin: moyenneClasse !== null ? Math.round(clamp(moyenneClasse - 2.9, 5, 12) * 100) / 100 : null,
      moyenneMax: moyenneClasse !== null ? Math.round(clamp(moyenneClasse + 4.4, 12, 18.5) * 100) / 100 : null,
      nomPP: "Mme Moreau",
      decisionDuConseil: options.decision,
      appreciation: options.appreciation,
      disciplines,
    };
  };

  const periods: GradePeriod[] = [
    buildPeriod("A001", "1er trimestre", t1Notes, {
      dateDebut: toISODate(addDays(todayStart, -125)),
      dateFin: toISODate(addDays(todayStart, -38)),
      cloture: true,
      dateConseil: toISODate(addDays(todayStart, -34)),
      decision: "Encouragements",
      appreciation:
        "Un premier trimestre sérieux et régulier. Les progrès en mathématiques et en NSI sont remarquables ; continue de consolider la rigueur en physique-chimie.",
    }),
    buildPeriod("A002", "2e trimestre", t2Notes, {
      dateDebut: toISODate(addDays(todayStart, -37)),
      dateFin: toISODate(addDays(todayStart, 48)),
      cloture: false,
    }),
  ];

  return {
    periods,
    notes,
    moyenneSur: 20,
  };
}

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

interface ScheduleEntry {
  start: string;
  end: string;
  code: string;
  salle?: string;
  groupe?: string;
}

const WEEK_SCHEDULE: ScheduleEntry[][] = [
  // Lundi
  [
    { start: "08:00", end: "09:00", code: "MATHS" },
    { start: "09:00", end: "10:00", code: "FRANC" },
    { start: "10:15", end: "11:15", code: "HIST" },
    { start: "11:15", end: "12:10", code: "ANGL" },
    { start: "13:30", end: "15:30", code: "SVT", groupe: "Groupe 2" },
    { start: "15:45", end: "16:45", code: "EPS" },
  ],
  // Mardi
  [
    { start: "08:00", end: "10:00", code: "NSI" },
    { start: "10:15", end: "11:15", code: "SES" },
    { start: "11:15", end: "12:10", code: "ESP" },
    { start: "13:30", end: "14:30", code: "PHCH" },
    { start: "14:30", end: "15:30", code: "MATHS" },
    { start: "15:45", end: "16:45", code: "ANGL" },
  ],
  // Mercredi
  [
    { start: "08:00", end: "09:00", code: "FRANC" },
    { start: "09:00", end: "10:00", code: "HIST" },
    { start: "10:15", end: "11:15", code: "MATHS" },
    { start: "11:15", end: "12:10", code: "PHCH" },
  ],
  // Jeudi
  [
    { start: "08:00", end: "10:00", code: "MATHS" },
    { start: "10:15", end: "11:15", code: "SES" },
    { start: "11:15", end: "12:10", code: "ESP" },
    { start: "13:30", end: "14:30", code: "SVT" },
    { start: "14:30", end: "15:30", code: "EPS" },
    { start: "15:45", end: "16:45", code: "NSI" },
  ],
  // Vendredi
  [
    { start: "08:00", end: "09:00", code: "PHCH" },
    { start: "09:00", end: "10:00", code: "ANGL" },
    { start: "10:15", end: "11:15", code: "FRANC" },
    { start: "11:15", end: "12:10", code: "HIST" },
    { start: "13:30", end: "14:30", code: "SES" },
    { start: "14:30", end: "15:30", code: "NSI" },
  ],
  // Samedi : pas de cours
  [],
];

export function buildDemoTimetable(startISO: string, endISO: string, today: Date = new Date()): Course[] {
  const start = parseLocalDate(startISO);
  const end = parseLocalDate(endISO);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];

  const currentWeekMonday = startOfWeek(today).getTime();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const courses: Course[] = [];

  for (let cursor = new Date(start); cursor <= end; cursor = addDays(cursor, 1)) {
    const weekday = (cursor.getDay() + 6) % 7; // 0 = lundi
    if (weekday > 5) continue;
    const entries = WEEK_SCHEDULE[weekday] ?? [];
    const iso = toISODate(cursor);
    const weekOffset = Math.round((startOfWeek(cursor).getTime() - currentWeekMonday) / weekMs);

    entries.forEach((entry, index) => {
      const subject = demoSubject(entry.code);
      const isModified = weekOffset === 0 && weekday === 2 && entry.code === "MATHS" && entry.start === "10:15";
      const isCancelled = weekOffset === 0 && weekday === 4 && entry.code === "NSI" && entry.start === "14:30";
      const room = isModified ? "A12" : entry.salle ?? subject.room;

      courses.push({
        id: Number(`${iso.replace(/-/g, "")}${String(index).padStart(2, "0")}`),
        text: subject.name,
        matiere: subject.name,
        codeMatiere: subject.code,
        typeCours: "COURS",
        start: `${iso} ${entry.start}`,
        end: `${iso} ${entry.end}`,
        color: subject.color,
        prof: subject.teacher,
        salle: room,
        classe: DEMO_STUDENT.className,
        groupe: entry.groupe,
        isModifie: isModified,
        isAnnule: isCancelled,
        contenuDeSeance: false,
        devoirAFaire: false,
      });
    });
  }

  return courses.sort((a, b) => a.start.localeCompare(b.start));
}

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

interface HomeworkSeed {
  offset: number;
  code: string;
  interrogation?: boolean;
  rendreEnLigne?: boolean;
  done?: boolean;
  contenu: string;
  session?: string;
  documents?: Omit<HomeworkDocument, "idDevoir">[];
}

const HOMEWORK_SEEDS: HomeworkSeed[] = [
  {
    offset: 0,
    code: "MATHS",
    contenu:
      "<p>Réviser le chapitre 4 et faire les exercices suivants :</p><ul><li><strong>Exercice 42 p. 86</strong> (questions 1 à 3)</li><li><strong>Exercice 43 p. 86</strong></li></ul><p>Revoir la correction du DS n°3 pour ceux qui le souhaitent.</p>",
    session:
      "<p><strong>Fonctions polynômes du second degré</strong> — forme canonique, extremum et variations.</p><p>Reprise des exercices 38 et 39, puis introduction du chapitre sur les suites numériques.</p>",
  },
  {
    offset: 0,
    code: "FRANC",
    contenu:
      "<p>Lire les <strong>chapitres 5 et 6</strong> de <em>La Peste</em> d'Albert Camus.</p><p>Préparer deux citations qui montrent l'évolution du personnage de Rieux. Elles serviront de base au commentaire de la semaine prochaine.</p>",
    session:
      "<p>Étude de l'incipit de <em>La Peste</em> : le narrateur témoin et la mise en place de l'atmosphère d'Oran.</p><p>Échange oral sur les pistes de lecture.</p>",
  },
  {
    offset: 0,
    code: "ANGL",
    done: true,
    contenu:
      "<p>Apprendre le vocabulaire de l'unité 4 (media &amp; society) et rédiger cinq phrases avec les nouveaux mots.</p>",
    session: "<p>Unit 4 — Media and democracy. Listening activity and vocabulary bank.</p>",
  },
  {
    offset: 1,
    code: "SVT",
    contenu:
      "<p>Rédiger le <strong>compte rendu du TP</strong> sur la photosynthèse :</p><ol><li>Protocole expérimental</li><li>Tableau de résultats</li><li>Interprétation en trois paragraphes</li></ol>",
    session:
      "<p>TP : mise en évidence de la production de dioxygène par une plante verte à la lumière.</p><p>Utilisation de la sonde à dioxygène et exploitation des mesures.</p>",
    documents: [{ id: 8801, libelle: "Protocole_TP_photosynthese.pdf", type: "FICHIER_CDT", taille: 482000 }],
  },
  {
    offset: 1,
    code: "SES",
    contenu:
      "<p>Préparer une <strong>fiche de révision</strong> sur le marché et la concurrence : notions clés, mécanismes à schématiser et un exemple d'actualité.</p>",
    session: "<p>Le marché : offre, demande, prix d'équilibre et situations de concurrence imparfaite.</p>",
  },
  {
    offset: 2,
    code: "NSI",
    contenu:
      "<p>Terminer l'exercice sur les <strong>arbres binaires</strong> : implémenter les fonctions <code>taille</code>, <code>hauteur</code> et <code>est_equilibre</code> en Python.</p><p>Déposer le fichier sur l'espace de rendu avant le cours.</p>",
    session: "<p>Structures de données : arbres binaires et parcours en profondeur.</p>",
  },
  {
    offset: 2,
    code: "PHCH",
    contenu: "<p>Exercices <strong>12 à 15 p. 74</strong>. Rédiger les calculs avec les unités et les chiffres significatifs.</p>",
    session: "<p>Transformations acido-basiques et suivi pH-métrique.</p>",
  },
  {
    offset: 3,
    code: "ESP",
    interrogation: true,
    contenu:
      "<p><strong>Interrogation :</strong> réviser le subjonctif présent et le vocabulaire de la ville.</p><p>Savoir présenter sa ville idéale en 8 à 10 phrases.</p>",
    session: "<p>Lexique : la ciudad y los medios de transporte. Introducción al subjuntivo.</p>",
  },
  {
    offset: 4,
    code: "HIST",
    done: true,
    contenu:
      "<p>Finaliser le <strong>croquis sur la métropolisation</strong> : titre, légende organisée en trois parties et localisations soignées.</p>",
    session: "<p>La métropolisation : processus, acteurs et conséquences spatiales.</p>",
  },
  {
    offset: 7,
    code: "MATHS",
    rendreEnLigne: true,
    contenu:
      "<p><strong>DM n°5</strong> à rendre en ligne : exercice 1 (suite arithmétique et géométrique) et problème sur les intérêts composés.</p>",
    session: "<p>Suites numériques : variations, limite et modélisation.</p>",
    documents: [{ id: 8802, libelle: "DM5_enonce.pdf", type: "FICHIER_CDT", taille: 218000 }],
  },
  {
    offset: 8,
    code: "FRANC",
    contenu:
      "<p>Préparer la dissertation : <em>« Le roman doit-il nous faire oublier le monde ou nous aider à le comprendre ? »</em></p><p>Construire un plan détaillé avec trois arguments et des exemples précis.</p>",
    session: "<p>Méthodologie de la dissertation littéraire : problématiser un sujet.</p>",
  },
];

export interface DemoHomeworkBundle {
  items: HomeworkItem[];
  summaryById: Map<number, HomeworkItem>;
}

/** Décale une date au jour d'école précédent (lundi → vendredi). */
function previousSchoolDay(date: Date): Date {
  const cursor = startOfDay(date);
  while (cursor.getDay() === 0 || cursor.getDay() === 6) cursor.setDate(cursor.getDate() - 1);
  return cursor;
}

/** Avance ou recule d'un nombre de jours d'école (lundi → vendredi, hors 1er janvier). */
function addSchoolDays(start: Date, schoolDays: number): Date {
  const cursor = startOfDay(start);
  const direction = schoolDays >= 0 ? 1 : -1;
  let remaining = Math.abs(schoolDays);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + direction);
    const isWeekend = cursor.getDay() === 0 || cursor.getDay() === 6;
    const isNewYear = cursor.getMonth() === 0 && cursor.getDate() === 1;
    if (!isWeekend && !isNewYear) remaining -= 1;
  }
  return cursor;
}

export function buildDemoHomework(today: Date = new Date(), overrides: Record<string, boolean> = {}): HomeworkItem[] {
  const todayStart = startOfDay(today);
  return HOMEWORK_SEEDS.map((seed, index) => {
    const id = 5101 + index;
    const subject = demoSubject(seed.code);
    const date = toISODate(addSchoolDays(todayStart, seed.offset));
    const done = Object.prototype.hasOwnProperty.call(overrides, String(id)) ? Boolean(overrides[String(id)]) : Boolean(seed.done);
    return {
      id,
      date,
      matiere: subject.name,
      codeMatiere: subject.code,
      nomProf: subject.teacher,
      interrogation: Boolean(seed.interrogation),
      rendreEnLigne: Boolean(seed.rendreEnLigne),
      donneLe: toISODate(addSchoolDays(parseLocalDate(date), -((index % 4) + 1))),
      effectue: done,
      hasTask: true,
      contenu: seed.contenu,
      contenuDeSeance: seed.session,
      documents: (seed.documents ?? []).map((doc) => ({ ...doc, idDevoir: id })),
      detailLoaded: true,
    } satisfies HomeworkItem;
  }).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

export function buildDemoHomeworkSummary(items: HomeworkItem[], _today: Date = new Date()): HomeworkItem[] {
  return items.map((item) => ({
    ...item,
    contenu: undefined,
    contenuDeSeance: undefined,
    documents: [],
    detailLoaded: false,
  }));
}

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

interface DemoMessageSeed {
  id: number;
  folderType: MessageFolderType;
  idClasseur: number;
  hoursAgo: number;
  from: MessageParty;
  to?: MessageParty[];
  subject: string;
  content: string;
  files?: MessageFile[];
  read?: boolean;
}

const LEA: MessageParty = { prenom: "Léa", nom: "Martin" };

const MESSAGE_SEEDS: DemoMessageSeed[] = [
  {
    id: 7001,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 2,
    from: { civilite: "Mme", prenom: "Claire", nom: "Moreau" },
    subject: "Remise du carnet de lecture",
    read: false,
    files: [{ id: 9001, libelle: "Liste_des_lectures.pdf", type: "FICHIER_MESSAGERIE", taille: 214000 }],
    content:
      "<p>Bonjour à toutes et à tous,</p><p>J'espère que vous avez passé de bonnes fêtes. Pour bien démarrer ce deuxième trimestre, je vous rappelle que le <strong>carnet de lecture</strong> sur <em>La Peste</em> est à remettre au plus tard <strong>vendredi prochain</strong>.</p><p>Il doit contenir :</p><ul><li>une fiche de lecture complète (auteur, contexte, résumé, personnages) ;</li><li>trois passages commentés de votre choix ;</li><li>une appréciation personnelle argumentée.</li></ul><p>Vous trouverez en pièce jointe la liste des lectures complémentaires. N'hésitez pas à venir me voir à la fin du cours si vous avez des questions.</p><p>Bien cordialement,<br>Mme Moreau</p>",
  },
  {
    id: 7002,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 26,
    from: { prenom: "Service", nom: "Vie scolaire" },
    subject: "Absence du 12 décembre — justificatif",
    read: true,
    content:
      "<p>Bonjour Mme Martin,</p><p>Nous avons bien reçu le justificatif d'absence de Léa pour la journée du vendredi 12 décembre. L'absence a été enregistrée comme <strong>justifiée</strong>.</p><p>Nous vous remercions de votre réactivité.</p><p>Cordialement,<br>Le service Vie scolaire</p>",
  },
  {
    id: 7003,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 50,
    from: { civilite: "M.", prenom: "Julien", nom: "Laurent" },
    subject: "Préparation du DS n°4 de mathématiques",
    read: false,
    content:
      "<p>Bonjour,</p><p>Le prochain devoir surveillé de mathématiques aura lieu la semaine prochaine et portera sur les chapitres suivants :</p><ul><li>suites arithmétiques et géométriques ;</li><li>probabilités conditionnelles ;</li><li>produit scalaire dans le plan.</li></ul><p>Pour vous entraîner, je vous conseille de refaire les exercices 45, 48 et 52 du manuel ainsi que le sujet distribué en classe.</p><p>Bon courage dans vos révisions,<br>M. Laurent</p>",
  },
  {
    id: 7004,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 76,
    from: { civilite: "Mme", prenom: "Sophie", nom: "Dubois" },
    subject: "Sortie géologique — autorisation à retourner",
    read: true,
    files: [{ id: 9002, libelle: "Autorisation_sortie_geologique.pdf", type: "FICHIER_MESSAGERIE", taille: 348000 }],
    content:
      "<p>Bonjour,</p><p>Dans le cadre du programme de SVT, les classes de Première participeront à une <strong>sortie géologique</strong> d'une journée sur le site des falaises.</p><p>Merci de compléter et de signer l'autorisation en pièce jointe avant la fin de la semaine prochaine. Les élèves doivent prévoir des chaussures de marche, un pique-nique et une gourde.</p><p>Je reste à votre disposition pour toute question.</p><p>Mme Dubois</p>",
  },
  {
    id: 7005,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 140,
    from: { prenom: "Secrétariat", nom: "Général" },
    subject: "Conseil de classe du 2e trimestre",
    read: true,
    content:
      "<p>Bonjour,</p><p>Le conseil de classe de la 1re 2 se tiendra le <strong>jeudi 25 mars à 17 h 30</strong> en salle du conseil.</p><p>Les délégués de classe y participeront avec les professeurs et les représentants des parents d'élèves.</p><p>Bien cordialement,<br>Le secrétariat</p>",
  },
  {
    id: 7006,
    folderType: "received",
    idClasseur: 0,
    hoursAgo: 170,
    from: { prenom: "Club", nom: "Robotique" },
    subject: "Réunion du club robotique — jeudi midi",
    read: false,
    content:
      "<p>Salut à toutes et à tous !</p><p>La prochaine réunion du <strong>club robotique</strong> aura lieu jeudi entre 12 h 30 et 13 h 30 en salle S301. Au programme : finalisation du châssis et premiers tests du capteur à ultrasons.</p><p>Apportez votre ordinateur si vous pouvez. À jeudi !</p><p>Le club robotique</p>",
  },
  {
    id: 7007,
    folderType: "received",
    idClasseur: 42,
    hoursAgo: 120,
    from: { prenom: "Secrétariat", nom: "Général" },
    subject: "Certificat de scolarité 2025-2026",
    read: true,
    files: [{ id: 9003, libelle: "Certificat_scolarite.pdf", type: "FICHIER_MESSAGERIE", taille: 96000 }],
    content:
      "<p>Bonjour,</p><p>Vous trouverez ci-joint le certificat de scolarité de Léa Martin pour l'année en cours. Vous pouvez également le télécharger depuis vos documents administratifs.</p><p>Cordialement,<br>Le secrétariat</p>",
  },
  {
    id: 7008,
    folderType: "sent",
    idClasseur: -1,
    hoursAgo: 24,
    from: LEA,
    to: [{ civilite: "Mme", prenom: "Sophie", nom: "Dubois" }],
    subject: "Re : Sortie géologique — autorisation à retourner",
    read: true,
    content:
      "<p>Bonjour Mme Dubois,</p><p>Merci pour ces informations. L'autorisation signée sera remise à Léa demain matin. Nous avons bien noté le matériel à prévoir.</p><p>Bien cordialement,<br>Famille Martin</p>",
  },
  {
    id: 7009,
    folderType: "sent",
    idClasseur: -1,
    hoursAgo: 72,
    from: LEA,
    to: [{ prenom: "Service", nom: "Vie scolaire" }],
    subject: "Absence de Léa Martin du 12 décembre",
    read: true,
    content:
      "<p>Bonjour,</p><p>Veuillez trouver ci-joint le justificatif pour l'absence de Léa le vendredi 12 décembre (raison médicale).</p><p>Merci d'avance pour la prise en compte.</p><p>Cordialement,<br>Famille Martin</p>",
  },
  {
    id: 7010,
    folderType: "archived",
    idClasseur: -2,
    hoursAgo: 520,
    from: { prenom: "Secrétariat", nom: "Général" },
    subject: "Fournitures scolaires — année en cours",
    read: true,
    content:
      "<p>Bonjour,</p><p>Veuillez trouver la liste des fournitures demandées pour l'année scolaire en cours. Certains professeurs préciseront leurs besoins à la rentrée.</p><p>Bonne rentrée à toutes et à tous !</p><p>Le secrétariat</p>",
  },
];

export interface DemoMailbox {
  summaries: MessageSummary[];
  details: Map<number, MessageDetail>;
  customFolders: MessageFolder[];
  definitionById: Map<number, DemoMessageSeed>;
}

export function buildDemoMailbox(today: Date = new Date(), readOverrides: Record<string, boolean> = {}): DemoMailbox {
  const summaries: MessageSummary[] = [];
  const details = new Map<number, MessageDetail>();
  const definitionById = new Map<number, DemoMessageSeed>();

  for (const seed of MESSAGE_SEEDS) {
    definitionById.set(seed.id, seed);
    const date = toLocalDateTimeString(new Date(today.getTime() - seed.hoursAgo * 3600 * 1000));
    const read = Object.prototype.hasOwnProperty.call(readOverrides, String(seed.id))
      ? Boolean(readOverrides[String(seed.id)])
      : Boolean(seed.read);

    summaries.push({
      id: seed.id,
      folderId: seed.folderType === "received" ? seed.idClasseur : seed.folderType === "sent" ? -1 : seed.folderType === "archived" ? -2 : -4,
      folderType: seed.folderType,
      date,
      from: seed.from,
      subject: seed.subject,
      read,
      files: seed.files ?? [],
      idClasseur: seed.folderType === "received" ? seed.idClasseur : undefined,
      to: seed.to,
    });

    details.set(seed.id, {
      id: seed.id,
      subject: seed.subject,
      content: seed.content,
      date,
      from: seed.from,
      to: seed.to,
      files: seed.files ?? [],
    });
  }

  summaries.sort((a, b) => b.date.localeCompare(a.date));

  return {
    summaries,
    details,
    customFolders: [{ id: 42, name: "Vie scolaire", type: "received", icon: "folder" }],
    definitionById,
  };
}

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

export function buildDemoSchoolLife(today: Date = new Date()): SchoolLifeData {
  const todayStart = startOfDay(today);
  const absenceDate = previousSchoolDay(addDays(todayStart, -18));
  const retard1 = previousSchoolDay(addDays(todayStart, -9));
  const retard2 = previousSchoolDay(addDays(todayStart, -31));
  const sanctionDate = previousSchoolDay(addDays(todayStart, -47));
  const encouragementDate = previousSchoolDay(addDays(todayStart, -34));

  const absenceEnd = new Date(absenceDate.getFullYear(), absenceDate.getMonth(), absenceDate.getDate(), 15, 30);
  absenceDate.setHours(8, 30);

  const absences: SchoolLifeItem[] = [
    {
      id: 801,
      kind: "absence",
      typeElement: "Absence",
      date: toISODate(addDays(todayStart, -18)),
      displayDate: formatDisplayDate(toLocalDateTimeString(absenceDate), toLocalDateTimeString(absenceEnd)),
      libelle: "2 demi-journées",
      motif: "Maladie",
      justifie: true,
      par: "Mme Martin",
      commentaire: "Absence pour raison médicale. Certificat transmis le jour même.",
      typeJustification: "Justifiée par les responsables légaux",
    },
  ];

  const retards: SchoolLifeItem[] = [
    {
      id: 802,
      kind: "retard",
      typeElement: "Retard",
      date: toISODate(retard1),
      displayDate: formatDisplayDate(`${toISODate(retard1)} 08:00`, `${toISODate(retard1)} 08:12`),
      libelle: "12 min",
      motif: "Transports",
      justifie: true,
      par: "Vie scolaire",
      typeJustification: "Justifié",
    },
    {
      id: 803,
      kind: "retard",
      typeElement: "Retard",
      date: toISODate(retard2),
      displayDate: formatDisplayDate(`${toISODate(retard2)} 10:15`, `${toISODate(retard2)} 10:23`),
      libelle: "8 min",
      motif: "Non renseigné",
      justifie: false,
      typeJustification: "En attente de justification",
      commentaire: "Merci de justifier ce retard auprès de la vie scolaire.",
    },
  ];

  const sanctions: SchoolLifeItem[] = [
    {
      id: 804,
      kind: "sanction",
      typeElement: "Punition",
      date: toISODate(sanctionDate),
      displayDate: formatDisplayDate(toISODate(sanctionDate)),
      libelle: "Retenue",
      motif: "Bavardages répétés en cours",
      justifie: false,
      aFaire: "1 heure",
      dateDeroulement: "S'est déroulée le mercredi suivant, de 13 h à 14 h.",
    },
  ];

  const encouragements: SchoolLifeItem[] = [
    {
      id: 805,
      kind: "encouragement",
      typeElement: "Encouragements",
      date: toISODate(encouragementDate),
      displayDate: formatDisplayDate(toISODate(encouragementDate)),
      libelle: "Encouragements du conseil de classe",
      motif: "Sérieux et progression remarquée en mathématiques et en NSI",
      justifie: true,
      par: "Conseil de classe du 1er trimestre",
      commentaire: "Un trimestre très encourageant, poursuivez vos efforts.",
    },
  ];

  return { absences, retards, sanctions, encouragements, autres: [], justificationEnLigne: true };
}

export function demoHomeworkLabel(date: string): string {
  return formatDayLong(parseLocalDate(date));
}

export function demoSchoolYear(today: Date = new Date()): string {
  return getSchoolYear(today);
}
