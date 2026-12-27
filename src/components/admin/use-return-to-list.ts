"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const STORAGE_KEY = "verwaltung-letzte-liste";
const FALLBACK = "/admin/reservierungen";
/** Seiten, von denen aus eine Reservierung geöffnet wird */
const LISTS = ["/admin", "/admin/reservierungen", "/admin/warteliste", "/admin/haeuser"];

/** Merkt sich im Hintergrund, auf welcher Liste man zuletzt war (läuft in der Seitenleiste) */
export function useRememberList() {
  const pathname = usePathname();
  useEffect(() => {
    if (!LISTS.includes(pathname)) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, pathname);
    } catch {
      // Speicher gesperrt: dann geht es immer zu den Reservierungen zurück
    }
  }, [pathname]);
}

/**
 * Nach einer erledigten Aktion zurück zur Liste, von der man kam, direkt zum Eintrag.
 * Die Liste wird neu geladen und zeigt den neuen Stand, anders als der Zurück-Knopf des Browsers.
 */
export function useReturnToList(reservationId: string) {
  const router = useRouter();
  return () => {
    let list: string | null = null;
    try {
      list = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      // siehe oben
    }
    router.push(`${list && LISTS.includes(list) ? list : FALLBACK}#eintrag-${reservationId}`);
  };
}
