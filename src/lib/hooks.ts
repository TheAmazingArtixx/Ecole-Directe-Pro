import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import type { DownloadableFile } from "../types/school";
import { friendlyMessage } from "./errors";

/** Observe une media query CSS (ex. "(min-width: 1280px)"). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();

    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }
    // Navigateurs plus anciens (Safari < 14).
    media.addListener(update);
    return () => media.removeListener(update);
  }, [query]);

  return matches;
}

/** Télécharge une pièce jointe ÉcoleDirecte et affiche un toast de résultat. */
export function useDocumentDownload() {
  const { client } = useAuth();
  const { toast } = useToast();
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const downloadDocument = useCallback(
    async (doc: DownloadableFile): Promise<void> => {
      if (!client || downloadingId !== null) return;
      setDownloadingId(doc.id);
      try {
        const blob = await client.downloadFile(doc);
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = doc.libelle;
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
    },
    [client, downloadingId, toast],
  );

  return { downloadingId, downloadDocument };
}
