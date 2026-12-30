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

export interface LoginOptions {
  /** Envoie `sesouvenirdemoi` pour obtenir un jeton de session de longue durée. */
  remember?: boolean;
  /** Réutilise le GTK déjà obtenu (relance du login après le QCM). */
  reuseGtk?: boolean;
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
 *
 * Connexion :
 * 1. GET /v3/login.awp?gtk=1 → le proxy expose le cookie GTK (x-ed-gtk + x-ed-gtk-cookie).
 * 2. POST /v3/login.awp avec X-Gtk, le cookie GTK et, comme sur le site officiel,
 *    identifiant et mot de passe encodés avec encodeURIComponent (sinon les mots
 *    de passe forts sont refusés en 505).
 * 3. Code 250 → QCM : POST /v3/connexion/doubleauth.awp?verbe=get puis verbe=post.
 *    La réponse envoyée dans `choix` est la proposition Base64 brute.
 * 4. POST /v3/login.awp avec les jetons X-Token / 2FA-Token du QCM et cn / cv.
 */
export class EdApi {
  token: string;
  twoFaToken: string;
  private gtk = "";
  private gtkCookie = "";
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

  /**
   * Récupère le cookie GTK via l'en-tête x-ed-gtk exposé par le proxy,
   * ainsi que les cookies associés (GTK + cookie compagnon) à renvoyer au login.
   */
  async fetchGtk(force = false): Promise<string> {
    if (this.gtk && !force) return this.gtk;
    const response = await this.request("/v3/login.awp", {
      method: "GET",
      query: `gtk=1&v=${ED_API_VERSION}`,
    });
    const gtk = (response.headers.get("x-ed-gtk") || response.headers.get("x-gtk") || "").trim();
    const cookie = (response.headers.get("x-ed-gtk-cookie") || "").trim();
    if (!gtk) {
      throw new ApiError(
        "Impossible de récupérer le jeton de sécurité d'ÉcoleDirecte (GTK). Réessaie dans un instant.",
        { code: 502 },
      );
    }
    this.gtk = gtk;
    this.gtkCookie = cookie || `GTK=${gtk}`;
    return gtk;
  }

  private gtkHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.gtk) headers["X-Gtk"] = this.gtk;
    if (this.gtkCookie) headers["X-ED-Gtk-Cookie"] = this.gtkCookie;
    return headers;
  }

  private tokenHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.token) headers["X-Token"] = this.token;
    if (this.twoFaToken) headers["2FA-Token"] = this.twoFaToken;
    return headers;
  }

  /** Met à jour X-Token et 2FA-Token depuis une réponse d'authentification (y compris en cas de code 250). */
  private captureAuthHeaders(response: RawResponse, json?: Record<string, unknown> | null): void {
    // L'en-tête x-token fait foi (comme chez les clients de référence) ; le corps sert de secours.
    const headerToken = (response.headers.get("x-token") || "").trim();
    const jsonToken = json && typeof json.token === "string" ? json.token.trim() : "";
    const nextToken = headerToken || jsonToken;
    if (nextToken) this.token = nextToken;
    const nextTwoFa = (response.headers.get("2fa-token") || "").trim();
    if (nextTwoFa) this.twoFaToken = nextTwoFa;
  }

  async login(
    identifiant: string,
    motdepasse: string,
    trusted?: TrustedDeviceTokens | null,
    options: LoginOptions = {},
  ): Promise<EdLoginResult> {
    await this.fetchGtk(!options.reuseGtk);

    const payload: Record<string, unknown> = {
      // ÉcoleDirecte attend les identifiants encodés comme le formulaire du site officiel :
      // sans cela, les mots de passe contenant certains caractères sont refusés (code 505).
      identifiant: encodeURIComponent(identifiant),
      motdepasse: encodeURIComponent(motdepasse),
      isReLogin: false,
      sesouvenirdemoi: options.remember === true,
      uuid: "",
      fa: [],
    };
    if (trusted?.cn && trusted?.cv) {
      // L'API accepte cn/cv à la racine (clients récents) et dans fa (documentation QCM).
      payload.cn = trusted.cn;
      payload.cv = trusted.cv;
      payload.fa = [{ cn: trusted.cn, cv: trusted.cv }];
    }

    const response = await this.request("/v3/login.awp", {
      query: `v=${ED_API_VERSION}`,
      body: payload,
      headers: { ...this.gtkHeaders(), ...this.tokenHeaders() },
    });
    const json = parseJson(response.text);
    this.captureAuthHeaders(response, json);

    return {
      code: Number(json.code ?? 0),
      message: typeof json.message === "string" ? json.message : null,
      token: this.token,
      twoFaToken: this.twoFaToken,
      data: json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : {},
    };
  }

  private async requestDoubleAuth(
    verbe: "get" | "post",
    body: Record<string, unknown>,
  ): Promise<{ code: number; message: string | null; data: Record<string, unknown> }> {
    const response = await this.request("/v3/connexion/doubleauth.awp", {
      query: `verbe=${verbe}&v=${ED_API_VERSION}`,
      body,
      headers: { ...this.gtkHeaders(), ...this.tokenHeaders() },
    });
    const json = parseJson(response.text);
    this.captureAuthHeaders(response, json);
    return {
      code: Number(json.code ?? 0),
      message: typeof json.message === "string" ? json.message : null,
      data: json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : {},
    };
  }

  async getSecurityQuestion(): Promise<{
    code: number;
    message: string | null;
    data: { question?: string; propositions?: string[] };
  }> {
    const result = await this.requestDoubleAuth("get", {});
    return {
      ...result,
      data: result.data as { question?: string; propositions?: string[] },
    };
  }

  /**
   * Répond au QCM. `choix` doit être la proposition Base64 brute renvoyée par l'API
   * (celle affichée à l'écran est décodée uniquement pour l'utilisateur).
   */
  async answerSecurityQuestion(
    choix: string,
  ): Promise<{ code: number; message: string | null; data: { cn?: string; cv?: string } }> {
    const result = await this.requestDoubleAuth("post", { choix });
    return {
      ...result,
      data: result.data as { cn?: string; cv?: string },
    };
  }

  private applyRotatedTokens(json: Record<string, unknown> | null, headers: Headers): void {
    const nextToken =
      (headers.get("x-token") || "").trim() ||
      (json && typeof json.token === "string" ? json.token.trim() : "");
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
    const response = await this.request(path, { query: fullQuery, body, headers: this.tokenHeaders() });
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
    const response = await this.request(path, { query: fullQuery, body, headers: this.tokenHeaders(), binary: true });
    this.applyRotatedTokens(null, response.headers);
    if (!response.blob) throw new ApiError("Le fichier n'a pas pu être téléchargé.");
    return response.blob;
  }
}
