/**
 * Proxy serverless École Directe Pro (Netlify Functions v2).
 *
 * - Relaie uniquement les requêtes autorisées vers https://api.ecoledirecte.com
 * - Contourne CORS : le navigateur appelle /api/ed/* (même origine)
 * - Capture le cookie GTK renvoyé par /v3/login.awp?gtk=1 et l'expose au client
 *   dans l'en-tête x-ed-gtk (le client le renvoie ensuite dans X-Gtk au login).
 *
 * Aucun secret n'est stocké ici : le token ÉcoleDirecte reste côté navigateur.
 */

const UPSTREAM_ORIGIN = "https://api.ecoledirecte.com";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ALLOWED_PATH = /^\/v3\/[A-Za-z0-9_\-./]+$/;
const ALLOWED_METHODS = new Set(["GET", "POST", "OPTIONS"]);
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const STRIPPED_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
  "set-cookie",
]);

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** Retrouve le chemin /v3/... demandé, quel que soit le mode d'appel (rewrite Netlify, dev Vite, appel direct). */
function resolveEdPath(url, request) {
  const headerPath = request.headers.get("x-ed-path");
  if (headerPath && headerPath.trim()) return headerPath.trim();

  let raw = `${url.pathname}${url.search}`;

  for (const marker of ["/.netlify/functions/proxy", "/api/ed"]) {
    const index = raw.indexOf(marker);
    if (index !== -1) {
      raw = raw.slice(index + marker.length);
      break;
    }
  }

  if (!raw || raw === "/") {
    const fromQuery = url.searchParams.get("path");
    if (fromQuery) raw = fromQuery;
  }

  if (raw && !raw.startsWith("/")) raw = `/${raw}`;
  return raw;
}

function splitPathAndQuery(raw) {
  const queryIndex = raw.indexOf("?");
  if (queryIndex === -1) return { pathname: raw, query: "" };
  return { pathname: raw.slice(0, queryIndex), query: raw.slice(queryIndex + 1) };
}

function isValidPath(pathname) {
  return (
    typeof pathname === "string" &&
    pathname.startsWith("/v3/") &&
    !pathname.includes("..") &&
    !pathname.includes("//") &&
    !pathname.includes("\\") &&
    ALLOWED_PATH.test(pathname)
  );
}

function readSetCookies(headers) {
  if (typeof headers.getSetCookie === "function") {
    try {
      return headers.getSetCookie();
    } catch {
      /* fallback below */
    }
  }
  const raw = headers.get("set-cookie");
  if (!raw) return [];
  // Découpe sur les virgules qui précèdent un nouveau cookie (et non les dates Expires).
  return raw.split(/,(?=\s*[A-Za-z0-9_\-]+=)/);
}

function extractGtk(headers) {
  const fromHeader = headers.get("x-gtk") || headers.get("x-ed-gtk");
  if (fromHeader) return fromHeader;

  for (const cookie of readSetCookies(headers)) {
    const match = /^\s*GTK=([^;]+)/i.exec(cookie);
    if (match && match[1]) return match[1].trim();
  }
  return "";
}

export default async function handler(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "Content-Type, X-ED-Path, X-Token, 2FA-Token, X-Gtk",
      },
    });
  }

  if (!ALLOWED_METHODS.has(request.method)) {
    return jsonResponse(405, { code: 405, token: "", message: "Méthode non autorisée." });
  }

  const requestUrl = new URL(request.url);
  const rawPath = resolveEdPath(requestUrl, request);
  const { pathname, query } = splitPathAndQuery(rawPath);

  if (!isValidPath(pathname)) {
    return jsonResponse(400, {
      code: 400,
      token: "",
      message: "Chemin d'API invalide. Seules les routes /v3/ d'ÉcoleDirecte sont autorisées.",
    });
  }

  let search = requestUrl.search;
  if (query) {
    // Le chemin fourni peut déjà contenir une query string : on la fusionne avec celle de la requête.
    const merged = new URLSearchParams(requestUrl.search);
    const extra = new URLSearchParams(query);
    extra.forEach((value, key) => {
      if (!merged.has(key)) merged.append(key, value);
    });
    merged.delete("path");
    const mergedString = merged.toString();
    search = mergedString ? `?${mergedString}` : "";
  } else {
    const cleaned = new URLSearchParams(requestUrl.search);
    cleaned.delete("path");
    const cleanedString = cleaned.toString();
    search = cleanedString ? `?${cleanedString}` : "";
  }

  const upstreamUrl = `${UPSTREAM_ORIGIN}${pathname}${search}`;

  const upstreamHeaders = new Headers({
    "User-Agent": USER_AGENT,
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.7",
    Origin: "https://www.ecoledirecte.com",
    Referer: "https://www.ecoledirecte.com/",
  });

  for (const name of ["content-type", "x-token", "2fa-token", "x-gtk"]) {
    const value = request.headers.get(name);
    if (value) upstreamHeaders.set(name, value);
  }

  let body;
  if (request.method !== "GET" && request.method !== "HEAD") {
    try {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > MAX_BODY_BYTES) {
        return jsonResponse(413, {
          code: 413,
          token: "",
          message: "Requête trop volumineuse.",
        });
      }
      if (buffer.byteLength > 0) body = buffer;
    } catch {
      return jsonResponse(400, { code: 400, token: "", message: "Corps de requête illisible." });
    }
  }

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      method: request.method,
      headers: upstreamHeaders,
      body,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });

    const responseHeaders = new Headers();
    upstreamResponse.headers.forEach((value, key) => {
      if (!STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    });
    responseHeaders.set("cache-control", "no-store");

    const gtk = extractGtk(upstreamResponse.headers);
    if (gtk) responseHeaders.set("x-ed-gtk", gtk);

    const responseBody = await upstreamResponse.arrayBuffer();
    return new Response(responseBody, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch (error) {
    // Journal minimal : jamais de corps de requête, de token ni d'identifiant.
    console.error(
      `[proxy] Échec de la requête vers ÉcoleDirecte (${pathname}) : ${
        error instanceof Error ? error.message : "erreur inconnue"
      }`,
    );
    return jsonResponse(502, {
      code: 502,
      token: "",
      message:
        "Le serveur n'a pas pu joindre ÉcoleDirecte. Vérifie ta connexion puis réessaie dans un instant.",
    });
  }
}
