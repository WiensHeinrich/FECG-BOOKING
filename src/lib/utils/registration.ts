import type { Event } from "@/lib/types/database";
import { formatDateTimeLong } from "@/lib/utils/format";

export type RegistrationStatus = "upcoming" | "open" | "closed";

export interface RegistrationInfo {
  status: RegistrationStatus;
  daysUntilStart: number;
  daysUntilRegistrationEnd: number;
}

const MS_PER_DAY = 86_400_000;

/**
 * Solange niemand reservieren kann, zeigt die Seite nicht, welche Häuser schon vergeben sind
 * (das Leiterteam bucht vorab). Liefert dann den Hinweis dazu, null = Anmeldung offen, alles zeigen.
 */
export function hiddenAvailabilityNote(event: Event): string | null {
  const { status } = getRegistrationInfo(event);
  if (status === "open") return null;
  return status === "upcoming"
    ? `Welche Häuser frei sind, seht ihr ab dem Start der Anmeldung am ${formatDateTimeLong(event.registration_start)}.`
    : "Die Anmeldung ist geschlossen.";
}

export function getRegistrationInfo(event: Event, now: Date = new Date()): RegistrationInfo {
  const registrationStart = new Date(event.registration_start);
  const registrationEnd = new Date(event.registration_end);

  const status: RegistrationStatus =
    now < registrationStart ? "upcoming" : now <= registrationEnd ? "open" : "closed";

  const daysUntilStart = Math.ceil(
    (new Date(event.start_date).getTime() - now.getTime()) / MS_PER_DAY
  );
  const daysUntilRegistrationEnd = Math.ceil(
    (registrationEnd.getTime() - now.getTime()) / MS_PER_DAY
  );

  return { status, daysUntilStart, daysUntilRegistrationEnd };
}
