import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  LoginOutcome,
  SchoolAccount,
  SchoolClient,
  SecurityQuestion,
  StoredSession,
} from "../types/school";
import { EdApi } from "../lib/api/edApi";
import { LiveSchoolClient } from "../lib/api/liveClient";
import { normalizeLoginAccounts } from "../lib/api/normalize";
import { DemoSchoolClient } from "../lib/demo/demoClient";
import { DEMO_STUDENT } from "../lib/demo/demoData";
import { ApiError, apiErrorMessage } from "../lib/errors";
import {
  clearStoredAuth,
  loadSession,
  loadTrustedDevice,
  saveRememberedIdentifier,
  saveSession,
  saveTrustedDevice,
} from "../lib/storage";
import { decodeBase64Text, decodeMaybeBase64 } from "../lib/utils";

type AuthStatus = "loading" | "unauthenticated" | "authenticated";

interface PendingAuth {
  api: EdApi;
  identifiant: string;
  motdepasse: string;
  remember: boolean;
}

interface AuthContextValue {
  status: AuthStatus;
  session: StoredSession | null;
  account: SchoolAccount | null;
  client: SchoolClient | null;
  notice: string | null;
  twoFactor: SecurityQuestion | null;
  login: (identifiant: string, motdepasse: string, remember: boolean) => Promise<LoginOutcome>;
  submitSecurityAnswer: (choix: string) => Promise<void>;
  cancelTwoFactor: () => void;
  loginDemo: () => Promise<void>;
  logout: (notice?: string) => void;
  expireSession: () => void;
  switchAccount: (accountId: number) => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeSecurityText(value: string): string {
  const auto = decodeMaybeBase64(value);
  if (auto !== value) return auto;
  try {
    const direct = decodeBase64Text(value);
    if (direct && !direct.includes("\uFFFD")) return direct;
  } catch {
    /* la valeur n'est pas du Base64 : on la garde telle quelle */
  }
  return value;
}

function activeAccountOf(session: StoredSession): SchoolAccount | null {
  return session.accounts.find((account) => account.id === session.activeAccountId) ?? session.accounts[0] ?? null;
}

function makeDemoSession(): StoredSession {
  const now = new Date().toISOString();
  return {
    version: 1,
    mode: "demo",
    token: "demo-session",
    accounts: [
      {
        id: DEMO_STUDENT.id,
        type: "E",
        firstName: DEMO_STUDENT.firstName,
        lastName: DEMO_STUDENT.lastName,
        email: DEMO_STUDENT.email,
        schoolName: DEMO_STUDENT.schoolName,
        className: DEMO_STUDENT.className,
        classCode: DEMO_STUDENT.classCode,
        modules: [],
        identifiant: DEMO_STUDENT.identifiant,
      },
    ],
    activeAccountId: DEMO_STUDENT.id,
    remember: false,
    createdAt: now,
    lastLoginAt: now,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<StoredSession | null>(null);
  const [client, setClient] = useState<SchoolClient | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [twoFactor, setTwoFactor] = useState<SecurityQuestion | null>(null);

  const sessionRef = useRef<StoredSession | null>(null);
  const apiRef = useRef<EdApi | null>(null);
  const pendingRef = useRef<PendingAuth | null>(null);
  const clientRef = useRef<SchoolClient | null>(null);

  const buildClient = useCallback((target: StoredSession, api: EdApi | null): SchoolClient | null => {
    if (target.mode === "demo") return new DemoSchoolClient();
    if (!api) return null;
    const account = activeAccountOf(target);
    if (!account) return null;
    return new LiveSchoolClient(api, account);
  }, []);

  const applyRuntime = useCallback((nextSession: StoredSession, api: EdApi | null) => {
    const nextClient = buildClient(nextSession, api);
    sessionRef.current = nextSession;
    clientRef.current = nextClient;
    setSession(nextSession);
    setClient(nextClient);
    setStatus("authenticated");
  }, [buildClient]);

  const bindTokenPersistence = useCallback((api: EdApi) => {
    api.onTokens = (tokens) => {
      const current = sessionRef.current;
      if (!current || current.mode !== "live") return;
      const next: StoredSession = {
        ...current,
        token: tokens.token ?? current.token,
        twoFaToken: tokens.twoFaToken ?? current.twoFaToken,
      };
      sessionRef.current = next;
      void saveSession(next)
        .then((saved) => {
          if (sessionRef.current?.token === next.token) sessionRef.current = saved;
        })
        .catch(() => undefined);
    };
  }, []);

  // Restauration de la session au démarrage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadSession();
        if (cancelled) return;
        if (!stored) {
          setStatus("unauthenticated");
          return;
        }
        const account = activeAccountOf(stored);
        const normalized: StoredSession = { ...stored, activeAccountId: account?.id ?? stored.activeAccountId };
        let api: EdApi | null = null;
        if (normalized.mode === "live") {
          api = new EdApi({ token: normalized.token, twoFaToken: normalized.twoFaToken });
          apiRef.current = api;
          bindTokenPersistence(api);
        }
        applyRuntime(normalized, api);
      } catch {
        if (!cancelled) setStatus("unauthenticated");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyRuntime, bindTokenPersistence]);

  const finalizeLiveLogin = useCallback(
    async (api: EdApi, result: { token: string; twoFaToken: string; data: Record<string, unknown> }, remember: boolean, identifiant: string) => {
      const rawAccounts = (result.data as { accounts?: unknown }).accounts;
      const accounts = normalizeLoginAccounts(rawAccounts, identifiant);
      if (accounts.length === 0) {
        throw new ApiError(
          "Ce compte n'est pas un compte élève ou famille. Les comptes enseignants ne sont pas pris en charge par École Directe Pro.",
        );
      }

      const now = new Date().toISOString();
      const next: StoredSession = {
        version: 1,
        mode: "live",
        token: result.token || api.token,
        twoFaToken: result.twoFaToken || api.twoFaToken || undefined,
        accounts,
        activeAccountId: accounts[0].id,
        remember,
        createdAt: now,
        lastLoginAt: now,
      };

      api.token = next.token;
      if (next.twoFaToken) api.twoFaToken = next.twoFaToken;
      apiRef.current = api;
      bindTokenPersistence(api);

      saveRememberedIdentifier(remember ? identifiant : "");
      const saved = await saveSession(next);
      pendingRef.current = null;
      setTwoFactor(null);
      setNotice(null);
      applyRuntime(saved, api);
    },
    [applyRuntime, bindTokenPersistence],
  );

  const login = useCallback(
    async (identifiant: string, motdepasse: string, remember: boolean): Promise<LoginOutcome> => {
      const id = identifiant.trim();
      if (!id || !motdepasse) {
        throw new ApiError("Renseigne ton identifiant et ton mot de passe.");
      }

      setTwoFactor(null);
      pendingRef.current = null;

      const api = new EdApi();
      const trusted = await loadTrustedDevice(id);
      const result = await api.login(id, motdepasse, trusted, { remember });

      if (result.code === 250) {
        // Les jetons X-Token / 2FA-Token renvoyés par le login sont conservés dans `api`.
        const questionResponse = await api.getSecurityQuestion();
        if (questionResponse.code !== 200 || !questionResponse.data.question) {
          throw new ApiError(apiErrorMessage(questionResponse.code, questionResponse.message), {
            code: questionResponse.code,
          });
        }
        const rawPropositions = Array.isArray(questionResponse.data.propositions)
          ? questionResponse.data.propositions.filter(
              (proposition): proposition is string => typeof proposition === "string" && proposition.length > 0,
            )
          : [];
        if (rawPropositions.length === 0) {
          throw new ApiError("ÉcoleDirecte a demandé une vérification, mais aucune réponse n'a été proposée. Réessaie.");
        }

        pendingRef.current = { api, identifiant: id, motdepasse, remember };
        setTwoFactor({
          question: decodeSecurityText(questionResponse.data.question),
          // Le libellé est décodé pour l'affichage ; la valeur Base64 brute est renvoyée à l'API.
          choices: rawPropositions.map((proposition) => ({
            label: decodeSecurityText(proposition),
            value: proposition,
          })),
        });
        return { status: "two-factor" };
      }

      if (result.code === 200) {
        await finalizeLiveLogin(api, result, remember, id);
        return { status: "authenticated" };
      }

      throw new ApiError(apiErrorMessage(result.code, result.message), { code: result.code });
    },
    [finalizeLiveLogin],
  );

  const submitSecurityAnswer = useCallback(
    async (choix: string): Promise<void> => {
      const pending = pendingRef.current;
      if (!pending) {
        throw new ApiError("La vérification a expiré. Relance la connexion.");
      }

      const answer = await pending.api.answerSecurityQuestion(choix);
      if (answer.code !== 200 || !answer.data.cn || !answer.data.cv) {
        throw new ApiError(apiErrorMessage(answer.code, answer.message), { code: answer.code });
      }

      const trusted = { cn: answer.data.cn, cv: answer.data.cv };
      // Même GTK et mêmes jetons X-Token / 2FA-Token que pour le QCM.
      const result = await pending.api.login(pending.identifiant, pending.motdepasse, trusted, {
        remember: pending.remember,
        reuseGtk: true,
      });

      if (result.code === 250) {
        throw new ApiError("ÉcoleDirecte redemande la vérification de sécurité. Réessaie dans un instant.");
      }
      if (result.code !== 200) {
        throw new ApiError(apiErrorMessage(result.code, result.message), { code: result.code });
      }

      await finalizeLiveLogin(pending.api, result, pending.remember, pending.identifiant);
      // Enregistré uniquement une fois la connexion complètement validée.
      if (pending.remember) await saveTrustedDevice(pending.identifiant, trusted);
    },
    [finalizeLiveLogin],
  );

  const cancelTwoFactor = useCallback(() => {
    pendingRef.current = null;
    setTwoFactor(null);
  }, []);

  const loginDemo = useCallback(async () => {
    const demoSession = makeDemoSession();
    const saved = await saveSession(demoSession);
    const demoClient = new DemoSchoolClient();
    apiRef.current = null;
    pendingRef.current = null;
    setTwoFactor(null);
    setNotice(null);
    sessionRef.current = saved;
    clientRef.current = demoClient;
    setSession(saved);
    setClient(demoClient);
    setStatus("authenticated");
  }, []);

  const logout = useCallback((message?: string) => {
    clearStoredAuth();
    apiRef.current = null;
    pendingRef.current = null;
    sessionRef.current = null;
    clientRef.current = null;
    setSession(null);
    setClient(null);
    setTwoFactor(null);
    setStatus("unauthenticated");
    setNotice(message ?? null);
  }, []);

  const expireSession = useCallback(() => {
    logout("Ta session a expiré. Reconnecte-toi pour continuer.");
  }, [logout]);

  const switchAccount = useCallback(
    (accountId: number) => {
      const current = sessionRef.current;
      if (!current) return;
      const account = current.accounts.find((item) => item.id === accountId);
      if (!account || current.activeAccountId === accountId) return;
      const next: StoredSession = { ...current, activeAccountId: accountId };
      sessionRef.current = next;
      setSession(next);
      if (next.mode === "live") {
        const accountClient = apiRef.current ? new LiveSchoolClient(apiRef.current, account) : null;
        clientRef.current = accountClient;
        setClient(accountClient);
      }
      void saveSession(next).catch(() => undefined);
    },
    [],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  const account = useMemo(() => (session ? activeAccountOf(session) : null), [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      account,
      client,
      notice,
      twoFactor,
      login,
      submitSecurityAnswer,
      cancelTwoFactor,
      loginDemo,
      logout,
      expireSession,
      switchAccount,
      clearNotice,
    }),
    [
      status,
      session,
      account,
      client,
      notice,
      twoFactor,
      login,
      submitSecurityAnswer,
      cancelTwoFactor,
      loginDemo,
      logout,
      expireSession,
      switchAccount,
      clearNotice,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider.");
  return context;
}
