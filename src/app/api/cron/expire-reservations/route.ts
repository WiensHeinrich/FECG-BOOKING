import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { emailLayout, otherShareOpenEmail, paymentReminderEmail } from "@/lib/email/templates";
import { ADMIN_EMAIL } from "@/lib/email/resend";
import { loadShares } from "@/lib/queries/shares";
import { promoteFromWaitlist } from "@/lib/waitlist";
import { formatCurrency } from "@/lib/utils/format";
import { escapeHtml } from "@/lib/utils/html";

export async function GET(request: NextRequest) {
  // Cron-Secret prüfen. Ohne gesetztes Secret wird der Aufruf immer abgelehnt,
  // damit der Endpunkt nie versehentlich offen ist.
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || secret.length < 16 || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  let reminders = 0;
  let overdueNotifications = 0;

  // 1. Zahlungserinnerungen an Gäste (3 Tage vor Ablauf der Frist)
  const threeDaysFromNow = new Date();
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

  const { data: soonExpiring } = await supabase
    .from("reservations")
    .select(
      `id, contact_first_name, contact_email, contact_gender, total_price, payment_reference, expires_at, admin_notes,
       house:houses!inner(house_type:house_types!inner(name)),
       event:events!inner(bank_account_holder, bank_iban, bank_bic)`
    )
    .eq("status", "reserviert")
    .eq("payment_status", "ausstehend")
    .lt("expires_at", threeDaysFromNow.toISOString())
    .gt("expires_at", new Date().toISOString());

  if (soonExpiring && soonExpiring.length > 0) {
    const sharesById = await loadShares(supabase, soonExpiring.map((r) => r.id));
    for (const r of soonExpiring) {
      if (r.admin_notes?.includes("[reminder-sent]")) continue;

      const ht = r.house as unknown as { house_type: { name: string } };
      const ev = r.event as unknown as {
        bank_account_holder: string;
        bank_iban: string;
        bank_bic: string | null;
      };

      const contactGender = (r as unknown as { contact_gender: string | null }).contact_gender ?? null;
      const shares = sharesById.get(r.id);

      // Eine gemeinsame Zahlung, oder bei getrennter Zahlung jede Familie, deren Anteil noch fehlt
      const open = shares
        ? shares
            .filter((s) => !s.paid_at)
            .map((s) => ({
              email: s.email,
              firstName: s.first_name,
              contactGender: s.payer === 1 ? contactGender : null,
              amount: s.amount,
              reference: s.payment_reference,
            }))
        : [
            {
              email: r.contact_email,
              firstName: r.contact_first_name,
              contactGender,
              amount: r.total_price,
              reference: r.payment_reference,
            },
          ];

      for (const p of open) {
        const email = paymentReminderEmail({
          firstName: p.firstName,
          contactGender: p.contactGender,
          houseTypeName: ht.house_type.name,
          totalPrice: p.amount,
          paymentReference: p.reference,
          expiresAt: r.expires_at,
          bankAccountHolder: ev.bank_account_holder,
          bankIban: ev.bank_iban,
          bankBic: ev.bank_bic,
          split: Boolean(shares),
        });
        await sendEmail({ to: p.email, ...email });
      }

      // Die Kontaktperson hat bezahlt, die zweite Familie noch nicht: kurz Bescheid geben
      const second = shares?.find((s) => s.payer === 2);
      if (second && !second.paid_at && shares?.find((s) => s.payer === 1)?.paid_at) {
        const info = otherShareOpenEmail({
          firstName: r.contact_first_name,
          contactGender,
          houseTypeName: ht.house_type.name,
          otherName: `${second.first_name} ${second.last_name}`,
          otherAmount: second.amount,
          expiresAt: r.expires_at,
        });
        await sendEmail({ to: r.contact_email, ...info });
      }

      await supabase
        .from("reservations")
        .update({
          admin_notes: [r.admin_notes, "[reminder-sent]"]
            .filter(Boolean)
            .join(" "),
        })
        .eq("id", r.id);

      reminders++;
    }
  }

  // 2. Admin-Benachrichtigung über überfällige Reservierungen (Frist abgelaufen, noch nicht bezahlt)
  const { data: overdueReservations } = await supabase
    .from("reservations")
    .select(
      `id, contact_first_name, contact_last_name, contact_email, total_price, payment_reference, expires_at, admin_notes,
       house:houses!inner(house_type:house_types!inner(name))`
    )
    .eq("status", "reserviert")
    .eq("payment_status", "ausstehend")
    .lt("expires_at", new Date().toISOString());

  if (overdueReservations && overdueReservations.length > 0) {
    // Nur einmal pro Tag benachrichtigen
    const overdueToNotify = overdueReservations.filter(
      (r) => !r.admin_notes?.includes("[overdue-notified]")
    );

    if (overdueToNotify.length > 0) {
      const sharesById = await loadShares(supabase, overdueToNotify.map((r) => r.id));
      const lines = overdueToNotify.map((r) => {
        const openShares = (sharesById.get(r.id) ?? [])
          .filter((s) => !s.paid_at)
          .map((s) => `${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)} (${formatCurrency(s.amount)})`)
          .join(", ");
        const ht = r.house as unknown as { house_type: { name: string } };
        const expiryDate = new Date(r.expires_at).toLocaleDateString("de-DE");
        return `<tr>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:6px;border-bottom:1px solid #eee;">${escapeHtml(r.contact_first_name)} ${escapeHtml(r.contact_last_name)}${openShares ? `<br>Zahlt getrennt, offen: ${openShares}` : ""}</td>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:6px;border-bottom:1px solid #eee;">${escapeHtml(r.contact_email)}</td>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:6px;border-bottom:1px solid #eee;">${escapeHtml(ht.house_type.name)}</td>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:6px;border-bottom:1px solid #eee;">${expiryDate}</td>
        </tr>`;
      });

      await sendEmail({
        to: ADMIN_EMAIL,
        subject: `${overdueToNotify.length} überfällige Reservierung(en): Zahlung ausstehend`,
        html: emailLayout("Überfällige Reservierungen", `
          <p>Die folgenden Reservierungen haben die Zahlungsfrist überschritten und wurden <strong>nicht automatisch storniert</strong>. Bitte prüfe den Zahlungseingang und storniere ggf. manuell im Admin-Dashboard.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;">
            <tr style="background:#e8f7fb;">
              <th style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:8px;text-align:left;">Name</th>
              <th style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:8px;text-align:left;">E-Mail</th>
              <th style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:8px;text-align:left;">Unterkunft</th>
              <th style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:8px;text-align:left;">Frist</th>
            </tr>
            ${lines.join("")}
          </table>
        `),
      });

      // Flag setzen damit nicht nochmal benachrichtigt wird
      for (const r of overdueToNotify) {
        await supabase
          .from("reservations")
          .update({
            admin_notes: [r.admin_notes, "[overdue-notified]"]
              .filter(Boolean)
              .join(" "),
          })
          .eq("id", r.id);
      }

      overdueNotifications = overdueToNotify.length;
    }
  }

  // 3. Sicherheitsnetz: freie Häuser an die Warteliste vergeben, falls es vorher nicht geklappt hat
  const promoted = await promoteFromWaitlist(supabase);
  if (promoted.length > 0) revalidatePath("/", "layout");

  return NextResponse.json({
    ok: true,
    reminders,
    overdueNotifications,
    promoted: promoted.length,
    timestamp: new Date().toISOString(),
  });
}
