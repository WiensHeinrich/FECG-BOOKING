import { after } from "next/server";
import type { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { ADMIN_EMAIL } from "@/lib/email/resend";
import {
  adminWaitlistPromotedEmail,
  reservationConfirmationEmail,
  secondPayerReservationEmail,
  type GuestEmailData,
} from "@/lib/email/templates";
import { loadShares } from "@/lib/queries/shares";
import type { Payer } from "@/lib/types/database";
import { formatDateRange } from "@/lib/utils/format";

type AdminClient = ReturnType<typeof createAdminClient>;

/** Gast, wie er beim Eintrag auf die Warteliste gespeichert wurde */
export interface StoredGuest {
  first_name?: string;
  last_name?: string;
  birth_date?: string | null;
  is_child?: boolean;
  gender?: string | null;
  dietary_notes?: string | null;
  help_areas?: string[];
  payer?: Payer;
  /** nur beim ersten Gast: übrige Angaben der Anmeldung, für die es keine eigenen Spalten gibt */
  request?: WaitlistRequest;
}

/** Angaben, die beim Nachrücken in die Reservierung übernommen werden */
export interface WaitlistRequest {
  /** Zeitpunkt der drei Zustimmungen */
  rules_accepted_at: string;
  extra_beds: number;
  contact_birth_date: string | null;
  contact_dietary_notes: string | null;
  second_payer: { first_name: string; last_name: string; email: string } | null;
}

interface WaitlistRow {
  id: string;
  event_id: string;
  house_type_id: string;
  contact_first_name: string;
  contact_last_name: string;
  contact_email: string;
  contact_phone: string | null;
  contact_gender: string | null;
  guests_json: StoredGuest[] | null;
  status: string;
  position: number;
}

export interface PromotedEntry {
  name: string;
  email: string;
  phone: string | null;
  houseTypeName: string;
  houseLabel: string;
  expiresAt: string;
}

async function hashToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Freie Häuser einer Unterkunftsart, kleinste Nummer zuerst */
async function freeHouses(supabase: AdminClient, houseTypeId: string) {
  const { data: houses, error } = await supabase
    .from("houses")
    .select("id, house_number, label")
    .eq("house_type_id", houseTypeId)
    .eq("is_available", true)
    .order("house_number");
  if (error) throw new Error(`Häuser nicht lesbar: ${error.message}`);
  if (!houses || houses.length === 0) return [];

  const { data: taken, error: takenError } = await supabase
    .from("reservations")
    .select("house_id")
    .in("house_id", houses.map((h) => h.id))
    .in("status", ["reserviert", "bestaetigt"]);
  if (takenError) throw new Error(`Belegung nicht lesbar: ${takenError.message}`);

  const occupied = new Set((taken ?? []).map((r) => r.house_id));
  return houses.filter((h) => !occupied.has(h.id));
}

/**
 * Macht aus einem Wartelisten-Eintrag eine Reservierung und schreibt der Familie.
 * Der Eintrag wird zuerst belegt, damit zwei gleichzeitige Läufe ihn nicht doppelt übernehmen.
 */
export async function convertWaitlistEntry(
  supabase: AdminClient,
  entryId: string
): Promise<{ promoted: PromotedEntry } | { error: string; noHouse?: boolean }> {
  const { data: claimed, error: claimError } = await supabase
    .from("waitlist")
    .update({ status: "umgewandelt" })
    .eq("id", entryId)
    .eq("status", "wartend")
    .select("*");
  const entry = (claimed as WaitlistRow[] | null)?.[0];
  if (claimError || !entry) return { error: "Dieser Eintrag ist nicht mehr wartend." };

  const release = async () => {
    const { error } = await supabase.from("waitlist").update({ status: "wartend" }).eq("id", entryId);
    if (error) console.error("Wartelisten-Eintrag konnte nicht zurückgestellt werden:", entryId, error);
  };

  try {
    const [{ data: event }, { data: houseType }] = await Promise.all([
      supabase.from("events").select("*").eq("id", entry.event_id).single(),
      supabase.from("house_types").select("*").eq("id", entry.house_type_id).single(),
    ]);
    if (!event || !houseType) {
      await release();
      return { error: "Veranstaltung oder Unterkunft nicht gefunden." };
    }

    const guests = Array.isArray(entry.guests_json) ? entry.guests_json : [];
    const request = guests[0]?.request;
    const second = request?.second_payer ?? null;
    const reservationId = crypto.randomUUID();
    const token = crypto.randomUUID().replace(/-/g, "");
    const paymentReference =
      (event.bank_reference_prefix || "GF") + "-" + reservationId.split("-")[0].toUpperCase();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (event.reservation_validity_days || 14));

    // Belegt jemand das Haus im selben Moment (23505), kommt das nächste freie dran
    let house: { id: string; house_number: number; label: string | null } | null = null;
    for (const candidate of await freeHouses(supabase, entry.house_type_id)) {
      const { error } = await supabase.from("reservations").insert({
        id: reservationId,
        event_id: entry.event_id,
        house_id: candidate.id,
        contact_first_name: entry.contact_first_name,
        contact_last_name: entry.contact_last_name,
        contact_email: entry.contact_email,
        contact_phone: entry.contact_phone,
        contact_gender: entry.contact_gender ?? null,
        contact_birth_date: request?.contact_birth_date ?? null,
        contact_dietary_notes: request?.contact_dietary_notes ?? null,
        total_price: houseType.price_per_house,
        extra_beds: request?.extra_beds ?? 0,
        payment_reference: paymentReference,
        expires_at: expiresAt.toISOString(),
        confirmation_token_hash: await hashToken(token),
        rules_accepted_at: request?.rules_accepted_at ?? null,
        status: "reserviert",
        payment_status: "ausstehend",
      });
      if (!error) {
        house = candidate;
        break;
      }
      if (error.code !== "23505") throw new Error(`Reservierung nicht angelegt: ${error.message}`);
    }
    if (!house) {
      await release();
      return { error: "Alle Häuser dieses Typs sind belegt.", noHouse: true };
    }

    // Ab hier gilt: Klappt ein Schritt nicht, wird die Reservierung zurückgenommen und der Eintrag wartet weiter
    const undo = async (message: string) => {
      await supabase.from("reservations").delete().eq("id", reservationId);
      return new Error(message);
    };

    // Getrennt zahlen: Die Anteile rechnet die Datenbank aus, sobald die Gäste gespeichert sind
    if (second) {
      const { error } = await supabase.from("reservation_shares").insert([
        {
          reservation_id: reservationId,
          payer: 1,
          first_name: entry.contact_first_name,
          last_name: entry.contact_last_name,
          email: entry.contact_email,
          payment_reference: `${paymentReference}-1`,
        },
        { reservation_id: reservationId, payer: 2, ...second, payment_reference: `${paymentReference}-2` },
      ]);
      if (error) throw await undo(`Anteile nicht gespeichert: ${error.message}`);
    }

    if (guests.length > 0) {
      const withHelp = guests.some((g) => Array.isArray(g.help_areas));
      const { error } = await supabase.from("guests").insert(
        guests.map((g, i) => ({
          ...(withHelp ? { help_areas: Array.isArray(g.help_areas) ? g.help_areas : [] } : {}),
          reservation_id: reservationId,
          first_name: g.first_name || "",
          last_name: g.last_name || "",
          birth_date: g.birth_date || null,
          is_child: g.is_child ?? false,
          gender: g.gender || null,
          dietary_notes: g.dietary_notes || null,
          sort_order: i,
          ...(second ? { payer: g.payer ?? 1 } : {}),
        }))
      );
      // Ohne Gäste wäre der Betrag falsch
      if (error) throw await undo(`Gäste nicht gespeichert: ${error.message}`);
    }

    await supabase
      .from("waitlist")
      .update({ converted_reservation_id: reservationId })
      .eq("id", entryId);

    // Der Gesamtbetrag (Hauspreis + Kurtaxe) steht erst nach dem Speichern der Gäste fest
    const { data: priced } = await supabase
      .from("reservations")
      .select("total_price, accommodation_price, tourist_tax, extra_beds, extra_bed_total, pricing_nights")
      .eq("id", reservationId)
      .single();

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const houseLabel = house.label || `Haus ${house.house_number}`;
    const shares = second ? ((await loadShares(supabase, [reservationId])).get(reservationId) ?? []) : [];
    const [own, other] = shares.map((s) => ({
      name: `${s.first_name} ${s.last_name}`,
      amount: s.amount,
      paymentReference: s.payment_reference,
    }));
    const mailGuests = guests.map(
      (g): GuestEmailData => ({
        first_name: g.first_name || "",
        last_name: g.last_name || "",
        birth_date: g.birth_date || null,
        is_child: g.is_child ?? false,
        gender: g.gender || null,
        dietary_notes: g.dietary_notes || null,
        help_areas: g.help_areas,
      })
    );
    const email = reservationConfirmationEmail({
      firstName: entry.contact_first_name,
      lastName: entry.contact_last_name,
      contactEmail: entry.contact_email,
      contactPhone: entry.contact_phone,
      contactGender: entry.contact_gender ?? null,
      houseTypeName: houseType.name,
      houseLabel,
      totalPrice: priced?.total_price ?? houseType.price_per_house,
      breakdown: priced
        ? {
            accommodationPrice: priced.accommodation_price,
            touristTax: priced.tourist_tax,
            extraBeds: priced.extra_beds ?? 0,
            extraBedTotal: priced.extra_bed_total,
            nights: priced.pricing_nights,
          }
        : null,
      paymentReference,
      expiresAt: expiresAt.toISOString(),
      bankAccountHolder: event.bank_account_holder,
      bankIban: event.bank_iban,
      bankBic: event.bank_bic,
      confirmationUrl: `${siteUrl}/anmeldung/bestaetigung?id=${reservationId}&token=${encodeURIComponent(token)}`,
      guests: mailGuests,
      split: own && other ? { own, other } : null,
      fromWaitlist: true,
    });
    const secondEmail =
      second && own && other
        ? secondPayerReservationEmail({
            firstName: second.first_name,
            contactName: own.name,
            houseTypeName: houseType.name,
            houseLabel,
            dates: formatDateRange(event.start_date, event.end_date),
            own: other,
            other: own,
            expiresAt: expiresAt.toISOString(),
            bankAccountHolder: event.bank_account_holder,
            bankIban: event.bank_iban,
            bankBic: event.bank_bic,
            guests: mailGuests.filter((_, i) => guests[i].payer === 2),
          })
        : null;
    after(async () => {
      await sendEmail({ to: entry.contact_email, ...email });
      if (second && secondEmail) await sendEmail({ to: second.email, ...secondEmail });
    });

    return {
      promoted: {
        name: `${entry.contact_first_name} ${entry.contact_last_name}`,
        email: entry.contact_email,
        phone: entry.contact_phone,
        houseTypeName: houseType.name,
        houseLabel,
        expiresAt: expiresAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Übernahme von der Warteliste fehlgeschlagen:", error);
    await release();
    return { error: "Reservierung konnte nicht erstellt werden." };
  }
}

/** Automatisch nachrücken dürfen nur vollständige Einträge mit den drei Zustimmungen */
export function readyForPromotion(guestsJson: unknown): boolean {
  const guests = guestsJson as StoredGuest[] | null;
  return (
    Array.isArray(guests) &&
    guests.length > 0 &&
    Boolean(guests[0].request?.rules_accepted_at) &&
    guests.every((g) => Boolean(g.birth_date))
  );
}

/**
 * Freie Häuser der Reihe nach an die Warteliste vergeben und das Freizeitteam informieren.
 * Ohne Angabe einer Unterkunftsart werden alle geprüft. Nach Anmeldeschluss rückt niemand mehr
 * automatisch nach, dann entscheidet das Team in der Verwaltung.
 * Wirft nie einen Fehler: Eine Stornierung oder Buchung darf daran nicht scheitern.
 */
export async function promoteFromWaitlist(
  supabase: AdminClient,
  houseTypeId?: string
): Promise<PromotedEntry[]> {
  const promoted: PromotedEntry[] = [];
  try {
    let query = supabase
      .from("waitlist")
      .select("id, event_id, house_type_id, guests_json, position, created_at")
      .eq("status", "wartend");
    if (houseTypeId) query = query.eq("house_type_id", houseTypeId);
    const { data, error } = await query.order("position").order("created_at");
    if (error) throw new Error(error.message);
    const waiting = ((data ?? []) as unknown as WaitlistRow[]).filter((e) =>
      readyForPromotion(e.guests_json)
    );
    if (waiting.length === 0) return promoted;

    const { data: events } = await supabase
      .from("events")
      .select("id, registration_end")
      .eq("is_active", true);
    const open = new Set(
      (events ?? []).filter((e) => new Date(e.registration_end) >= new Date()).map((e) => e.id)
    );

    const full = new Set<string>();
    for (const entry of waiting) {
      if (!open.has(entry.event_id) || full.has(entry.house_type_id)) continue;
      if ((await freeHouses(supabase, entry.house_type_id)).length === 0) {
        full.add(entry.house_type_id);
        continue;
      }
      const result = await convertWaitlistEntry(supabase, entry.id);
      if ("promoted" in result) promoted.push(result.promoted);
      else if (result.noHouse) full.add(entry.house_type_id);
    }

    if (promoted.length > 0) {
      const email = adminWaitlistPromotedEmail(promoted);
      after(() => sendEmail({ to: ADMIN_EMAIL, ...email }));
    }
  } catch (error) {
    console.error("Warteliste konnte nicht geprüft werden:", error);
  }
  return promoted;
}
