import type { StoredSession, TrustedDeviceTokens } from "../types/school";

/**
 * Stockage local sécurisé.
 *
 * - La session (« Rester connecté ») est chiffrée en AES-GCM 256 bits.
 * - La clé de chiffrement est non extractible et conservée dans IndexedDB :
 *   elle n'est jamais écrite en clair dans localStorage.
 * - Sans « Rester connecté », la session vit uniquement dans sessionStorage
 *   (effacée à la fermeture de l'onglet).
 * - Les identifiants et mots de passe ne sont JAMAIS stockés.
 */

const DB_NAME = "edp-vault";
const DB_VERSION = 1;
const STORE_NAME = "keys";
const VAULT_KEY_ID = "session-key";

const SESSION_KEY = "edp.session.v1";
const TRUSTED_KEY = "edp.trusted.v1";
const IDENTIFIER_KEY = "edp.identifier.v1";
const LEGACY_DEMO_KEYS = ["edp.demo.done.v1", "edp.demo.read.v1"];

function purgeLegacyDemoData(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_DEMO_KEYS) window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

interface Envelope {
  v: 1;
  enc: boolean;
  data: string;
}

let cachedKey: CryptoKey | null | undefined;

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponible"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture IndexedDB impossible"));
    request.onblocked = () => reject(new Error("IndexedDB bloquée"));
  });
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error("Lecture IndexedDB impossible"));
  });
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Écriture IndexedDB impossible"));
    tx.onabort = () => reject(tx.error ?? new Error("Écriture IndexedDB interrompue"));
  });
}

async function getVaultKey(): Promise<CryptoKey | null> {
  if (cachedKey !== undefined) return cachedKey;
  if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) {
    cachedKey = null;
    return null;
  }
  try {
    const db = await openVault();
    try {
      const existing = await idbGet<CryptoKey>(db, VAULT_KEY_ID);
      if (existing) {
        cachedKey = existing;
        return existing;
      }
      const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
        "encrypt",
        "decrypt",
      ]);
      await idbPut(db, VAULT_KEY_ID, key);
      cachedKey = key;
      return key;
    } finally {
      db.close();
    }
  } catch {
    cachedKey = null;
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function encryptString(plain: string): Promise<string | null> {
  const key = await getVaultKey();
  if (!key) return null;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
    return JSON.stringify({ iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(cipher)) });
  } catch {
    return null;
  }
}

async function decryptString(payload: string): Promise<string | null> {
  const key = await getVaultKey();
  if (!key) return null;
  try {
    const parsed = JSON.parse(payload) as { iv?: string; ct?: string };
    if (!parsed.iv || !parsed.ct) return null;
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(parsed.iv) },
      key,
      base64ToBytes(parsed.ct),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

function makeEnvelope(encrypted: string | null, plain: string): string {
  const envelope: Envelope = encrypted
    ? { v: 1, enc: true, data: encrypted }
    : { v: 1, enc: false, data: plain };
  return JSON.stringify(envelope);
}

async function readEnvelope(storage: Storage): Promise<{ plain: string; encrypted: boolean } | null> {
  let raw: string | null = null;
  try {
    raw = storage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw) as Envelope;
    if (!envelope || envelope.v !== 1 || typeof envelope.data !== "string") return null;
    if (envelope.enc) {
      const plain = await decryptString(envelope.data);
      return plain ? { plain, encrypted: true } : null;
    }
    return { plain: envelope.data, encrypted: false };
  } catch {
    return null;
  }
}

function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<StoredSession> & { mode?: unknown };
  return (
    candidate.version === 1 &&
    (candidate.mode === undefined || candidate.mode === "live") &&
    typeof candidate.token === "string" &&
    Array.isArray(candidate.accounts) &&
    typeof candidate.activeAccountId === "number"
  );
}

export async function loadSession(): Promise<StoredSession | null> {
  if (typeof window === "undefined") return null;
  purgeLegacyDemoData();
  for (const storage of [window.sessionStorage, window.localStorage]) {
    const entry = await readEnvelope(storage);
    if (!entry) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(entry.plain);
    } catch {
      parsed = null;
    }
    if (isStoredSession(parsed)) return parsed;
    // Entrée corrompue ou ancienne session démo : on la supprime.
    try {
      storage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
  return null;
}

export async function saveSession(session: StoredSession): Promise<StoredSession> {
  if (typeof window === "undefined") return session;
  const plain = JSON.stringify(session);

  try {
    if (session.remember) {
      const encrypted = await encryptString(plain);
      if (encrypted) {
        window.localStorage.setItem(SESSION_KEY, makeEnvelope(encrypted, plain));
        window.sessionStorage.removeItem(SESSION_KEY);
        return session;
      }
      // Chiffrement indisponible : on garde la session pour l'onglet courant uniquement.
      const fallback = { ...session, remember: false };
      window.localStorage.removeItem(SESSION_KEY);
      window.sessionStorage.setItem(SESSION_KEY, makeEnvelope(null, JSON.stringify(fallback)));
      return fallback;
    }

    const encrypted = await encryptString(plain);
    window.sessionStorage.setItem(SESSION_KEY, makeEnvelope(encrypted, plain));
    window.localStorage.removeItem(SESSION_KEY);
    return session;
  } catch {
    // Stockage saturé ou bloqué : la session reste en mémoire pour la durée de l'onglet.
    return session;
  }
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(TRUSTED_KEY);
    window.localStorage.removeItem(IDENTIFIER_KEY);
  } catch {
    /* ignore */
  }
  purgeLegacyDemoData();
}

function normalizeIdentifier(identifiant: string): string {
  return identifiant.trim().toLowerCase();
}

export function getRememberedIdentifier(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(IDENTIFIER_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveRememberedIdentifier(identifiant: string): void {
  if (typeof window === "undefined") return;
  try {
    if (identifiant.trim()) window.localStorage.setItem(IDENTIFIER_KEY, identifiant.trim());
    else window.localStorage.removeItem(IDENTIFIER_KEY);
  } catch {
    /* ignore */
  }
}

async function readTrustedMap(): Promise<Record<string, TrustedDeviceTokens>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TRUSTED_KEY);
    if (!raw) return {};
    const envelope = JSON.parse(raw) as Envelope;
    if (!envelope?.enc || !envelope.data) return {};
    const plain = await decryptString(envelope.data);
    if (!plain) return {};
    const parsed: unknown = JSON.parse(plain);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, TrustedDeviceTokens>) : {};
  } catch {
    return {};
  }
}

export async function loadTrustedDevice(identifiant: string): Promise<TrustedDeviceTokens | null> {
  const map = await readTrustedMap();
  const tokens = map[normalizeIdentifier(identifiant)];
  return tokens?.cn && tokens?.cv ? tokens : null;
}

export async function saveTrustedDevice(identifiant: string, tokens: TrustedDeviceTokens): Promise<void> {
  if (typeof window === "undefined" || !tokens.cn || !tokens.cv) return;
  try {
    const map = await readTrustedMap();
    map[normalizeIdentifier(identifiant)] = tokens;
    const encrypted = await encryptString(JSON.stringify(map));
    if (!encrypted) return;
    window.localStorage.setItem(TRUSTED_KEY, makeEnvelope(encrypted, JSON.stringify(map)));
  } catch {
    /* ignore */
  }
}
