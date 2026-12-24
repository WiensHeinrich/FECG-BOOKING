import { requireAdminAccess } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveEventAdmin, getReservations } from "@/lib/queries/admin";
import { HELP_ANY, HELP_MIN_AGE } from "@/lib/config/help-areas";
import { getAgeAtDate } from "@/lib/utils/pricing";
import type { Event } from "@/lib/types/database";

export interface HelpPerson {
  guestId: string;
  reservationId: string;
  firstName: string;
  lastName: string;
  /** Alter am ersten Tag der Freizeit */
  age: number | null;
  house: string;
  contact: string;
  phone: string | null;
  /** Bereiche, die sich der Gast gewünscht hat (ohne "Egal") */
  wishes: string[];
  /** true bei "Egal, teilt mich ein" */
  any: boolean;
  /** Bereiche, in die das Freizeitteam eingeteilt hat */
  assigned: string[];
}

/** "missing": Migration 017 wurde noch nicht ausgeführt */
export type AssignmentState = "ok" | "missing" | "error";

async function getAssignments(): Promise<{ state: AssignmentState; byGuest: Map<string, string[]> }> {
  await requireAdminAccess();
  const byGuest = new Map<string, string[]>();
  const { data, error } = await createAdminClient().from("help_assignments").select("guest_id, area");

  if (error) {
    // PGRST205/42P01: Tabelle gibt es noch nicht
    const missing = error.code === "PGRST205" || error.code === "42P01";
    if (!missing) console.error("getAssignments error:", error);
    return { state: missing ? "missing" : "error", byGuest };
  }

  for (const row of data as { guest_id: string; area: string }[]) {
    byGuest.set(row.guest_id, [...(byGuest.get(row.guest_id) ?? []), row.area]);
  }
  return { state: "ok", byGuest };
}

/** Alle Gäste ab 14 Jahren aus laufenden Buchungen, jede Person genau einmal. */
export async function getHelpOverview(): Promise<{
  event: Event;
  people: HelpPerson[];
  state: AssignmentState;
} | null> {
  const event = await getActiveEventAdmin();
  if (!event) return null;

  const [all, { state, byGuest }] = await Promise.all([getReservations(event.id), getAssignments()]);

  const people: HelpPerson[] = [];
  for (const r of all) {
    // stornierte und abgelaufene Buchungen zählen nicht
    if (r.status !== "reserviert" && r.status !== "bestaetigt") continue;
    for (const g of r.guests) {
      const areas = g.help_areas ?? [];
      const age = getAgeAtDate(g.birth_date, event.start_date);
      if (areas.length === 0 && age !== null && age < HELP_MIN_AGE) continue;
      people.push({
        guestId: g.id,
        reservationId: r.id,
        firstName: g.first_name,
        lastName: g.last_name,
        age,
        house: `${r.house.house_type.name} · ${r.house.label || `Haus ${r.house.house_number}`}`,
        contact: `${r.contact_first_name} ${r.contact_last_name}`,
        phone: r.contact_phone,
        wishes: areas.filter((a) => a !== HELP_ANY),
        any: areas.includes(HELP_ANY),
        assigned: byGuest.get(g.id) ?? [],
      });
    }
  }

  people.sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, "de") ||
      a.reservationId.localeCompare(b.reservationId) ||
      (b.age ?? 0) - (a.age ?? 0) ||
      a.firstName.localeCompare(b.firstName, "de")
  );

  return { event, people, state };
}
