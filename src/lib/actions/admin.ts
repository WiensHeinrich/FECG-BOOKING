"use server";

import { requireAdminAccess } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { houseLabel } from "@/lib/utils/format";
import { sendEmail } from "@/lib/email/send";
import {
  bookingConfirmedEmail,
  cancellationEmail,
  shareReceivedEmail,
} from "@/lib/email/templates";
import { loadShares } from "@/lib/queries/shares";
import { convertWaitlistEntry, promoteFromWaitlist } from "@/lib/waitlist";
import type { Payer } from "@/lib/types/database";

export async function confirmPayment(reservationId: string) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const shares = (await loadShares(supabase, [reservationId])).get(reservationId);
  if (shares) {
    return { error: "Hier zahlen zwei Familien getrennt. Bitte jede Zahlung einzeln bestätigen." };
  }

  const { error } = await supabase
    .from("reservations")
    .update({
      status: "bestaetigt",
      payment_status: "eingegangen",
      payment_confirmed_at: new Date().toISOString(),
    })
    .eq("id", reservationId);

  if (error) {
    return { error: "Zahlung konnte nicht bestätigt werden." };
  }

  // Bestätigungs-E-Mail senden
  const { data: reservation } = await supabase
    .from("reservations")
    .select("contact_first_name, contact_email, contact_gender, total_price, house:houses!inner(house_number, label, house_type:house_types!inner(name))")
    .eq("id", reservationId)
    .single();

  if (reservation) {
    const ht = reservation.house as unknown as { house_number: number; label: string | null; house_type: { name: string } };
    const email = bookingConfirmedEmail({
      firstName: reservation.contact_first_name,
      contactGender: reservation.contact_gender ?? null,
      houseTypeName: ht.house_type.name,
      houseLabel: houseLabel(ht),
      totalPrice: reservation.total_price,
    });
    after(() => sendEmail({ to: reservation.contact_email, ...email }));
  }

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Getrennt zahlen: Zahlung einer Familie bestätigen.
 * Fest gebucht (Status "bestaetigt") ist das Haus erst, wenn beide bezahlt haben.
 */
export async function confirmSharePayment(reservationId: string, payer: Payer) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const { data: reservation } = await supabase
    .from("reservations")
    .select("status, expires_at, contact_gender, house:houses!inner(house_number, label, house_type:house_types!inner(name))")
    .eq("id", reservationId)
    .single();

  if (!reservation) return { error: "Reservierung nicht gefunden." };
  if (reservation.status !== "reserviert") {
    return { error: "Zahlungen lassen sich nur bei reservierten Unterkünften bestätigen." };
  }

  const { data: updated, error } = await supabase
    .from("reservation_shares")
    .update({ paid_at: new Date().toISOString() })
    .eq("reservation_id", reservationId)
    .eq("payer", payer)
    .is("paid_at", null)
    .select("payer");

  if (error) return { error: "Zahlung konnte nicht bestätigt werden." };
  if (!updated || updated.length === 0) return { error: "Diese Zahlung ist schon bestätigt." };

  const shares = (await loadShares(supabase, [reservationId])).get(reservationId) ?? [];
  const allPaid = shares.length === 2 && shares.every((s) => s.paid_at);

  if (allPaid) {
    const { error: statusError } = await supabase
      .from("reservations")
      .update({
        status: "bestaetigt",
        payment_status: "eingegangen",
        payment_confirmed_at: new Date().toISOString(),
      })
      .eq("id", reservationId);

    if (statusError) {
      // Haken zurücknehmen, damit der Knopf wieder erscheint und nichts halb gespeichert bleibt
      await supabase
        .from("reservation_shares")
        .update({ paid_at: null })
        .eq("reservation_id", reservationId)
        .eq("payer", payer);
      return { error: "Zahlung konnte nicht bestätigt werden." };
    }
  }

  const ht = reservation.house as unknown as { house_number: number; label: string | null; house_type: { name: string } };
  const genderOf = (p: Payer) => (p === 1 ? (reservation.contact_gender ?? null) : null);

  after(async () => {
    if (allPaid) {
      for (const s of shares) {
        const email = bookingConfirmedEmail({
          firstName: s.first_name,
          contactGender: genderOf(s.payer),
          houseTypeName: ht.house_type.name,
          houseLabel: houseLabel(ht),
          totalPrice: s.amount,
          split: true,
        });
        await sendEmail({ to: s.email, ...email });
      }
      return;
    }
    const paid = shares.find((s) => s.payer === payer);
    const open = shares.find((s) => s.payer !== payer);
    if (!paid || !open) return;
    const email = shareReceivedEmail({
      firstName: paid.first_name,
      contactGender: genderOf(paid.payer),
      houseTypeName: ht.house_type.name,
      amount: paid.amount,
      otherName: `${open.first_name} ${open.last_name}`,
      expiresAt: reservation.expires_at,
    });
    await sendEmail({ to: paid.email, ...email });
  });

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/", "layout");
  return { success: true, booked: allPaid };
}

/** Getrennt zahlen: Zahlung einer Familie zurücknehmen. Eine feste Buchung wird wieder zur Reservierung. */
export async function revertSharePayment(reservationId: string, payer: Payer) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  // Zuerst die feste Buchung aufheben, dann den Haken: So ist nie ein Haus mit offener Zahlung fest gebucht
  const { error: statusError } = await supabase
    .from("reservations")
    .update({ status: "reserviert", payment_status: "ausstehend", payment_confirmed_at: null })
    .eq("id", reservationId)
    .eq("status", "bestaetigt");

  if (statusError) return { error: "Zahlung konnte nicht zurückgenommen werden." };

  const { error } = await supabase
    .from("reservation_shares")
    .update({ paid_at: null })
    .eq("reservation_id", reservationId)
    .eq("payer", payer);

  if (error) return { error: "Zahlung konnte nicht zurückgenommen werden." };

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function cancelReservation(
  reservationId: string,
  cancellationReason: string,
  cancellationDetails?: string
) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  // Stornierungsgrund als Notiz zusammenbauen
  const reasonText = cancellationReason === "zahlung_nicht_eingegangen"
    ? "Zahlung nicht eingegangen"
    : cancellationReason === "auf_wunsch"
    ? "Auf Wunsch des Gastes"
    : cancellationDetails || "Sonstiger Grund";

  const fullNotes = `Stornierungsgrund: ${reasonText}${cancellationDetails && cancellationReason !== "sonstiges" ? `\n${cancellationDetails}` : ""}`;

  // Reservierungsdaten laden (für E-Mail + Haus freigeben)
  const { data: reservation } = await supabase
    .from("reservations")
    .select("house_id, contact_first_name, contact_email, contact_gender, house:houses!inner(house_type_id, house_type:house_types!inner(name))")
    .eq("id", reservationId)
    .single();
  const shares = (await loadShares(supabase, [reservationId])).get(reservationId) ?? [];

  const { error } = await supabase
    .from("reservations")
    .update({
      status: "storniert",
      cancelled_at: new Date().toISOString(),
      admin_notes: fullNotes,
    })
    .eq("id", reservationId);

  if (error) {
    return { error: "Stornierung fehlgeschlagen." };
  }

  // Haus wieder freigeben
  if (reservation?.house_id) {
    await supabase
      .from("houses")
      .update({ is_available: true })
      .eq("id", reservation.house_id);
  }

  // Stornierungs-E-Mail an den Gast senden
  if (reservation) {
    const ht = reservation.house as unknown as { house_type: { name: string } };
    const email = cancellationEmail({
      firstName: reservation.contact_first_name,
      contactGender: reservation.contact_gender ?? null,
      houseTypeName: ht.house_type.name,
      reason: reasonText,
      sharePaid: Boolean(shares.find((s) => s.payer === 1)?.paid_at),
    });
    const second = shares.find((s) => s.payer === 2);
    after(async () => {
      await sendEmail({ to: reservation.contact_email, ...email });
      if (!second) return;
      const secondEmail = cancellationEmail({
        firstName: second.first_name,
        contactGender: null,
        houseTypeName: ht.house_type.name,
        reason: reasonText,
        sharePaid: Boolean(second.paid_at),
      });
      await sendEmail({ to: second.email, ...secondEmail });
    });
  }

  // Das freie Haus geht zuerst an die Warteliste
  const houseTypeId = (reservation?.house as unknown as { house_type_id: string } | undefined)?.house_type_id;
  const promoted = houseTypeId ? await promoteFromWaitlist(supabase, houseTypeId) : [];

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/admin/haeuser");
  revalidatePath("/admin/warteliste");
  revalidatePath("/", "layout");
  return { success: true, promoted: promoted.map((p) => p.name) };
}

export async function deleteReservation(reservationId: string) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  // 1. Haus-ID laden, damit wir es danach freigeben können
  const { data: reservation } = await supabase
    .from("reservations")
    .select("house_id, house:houses!inner(house_type_id)")
    .eq("id", reservationId)
    .single();

  // 2. Warteliste-Referenz aufheben (converted_reservation_id)
  await supabase
    .from("waitlist")
    .update({ converted_reservation_id: null })
    .eq("converted_reservation_id", reservationId);

  // 3. Gäste löschen
  await supabase
    .from("guests")
    .delete()
    .eq("reservation_id", reservationId);

  // 5. Reservierung löschen
  const { error } = await supabase
    .from("reservations")
    .delete()
    .eq("id", reservationId);

  if (error) {
    console.error("Delete reservation error:", error);
    return { error: "Reservierung konnte nicht gelöscht werden." };
  }

  // 6. Haus wieder freigeben
  if (reservation?.house_id) {
    await supabase
      .from("houses")
      .update({ is_available: true })
      .eq("id", reservation.house_id);
  }

  // 7. Das freie Haus geht zuerst an die Warteliste
  const houseTypeId = (reservation?.house as unknown as { house_type_id: string } | undefined)?.house_type_id;
  const promoted = houseTypeId ? await promoteFromWaitlist(supabase, houseTypeId) : [];

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/admin/haeuser");
  revalidatePath("/admin/warteliste");
  revalidatePath("/anmeldung");
  revalidatePath("/", "layout");
  return { success: true, promoted: promoted.map((p) => p.name) };
}

export async function extendReservation(reservationId: string, days: number) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const { data: reservation } = await supabase
    .from("reservations")
    .select("expires_at")
    .eq("id", reservationId)
    .single();

  if (!reservation) {
    return { error: "Reservierung nicht gefunden." };
  }

  const newExpiry = new Date(reservation.expires_at);
  newExpiry.setDate(newExpiry.getDate() + days);

  const { error } = await supabase
    .from("reservations")
    .update({ expires_at: newExpiry.toISOString() })
    .eq("id", reservationId);

  if (error) {
    return { error: "Verlängerung fehlgeschlagen." };
  }

  revalidatePath("/admin/reservierungen");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function revertReservationStatus(reservationId: string) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  // Aktuelle Reservierung laden
  const { data: reservation } = await supabase
    .from("reservations")
    .select("status, payment_status, house_id")
    .eq("id", reservationId)
    .single();

  if (!reservation) {
    return { error: "Reservierung nicht gefunden." };
  }

  if (reservation.status === "bestaetigt") {
    if ((await loadShares(supabase, [reservationId])).has(reservationId)) {
      return { error: "Hier zahlen zwei Familien getrennt. Bitte die einzelne Zahlung zurücknehmen." };
    }
    // Bestätigt → zurück auf "reserviert" + Zahlung "ausstehend"
    const { error } = await supabase
      .from("reservations")
      .update({
        status: "reserviert",
        payment_status: "ausstehend",
        payment_confirmed_at: null,
      })
      .eq("id", reservationId);

    if (error) {
      return { error: "Status konnte nicht zurückgesetzt werden." };
    }
  } else if (reservation.status === "storniert") {
    // Storniert → zurück auf "reserviert" + Haus wieder belegen
    const { error } = await supabase
      .from("reservations")
      .update({
        status: "reserviert",
        cancelled_at: null,
      })
      .eq("id", reservationId);

    if (error?.code === "23505") {
      return { error: "Das Haus ist inzwischen an eine andere Familie vergeben." };
    }
    if (error) {
      return { error: "Status konnte nicht zurückgesetzt werden." };
    }

    // Haus als nicht mehr verfügbar markieren (ist wieder belegt)
    if (reservation.house_id) {
      await supabase
        .from("houses")
        .update({ is_available: false })
        .eq("id", reservation.house_id);
    }
  } else {
    return { error: "Dieser Status kann nicht rückgängig gemacht werden." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/admin/haeuser");
  revalidatePath("/admin/warteliste");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateAdminNotes(
  reservationId: string,
  notes: string
) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("reservations")
    .update({ admin_notes: notes })
    .eq("id", reservationId);

  if (error) {
    return { error: "Notiz konnte nicht gespeichert werden." };
  }

  revalidatePath("/admin/reservierungen");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateEventSettings(
  eventId: string,
  data: {
    title?: string;
    description?: string;
    location?: string;
    location_address?: string;
    start_date?: string;
    end_date?: string;
    registration_start?: string;
    registration_end?: string;
    contact_email?: string;
    contact_phone?: string;
    bank_account_holder?: string;
    bank_iban?: string;
    bank_bic?: string;
    bank_reference_prefix?: string;
    tourist_tax_adult_rate?: number;
    tourist_tax_child_rate?: number;
    tourist_tax_child_min_age?: number;
    tourist_tax_adult_min_age?: number;
    extra_bed_price_per_day?: number;
    max_extra_beds?: number;
  }
) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("events")
    .update(data)
    .eq("id", eventId);

  if (error) {
    return { error: "Einstellungen konnten nicht gespeichert werden." };
  }

  revalidatePath("/admin/einstellungen");
  revalidatePath("/");
  revalidatePath("/anmeldung");
  revalidatePath("/informationen");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function removeFromWaitlist(entryId: string) {
  await requireAdminAccess();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("waitlist")
    .delete()
    .eq("id", entryId);

  if (error) {
    return { error: "Eintrag konnte nicht entfernt werden." };
  }

  revalidatePath("/admin/warteliste");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function convertWaitlistToReservation(waitlistEntryId: string) {
  await requireAdminAccess();

  const result = await convertWaitlistEntry(createAdminClient(), waitlistEntryId);
  if ("error" in result) return { error: result.error };

  revalidatePath("/admin");
  revalidatePath("/admin/warteliste");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/admin/haeuser");
  revalidatePath("/anmeldung");
  revalidatePath("/", "layout");
  return { success: true };
}
