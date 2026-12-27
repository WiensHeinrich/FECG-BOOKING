import { getAgeAtDate } from "@/lib/utils/pricing";
import type { Guest, House, HouseType, Reservation, ReservationShare } from "@/lib/types/database";

/** Reservierung mit Haus, Gästen und Anteilen, so wie getReservations sie liefert */
export type OccupancyReservation = Reservation & {
  house: House & { house_type: HouseType };
  guests: Guest[];
  shares: ReservationShare[];
};

/** Ab diesem Alter zählt jemand als erwachsen */
const ADULT_AGE = 18;
/** Kinder bis einschließlich 5 Jahre werden extra gezählt */
const SMALL_CHILD_MAX_AGE = 5;

export const isActive = (r: { status: string }) => r.status === "reserviert" || r.status === "bestaetigt";
export const isPaid = (r: { payment_status: string }) => r.payment_status === "eingegangen";

/** Belegte Häuser in der Reihenfolge der Seite: Unterkunftsart, dann Hausnummer */
export function activeByHouse<T extends OccupancyReservation>(reservations: T[]): T[] {
  return reservations
    .filter(isActive)
    .sort(
      (a, b) =>
        a.house.house_type.sort_order - b.house.house_type.sort_order ||
        a.house.house_number - b.house.house_number
    );
}

/** Familien im Haus: eine, bei getrennter Zahlung zwei */
export function familiesOf(r: OccupancyReservation) {
  const guests = [...r.guests].sort((a, b) => a.sort_order - b.sort_order);
  const second = r.shares.find((s) => s.payer === 2);
  const first = {
    firstName: r.contact_first_name,
    lastName: r.contact_last_name,
    guests: second ? guests.filter((g) => (g.payer ?? 1) === 1) : guests,
  };
  if (!second) return [first];
  return [
    first,
    {
      firstName: second.first_name,
      lastName: second.last_name,
      guests: guests.filter((g) => g.payer === 2),
    },
  ];
}

/** "Familie Wiens" oder "Familien Wiens und Schmidt" */
export function familyTitle(r: OccupancyReservation): string {
  const [a, b] = familiesOf(r);
  if (!b) return `Familie ${a.lastName}`;
  if (a.lastName === b.lastName) {
    return `Familien ${a.firstName} ${a.lastName} und ${b.firstName} ${b.lastName}`;
  }
  return `Familien ${a.lastName} und ${b.lastName}`;
}

export interface PeopleCount {
  total: number;
  adults: number;
  /** 6 bis 17 Jahre */
  children: number;
  /** bis 5 Jahre */
  small: number;
  /** ohne gültiges Geburtsdatum */
  unknown: number;
}

export function countPeople(guests: Pick<Guest, "birth_date">[], startDate: string): PeopleCount {
  const count: PeopleCount = { total: guests.length, adults: 0, children: 0, small: 0, unknown: 0 };
  for (const g of guests) {
    const age = getAgeAtDate(g.birth_date, startDate);
    if (age === null) count.unknown++;
    else if (age >= ADULT_AGE) count.adults++;
    else if (age <= SMALL_CHILD_MAX_AGE) count.small++;
    else count.children++;
  }
  return count;
}

/** "4 Erwachsene, 5 Kinder" */
export function peopleLabel(c: PeopleCount): string {
  const kids = c.children + c.small;
  return [
    c.adults > 0 && `${c.adults} ${c.adults === 1 ? "Erwachsener" : "Erwachsene"}`,
    kids > 0 && `${kids} ${kids === 1 ? "Kind" : "Kinder"}`,
    c.unknown > 0 && `${c.unknown} ohne Alter`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Hinweise aus der Anmeldung (Kinderbett, Essen, Allergien), doppelte Angaben nur einmal */
export function notesOf(r: OccupancyReservation): { name: string; note: string }[] {
  const notes = [...r.guests]
    .sort((a, b) => a.sort_order - b.sort_order)
    .filter((g) => g.dietary_notes?.trim())
    .map((g) => ({ name: `${g.first_name} ${g.last_name}`, note: g.dietary_notes!.trim() }));
  const contact = r.contact_dietary_notes?.trim();
  if (contact && !notes.some((n) => n.note === contact)) {
    notes.unshift({ name: `${r.contact_first_name} ${r.contact_last_name}`, note: contact });
  }
  return notes;
}
