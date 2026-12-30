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
  Course,
  GradesData,
  HomeworkItem,
  MessageDetail,
  MessageFolder,
  MessageFolderType,
  MessageSummary,
  SchoolClient,
  SchoolLifeData,
} from "../types/school";
import { mergeHomeworkDay } from "../lib/api/normalize";
import { ApiError, friendlyMessage } from "../lib/errors";

const BASE_FOLDERS: MessageFolder[] = [
  { id: 0, name: "Boîte de réception", type: "received", icon: "inbox" },
  { id: -1, name: "Envoyés", type: "sent", icon: "send" },
  { id: -2, name: "Archivés", type: "archived", icon: "archive" },
  { id: -4, name: "Brouillons", type: "draft", icon: "draft" },
];

function messagesKey(type: MessageFolderType, folderId: number): string {
  return `${type}:${folderId}`;
}

function mergeFolders(base: MessageFolder[], incoming: MessageFolder[]): MessageFolder[] {
  const seen = new Set(base.map((folder) => `${folder.type}:${folder.id}`));
  const merged = [...base];
  for (const folder of incoming) {
    const key = `${folder.type}:${folder.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(folder);
  }
  return merged;
}

interface DataContextValue {
  grades: GradesData | undefined;
  gradesLoading: boolean;
  gradesError: string | undefined;
  loadGrades: (force?: boolean) => Promise<void>;

  homeworkSummaries: Record<string, HomeworkItem[]>;
  homeworkDetails: Record<string, HomeworkItem[]>;
  homeworkDays: Record<string, HomeworkItem[]>;
  homeworkDetailLoaded: Record<string, boolean>;
  homeworkDetailFailed: Record<string, boolean>;
  homeworkLoading: boolean;
  homeworkError: string | undefined;
  loadHomework: (force?: boolean) => Promise<void>;
  ensureHomeworkDetails: (dates: string[]) => Promise<void>;
  toggleHomework: (item: HomeworkItem) => Promise<void>;

  schoolLife: SchoolLifeData | undefined;
  schoolLifeLoading: boolean;
  schoolLifeError: string | undefined;
  loadSchoolLife: (force?: boolean) => Promise<void>;

  timetableCache: Record<string, Course[]>;
  timetableLoading: Record<string, boolean>;
  timetableErrors: Record<string, string | undefined>;
  loadTimetable: (start: string, end: string, force?: boolean) => Promise<void>;

  messagesLists: Record<string, MessageSummary[]>;
  messageFolders: MessageFolder[];
  messagesLoading: Record<string, boolean>;
  messagesErrors: Record<string, string | undefined>;
  loadMessages: (folderId: number, type: MessageFolderType, force?: boolean) => Promise<void>;
  messageDetails: Record<number, MessageDetail | undefined>;
  messageDetailLoading: Record<number, boolean>;
  messageDetailErrors: Record<number, string | undefined>;
  openMessage: (message: MessageSummary) => Promise<void>;
  markMessageUnread: (ids: number[]) => Promise<void>;
  unreadCount: number;

  refreshTick: number;
  refreshAll: () => void;
  isDemo: boolean;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  client,
  expireSession,
  children,
}: {
  client: SchoolClient;
  expireSession: () => void;
  children: ReactNode;
}) {
  const isDemo = client.mode === "demo";

  const [grades, setGrades] = useState<GradesData | undefined>();
  const [gradesLoading, setGradesLoading] = useState(true);
  const [gradesError, setGradesError] = useState<string | undefined>();

  const [homeworkSummaries, setHomeworkSummaries] = useState<Record<string, HomeworkItem[]>>({});
  const [homeworkDetails, setHomeworkDetails] = useState<Record<string, HomeworkItem[]>>({});
  const [homeworkDetailLoaded, setHomeworkDetailLoaded] = useState<Record<string, boolean>>({});
  const [homeworkDetailFailed, setHomeworkDetailFailed] = useState<Record<string, boolean>>({});
  const [homeworkLoading, setHomeworkLoading] = useState(true);
  const [homeworkError, setHomeworkError] = useState<string | undefined>();

  const [schoolLife, setSchoolLife] = useState<SchoolLifeData | undefined>();
  const [schoolLifeLoading, setSchoolLifeLoading] = useState(true);
  const [schoolLifeError, setSchoolLifeError] = useState<string | undefined>();

  const [timetableCache, setTimetableCache] = useState<Record<string, Course[]>>({});
  const [timetableLoading, setTimetableLoading] = useState<Record<string, boolean>>({});
  const [timetableErrors, setTimetableErrors] = useState<Record<string, string | undefined>>({});

  const [messagesLists, setMessagesLists] = useState<Record<string, MessageSummary[]>>({});
  const [messageFolders, setMessageFolders] = useState<MessageFolder[]>(BASE_FOLDERS);
  const [messagesLoading, setMessagesLoading] = useState<Record<string, boolean>>({});
  const [messagesErrors, setMessagesErrors] = useState<Record<string, string | undefined>>({});
  const [messageDetails, setMessageDetails] = useState<Record<number, MessageDetail | undefined>>({});
  const [messageDetailLoading, setMessageDetailLoading] = useState<Record<number, boolean>>({});
  const [messageDetailErrors, setMessageDetailErrors] = useState<Record<number, string | undefined>>({});

  const [refreshTick, setRefreshTick] = useState(0);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const gradesLoadedRef = useRef(false);
  const gradesRequestRef = useRef<Promise<void> | null>(null);
  const homeworkLoadedRef = useRef(false);
  const homeworkRequestRef = useRef<Promise<void> | null>(null);
  const homeworkDetailLoadedRef = useRef<Record<string, boolean>>({});
  const homeworkDetailRequestsRef = useRef<Map<string, Promise<void>>>(new Map());
  const schoolLifeLoadedRef = useRef(false);
  const schoolLifeRequestRef = useRef<Promise<void> | null>(null);
  const timetableDataRef = useRef<Record<string, Course[]>>({});
  const timetableRequestsRef = useRef<Map<string, Promise<void>>>(new Map());
  const messagesRequestsRef = useRef<Map<string, Promise<void>>>(new Map());
  const messagesLoadedKeysRef = useRef<Set<string>>(new Set());
  const messageDetailsRef = useRef<Record<number, MessageDetail | undefined>>({});
  const messageDetailRequestsRef = useRef<Map<number, Promise<void>>>(new Map());

  const handleError = useCallback(
    (error: unknown, setError: (message: string | undefined) => void) => {
      if (error instanceof ApiError && error.isSessionError) {
        expireSession();
        return;
      }
      setError(friendlyMessage(error));
    },
    [expireSession],
  );

  /* ------------------------------ Notes ------------------------------ */

  const loadGrades = useCallback(
    (force = false): Promise<void> => {
      if (gradesRequestRef.current) return gradesRequestRef.current;
      if (!force && gradesLoadedRef.current) return Promise.resolve();

      setGradesLoading(true);
      setGradesError(undefined);

      const request = (async () => {
        try {
          const data = await client.getGrades();
          if (!mountedRef.current) return;
          gradesLoadedRef.current = true;
          setGrades(data);
        } catch (error) {
          if (!mountedRef.current) return;
          handleError(error, setGradesError);
        } finally {
          gradesRequestRef.current = null;
          if (mountedRef.current) setGradesLoading(false);
        }
      })();

      gradesRequestRef.current = request;
      return request;
    },
    [client, handleError, expireSession],
  );

  /* ------------------------- Cahier de textes ------------------------ */

  const ensureHomeworkDetails = useCallback(
    async (dates: string[]): Promise<void> => {
      const unique = [...new Set(dates)].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date));
      const tasks: Promise<void>[] = [];

      for (const date of unique) {
        if (homeworkDetailLoadedRef.current[date]) continue;
        const existing = homeworkDetailRequestsRef.current.get(date);
        if (existing) {
          tasks.push(existing);
          continue;
        }

        const task = (async () => {
          try {
            const details = await client.getHomeworkDay(date);
            if (!mountedRef.current) return;
            homeworkDetailLoadedRef.current[date] = true;
            setHomeworkDetails((previous) => ({ ...previous, [date]: details }));
            setHomeworkDetailLoaded((previous) => ({ ...previous, [date]: true }));
            setHomeworkDetailFailed((previous) => ({ ...previous, [date]: false }));
          } catch (error) {
            if (error instanceof ApiError && error.isSessionError) {
              expireSession();
              return;
            }
            // Le résumé du devoir reste utilisable même si le détail échoue.
            if (mountedRef.current) {
              setHomeworkDetailFailed((previous) => ({ ...previous, [date]: true }));
            }
            console.warn(`Détail du cahier de textes indisponible pour le ${date}.`, error);
          } finally {
            homeworkDetailRequestsRef.current.delete(date);
          }
        })();

        homeworkDetailRequestsRef.current.set(date, task);
        tasks.push(task);
      }

      await Promise.all(tasks);
    },
    [client, expireSession],
  );

  const loadHomework = useCallback(
    (force = false): Promise<void> => {
      if (homeworkRequestRef.current) return homeworkRequestRef.current;
      if (!force && homeworkLoadedRef.current) return Promise.resolve();

      setHomeworkLoading(true);
      setHomeworkError(undefined);

      const request = (async () => {
        try {
          const overview = await client.getHomeworkOverview();
          if (!mountedRef.current) return;
          homeworkLoadedRef.current = true;
          setHomeworkSummaries(overview.dates);
          const dates = Object.keys(overview.dates).sort();
          if (dates.length > 0) void ensureHomeworkDetails(dates.slice(0, 6));
        } catch (error) {
          if (!mountedRef.current) return;
          handleError(error, setHomeworkError);
        } finally {
          homeworkRequestRef.current = null;
          if (mountedRef.current) setHomeworkLoading(false);
        }
      })();

      homeworkRequestRef.current = request;
      return request;
    },
    [client, ensureHomeworkDetails, handleError],
  );

  const toggleHomework = useCallback(
    async (item: HomeworkItem): Promise<void> => {
      const nextDone = !item.effectue;
      const { id, date } = item;

      const applyDone = (list: HomeworkItem[]) =>
        list.map((entry) => (entry.id === id ? { ...entry, effectue: nextDone } : entry));

      setHomeworkSummaries((previous) =>
        previous[date] ? { ...previous, [date]: applyDone(previous[date]) } : previous,
      );
      setHomeworkDetails((previous) =>
        previous[date] ? { ...previous, [date]: applyDone(previous[date]) } : previous,
      );

      try {
        if (nextDone) await client.setHomeworkDone([id], []);
        else await client.setHomeworkDone([], [id]);
      } catch (error) {
        // Annulation optimiste en cas d'échec.
        const revert = (list: HomeworkItem[]) =>
          list.map((entry) => (entry.id === id ? { ...entry, effectue: item.effectue } : entry));
        if (mountedRef.current) {
          setHomeworkSummaries((previous) =>
            previous[date] ? { ...previous, [date]: revert(previous[date]) } : previous,
          );
          setHomeworkDetails((previous) =>
            previous[date] ? { ...previous, [date]: revert(previous[date]) } : previous,
          );
        }
        if (error instanceof ApiError && error.isSessionError) {
          expireSession();
          return;
        }
        throw error;
      }
    },
    [client, expireSession],
  );

  const homeworkDays = useMemo(() => {
    const dates = new Set([...Object.keys(homeworkSummaries), ...Object.keys(homeworkDetails)]);
    const result: Record<string, HomeworkItem[]> = {};
    for (const date of [...dates].sort()) {
      result[date] = mergeHomeworkDay(homeworkSummaries[date] ?? [], homeworkDetails[date] ?? [], date);
    }
    return result;
  }, [homeworkSummaries, homeworkDetails]);

  /* --------------------------- Vie scolaire -------------------------- */

  const loadSchoolLife = useCallback(
    (force = false): Promise<void> => {
      if (schoolLifeRequestRef.current) return schoolLifeRequestRef.current;
      if (!force && schoolLifeLoadedRef.current) return Promise.resolve();

      setSchoolLifeLoading(true);
      setSchoolLifeError(undefined);

      const request = (async () => {
        try {
          const data = await client.getSchoolLife();
          if (!mountedRef.current) return;
          schoolLifeLoadedRef.current = true;
          setSchoolLife(data);
        } catch (error) {
          if (!mountedRef.current) return;
          handleError(error, setSchoolLifeError);
        } finally {
          schoolLifeRequestRef.current = null;
          if (mountedRef.current) setSchoolLifeLoading(false);
        }
      })();

      schoolLifeRequestRef.current = request;
      return request;
    },
    [client, handleError],
  );

  /* -------------------------- Emploi du temps ------------------------ */

  const loadTimetable = useCallback(
    (start: string, end: string, force = false): Promise<void> => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return Promise.resolve();
      const key = `${start}_${end}`;
      const existing = timetableRequestsRef.current.get(key);
      if (existing) return existing;
      if (!force && timetableDataRef.current[key]) return Promise.resolve();

      setTimetableLoading((previous) => ({ ...previous, [key]: true }));
      setTimetableErrors((previous) => ({ ...previous, [key]: undefined }));

      const request = (async () => {
        try {
          const courses = await client.getTimetable(start, end);
          if (!mountedRef.current) return;
          timetableDataRef.current[key] = courses;
          setTimetableCache((previous) => ({ ...previous, [key]: courses }));
        } catch (error) {
          if (!mountedRef.current) return;
          if (error instanceof ApiError && error.isSessionError) {
            expireSession();
            return;
          }
          setTimetableErrors((previous) => ({ ...previous, [key]: friendlyMessage(error) }));
        } finally {
          timetableRequestsRef.current.delete(key);
          if (mountedRef.current) setTimetableLoading((previous) => ({ ...previous, [key]: false }));
        }
      })();

      timetableRequestsRef.current.set(key, request);
      return request;
    },
    [client, expireSession],
  );

  /* ----------------------------- Messagerie -------------------------- */

  const loadMessages = useCallback(
    (folderId: number, type: MessageFolderType, force = false): Promise<void> => {
      const key = messagesKey(type, folderId);
      const existing = messagesRequestsRef.current.get(key);
      if (existing) return existing;
      if (!force && messagesLoadedKeysRef.current.has(key)) return Promise.resolve();

      setMessagesLoading((previous) => ({ ...previous, [key]: true }));
      setMessagesErrors((previous) => ({ ...previous, [key]: undefined }));

      const request = (async () => {
        try {
          const result = await client.getMessages(folderId, type);
          if (!mountedRef.current) return;
          messagesLoadedKeysRef.current.add(key);
          setMessagesLists((previous) => ({ ...previous, [key]: result.messages }));
          if (result.folders.length > 0) {
            setMessageFolders((previous) => mergeFolders(previous, result.folders));
          }
        } catch (error) {
          if (!mountedRef.current) return;
          if (error instanceof ApiError && error.isSessionError) {
            expireSession();
            return;
          }
          setMessagesErrors((previous) => ({ ...previous, [key]: friendlyMessage(error) }));
        } finally {
          messagesRequestsRef.current.delete(key);
          if (mountedRef.current) setMessagesLoading((previous) => ({ ...previous, [key]: false }));
        }
      })();

      messagesRequestsRef.current.set(key, request);
      return request;
    },
    [client, expireSession],
  );

  const setReadStateInLists = useCallback((ids: number[], read: boolean) => {
    const idSet = new Set(ids);
    setMessagesLists((previous) => {
      const next: Record<string, MessageSummary[]> = {};
      for (const key of Object.keys(previous)) {
        next[key] = previous[key].map((message) =>
          idSet.has(message.id) ? { ...message, read } : message,
        );
      }
      return next;
    });
  }, []);

  const openMessage = useCallback(
    async (message: MessageSummary): Promise<void> => {
      const existing = messageDetailRequestsRef.current.get(message.id);
      if (existing) return existing;
      if (messageDetailsRef.current[message.id] && message.read) return;

      const mode: "destinataire" | "expediteur" =
        message.folderType === "sent" || message.folderType === "draft" ? "expediteur" : "destinataire";

      setMessageDetailLoading((previous) => ({ ...previous, [message.id]: true }));
      setMessageDetailErrors((previous) => ({ ...previous, [message.id]: undefined }));

      const request = (async () => {
        try {
          const detail = await client.getMessage(message.id, mode);
          if (!mountedRef.current) return;
          const merged: MessageDetail = {
            ...detail,
            subject: detail.subject || message.subject,
            from: detail.from ?? message.from,
            files: detail.files.length > 0 ? detail.files : message.files,
          };
          messageDetailsRef.current = { ...messageDetailsRef.current, [message.id]: merged };
          setMessageDetails((previous) => ({ ...previous, [message.id]: merged }));
          setReadStateInLists([message.id], true);
        } catch (error) {
          if (!mountedRef.current) return;
          if (error instanceof ApiError && error.isSessionError) {
            expireSession();
            return;
          }
          setMessageDetailErrors((previous) => ({ ...previous, [message.id]: friendlyMessage(error) }));
        } finally {
          messageDetailRequestsRef.current.delete(message.id);
          if (mountedRef.current) {
            setMessageDetailLoading((previous) => ({ ...previous, [message.id]: false }));
          }
        }
      })();

      messageDetailRequestsRef.current.set(message.id, request);
      return request;
    },
    [client, expireSession, setReadStateInLists],
  );

  const markMessageUnread = useCallback(
    async (ids: number[]): Promise<void> => {
      if (ids.length === 0) return;
      try {
        await client.markMessagesUnread(ids);
        if (!mountedRef.current) return;
        setReadStateInLists(ids, false);
        const idSet = new Set(ids);
        messageDetailsRef.current = Object.fromEntries(
          Object.entries(messageDetailsRef.current).filter(([key]) => !idSet.has(Number(key))),
        );
        setMessageDetails((previous) => {
          const next = { ...previous };
          for (const id of ids) delete next[id];
          return next;
        });
      } catch (error) {
        if (error instanceof ApiError && error.isSessionError) {
          expireSession();
          return;
        }
        throw error;
      }
    },
    [client, expireSession, setReadStateInLists],
  );

  const unreadCount = useMemo(() => {
    const inbox = messagesLists[messagesKey("received", 0)] ?? [];
    return inbox.filter((message) => !message.read).length;
  }, [messagesLists]);

  /* ------------------------------- Divers ---------------------------- */

  const refreshAll = useCallback(() => {
    // Les détails des devoirs seront rechargés à la demande par les pages concernées.
    homeworkDetailLoadedRef.current = {};
    homeworkDetailRequestsRef.current.clear();
    setHomeworkDetails({});
    setHomeworkDetailLoaded({});
    setHomeworkDetailFailed({});
    setRefreshTick((tick) => tick + 1);
    void loadGrades(true);
    void loadHomework(true);
    void loadSchoolLife(true);
    void loadMessages(0, "received", true);
  }, [loadGrades, loadHomework, loadSchoolLife, loadMessages]);

  useEffect(() => {
    void loadGrades();
    void loadHomework();
    void loadSchoolLife();
    void loadMessages(0, "received");
    // Chargement initial unique ; les rechargements explicites passent par refreshAll().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      grades,
      gradesLoading,
      gradesError,
      loadGrades,

      homeworkSummaries,
      homeworkDetails,
      homeworkDays,
      homeworkDetailLoaded,
      homeworkDetailFailed,
      homeworkLoading,
      homeworkError,
      loadHomework,
      ensureHomeworkDetails,
      toggleHomework,

      schoolLife,
      schoolLifeLoading,
      schoolLifeError,
      loadSchoolLife,

      timetableCache,
      timetableLoading,
      timetableErrors,
      loadTimetable,

      messagesLists,
      messageFolders,
      messagesLoading,
      messagesErrors,
      loadMessages,
      messageDetails,
      messageDetailLoading,
      messageDetailErrors,
      openMessage,
      markMessageUnread,
      unreadCount,

      refreshTick,
      refreshAll,
      isDemo,
    }),
    [
      grades,
      gradesLoading,
      gradesError,
      loadGrades,
      homeworkSummaries,
      homeworkDetails,
      homeworkDays,
      homeworkDetailLoaded,
      homeworkDetailFailed,
      homeworkLoading,
      homeworkError,
      loadHomework,
      ensureHomeworkDetails,
      toggleHomework,
      schoolLife,
      schoolLifeLoading,
      schoolLifeError,
      loadSchoolLife,
      timetableCache,
      timetableLoading,
      timetableErrors,
      loadTimetable,
      messagesLists,
      messageFolders,
      messagesLoading,
      messagesErrors,
      loadMessages,
      messageDetails,
      messageDetailLoading,
      messageDetailErrors,
      openMessage,
      markMessageUnread,
      unreadCount,
      refreshTick,
      refreshAll,
      isDemo,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useSchoolData(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) throw new Error("useSchoolData doit être utilisé dans DataProvider.");
  return context;
}
