import type {
  Course,
  Discipline,
  EdModule,
  GradeNote,
  GradePeriod,
  GradesData,
  HomeworkDocument,
  HomeworkItem,
  HomeworkOverview,
  MessageDetail,
  MessageFile,
  MessageFolder,
  MessageFolderType,
  MessageParty,
  MessageSummary,
  SchoolAccount,
  SchoolLifeData,
  SchoolLifeItem,
  SchoolLifeKind,
} from "../../types/school";
import { formatDisplayDate } from "../date";
import { decodeEdHtml, decodeMaybeBase64, parseNumber, sanitizeEdHtml } from "../utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

function str(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function int(value: unknown, fallback = 0): number {
  const parsed = num(value, Number.NaN);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function asRecord(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

function asArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function normalizePhoto(value: unknown): string | undefined {
  const photo = str(value).trim();
  if (!photo) return undefined;
  if (photo.startsWith("//")) return `https:${photo}`;
  return photo;
}

function normalizeModules(value: unknown): EdModule[] {
  return asArray(value)
    .map((item) => asRecord(item))
    .filter((item) => typeof item.code === "string")
    .map((item) => ({
      code: str(item.code),
      enable: Boolean(item.enable),
      ordre: int(item.ordre),
      badge: int(item.badge),
      params: asRecord(item.params),
    }));
}

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

export function normalizeLoginAccounts(rawAccounts: unknown, identifiant: string): SchoolAccount[] {
  const accounts: SchoolAccount[] = [];

  for (const rawItem of asArray(rawAccounts)) {
    const raw = asRecord(rawItem);
    const modules = normalizeModules(raw.modules);

    if (raw.typeCompte === "E") {
      const profile = asRecord(raw.profile);
      const classe = asRecord(profile.classe);
      const id = int(raw.id);
      if (!id) continue;
      accounts.push({
        id,
        type: "E",
        firstName: str(raw.prenom),
        lastName: str(raw.nom),
        email: str(raw.email) || undefined,
        schoolName: str(profile.nomEtablissement || raw.nomEtablissement),
        className: str(classe.libelle),
        classCode: str(classe.code) || undefined,
        photo: normalizePhoto(profile.photo),
        modules,
        identifiant,
      });
    } else if (raw.typeCompte === "P") {
      const familyId = int(raw.id);
      const familyModules = modules;
      const profile = asRecord(raw.profile);
      for (const childItem of asArray(profile.eleves)) {
        const child = asRecord(childItem);
        const id = int(child.id);
        if (!id) continue;
        const classe = asRecord(child.classe);
        const mergedModules = [...normalizeModules(child.modules), ...familyModules];
        const seen = new Set<string>();
        const uniqueModules = mergedModules.filter((module) => {
          if (seen.has(module.code)) return false;
          seen.add(module.code);
          return true;
        });
        accounts.push({
          id,
          familyId,
          type: "P",
          firstName: str(child.prenom),
          lastName: str(child.nom),
          email: str(raw.email) || undefined,
          schoolName: str(child.nomEtablissement || profile.nomEtablissement || raw.nomEtablissement),
          className: str(classe.libelle),
          classCode: str(classe.code) || undefined,
          photo: normalizePhoto(child.photo),
          modules: uniqueModules,
          identifiant,
        });
      }
    }
  }

  return accounts;
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

function weightedDisciplineAverage(disciplines: Discipline[]): number | null {
  let total = 0;
  let weights = 0;
  for (const discipline of disciplines) {
    if (discipline.moyenne === null) continue;
    const weight = discipline.coef > 0 ? discipline.coef : 1;
    total += discipline.moyenne * weight;
    weights += weight;
  }
  return weights > 0 ? total / weights : null;
}

export function normalizeGrades(rawData: unknown): GradesData {
  const raw = asRecord(rawData);
  const notes: GradeNote[] = asArray(raw.notes)
    .map((noteItem, index) => {
      const note = asRecord(noteItem);
      const noteSur = parseNumber(note.noteSur) ?? 20;
      const coef = parseNumber(note.coef);
      return {
        id: int(note.id, index + 1),
        devoir: str(note.devoir || note.libelle, "Évaluation"),
        codePeriode: str(note.codePeriode),
        codeMatiere: str(note.codeMatiere),
        libelleMatiere: str(note.libelleMatiere || note.matiere, "Matière"),
        typeDevoir: str(note.typeDevoir),
        commentaire: str(note.commentaire),
        coef: coef && coef > 0 ? coef : 1,
        noteSur: noteSur > 0 ? noteSur : 20,
        valeur: parseNumber(note.valeur),
        nonSignificatif: Boolean(note.nonSignificatif),
        date: str(note.date),
        dateSaisie: str(note.dateSaisie || note.date),
        moyenneClasse: parseNumber(note.moyenneClasse),
        minClasse: parseNumber(note.minClasse),
        maxClasse: parseNumber(note.maxClasse),
      } satisfies GradeNote;
    })
    .filter((note) => note.codeMatiere || note.libelleMatiere);

  const periods: GradePeriod[] = asArray(raw.periodes).map((periodItem, index) => {
    const period = asRecord(periodItem);
    const ensemble = asRecord(period.ensembleMatieres);

    const disciplines: Discipline[] = asArray(ensemble.disciplines)
      .map((disciplineItem, disciplineIndex) => {
        const item = asRecord(disciplineItem);
        const coef = parseNumber(item.coef);
        return {
          id: int(item.id, disciplineIndex + 1),
          codeMatiere: str(item.codeMatiere),
          discipline: str(item.discipline || item.libelleMatiere, "Matière"),
          moyenne: parseNumber(item.moyenne),
          moyenneClasse: parseNumber(item.moyenneClasse),
          moyenneMin: parseNumber(item.moyenneMin),
          moyenneMax: parseNumber(item.moyenneMax),
          coef: coef && coef > 0 ? coef : 1,
          effectif: int(item.effectif),
          rang: parseNumber(item.rang),
          professeurs: asArray(item.professeurs)
            .map((profItem, profIndex) => {
              const prof = asRecord(profItem);
              return { id: int(prof.id, profIndex), nom: str(prof.nom) };
            })
            .filter((prof) => prof.nom),
          appreciation: str(item.appreciation) || undefined,
        } satisfies Discipline;
      })
      .filter((discipline) => discipline.codeMatiere || discipline.discipline);

    const moyenneGenerale = parseNumber(ensemble.moyenneGenerale) ?? weightedDisciplineAverage(disciplines);

    return {
      idPeriode: str(period.idPeriode || period.codePeriode || `P${index}`),
      codePeriode: str(period.codePeriode || period.idPeriode || `P${index}`),
      periode: str(period.periode, `Période ${index + 1}`),
      annuel: Boolean(period.annuel),
      dateDebut: str(period.dateDebut),
      dateFin: str(period.dateFin),
      cloture: Boolean(period.cloture),
      dateConseil: str(period.dateConseil) || undefined,
      moyenneGenerale,
      moyenneClasse: parseNumber(ensemble.moyenneClasse),
      moyenneMin: parseNumber(ensemble.moyenneMin),
      moyenneMax: parseNumber(ensemble.moyenneMax),
      nomPP: str(ensemble.nomPP || ensemble.nomCE),
      decisionDuConseil: str(ensemble.decisionDuConseil) || undefined,
      appreciation: str(ensemble.appreciation) || undefined,
      disciplines,
    } satisfies GradePeriod;
  });

  return {
    periods,
    notes,
    moyenneSur: parseNumber(asRecord(raw.parametrage).moyenneSur) ?? 20,
    foStat: str(raw.foStat) || undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/;

export function normalizeCourses(rawData: unknown): Course[] {
  return asArray(rawData)
    .map((courseItem, index): Course | null => {
      const raw = asRecord(courseItem);
      const start = str(raw.start_date).replace("T", " ").slice(0, 16);
      const end = str(raw.end_date).replace("T", " ").slice(0, 16);
      if (!DATE_TIME_PATTERN.test(start) || !DATE_TIME_PATTERN.test(end)) return null;
      const id = int(raw.id, 0) || index + 1;
      return {
        id,
        text: str(raw.text || raw.matiere, "Cours"),
        matiere: str(raw.matiere || raw.text, "Cours"),
        codeMatiere: str(raw.codeMatiere),
        typeCours: str(raw.typeCours, "COURS"),
        start,
        end,
        color: str(raw.color),
        prof: str(raw.prof) || undefined,
        salle: str(raw.salle) || undefined,
        classe: str(raw.classe) || undefined,
        groupe: str(raw.groupe) || undefined,
        isModifie: Boolean(raw.isModifie),
        isAnnule: Boolean(raw.isAnnule),
        dispensable: raw.dispensable === undefined ? undefined : Boolean(raw.dispensable),
        contenuDeSeance: Boolean(raw.contenuDeSeance),
        devoirAFaire: Boolean(raw.devoirAFaire),
      };
    })
    .filter((course): course is Course => course !== null)
    .sort((a, b) => a.start.localeCompare(b.start));
}

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

function normalizeHomeworkDocuments(value: unknown, idDevoir: number): HomeworkDocument[] {
  const seen = new Set<number>();
  const documents: HomeworkDocument[] = [];
  for (const docItem of asArray(value)) {
    const doc = asRecord(docItem);
    const id = int(doc.id, 0);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    documents.push({
      id,
      libelle: str(doc.libelle || doc.nom, "Document"),
      type: str(doc.type, "FICHIER_CDT"),
      taille: num(doc.taille, 0) || undefined,
      idDevoir,
    });
  }
  return documents;
}

function normalizeSummaryItem(rawItem: unknown, date: string): HomeworkItem | null {
  const raw = asRecord(rawItem);
  const id = int(raw.idDevoir ?? raw.id, 0);
  if (!id) return null;
  return {
    id,
    date,
    matiere: str(raw.matiere, "Matière"),
    codeMatiere: str(raw.codeMatiere),
    nomProf: str(raw.nomProf) || undefined,
    interrogation: Boolean(raw.interrogation),
    rendreEnLigne: Boolean(raw.rendreEnLigne),
    donneLe: str(raw.donneLe) || undefined,
    effectue: Boolean(raw.effectue),
    hasTask: raw.aFaire !== false,
    documents: [],
    sessionDocuments: [],
    detailLoaded: false,
  };
}

export function normalizeHomeworkOverview(rawData: unknown): HomeworkOverview {
  const raw = asRecord(rawData);
  const dates: Record<string, HomeworkItem[]> = {};
  for (const dateKey of Object.keys(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    dates[dateKey] = asArray(raw[dateKey])
      .map((item) => normalizeSummaryItem(item, dateKey))
      .filter((item): item is HomeworkItem => item !== null);
  }
  return { dates };
}

function hasVisibleContent(html: string): boolean {
  return Boolean(html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\u00a0/g, " ").trim() || /<(img|table|hr)/i.test(html));
}

export function normalizeHomeworkDay(rawData: unknown, date: string): HomeworkItem[] {
  const raw = asRecord(rawData);
  const items: HomeworkItem[] = [];

  for (const subjectItem of asArray(raw.matieres)) {
    const subject = asRecord(subjectItem);
    const aFaire = subject.aFaire && typeof subject.aFaire === "object" ? asRecord(subject.aFaire) : null;
    const subjectSession =
      subject.contenuDeSeance && typeof subject.contenuDeSeance === "object" ? asRecord(subject.contenuDeSeance) : null;
    const taskSession =
      aFaire && aFaire.contenuDeSeance && typeof aFaire.contenuDeSeance === "object"
        ? asRecord(aFaire.contenuDeSeance)
        : null;
    const subjectSessionHtml = subjectSession ? decodeEdHtml(str(subjectSession.contenu)) : "";
    const hasSubjectSession = hasVisibleContent(subjectSessionHtml);
    const taskSessionHtml = !hasSubjectSession && taskSession ? decodeEdHtml(str(taskSession.contenu)) : "";
    const hasTaskSession = hasVisibleContent(taskSessionHtml);
    const id = int(aFaire?.idDevoir ?? subject.id ?? subjectSession?.idDevoir ?? taskSession?.idDevoir, 0);
    if (!id) continue;

    const contenu = aFaire ? decodeEdHtml(str(aFaire.contenu)) : "";
    // Le contenu de séance peut être saisi dans la matière (après la séance) ou dans le travail à faire.
    const contenuDeSeance = hasSubjectSession ? subjectSessionHtml : hasTaskSession ? taskSessionHtml : "";
    const sessionDocuments = normalizeHomeworkDocuments(
      (hasSubjectSession ? subjectSession : hasTaskSession ? taskSession : null)?.documents,
      id,
    );
    const documents = [
      ...sessionDocuments,
      ...(aFaire ? normalizeHomeworkDocuments(aFaire.documents, id) : []),
    ].filter((doc, index, list) => list.findIndex((other) => other.id === doc.id) === index);

    items.push({
      id,
      date,
      matiere: str(subject.matiere, "Matière"),
      codeMatiere: str(subject.codeMatiere),
      nomProf: str(subject.nomProf) || undefined,
      interrogation: Boolean(subject.interrogation),
      rendreEnLigne: Boolean(aFaire?.rendreEnLigne),
      donneLe: str(aFaire?.donneLe) || undefined,
      effectue: Boolean(aFaire?.effectue),
      hasTask: Boolean(aFaire),
      contenu: hasVisibleContent(contenu) ? contenu : undefined,
      contenuDeSeance: hasSubjectSession || hasTaskSession ? contenuDeSeance : undefined,
      documents,
      sessionDocuments,
      detailLoaded: true,
    });
  }

  return items;
}

/** Fusionne les résumés « à faire » et le détail d'une journée (par idDevoir). */
export function mergeHomeworkDay(
  summaries: HomeworkItem[] = [],
  details: HomeworkItem[] = [],
  date: string,
): HomeworkItem[] {
  const detailById = new Map(details.map((item) => [item.id, item]));
  const summaryById = new Map(summaries.map((item) => [item.id, item]));
  const merged: HomeworkItem[] = [];
  const seen = new Set<number>();

  for (const summary of summaries) {
    seen.add(summary.id);
    const detail = detailById.get(summary.id);
    if (!detail) {
      merged.push(summary);
      continue;
    }
    merged.push({
      ...summary,
      ...detail,
      date,
      hasTask: detail.hasTask || summary.hasTask,
      effectue: detail.hasTask ? detail.effectue : summary.effectue,
      interrogation: detail.interrogation || summary.interrogation,
      rendreEnLigne: detail.rendreEnLigne || summary.rendreEnLigne,
      nomProf: detail.nomProf || summary.nomProf,
      donneLe: detail.donneLe || summary.donneLe,
      detailLoaded: true,
    });
  }

  for (const detail of details) {
    if (seen.has(detail.id)) continue;
    const summary = summaryById.get(detail.id);
    merged.push({
      ...(summary ?? {}),
      ...detail,
      date,
      hasTask: detail.hasTask || (summary?.hasTask ?? false),
      effectue: detail.hasTask ? detail.effectue : (summary?.effectue ?? detail.effectue),
      detailLoaded: true,
    });
  }

  return merged;
}

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

function normalizeParty(value: unknown): MessageParty {
  const raw = asRecord(value);
  return {
    civilite: str(raw.civilite) || undefined,
    prenom: str(raw.prenom) || undefined,
    nom: str(raw.nom) || undefined,
    particule: str(raw.particule) || undefined,
  };
}

function normalizeMessageFiles(value: unknown): MessageFile[] {
  return asArray(value)
    .map((fileItem) => {
      const raw = asRecord(fileItem);
      return {
        id: int(raw.id, 0),
        libelle: str(raw.libelle || raw.nom, "Document"),
        type: str(raw.type, "FICHIER"),
        taille: num(raw.taille, 0) || undefined,
      };
    })
    .filter((file) => file.id > 0);
}

const SPECIAL_FOLDER_IDS: Record<Exclude<MessageFolderType, "received">, number> = {
  sent: -1,
  archived: -2,
  draft: -4,
};

export function normalizeMessageSummary(rawItem: unknown, type: MessageFolderType, folderId: number, index = 0): MessageSummary {
  const raw = asRecord(rawItem);
  const idClasseur = raw.idClasseur === undefined || raw.idClasseur === null ? undefined : int(raw.idClasseur, 0);
  return {
    id: int(raw.id, index + 1),
    folderId: type === "received" ? (idClasseur !== undefined ? idClasseur : folderId) : SPECIAL_FOLDER_IDS[type],
    folderType: type,
    date: str(raw.date),
    from: normalizeParty(raw.from),
    subject: str(raw.subject || raw.objet, "(Sans objet)"),
    read: Boolean(raw.read ?? raw.lu ?? false),
    files: normalizeMessageFiles(raw.files ?? raw.documents),
    idClasseur,
    to: asArray(raw.to).length > 0 ? asArray(raw.to).map(normalizeParty) : undefined,
  };
}

export function normalizeMessagesList(
  rawData: unknown,
  type: MessageFolderType,
  folderId: number,
): { messages: MessageSummary[]; folders: MessageFolder[] } {
  const raw = asRecord(rawData);
  const container = asRecord(raw.messages ?? raw);
  const list = asArray(container[type]);

  const messages = list.map((item, index) => normalizeMessageSummary(item, type, folderId, index));

  const folders: MessageFolder[] = asArray(raw.classeurs)
    .map((folderItem) => {
      const folder = asRecord(folderItem);
      return {
        id: int(folder.id, 0),
        name: str(folder.libelle, "Dossier"),
        type: "received" as const,
        icon: "folder" as const,
      };
    })
    .filter((folder) => folder.id > 0);

  return { messages, folders };
}

export function normalizeMessageDetail(rawData: unknown, fallbackId: number): MessageDetail {
  const raw = asRecord(rawData);
  const rawContent = str(raw.content ?? raw.message ?? raw.corps);
  const decoded = decodeMaybeBase64(rawContent);
  return {
    id: int(raw.id, fallbackId),
    subject: str(raw.subject || raw.objet, "(Sans objet)"),
    content: sanitizeEdHtml(decoded),
    date: str(raw.date) || undefined,
    from: raw.from ? normalizeParty(raw.from) : undefined,
    to: asArray(raw.to).length > 0 ? asArray(raw.to).map(normalizeParty) : undefined,
    files: normalizeMessageFiles(raw.files ?? raw.documents),
  };
}

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

function stripHtmlToText(value: string): string {
  if (!value) return "";
  if (typeof document === "undefined") return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const container = document.createElement("div");
  container.innerHTML = sanitizeEdHtml(value);
  return (container.textContent ?? "").replace(/\s+/g, " ").trim();
}

function schoolLifeKind(typeElement: string, list: "absences" | "sanctions"): SchoolLifeKind {
  const normalized = typeElement
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (normalized.includes("absence")) return "absence";
  if (normalized.includes("retard")) return "retard";
  if (normalized.includes("encourag") || normalized.includes("felicit")) return "encouragement";
  if (normalized.includes("incident")) return "incident";
  if (normalized.includes("sanction") || normalized.includes("punition") || normalized.includes("exclusion")) {
    return "sanction";
  }
  return list === "absences" ? "absence" : "sanction";
}

function normalizeSchoolLifeItem(rawItem: unknown, list: "absences" | "sanctions", index: number): SchoolLifeItem {
  const raw = asRecord(rawItem);
  const typeElement = str(raw.typeElement, list === "absences" ? "Absence" : "Sanction");
  const date = str(raw.date);
  const dateDeroulement = stripHtmlToText(str(raw.dateDeroulement));
  return {
    id: int(raw.id, index + 1),
    kind: schoolLifeKind(typeElement, list),
    typeElement,
    date,
    displayDate: str(raw.displayDate) || (date ? formatDisplayDate(date) : ""),
    libelle: str(raw.libelle),
    motif: str(raw.motif),
    justifie: Boolean(raw.justifie),
    par: str(raw.par) || undefined,
    commentaire: str(raw.commentaire) || undefined,
    aFaire: str(raw.aFaire) || undefined,
    dateDeroulement: dateDeroulement || undefined,
    typeJustification: str(raw.typeJustification).trim() || undefined,
  };
}

export function emptySchoolLife(): SchoolLifeData {
  return { absences: [], retards: [], sanctions: [], encouragements: [], autres: [] };
}

export function normalizeSchoolLife(rawData: unknown): SchoolLifeData {
  const raw = asRecord(rawData);
  const data = emptySchoolLife();
  data.justificationEnLigne = Boolean(asRecord(raw.parametrage).justificationEnLigne);

  const add = (item: SchoolLifeItem) => {
    switch (item.kind) {
      case "absence":
        data.absences.push(item);
        break;
      case "retard":
        data.retards.push(item);
        break;
      case "encouragement":
        data.encouragements.push(item);
        break;
      case "sanction":
        data.sanctions.push(item);
        break;
      default:
        data.autres.push(item);
    }
  };

  asArray(raw.absencesRetards).forEach((item, index) => add(normalizeSchoolLifeItem(item, "absences", index)));
  asArray(raw.sanctionsEncouragements).forEach((item, index) =>
    add(normalizeSchoolLifeItem(item, "sanctions", index + 1000)),
  );

  const byDateDesc = (a: SchoolLifeItem, b: SchoolLifeItem) => b.date.localeCompare(a.date);
  data.absences.sort(byDateDesc);
  data.retards.sort(byDateDesc);
  data.sanctions.sort(byDateDesc);
  data.encouragements.sort(byDateDesc);
  data.autres.sort(byDateDesc);
  return data;
}
