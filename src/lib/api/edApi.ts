import type { TrustedDeviceTokens } from "../../types/school";
import { ApiError, apiErrorMessage } from "../errors";

export const ED_API_VERSION = (import.meta.env.VITE_ED_API_VERSION as string | undefined)?.trim() || "4.75.0";
export const ED_PROXY_BASE = ((import.meta.env.VITE_ED_PROXY_BASE as string | undefined)?.trim() || "/api/ed").replace(
  /\/$/,
  "",
);

interface RequestOptions {
  query?: string;
  method?: "GET" | "POST";
  body?: unknown;
  headers?: Record<string, string>;
  binary?: boolean;
}

interface RawResponse {
  status: number;
  headers: Headers;
  text: string;
  blob?: Blob;
}

export interface EdLoginResult {
  code: number;
  message: string | null;
  token: string;
  twoFaToken: string;
  data: Record<string, unknown>;
}

export interface PendingAuthTokens {
  token?: string;
  twoFaToken?: string;
}

function parseJson(text: string): Record<string, unknown> {
  if (!text) {
    throw new ApiError("La réponse d'ÉcoleDirecte est vide. Réessaie dans un instant.", { code: 502 });
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("not an object");
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiError("La réponse d'ÉcoleDirecte est illisible. Réessaie dans un instant.", { code: 502 });
  }
}

/**
 * Client bas niveau de l'API v3 ÉcoleDirecte.
 * Toutes les requêtes passent par le proxy Netlify (/api/ed).
 */
export class EdApi {
  token: string;
  twoFaToken: string;
  private gtk = "";
  onTokens?: (tokens: { token?: string; twoFaToken?: string }) => void;

  constructor(init: { token?: string; twoFaToken?: string } = {}) {
    this.token = init.token ?? "";
    this.twoFaToken = init.twoFaToken ?? "";
  }

  private async request(path: string, options: RequestOptions = {}): Promise<RawResponse> {
    const { query = "", method = "POST", body, headers = {}, binary = false } = options;
    const url = `${ED_PROXY_BASE}${path}${query ? `?${query}` : ""}`;

    const requestHeaders: Record<string, string> = {
      Accept: binary ? "*/*" : "application/json, text/plain, */*",
      "X-ED-Path": path,
      ...headers,
    };
    if (method !== "GET") requestHeaders["Content-Type"] = "application/x-www-form-urlencoded";

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: method === "GET" ? undefined : `data=${encodeURIComponent(JSON.stringify(body ?? {}))}`,
        cache: "no-store",
        signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(30_000) : undefined,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new ApiError("ÉcoleDirecte met trop de temps à répondre. Réessaie dans un instant.");
      }
      throw new ApiError("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.");
    }

    if (binary) {
      if (!response.ok) {
        const message = await this.extractErrorMessage(response);
        throw new ApiError(message, { status: response.status });
      }
      const blob = await response.blob();
      return { status: response.status, headers: response.headers, text: "", blob };
    }

    const text = await response.text();

    if (!response.ok) {
      let code: number | undefined;
      let message: string | null = null;
      try {
        const parsed = JSON.parse(text) as { code?: number; message?: string };
        code = typeof parsed.code === "number" ? parsed.code : undefined;
        message = typeof parsed.message === "string" ? parsed.message : null;
      } catch {
        /* réponse non JSON (page d'erreur ÉcoleDirecte, etc.) */
      }
      throw new ApiError(apiErrorMessage(code ?? response.status, message), {
        code: code ?? response.status,
        status: response.status,
      });
    }

    return { status: response.status, headers: response.headers, text };
  }

  private async extractErrorMessage(response: Response): Promise<string> {
    try {
      const text = await response.text();
      const parsed = JSON.parse(text) as { code?: number; message?: string };
      return apiErrorMessage(parsed.code ?? response.status, parsed.message ?? null);
    } catch {
      return "Le téléchargement a échoué. Réessaie dans un instant.";
    }
  }

  /** Récupère le cookie GTK (via l'en-tête x-ed-gtk exposé par le proxy). */
  async fetchGtk(force = false): Promise<string> {
    if (this.gtk && !force) return this.gtk;
    const response = await this.request("/v3/login.awp", {
      method: "GET",
      query: `gtk=1&v=${ED_API_VERSION}`,
    });
    const gtk = (response.headers.get("x-ed-gtk") || response.headers.get("x-gtk") || "").trim();
    if (!gtk) {
      throw new ApiError(
        "Impossible de récupérer le jeton de sécurité d'ÉcoleDirecte (GTK). Réessaie dans un instant.",
        { code: 502 },
      );
    }
    this.gtk = gtk;
    return gtk;
  }

  async login(
    identifiant: string,
    motdepasse: string,
    trusted?: TrustedDeviceTokens | null,
  ): Promise<EdLoginResult> {
    const gtk = await this.fetchGtk(true);
    const payload: Record<string, unknown> = {
      identifiant,
      motdepasse,
      isRelogin: false,
      uuid: "",
    };
    if (trusted?.cn && trusted?.cv) payload.fa = [{ cn: trusted.cn, cv: trusted.cv }];

    const response = await this.request("/v3/login.awp", {
      query: `v=${ED_API_VERSION}`,
      body: payload,
      headers: { "X-Gtk": gtk },
    });
    const json = parseJson(response.text);

    const token = (typeof json.token === "string" && json.token) || response.headers.get("x-token") || "";
    const twoFaToken = response.headers.get("2fa-token") || "";
    if (token) this.token = token;
    if (twoFaToken) this.twoFaToken = twoFaToken;

    return {
      code: Number(json.code ?? 0),
      message: typeof json.message === "string" ? json.message : null,
      token: this.token,
      twoFaToken: this.twoFaToken,
      data: json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : {},
    };
  }

  private pendingHeaders(tokens?: PendingAuthTokens): Record<string, string> {
    const headers: Record<string, string> = {};
    const token = tokens?.token || this.token;
    const twoFa = tokens?.twoFaToken || this.twoFaToken;
    if (token) headers["X-Token"] = token;
    if (twoFa) headers["2FA-Token"] = twoFa;
    return headers;
  }

  async getSecurityQuestion(tokens?: PendingAuthTokens): Promise<{
    code: number;
    message: string | null;
    data: { question?: string; propositions?: string[] };
  }> {
    const response = await this.request("/v3/connexion/doubleauth.awp", {
      query: `verbe=get&v=${ED_API_VERSION}`,
      body: {},
      headers: this.pendingHeaders(tokens),
    });
    const json = parseJson(response.text);
    return {
      code: Number(json.code ?? 0),
      message: typeof json.message === "string" ? json.message : null,
      data: json.data && typeof json.data === "object" ? (json.data as { question?: string; propositions?: string[] }) : {},
    };
  }

  async answerSecurityQuestion(
    choix: string,
    tokens?: PendingAuthTokens,
  ): Promise<{ code: number; message: string | null; data: { cn?: string; cv?: string } }> {
    const response = await this.request("/v3/connexion/doubleauth.awp", {
      query: `verbe=post&v=${ED_API_VERSION}`,
      body: { choix },
      headers: this.pendingHeaders(tokens),
    });
    const json = parseJson(response.text);
    return {
      code: Number(json.code ?? 0),
      message: typeof json.message === "string" ? json.message : null,
      data: json.data && typeof json.data === "object" ? (json.data as { cn?: string; cv?: string }) : {},
    };
  }

  private applyRotatedTokens(json: Record<string, unknown> | null, headers: Headers): void {
    const nextToken =
      (json && typeof json.token === "string" && json.token) || headers.get("x-token") || "";
    if (nextToken && nextToken !== this.token) {
      this.token = nextToken;
      this.onTokens?.({ token: nextToken });
    }
    const nextTwoFa = headers.get("2fa-token");
    if (nextTwoFa && nextTwoFa !== this.twoFaToken) {
      this.twoFaToken = nextTwoFa;
      this.onTokens?.({ twoFaToken: nextTwoFa });
    }
  }

  /** Requête authentifiée (POST, corps JSON encodé en `data=`). */
  async postJson<T = Record<string, unknown>>(
    path: string,
    query: string,
    body: unknown = {},
  ): Promise<{ code: number; message?: string | null; data?: T; token?: string }> {
    const fullQuery = [query, `v=${ED_API_VERSION}`].filter(Boolean).join("&");
    const headers: Record<string, string> = {};
    if (this.token) headers["X-Token"] = this.token;
    if (this.twoFaToken) headers["2FA-Token"] = this.twoFaToken;

    const response = await this.request(path, { query: fullQuery, body, headers });
    const json = parseJson(response.text);
    this.applyRotatedTokens(json, response.headers);

    const code = Number(json.code ?? 0);
    if (code === 520 || code === 525) {
      throw new ApiError(apiErrorMessage(code, typeof json.message === "string" ? json.message : null), {
        code,
      });
    }

    return {
      code,
      message: typeof json.message === "string" ? json.message : null,
      data: json.data as T | undefined,
      token: typeof json.token === "string" ? json.token : undefined,
    };
  }

  async postBlob(path: string, query: string, body: unknown = {}): Promise<Blob> {
    const fullQuery = [query, `v=${ED_API_VERSION}`].filter(Boolean).join("&");
    const headers: Record<string, string> = {};
    if (this.token) headers["X-Token"] = this.token;
    if (this.twoFaToken) headers["2FA-Token"] = this.twoFaToken;

    const response = await this.request(path, { query: fullQuery, body, headers, binary: true });
    this.applyRotatedTokens(null, response.headers);
    if (!response.blob) throw new ApiError("Le fichier n'a pas pu être téléchargé.");
    return response.blob;
  }
}
