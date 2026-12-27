import type { Event, Guest, House, HouseType, Reservation, ReservationShare } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/format";
import { escapeHtml as esc } from "@/lib/utils/html";

export type PaymentReservation = Reservation & {
  house: House & { house_type: HouseType };
  guests: Guest[];
  shares: ReservationShare[];
};

/** Eine erwartete Überweisung. Zahlen zwei Familien getrennt, sind es zwei Einträge. */
interface Payment {
  r: PaymentReservation;
  firstName: string;
  lastName: string;
  phone: string | null;
  reference: string;
  amount: number;
  guests: number;
  paid: boolean;
  paidAt: string | null;
  note: string | null;
}

function paymentsOf(r: PaymentReservation): Payment[] {
  if (r.shares.length === 0) {
    return [
      {
        r,
        firstName: r.contact_first_name,
        lastName: r.contact_last_name,
        phone: r.contact_phone,
        reference: r.payment_reference,
        amount: Number(r.total_price),
        guests: r.guests.length,
        paid: r.payment_status === "eingegangen",
        paidAt: r.payment_confirmed_at,
        note: null,
      },
    ];
  }
  return r.shares.map((s) => {
    const other = r.shares.find((o) => o.payer !== s.payer);
    return {
      r,
      firstName: s.first_name,
      lastName: s.last_name,
      phone: s.payer === 1 ? r.contact_phone : null,
      reference: s.payment_reference,
      amount: s.amount,
      guests: r.guests.filter((g) => (g.payer ?? 1) === s.payer).length,
      paid: s.paid_at !== null,
      paidAt: s.paid_at,
      note: other
        ? `Zahlt getrennt, teilt mit ${other.first_name} ${other.last_name}${other.paid_at ? " (bezahlt)" : " (offen)"}`
        : null,
    };
  });
}

function day(value: string | null | undefined) {
  if (!value) return "–";
  return new Date(value).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });
}

const sum = (list: Payment[]) => list.reduce((total, p) => total + p.amount, 0);

/**
 * Zahlungsliste für die Buchhaltung: erst offene, dann bezahlte Reservierungen, dazu
 * stornierte Buchungen, für die schon Geld eingegangen ist. Mit Kästchen zum Abhaken.
 * Zahlen zwei Familien getrennt, steht jede Zahlung in einer eigenen Zeile.
 */
export function paymentListHtml(event: Event, reservations: PaymentReservation[], now: Date): string {
  const sorted = reservations
    .flatMap(paymentsOf)
    .sort(
      (a, b) => a.lastName.localeCompare(b.lastName, "de") || a.firstName.localeCompare(b.firstName, "de")
    );
  const active = sorted.filter((p) => p.r.status === "reserviert" || p.r.status === "bestaetigt");
  const paid = active.filter((p) => p.paid);
  const open = active.filter((p) => !p.paid);
  const refund = sorted.filter(
    (p) => (p.r.status === "storniert" || p.r.status === "abgelaufen") && p.paid
  );

  const table = (
    title: string,
    list: Payment[],
    dateLabel: string,
    dateCell: (p: Payment) => string
  ) => `<section>
    <h2>${title} (${list.length})</h2>
    ${
      list.length === 0
        ? `<p class="empty">Keine Einträge.</p>`
        : `<table>
      <thead><tr>
        <th class="check">Geprüft</th><th>Name</th><th>Verwendungszweck</th><th>Unterkunft</th>
        <th>${dateLabel}</th><th class="amount">Betrag</th>
      </tr></thead>
      <tbody>
        ${list
          .map(
            (p) => `<tr>
          <td class="check"><span class="box"></span></td>
          <td><strong>${esc(p.lastName)}, ${esc(p.firstName)}</strong>${
            p.phone ? `<br><small>Tel. ${esc(p.phone)}</small>` : ""
          }${p.note ? `<br><small>${esc(p.note)}</small>` : ""}</td>
          <td>${esc(p.reference)}</td>
          <td>${esc(p.r.house.house_type.name)}<br><small>${esc(p.r.house.label || `Haus ${p.r.house.house_number}`)} · ${
            p.guests
          } ${p.guests === 1 ? "Gast" : "Gäste"}</small></td>
          <td>${dateCell(p)}</td>
          <td class="amount"><strong>${formatCurrency(p.amount)}</strong></td>
        </tr>`
          )
          .join("")}
        <tr class="sum"><td colspan="5">Summe ${title}</td><td class="amount">${formatCurrency(sum(list))}</td></tr>
      </tbody>
    </table>`
    }
  </section>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Zahlungsliste – ${esc(event.title)}</title>
  <style>
    @page { size: A4; margin: 14mm 12mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.4; color: #1a1a1a; padding: 16px; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #00ADD6; padding-bottom: 8px; margin-bottom: 12px; }
    h1 { font-size: 18px; }
    h2 { font-size: 14px; margin-bottom: 6px; break-after: avoid; }
    header p, small, .empty, .note { color: #555; font-size: 10px; }
    .totals { display: flex; gap: 12px; margin-bottom: 8px; }
    .totals div { flex: 1; border: 1px solid #ccc; border-radius: 4px; padding: 6px 10px; }
    .totals strong { display: block; font-size: 15px; }
    section { margin-top: 16px; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th { text-align: left; font-size: 10px; background: #f0f0f0; border-bottom: 1px solid #999; padding: 5px 6px; }
    td { border-bottom: 1px solid #ddd; padding: 5px 6px; vertical-align: top; }
    .check { width: 52px; text-align: center; }
    .box { display: inline-block; width: 13px; height: 13px; border: 1.5px solid #333; }
    .amount { text-align: right; white-space: nowrap; }
    .sum td { font-weight: bold; border-top: 1.5px solid #333; border-bottom: 0; }
    .late { font-weight: bold; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Zahlungsliste</h1>
      <p>${esc(event.title)} · FECG Trossingen e.V.</p>
    </div>
    <p>Stand ${day(now.toISOString())}</p>
  </header>
  <div class="totals">
    <div>Gesamt (${active.length})<strong>${formatCurrency(sum(active))}</strong></div>
    <div>Bezahlt (${paid.length})<strong>${formatCurrency(sum(paid))}</strong></div>
    <div>Noch offen (${open.length})<strong>${formatCurrency(sum(open))}</strong></div>
  </div>
  <p class="note">Konto: ${esc(event.bank_account_holder)} · IBAN ${esc(event.bank_iban)}</p>
  ${table("Noch offen", open, "Zahlbar bis", (p) =>
    new Date(p.r.expires_at) < now
      ? `<span class="late">${day(p.r.expires_at)}<br>Frist abgelaufen</span>`
      : day(p.r.expires_at)
  )}
  ${table("Bezahlt", paid, "Eingetragen am", (p) => day(p.paidAt))}
  ${
    refund.length > 0
      ? table("Storniert, aber bezahlt: Rückzahlung prüfen", refund, "Storniert am", (p) => day(p.r.cancelled_at))
      : ""
  }
  <script>window.onload = function () { window.print(); }</script>
</body>
</html>`;
}
