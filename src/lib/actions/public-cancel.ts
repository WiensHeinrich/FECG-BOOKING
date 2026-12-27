"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { formatCurrency } from "@/lib/utils/format";
import { sendEmail } from "@/lib/email/send";
import { cancellationEmail, emailLayout } from "@/lib/email/templates";
import { loadShares } from "@/lib/queries/shares";
import { promoteFromWaitlist } from "@/lib/waitlist";
import { ADMIN_EMAIL } from "@/lib/email/resend";

async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function escHtml(s: string | null | undefined): string {
  if (s === null || s === undefined) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const VALID_REASONS = ["terminlich_verhindert", "persoenliche_gruende", "sonstiges"] as const;
type CancelReason = (typeof VALID_REASONS)[number];

export async function publicCancelReservation(
  reservationId: string,
  token: string,
  reason: string,
  details?: string
) {
  if (!VALID_REASONS.includes(reason as CancelReason)) {
    return { error: "Ungültiger Stornierungsgrund." };
  }
  const trimmedDetails = (details ?? "").trim().slice(0, 500);

  const supabase = createAdminClient();

  // 1. Token validieren
  const tokenHash = await hashToken(token);

  const { data: reservation } = await supabase
    .from("reservations")
    .select(
      "id, status, confirmation_token_hash, house_id, contact_first_name, contact_email, contact_gender, house:houses!inner(house_type_id, house_type:house_types!inner(name))"
    )
    .eq("id", reservationId)
    .single();

  if (!reservation) {
    return { error: "Reservierung nicht gefunden." };
  }

  if (reservation.confirmation_token_hash !== tokenHash) {
    return { error: "Ungültiger Zugangslink." };
  }

  if (reservation.status !== "reserviert") {
    return { error: "Diese Reservierung kann nicht mehr storniert werden." };
  }

  // 2. Stornierungsgrund aufbereiten
  const reasonText =
    reason === "terminlich_verhindert"
      ? "Terminlich verhindert"
      : reason === "persoenliche_gruende"
      ? "Persönliche Gründe"
      : trimmedDetails || "Sonstiger Grund";

  // Getrennt zahlen: auch die zweite Familie erfährt von der Stornierung
  const shares = (await loadShares(supabase, [reservationId])).get(reservationId) ?? [];
  const second = shares.find((s) => s.payer === 2);
  const paidShares = shares.filter((s) => s.paid_at);

  const fullReason = trimmedDetails && reason !== "sonstiges"
    ? `${reasonText} — ${trimmedDetails}`
    : reasonText;

  // 3. Reservierung stornieren
  const { error } = await supabase
    .from("reservations")
    .update({
      status: "storniert",
      cancelled_at: new Date().toISOString(),
      admin_notes: `Selbst storniert: ${fullReason}`,
    })
    .eq("id", reservationId);

  if (error) {
    return { error: "Stornierung fehlgeschlagen." };
  }

  // 4. Haus freigeben
  if (reservation.house_id) {
    await supabase
      .from("houses")
      .update({ is_available: true })
      .eq("id", reservation.house_id);
  }

  // 5. Stornierungs-E-Mail an den Gast
  const ht = reservation.house as unknown as { house_type_id: string; house_type: { name: string } };
  const email = cancellationEmail({
    firstName: reservation.contact_first_name,
    contactGender: reservation.contact_gender ?? null,
    houseTypeName: ht.house_type.name,
    reason: fullReason,
    sharePaid: paidShares.some((s) => s.payer === 1),
  });
  const secondEmail = second
    ? cancellationEmail({
        firstName: second.first_name,
        contactGender: null,
        houseTypeName: ht.house_type.name,
        reason: fullReason,
        sharePaid: Boolean(second.paid_at),
      })
    : null;

  // 6. Info-E-Mail an Admin
  const adminMail = {
    to: ADMIN_EMAIL,
    subject: `Selbst-Stornierung: ${reservation.contact_first_name} — ${ht.house_type.name}`,
    html: emailLayout("Reservierung vom Gast storniert", `
      <p><strong>${escHtml(reservation.contact_first_name)}</strong> (${escHtml(reservation.contact_email)}) hat die Reservierung für <strong>${escHtml(ht.house_type.name)}</strong> selbst storniert.</p>
      <p><strong>Grund:</strong> ${escHtml(fullReason)}</p>
      <p>Das Haus wurde automatisch wieder freigegeben.</p>
      ${
        paidShares.length > 0
          ? `<p><strong>Schon bezahlt, Rückzahlung prüfen:</strong> ${paidShares
              .map((s) => `${escHtml(s.first_name)} ${escHtml(s.last_name)} (${formatCurrency(s.amount)})`)
              .join(", ")}</p>`
          : ""
      }
    `),
  };

  // Versand nach der Antwort, aber sicher zu Ende geführt
  after(async () => {
    await sendEmail({ to: reservation.contact_email, ...email }).catch(console.error);
    if (second && secondEmail) await sendEmail({ to: second.email, ...secondEmail }).catch(console.error);
    await sendEmail(adminMail).catch(console.error);
  });

  // Das freie Haus geht zuerst an die Warteliste
  await promoteFromWaitlist(supabase, ht.house_type_id);

  revalidatePath("/admin");
  revalidatePath("/admin/reservierungen");
  revalidatePath("/admin/haeuser");
  revalidatePath("/admin/warteliste");
  revalidatePath("/anmeldung");
  revalidatePath("/", "layout");

  return { success: true };
}
