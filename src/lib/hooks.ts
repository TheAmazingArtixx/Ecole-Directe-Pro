import { useEffect, useState } from "react";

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
