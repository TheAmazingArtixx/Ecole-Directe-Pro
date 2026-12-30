export type AccountMode = "live" | "demo";
export type AccountType = "E" | "P";

export interface EdModule {
  code: string;
  enable: boolean;
  ordre?: number;
  badge?: number;
  params?: Record<string, unknown>;
}

export interface SchoolAccount {
  id: number;
  familyId?: number;
  type: AccountType;
  firstName: string;
  lastName: string;
  email?: string;
  schoolName: string;
  className: string;
  classCode?: string;
  photo?: string;
  modules: EdModule[];
  identifiant?: string;
}

export interface StoredSession {
  version: 1;
  mode: AccountMode;
  token: string;
  twoFaToken?: string;
  accounts: SchoolAccount[];
  activeAccountId: number;
  remember: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface TrustedDeviceTokens {
  cn: string;
  cv: string;
}

export interface SecurityQuestionChoice {
  /** Texte décodé affiché à l'utilisateur. */
  label: string;
  /** Proposition Base64 brute à renvoyer à l'API. */
  value: string;
}

export interface SecurityQuestion {
  question: string;
  choices: SecurityQuestionChoice[];
}

export type LoginOutcome = { status: "authenticated" } | { status: "two-factor" };

export type ToastTone = "success" | "error" | "info";

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

export interface GradeNote {
  id: number;
  devoir: string;
  codePeriode: string;
  codeMatiere: string;
  libelleMatiere: string;
  typeDevoir: string;
  commentaire: string;
  coef: number;
  noteSur: number;
  valeur: number | null;
  nonSignificatif: boolean;
  date: string;
  dateSaisie: string;
  moyenneClasse: number | null;
  minClasse: number | null;
  maxClasse: number | null;
}

export interface Discipline {
  id: number;
  codeMatiere: string;
  discipline: string;
  moyenne: number | null;
  moyenneClasse: number | null;
  moyenneMin: number | null;
  moyenneMax: number | null;
  coef: number;
  effectif: number;
  rang?: number | null;
  professeurs: { id: number; nom: string }[];
  appreciation?: string;
}

export interface GradePeriod {
  idPeriode: string;
  codePeriode: string;
  periode: string;
  annuel: boolean;
  dateDebut: string;
  dateFin: string;
  cloture: boolean;
  dateConseil?: string;
  moyenneGenerale: number | null;
  moyenneClasse: number | null;
  moyenneMin: number | null;
  moyenneMax: number | null;
  nomPP: string;
  decisionDuConseil?: string;
  appreciation?: string;
  disciplines: Discipline[];
}

export interface GradesData {
  periods: GradePeriod[];
  notes: GradeNote[];
  moyenneSur: number;
  foStat?: string;
}

export interface SimulatedGrade {
  id: string;
  codeMatiere: string;
  libelleMatiere: string;
  valeur: number;
  coef: number;
}

/* ------------------------------------------------------------------ */
/* Emploi du temps                                                     */
/* ------------------------------------------------------------------ */

export interface Course {
  id: number;
  text: string;
  matiere: string;
  codeMatiere: string;
  typeCours: string;
  start: string; // "YYYY-MM-DD HH:mm"
  end: string; // "YYYY-MM-DD HH:mm"
  color: string;
  prof?: string;
  salle?: string;
  classe?: string;
  groupe?: string;
  isModifie: boolean;
  isAnnule: boolean;
  dispensable?: boolean;
  contenuDeSeance?: boolean;
  devoirAFaire?: boolean;
}

/* ------------------------------------------------------------------ */
/* Cahier de textes                                                    */
/* ------------------------------------------------------------------ */

export interface HomeworkDocument {
  id: number;
  libelle: string;
  type: string;
  taille?: number;
  idDevoir?: number;
}

export interface HomeworkItem {
  id: number;
  date: string; // "YYYY-MM-DD"
  matiere: string;
  codeMatiere: string;
  nomProf?: string;
  interrogation: boolean;
  rendreEnLigne: boolean;
  donneLe?: string;
  effectue: boolean;
  hasTask: boolean;
  contenu?: string;
  contenuDeSeance?: string;
  documents: HomeworkDocument[];
  detailLoaded: boolean;
}

/* ------------------------------------------------------------------ */
/* Messagerie                                                          */
/* ------------------------------------------------------------------ */

export type MessageFolderType = "received" | "sent" | "archived" | "draft";

export interface MessageParty {
  civilite?: string;
  prenom?: string;
  nom?: string;
  particule?: string;
}

export interface MessageFile {
  id: number;
  libelle: string;
  type: string;
  taille?: number;
}

export interface MessageSummary {
  id: number;
  folderId: number;
  folderType: MessageFolderType;
  date: string;
  from: MessageParty;
  subject: string;
  read: boolean;
  files: MessageFile[];
  idClasseur?: number;
  to?: MessageParty[];
}

export interface MessageDetail {
  id: number;
  subject: string;
  content: string; // HTML sanitisé, prêt à afficher
  date?: string;
  from?: MessageParty;
  to?: MessageParty[];
  files: MessageFile[];
}

export interface MessageFolder {
  id: number;
  name: string;
  type: MessageFolderType;
  icon?: "inbox" | "send" | "archive" | "draft" | "folder";
}

export interface MessagesListResult {
  messages: MessageSummary[];
  folders: MessageFolder[];
}

/* ------------------------------------------------------------------ */
/* Vie scolaire                                                        */
/* ------------------------------------------------------------------ */

export type SchoolLifeKind = "absence" | "retard" | "sanction" | "encouragement" | "incident" | "autre";

export interface SchoolLifeItem {
  id: number;
  kind: SchoolLifeKind;
  typeElement: string;
  date: string;
  displayDate: string;
  libelle: string;
  motif: string;
  justifie: boolean;
  par?: string;
  commentaire?: string;
  aFaire?: string;
  dateDeroulement?: string;
  typeJustification?: string;
}

export interface SchoolLifeData {
  absences: SchoolLifeItem[];
  retards: SchoolLifeItem[];
  sanctions: SchoolLifeItem[];
  encouragements: SchoolLifeItem[];
  autres: SchoolLifeItem[];
  justificationEnLigne?: boolean;
}

/* ------------------------------------------------------------------ */
/* Client de données (mode réel ou démo)                               */
/* ------------------------------------------------------------------ */

export interface HomeworkOverview {
  dates: Record<string, HomeworkItem[]>;
}

export interface DownloadableFile {
  id: number;
  libelle: string;
  type: string;
  idDevoir?: number;
}

export interface SchoolClient {
  mode: AccountMode;
  getGrades(): Promise<GradesData>;
  getHomeworkOverview(): Promise<HomeworkOverview>;
  getHomeworkDay(date: string): Promise<HomeworkItem[]>;
  setHomeworkDone(idsDone: number[], idsNotDone: number[]): Promise<void>;
  getTimetable(start: string, end: string): Promise<Course[]>;
  getMessages(folderId: number, type: MessageFolderType): Promise<MessagesListResult>;
  getMessage(id: number, mode: "destinataire" | "expediteur"): Promise<MessageDetail>;
  markMessagesUnread(ids: number[]): Promise<void>;
  getSchoolLife(): Promise<SchoolLifeData>;
  downloadFile(file: DownloadableFile): Promise<Blob>;
}
