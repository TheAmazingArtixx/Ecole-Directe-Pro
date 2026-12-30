import type {
  Course,
  DownloadableFile,
  GradesData,
  HomeworkItem,
  HomeworkOverview,
  MessageDetail,
  MessageFolderType,
  MessagesListResult,
  SchoolClient,
  SchoolLifeData,
} from "../../types/school";
import { ApiError } from "../errors";
import { sanitizeEdHtml } from "../utils";
import {
  buildDemoGrades,
  buildDemoHomework,
  buildDemoHomeworkSummary,
  buildDemoMailbox,
  buildDemoSchoolLife,
  buildDemoTimetable,
} from "./demoData";

const DONE_STORAGE_KEY = "edp.demo.done.v1";
const READ_STORAGE_KEY = "edp.demo.read.v1";

function readOverrides(key: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeOverrides(key: string, value: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* le mode démo continue sans persistance */
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Client de démonstration : aucune requête réseau, données réalistes générées
 * autour de la date du jour, état conservé localement (devoirs cochés, messages lus).
 */
export class DemoSchoolClient implements SchoolClient {
  readonly mode = "demo" as const;

  async getGrades(): Promise<GradesData> {
    await wait(180);
    return buildDemoGrades(new Date());
  }

  async getHomeworkOverview(): Promise<HomeworkOverview> {
    await wait(180);
    const items = buildDemoHomework(new Date(), readOverrides(DONE_STORAGE_KEY));
    const dates: Record<string, HomeworkItem[]> = {};
    for (const summary of buildDemoHomeworkSummary(items)) {
      (dates[summary.date] ??= []).push(summary);
    }
    return { dates };
  }

  async getHomeworkDay(date: string): Promise<HomeworkItem[]> {
    await wait(150);
    return buildDemoHomework(new Date(), readOverrides(DONE_STORAGE_KEY)).filter((item) => item.date === date);
  }

  async setHomeworkDone(idsDone: number[], idsNotDone: number[]): Promise<void> {
    await wait(160);
    const overrides = readOverrides(DONE_STORAGE_KEY);
    for (const id of idsDone) overrides[String(id)] = true;
    for (const id of idsNotDone) overrides[String(id)] = false;
    writeOverrides(DONE_STORAGE_KEY, overrides);
  }

  async getTimetable(start: string, end: string): Promise<Course[]> {
    await wait(220);
    return buildDemoTimetable(start, end, new Date());
  }

  async getMessages(folderId: number, type: MessageFolderType): Promise<MessagesListResult> {
    await wait(180);
    const mailbox = buildDemoMailbox(new Date(), readOverrides(READ_STORAGE_KEY));
    const messages = mailbox.summaries.filter((message) => {
      if (type !== "received") return message.folderType === type;
      if (folderId > 0) return message.idClasseur === folderId;
      return message.folderType === "received" && (message.idClasseur ?? 0) === 0;
    });
    return { messages, folders: mailbox.customFolders };
  }

  async getMessage(id: number): Promise<MessageDetail> {
    await wait(200);
    const mailbox = buildDemoMailbox(new Date(), readOverrides(READ_STORAGE_KEY));
    const detail = mailbox.details.get(id);
    if (!detail) throw new ApiError("Ce message est introuvable.", { status: 404 });
    const overrides = readOverrides(READ_STORAGE_KEY);
    overrides[String(id)] = true;
    writeOverrides(READ_STORAGE_KEY, overrides);
    return { ...detail, content: sanitizeEdHtml(detail.content) };
  }

  async markMessagesUnread(ids: number[]): Promise<void> {
    await wait(140);
    const overrides = readOverrides(READ_STORAGE_KEY);
    for (const id of ids) overrides[String(id)] = false;
    writeOverrides(READ_STORAGE_KEY, overrides);
  }

  async getSchoolLife(): Promise<SchoolLifeData> {
    await wait(180);
    return buildDemoSchoolLife(new Date());
  }

  async downloadFile(file: DownloadableFile): Promise<Blob> {
    await wait(220);
    const content = [
      `École Directe Pro — document de démonstration`,
      `Fichier : ${file.libelle}`,
      ``,
      `Ce fichier est fictif et sert uniquement à illustrer le téléchargement des pièces jointes.`,
      `Avec un compte ÉcoleDirecte réel, le fichier original serait téléchargé depuis l'API.`,
    ].join("\n");
    return new Blob([content], { type: "text/plain;charset=utf-8" });
  }
}
