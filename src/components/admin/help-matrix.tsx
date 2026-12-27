"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ASSIGNABLE_AREAS, HELP_AREA_SHORT } from "@/lib/config/help-areas";
import type { HelpPerson } from "@/lib/queries/help";
import { cn } from "@/lib/utils";

const cellKey = (guestId: string, area: string) => `${guestId}|${area}`;

/**
 * Einteilungstabelle: jede Person einmal, je Bereich eine Spalte.
 * Haken = möchte dort helfen, gefülltes Feld = vom Freizeitteam eingeteilt.
 */
export function HelpMatrix({
  people,
  editable,
  save,
}: {
  people: HelpPerson[];
  editable: boolean;
  save: (guestId: string, area: string, assigned: boolean) => Promise<{ error?: string }>;
}) {
  const [assigned, setAssigned] = useState(
    () => new Set(people.flatMap((p) => p.assigned.map((a) => cellKey(p.guestId, a))))
  );
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [, startTransition] = useTransition();

  const isAssigned = (p: HelpPerson) => ASSIGNABLE_AREAS.some((a) => assigned.has(cellKey(p.guestId, a.key)));
  const assignedCount = people.filter(isAssigned).length;

  const totals = useMemo(
    () =>
      new Map(
        ASSIGNABLE_AREAS.map((a) => [
          a.key as string,
          {
            wishes: people.filter((p) => p.wishes.includes(a.key)).length,
            assigned: people.filter((p) => assigned.has(cellKey(p.guestId, a.key))).length,
          },
        ])
      ),
    [people, assigned]
  );

  const term = search.trim().toLowerCase();
  const visible = people.filter(
    (p) =>
      (!term || `${p.firstName} ${p.lastName} ${p.house}`.toLowerCase().includes(term)) &&
      (!area || p.any || p.wishes.includes(area) || assigned.has(cellKey(p.guestId, area))) &&
      (!onlyOpen || !isAssigned(p))
  );

  function mark(key: string, on: boolean) {
    setAssigned((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggle(p: HelpPerson, areaKey: string) {
    const key = cellKey(p.guestId, areaKey);
    if (saving.has(key)) return;
    const on = !assigned.has(key);
    setError(null);
    mark(key, on);
    setSaving((prev) => new Set(prev).add(key));

    startTransition(async () => {
      let message: string | undefined;
      try {
        message = (await save(p.guestId, areaKey, on)).error;
      } catch {
        message = "Die Einteilung konnte nicht gespeichert werden. Bitte die Seite neu laden.";
      }
      if (message) {
        mark(key, !on);
        setError(`${p.firstName} ${p.lastName}: ${message}`);
      }
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name oder Haus suchen"
          aria-label="Name oder Haus suchen"
          className="w-full sm:w-56"
        />
        <select
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Bereich auswählen"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Alle Bereiche</option>
          {ASSIGNABLE_AREAS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyOpen}
            onChange={(e) => setOnlyOpen(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          Nur noch nicht Eingeteilte
        </label>
        <p className="text-sm text-muted-foreground sm:ml-auto" data-assigned-count>
          {assignedCount} von {people.length} Personen eingeteilt
        </p>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded border bg-accent text-foreground">
            <Check className="h-3.5 w-3.5" />
          </span>
          möchte hier helfen
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded border">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
          </span>
          egal, frei einteilbar
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded border border-primary bg-primary text-primary-foreground">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          eingeteilt
        </span>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="max-h-[75vh] overflow-auto rounded-md border bg-card">
        <table className="w-full border-separate border-spacing-0 text-sm" data-help-matrix>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 top-0 z-20 min-w-36 border-b border-r bg-card px-3 py-2 text-left font-medium sm:min-w-48"
              >
                Person
              </th>
              {ASSIGNABLE_AREAS.map((a) => {
                const t = totals.get(a.key);
                return (
                  <th
                    key={a.key}
                    scope="col"
                    title={`${a.label}: ${t?.wishes} möchten helfen, ${t?.assigned} eingeteilt`}
                    className={cn(
                      "sticky top-0 z-10 min-w-[3.8rem] border-b bg-card px-0.5 py-2 text-center align-bottom text-xs font-medium leading-tight",
                      area === a.key && "bg-accent"
                    )}
                  >
                    {HELP_AREA_SHORT[a.key]}
                    <span className="mt-1 block font-normal text-muted-foreground">
                      {t?.assigned} / {t?.wishes}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const name = `${p.firstName} ${p.lastName}`;
              return (
                <tr key={p.guestId}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-b border-r bg-card px-3 py-1.5 text-left font-normal"
                  >
                    <Link
                      href={`/admin/reservierungen/${p.reservationId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {p.age === null ? "Alter unbekannt" : `${p.age} Jahre`} · {p.house}
                    </span>
                    {!p.any && p.wishes.length === 0 && (
                      <span className="block text-xs text-muted-foreground">keine Angabe</span>
                    )}
                  </th>
                  {ASSIGNABLE_AREAS.map((a) => {
                    const key = cellKey(p.guestId, a.key);
                    const on = assigned.has(key);
                    const wish = p.wishes.includes(a.key);
                    const wishText = wish ? "möchte helfen" : p.any ? "egal" : "nicht gewählt";
                    return (
                      <td key={a.key} className="border-b p-1 text-center">
                        <button
                          type="button"
                          disabled={!editable}
                          aria-pressed={on}
                          aria-busy={saving.has(key)}
                          aria-label={`${name}, ${a.label}: ${wishText}${on ? ", eingeteilt" : ""}`}
                          title={`${a.label}: ${wishText}${on ? ", eingeteilt" : ""}`}
                          onClick={() => toggle(p, a.key)}
                          className={cn(
                            "inline-flex h-9 w-full min-w-9 items-center justify-center rounded border transition-colors",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : wish
                                ? "bg-accent text-foreground"
                                : "border-transparent",
                            editable && "cursor-pointer hover:border-primary",
                            saving.has(key) && "opacity-60"
                          )}
                        >
                          {on || wish ? (
                            <Check className="h-4 w-4" strokeWidth={on ? 3 : 2} />
                          ) : p.any ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Keine Person gefunden.</p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Zahlen unter den Bereichen: eingeteilt / möchten helfen (ohne „egal“).
      </p>
    </div>
  );
}
