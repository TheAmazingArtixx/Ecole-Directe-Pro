import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Archive,
  ChevronDown,
  Download,
  FileText,
  Folder,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSchoolData } from "../context/DataContext";
import { useToast } from "../components/ui/Toast";
import { useMediaQuery } from "../lib/hooks";
import type {
  MessageDetail,
  MessageFile,
  MessageFolder,
  MessageParty,
  MessageSummary,
} from "../types/school";
import { formatMessageDate, formatMessageDateLong } from "../lib/date";
import { cn, formatFileSize, partyFullName } from "../lib/utils";
import { friendlyMessage } from "../lib/errors";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { InlineError } from "../components/ui/InlineError";
import { Modal } from "../components/ui/Modal";
import { Skeleton, SkeletonLines } from "../components/ui/Skeleton";

const INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-10 text-sm font-semibold text-slate-700 shadow-card transition-colors focus:border-brand-400";

function toneForName(name: string): "brand" | "violet" | "emerald" | "amber" | "rose" {
  const tones = ["brand", "violet", "emerald", "amber", "rose"] as const;
  const hash = name.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
  return tones[hash % tones.length];
}

function FolderGlyph({
  folder,
  className,
}: {
  folder: Pick<MessageFolder, "icon" | "type">;
  className?: string;
}) {
  const icon = folder.icon ?? (folder.type === "sent" ? "send" : folder.type === "archived" ? "archive" : folder.type === "draft" ? "draft" : folder.type === "received" ? "inbox" : "folder");
  if (icon === "send") return <Send className={className} aria-hidden="true" />;
  if (icon === "archive") return <Archive className={className} aria-hidden="true" />;
  if (icon === "draft") return <FileText className={className} aria-hidden="true" />;
  if (icon === "inbox") return <Inbox className={className} aria-hidden="true" />;
  return <Folder className={className} aria-hidden="true" />;
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-slate-100/80" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-start gap-3 px-4 py-3.5">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2 pt-0.5">
            <Skeleton className="h-3 w-1/2 rounded-full" />
            <Skeleton className="h-3 w-4/5 rounded-full" />
            <Skeleton className="h-2.5 w-1/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessagesPage() {
  const { client } = useAuth();
  const {
    messageFolders,
    messagesLists,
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
  } = useSchoolData();
  const { toast } = useToast();
  const isDesktop = useMediaQuery("(min-width: 1280px)");

  const [searchParams, setSearchParams] = useSearchParams();
  const messageParam = searchParams.get("message");
  const folderParam = searchParams.get("folder");

  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const parsed = Number(messageParam);
    return messageParam && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() => Boolean(messageParam));
  const [markingUnread, setMarkingUnread] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const activeFolder = useMemo<MessageFolder>(() => {
    if (folderParam) {
      const [type, idRaw] = folderParam.split(":");
      const id = Number(idRaw);
      const found = messageFolders.find((folder) => folder.type === type && folder.id === id);
      if (found) return found;
    }
    return messageFolders[0];
  }, [folderParam, messageFolders]);

  const listKey = `${activeFolder.type}:${activeFolder.id}`;
  const messages = messagesLists[listKey] ?? [];
  const listLoading = messagesLoading[listKey] ?? !messagesLists[listKey];
  const listError = messagesErrors[listKey];
  const isOutgoing = activeFolder.type === "sent" || activeFolder.type === "draft";

  useEffect(() => {
    void loadMessages(activeFolder.id, activeFolder.type, refreshTick > 0);
  }, [activeFolder.id, activeFolder.type, refreshTick, loadMessages]);

  useEffect(() => {
    if (!messageParam) return;
    const parsed = Number(messageParam);
    if (Number.isFinite(parsed) && parsed > 0) {
      setSelectedId(parsed);
      if (!isDesktop) setDrawerOpen(true);
    }
  }, [messageParam, isDesktop]);

  const selectedSummary = selectedId !== null ? messages.find((message) => message.id === selectedId) ?? null : null;

  // Un message ciblé par URL (ou sélectionné) est chargé et marqué comme lu.
  useEffect(() => {
    if (selectedId === null) return;
    const summary = messages.find((message) => message.id === selectedId);
    if (summary) void openMessage(summary);
  }, [selectedId, messages, openMessage]);

  const now = new Date();
  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    [messages],
  );
  const filteredMessages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedMessages;
    return sortedMessages.filter((message) => {
      const names = [
        partyFullName(message.from),
        ...(message.to ?? []).map((party) => partyFullName(party)),
      ]
        .join(" ")
        .toLowerCase();
      return message.subject.toLowerCase().includes(q) || names.includes(q);
    });
  }, [sortedMessages, query]);

  const unreadInFolder = messages.filter((message) => !message.read).length;

  const setParams = (updater: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    updater(next);
    setSearchParams(next, { replace: true });
  };

  const selectFolder = (folder: MessageFolder) => {
    setParams((next) => {
      next.set("folder", `${folder.type}:${folder.id}`);
      next.delete("message");
    });
    setQuery("");
    setSelectedId(null);
    setDrawerOpen(false);
  };

  const openReader = (message: MessageSummary) => {
    setSelectedId(message.id);
    setDrawerOpen(true);
    setParams((next) => {
      next.set("message", String(message.id));
    });
    void openMessage(message);
  };

  const closeReader = () => {
    setDrawerOpen(false);
    setSelectedId(null);
    setParams((next) => {
      next.delete("message");
    });
  };

  const handleMarkAsUnread = async () => {
    if (selectedId === null || markingUnread) return;
    setMarkingUnread(true);
    try {
      await markMessageUnread([selectedId]);
      toast("Message marqué comme non lu.", "success");
      closeReader();
    } catch (error) {
      toast(friendlyMessage(error), "error");
    } finally {
      setMarkingUnread(false);
    }
  };

  const handleDownload = async (file: MessageFile) => {
    if (!client || downloadingId !== null) return;
    setDownloadingId(file.id);
    try {
      const blob = await client.downloadFile({ id: file.id, libelle: file.libelle, type: file.type });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.libelle;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("Téléchargement lancé.", "info");
    } catch (error) {
      toast(friendlyMessage(error), "error");
    } finally {
      setDownloadingId(null);
    }
  };

  /* ------------------------------ Lecteur ------------------------------- */

  const selectedDetail: MessageDetail | undefined = selectedId !== null ? messageDetails[selectedId] : undefined;
  const detailLoading = selectedId !== null ? Boolean(messageDetailLoading[selectedId]) : false;
  const detailError = selectedId !== null ? messageDetailErrors[selectedId] : undefined;

  const renderReader = (): ReactNode => {
    if (selectedId === null) return null;

    const closeButton = (
      <button
        type="button"
        onClick={closeReader}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
        aria-label="Fermer le message"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    );

    if (!selectedDetail) {
      const waiting = detailLoading || Boolean(selectedSummary && !detailError);
      return (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-6">
            <p className="text-[13px] font-bold text-slate-700">Message</p>
            {closeButton}
          </div>
          <div className="thin-scrollbar flex min-h-0 flex-1 flex-col justify-center overflow-y-auto p-5 sm:p-6">
            {detailError && !waiting ? (
              <div>
                <InlineError
                  message={detailError}
                  onRetry={
                    selectedSummary ? () => void openMessage({ ...selectedSummary, read: false }) : undefined
                  }
                />
                {selectedSummary ? (
                  <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <p className="text-[14px] font-bold text-slate-800">{selectedSummary.subject || "(Sans objet)"}</p>
                    <p className="mt-1 text-[12px] text-slate-400">
                      {partyFullName(selectedSummary.from)} · {formatMessageDateLong(selectedSummary.date)}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : waiting ? (
              <div aria-hidden="true">
                <Skeleton className="h-6 w-2/3 rounded-full" />
                <Skeleton className="mt-3 h-3.5 w-40 rounded-full" />
                <div className="mt-6 flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-44 rounded-full" />
                    <Skeleton className="h-3 w-56 rounded-full" />
                  </div>
                </div>
                <SkeletonLines className="mt-6" lines={5} />
              </div>
            ) : (
              <EmptyState
                compact
                icon={Mail}
                title="Message introuvable"
                description="Ce message n'existe pas ou a été déplacé dans un autre dossier."
                action={
                  <Button variant="secondary" onClick={closeReader}>
                    Fermer
                  </Button>
                }
              />
            )}
          </div>
        </div>
      );
    }

    const from: MessageParty | undefined = selectedDetail.from ?? selectedSummary?.from;
    const to: MessageParty[] = selectedDetail.to ?? selectedSummary?.to ?? [];
    const dateValue = selectedDetail.date ?? selectedSummary?.date;

    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-[19px] font-bold leading-snug text-slate-900 sm:text-[21px]">
              {selectedDetail.subject || selectedSummary?.subject || "(Sans objet)"}
            </h2>
            {dateValue ? (
              <p className="mt-1 text-[12px] font-medium text-slate-400">{formatMessageDateLong(dateValue)}</p>
            ) : null}
          </div>
          {closeButton}
        </div>

        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-7 pt-4 sm:px-6">
          <div className="flex items-start gap-3">
            <Avatar
              firstName={from?.prenom}
              lastName={from?.nom}
              size="md"
              tone={toneForName(partyFullName(from))}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-slate-900">{partyFullName(from)}</p>
              <p className="mt-0.5 truncate text-[12px] text-slate-400">
                À : {to.length > 0 ? to.map((party) => partyFullName(party)).join(", ") : "moi"}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={markingUnread}
              onClick={() => void handleMarkAsUnread()}
              leftIcon={<MailOpen className="h-3.5 w-3.5" aria-hidden="true" />}
              className="no-print hidden shrink-0 sm:inline-flex"
            >
              Marquer comme non lu
            </Button>
          </div>

          <div className="mt-3 sm:hidden">
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              loading={markingUnread}
              onClick={() => void handleMarkAsUnread()}
              leftIcon={<MailOpen className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Marquer comme non lu
            </Button>
          </div>

          <div
            className="prose-ed mt-5"
            dangerouslySetInnerHTML={{ __html: selectedDetail.content || "<p>Ce message est vide.</p>" }}
          />

          {selectedDetail.files.length > 0 ? (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                Pièce{selectedDetail.files.length > 1 ? "s" : ""} jointe{selectedDetail.files.length > 1 ? "s" : ""} (
                {selectedDetail.files.length})
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {selectedDetail.files.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => void handleDownload(file)}
                    disabled={downloadingId !== null}
                    title={`Télécharger ${file.libelle}`}
                    className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-slate-700 transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block max-w-[220px] truncate">{file.libelle}</span>
                      {file.taille ? (
                        <span className="mt-0.5 block text-[10.5px] font-medium text-slate-400">
                          {formatFileSize(file.taille)}
                        </span>
                      ) : null}
                    </span>
                    {downloadingId === file.id ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  /* -------------------------------- Rendu -------------------------------- */

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600">Communication</p>
          <h1 className="mt-1 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-slate-900 sm:text-[36px]">
            Messagerie
          </h1>
          <p className="mt-1.5 text-[14.5px] text-slate-500">
            Tes échanges avec l'établissement, au même endroit.
          </p>
        </div>
        {unreadCount > 0 ? (
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3.5 py-2 text-[12.5px] font-semibold text-brand-700">
            <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />
            {unreadCount} message{unreadCount > 1 ? "s" : ""} non lu{unreadCount > 1 ? "s" : ""}
          </span>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:h-[calc(100dvh-180px)] xl:min-h-[580px] xl:max-h-[900px] xl:grid-cols-[236px_340px_minmax(0,1fr)] xl:items-stretch">
        {/* Dossiers (desktop) */}
        <Card className="hidden min-h-0 flex-col overflow-hidden p-3 xl:flex">
          <p className="px-3 pb-2 pt-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Dossiers
          </p>
          <nav className="thin-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto" aria-label="Dossiers de messagerie">
            {messageFolders.map((folder) => {
              const active = folder.type === activeFolder.type && folder.id === activeFolder.id;
              return (
                <button
                  key={`${folder.type}:${folder.id}`}
                  type="button"
                  onClick={() => selectFolder(folder)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-2xl px-2.5 py-2.5 text-left text-[13px] font-semibold transition-colors",
                    active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                  )}
                >
                  <FolderGlyph
                    folder={folder}
                    className={cn("h-[17px] w-[17px] shrink-0", active ? "text-brand-600" : "text-slate-400")}
                  />
                  <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  {folder.type === "received" && folder.id === 0 && unreadCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 rounded-2xl bg-slate-50/80 px-3.5 py-3 text-[11.5px] leading-relaxed text-slate-400">
            Ouvre un message pour le marquer comme lu. Tu peux ensuite le remettre « non lu ».
          </div>
        </Card>

        {/* Liste des messages */}
        <div className="flex min-w-0 flex-col gap-3 xl:contents">
          {/* Sélecteur de dossier (mobile / tablette) */}
          <div className="relative xl:hidden">
            <label htmlFor="folder-select" className="sr-only">
              Choisir un dossier
            </label>
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-600">
              <FolderGlyph folder={activeFolder} className="h-[18px] w-[18px]" />
            </span>
            <select
              id="folder-select"
              value={listKey}
              onChange={(event) => {
                const folder = messageFolders.find((item) => `${item.type}:${item.id}` === event.target.value);
                if (folder) selectFolder(folder);
              }}
              className={cn(INPUT_CLASS, "appearance-none pr-10")}
            >
              {messageFolders.map((folder) => (
                <option key={`${folder.type}:${folder.id}`} value={`${folder.type}:${folder.id}`}>
                  {folder.name}
                  {folder.type === "received" && folder.id === 0 && unreadCount > 0 ? ` (${unreadCount})` : ""}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>

          <Card className="flex h-[min(64dvh,620px)] min-h-[380px] min-w-0 flex-col overflow-hidden xl:h-full xl:max-h-none">
            <div className="border-b border-slate-100 px-4 pb-3.5 pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <FolderGlyph folder={activeFolder} className="h-[17px] w-[17px]" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-bold leading-tight text-slate-900">
                      {activeFolder.name}
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-slate-400">
                      {messages.length} message{messages.length > 1 ? "s" : ""}
                      {unreadInFolder > 0
                        ? ` · ${unreadInFolder} non lu${unreadInFolder > 1 ? "s" : ""}`
                        : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void loadMessages(activeFolder.id, activeFolder.type, true)}
                  disabled={listLoading}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                  aria-label="Actualiser ce dossier"
                  title="Actualiser ce dossier"
                >
                  <RefreshCw className={cn("h-4 w-4", listLoading && "animate-spin")} aria-hidden="true" />
                </button>
              </div>

              <div className="relative mt-3">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Rechercher un message…"
                  aria-label="Rechercher dans ce dossier"
                  className="h-10 w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-[13px] text-slate-700 placeholder:text-slate-400 transition-colors focus:border-brand-300 focus:bg-white"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
              {listLoading && messages.length === 0 ? (
                <ListSkeleton />
              ) : listError && messages.length === 0 ? (
                <div className="p-4">
                  <InlineError
                    message={listError}
                    onRetry={() => void loadMessages(activeFolder.id, activeFolder.type, true)}
                  />
                </div>
              ) : (
                <>
                  {listError ? (
                    <div className="p-3">
                      <InlineError
                        message={listError}
                        onRetry={() => void loadMessages(activeFolder.id, activeFolder.type, true)}
                      />
                    </div>
                  ) : null}
                  {filteredMessages.length === 0 ? (
                    <EmptyState
                      compact
                      icon={query ? Search : MailOpen}
                      tone={query ? "blue" : "violet"}
                      title={query ? "Aucun résultat" : "Aucun message"}
                      description={
                        query
                          ? "Aucun message ne correspond à ta recherche dans ce dossier."
                          : activeFolder.type === "sent"
                            ? "Les messages que tu envoies apparaîtront ici."
                            : "Ce dossier est vide pour le moment."
                      }
                      action={
                        query ? (
                          <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
                            Effacer la recherche
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100/80">
                      {filteredMessages.map((message) => {
                        const counterpart = isOutgoing
                          ? message.to?.[0] ?? message.from
                          : message.from;
                        const counterpartName = partyFullName(counterpart);
                        const selected = selectedId === message.id;
                        return (
                          <li key={message.id}>
                            <button
                              type="button"
                              onClick={() => openReader(message)}
                              aria-current={selected ? "true" : undefined}
                              className={cn(
                                "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors",
                                selected
                                  ? "bg-brand-50/80"
                                  : message.read
                                    ? "hover:bg-slate-50/70"
                                    : "bg-brand-50/25 hover:bg-brand-50/50",
                              )}
                            >
                              <Avatar
                                firstName={counterpart?.prenom}
                                lastName={counterpart?.nom}
                                size="sm"
                                tone={toneForName(counterpartName)}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span
                                    className={cn(
                                      "flex min-w-0 items-center gap-2 truncate text-[13px]",
                                      message.read ? "font-semibold text-slate-600" : "font-bold text-slate-900",
                                    )}
                                  >
                                    <span className="truncate">
                                      {isOutgoing ? `À ${counterpartName}` : counterpartName}
                                    </span>
                                    {!message.read ? (
                                      <span
                                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                                        aria-label="Non lu"
                                      />
                                    ) : null}
                                  </span>
                                  <span className="shrink-0 text-[10.5px] font-medium text-slate-400">
                                    {formatMessageDate(message.date, now)}
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    "mt-1 block truncate text-[12.5px]",
                                    message.read ? "text-slate-500" : "font-semibold text-slate-800",
                                  )}
                                >
                                  {message.subject || "(Sans objet)"}
                                </span>
                                {message.files.length > 0 ? (
                                  <span className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                                    <Paperclip className="h-3 w-3" aria-hidden="true" />
                                    {message.files.length} pièce{message.files.length > 1 ? "s" : ""} jointe
                                    {message.files.length > 1 ? "s" : ""}
                                  </span>
                                ) : null}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>

        {/* Lecteur (desktop) */}
        <Card className="hidden min-h-0 min-w-0 flex-col overflow-hidden xl:flex">
          {selectedId === null ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                compact
                icon={MailOpen}
                tone="violet"
                title="Sélectionne un message"
                description="Choisis un message dans la liste pour le lire ici. Il sera automatiquement marqué comme lu."
              />
            </div>
          ) : (
            renderReader()
          )}
        </Card>
      </div>

      {/* Lecteur (mobile / tablette) */}
      <Modal
        open={!isDesktop && drawerOpen}
        onClose={closeReader}
        hideClose
        labelledBy="message-drawer-title"
        panelClassName="sm:max-w-2xl"
        closeLabel="Fermer le message"
      >
        <div className="flex h-[84dvh] max-h-full flex-col" aria-label="Lecture du message">
          <span id="message-drawer-title" className="sr-only">
            Lecture du message
          </span>
          {renderReader()}
        </div>
      </Modal>
    </div>
  );
}
