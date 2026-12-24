import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { emailLayout, paymentReminderEmail } from "@/lib/email/templates";
import { ADMIN_EMAIL } from "@/lib/email/resend";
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
    for (const r of soonExpiring) {
      if (r.admin_notes?.includes("[reminder-sent]")) continue;

      const ht = r.house as unknown as { house_type: { name: string } };
      const ev = r.event as unknown as {
        bank_account_holder: string;
        bank_iban: string;
        bank_bic: string | null;
      };

      const email = paymentReminderEmail({
        firstName: r.contact_first_name,
        contactGender: (r as unknown as { contact_gender: string | null }).contact_gender ?? null,
        houseTypeName: ht.house_type.name,
        totalPrice: r.total_price,
        paymentReference: r.payment_reference,
        expiresAt: r.expires_at,
        bankAccountHolder: ev.bank_account_holder,
        bankIban: ev.bank_iban,
        bankBic: ev.bank_bic,
      });

      sendEmail({ to: r.contact_email, ...email }).catch(console.error);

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
      const lines = overdueToNotify.map((r) => {
        const ht = r.house as unknown as { house_type: { name: string } };
        const expiryDate = new Date(r.expires_at).toLocaleDateString("de-DE");
        return `<tr>
          <td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;padding:6px;border-bottom:1px solid #eee;">${escapeHtml(r.contact_first_name)} ${escapeHtml(r.contact_last_name)}</td>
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

  return NextResponse.json({
    ok: true,
    reminders,
    overdueNotifications,
    timestamp: new Date().toISOString(),
  });
}
