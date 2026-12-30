import type {
  Course,
  DownloadableFile,
  GradesData,
  HomeworkItem,
  HomeworkOverview,
  MessageDetail,
  MessageFolderType,
  MessagesListResult,
  SchoolAccount,
  SchoolClient,
  SchoolLifeData,
} from "../../types/school";
import { getSchoolYear } from "../date";
import { ApiError, apiErrorMessage } from "../errors";
import { EdApi } from "./edApi";
import {
  emptySchoolLife,
  normalizeCourses,
  normalizeGrades,
  normalizeHomeworkDay,
  normalizeHomeworkOverview,
  normalizeMessageDetail,
  normalizeMessagesList,
  normalizeSchoolLife,
} from "./normalize";

interface EdJson {
  code: number;
  message?: string | null;
  data?: unknown;
}

function ensureSuccess(json: EdJson, okCodes: number[] = [200]): void {
  if (okCodes.includes(json.code)) return;
  throw new ApiError(apiErrorMessage(json.code, json.message), { code: json.code });
}

/** Client ÉcoleDirecte réel (API v3 via le proxy Netlify). */
export class LiveSchoolClient implements SchoolClient {
  readonly mode = "live" as const;

  constructor(
    private readonly api: EdApi,
    private readonly account: SchoolAccount,
  ) {}

  private get studentId(): number {
    return this.account.id;
  }

  private get messagesBase(): string {
    if (this.account.type === "P" && this.account.familyId) {
      return `/v3/familles/${this.account.familyId}`;
    }
    return `/v3/eleves/${this.studentId}`;
  }

  async getGrades(): Promise<GradesData> {
    const json = await this.api.postJson(`/v3/eleves/${this.studentId}/notes.awp`, "verbe=get", {
      anneeScolaire: "",
    });
    ensureSuccess(json);
    return normalizeGrades(json.data);
  }

  async getHomeworkOverview(): Promise<HomeworkOverview> {
    const json = await this.api.postJson(`/v3/Eleves/${this.studentId}/cahierdetexte.awp`, "verbe=get", {});
    ensureSuccess(json);
    return normalizeHomeworkOverview(json.data);
  }

  async getHomeworkDay(date: string): Promise<HomeworkItem[]> {
    const json = await this.api.postJson(
      `/v3/Eleves/${this.studentId}/cahierdetexte/${date}.awp`,
      "verbe=get",
      {},
    );
    ensureSuccess(json);
    return normalizeHomeworkDay(json.data, date);
  }

  async setHomeworkDone(idsDone: number[], idsNotDone: number[]): Promise<void> {
    const json = await this.api.postJson(`/v3/Eleves/${this.studentId}/cahierdetexte.awp`, "verbe=put", {
      idDevoirsEffectues: idsDone,
      idDevoirsNonEffectues: idsNotDone,
    });
    ensureSuccess(json);
  }

  async getTimetable(start: string, end: string): Promise<Course[]> {
    const json = await this.api.postJson(`/v3/E/${this.studentId}/emploidutemps.awp`, "verbe=get", {
      dateDebut: start,
      dateFin: end,
      avecTrous: false,
    });
    ensureSuccess(json);
    return normalizeCourses(json.data);
  }

  async getMessages(folderId: number, type: MessageFolderType): Promise<MessagesListResult> {
    const year = getSchoolYear();
    const query = [
      "force=false",
      `typeRecuperation=${type}`,
      `idClasseur=${folderId}`,
      "orderBy=date",
      "order=desc",
      "query=",
      "onlyRead=",
      "getAll=1",
      "verbe=get",
    ].join("&");
    const json = await this.api.postJson(`${this.messagesBase}/messages.awp`, query, {
      anneeMessages: year,
    });
    ensureSuccess(json);
    return normalizeMessagesList(json.data, type, folderId);
  }

  async getMessage(id: number, mode: "destinataire" | "expediteur"): Promise<MessageDetail> {
    const year = getSchoolYear();
    const json = await this.api.postJson(`${this.messagesBase}/messages/${id}.awp`, `verbe=get&mode=${mode}`, {
      anneeMessages: year,
    });
    ensureSuccess(json);
    return normalizeMessageDetail(json.data, id);
  }

  async markMessagesUnread(ids: number[]): Promise<void> {
    if (ids.length === 0) return;
    const year = getSchoolYear();
    const json = await this.api.postJson(`${this.messagesBase}/messages.awp`, "verbe=put", {
      anneeMessages: year,
      action: "marquerCommeNonLu",
      ids,
    });
    ensureSuccess(json);
  }

  async getSchoolLife(): Promise<SchoolLifeData> {
    const json = await this.api.postJson(`/v3/eleves/${this.studentId}/viescolaire.awp`, "verbe=get", {
      anneeScolaire: "",
    });
    if (json.code === 210) return emptySchoolLife();
    ensureSuccess(json, [200]);
    return normalizeSchoolLife(json.data);
  }

  async downloadFile(file: DownloadableFile): Promise<Blob> {
    const query = [
      "verbe=get",
      `fichierId=${file.id}`,
      `leTypeDeFichier=${encodeURIComponent(file.type)}`,
      ...(file.idDevoir ? [`idDevoir=${file.idDevoir}`] : []),
    ].join("&");
    return this.api.postBlob("/v3/telechargement.awp", query, { forceDownload: 0 });
  }
}
