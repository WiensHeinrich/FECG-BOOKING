"use client";

import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Tabelleneintrag aus einer oder mehreren Zeilen, der als ein Feld zur Detailseite führt:
 * Er färbt sich als Ganzes, egal über welcher Zeile die Maus steht. Klicks auf Knöpfe, Links und
 * auf Bereiche mit data-no-row-click (zum Beispiel Löschen) lösen nichts aus.
 */
export function ClickableEntry({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();

  function open(e: MouseEvent<HTMLTableSectionElement>) {
    const target = e.target as Element;
    // Klicks in Fenstern, die aus der Zeile geöffnet wurden (Löschen bestätigen)
    if (!e.currentTarget.contains(target)) return;
    if (target.closest("a, button, input, select, textarea, [data-no-row-click]")) return;
    // Text markieren soll die Zeile nicht öffnen
    if (window.getSelection()?.toString()) return;
    if (e.ctrlKey || e.metaKey) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  }

  return (
    <tbody
      // Sprungziel, wenn man aus der Reservierung zurückkommt
      id={`eintrag-${href.split("/").pop()}`}
      onClick={open}
      className={cn(
        "scroll-mt-24 cursor-pointer border-b transition-colors last:border-b-0 hover:bg-sage",
        className
      )}
    >
      {children}
    </tbody>
  );
}
