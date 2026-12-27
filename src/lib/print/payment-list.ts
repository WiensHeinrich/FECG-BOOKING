import type { Event, Guest, House, HouseType, Reservation, ReservationShare } from "@/lib/types/database";
import { formatCurrency, houseLabel } from "@/lib/utils/format";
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
  guests: Guest[];
  paid: boolean;
  paidAt: string | null;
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
        guests: r.guests,
        paid: r.payment_status === "eingegangen",
        paidAt: r.payment_confirmed_at,
      },
    ];
  }
  return [...r.shares]
    .sort((a, b) => a.payer - b.payer)
    .map((s) => ({
      r,
      firstName: s.first_name,
      lastName: s.last_name,
      phone: s.payer === 1 ? r.contact_phone : null,
      reference: s.payment_reference,
      amount: s.amount,
      guests: r.guests.filter((g) => (g.payer ?? 1) === s.payer),
      paid: s.paid_at !== null,
      paidAt: s.paid_at,
    }));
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

/** Ein Haus mit allen Zahlungen, bei zwei Familien stehen beide untereinander */
function houseBlock(r: PaymentReservation, payments: Payment[], statusCell: (p: Payment) => string) {
  const split = payments.length > 1;
  return `<tbody>
    ${payments
      .map(
        (p, i) => `<tr>
      ${
        i === 0
          ? `<td rowspan="${payments.length}"><strong>${esc(houseLabel(r.house))}</strong>${
              split
                ? `<br><small>2 Familien,<br>zahlen getrennt<br>zusammen ${formatCurrency(sum(payments))}</small>`
                : ""
            }</td>`
          : ""
      }
      <td class="check"><span class="box"></span></td>
      <td><strong>${esc(p.lastName)}, ${esc(p.firstName)}</strong>${
        p.phone ? `<br><small>Tel. ${esc(p.phone)}</small>` : ""
      }<br><small>für ${p.guests.length} ${p.guests.length === 1 ? "Gast" : "Gäste"}${
        split ? `: ${p.guests.map((g) => esc(`${g.first_name} ${g.last_name}`)).join(", ")}` : ""
      }</small></td>
      <td class="reference">${esc(p.reference)}</td>
      <td>${statusCell(p)}</td>
      <td class="amount"><strong>${formatCurrency(p.amount)}</strong></td>
    </tr>`
      )
      .join("")}
  </tbody>`;
}

/**
 * Zahlungsliste für die Buchhaltung, nach Unterkunftsart und Hausnummer sortiert, mit Kästchen
 * zum Abhaken. Ob offen oder bezahlt, steht bei jeder Zahlung, damit zwei Familien mit getrennter
 * Zahlung immer zusammenstehen. Am Ende stornierte Buchungen, für die schon Geld eingegangen ist.
 */
export function paymentListHtml(event: Event, reservations: PaymentReservation[], now: Date): string {
  const entries = reservations
    .map((r) => ({ r, payments: paymentsOf(r) }))
    .sort(
      (a, b) =>
        a.r.house.house_type.sort_order - b.r.house.house_type.sort_order ||
        a.r.house.house_number - b.r.house.house_number
    );
  const activeEntries = entries.filter((e) => e.r.status === "reserviert" || e.r.status === "bestaetigt");
  const active = activeEntries.flatMap((e) => e.payments);
  const paid = active.filter((p) => p.paid);
  const open = active.filter((p) => !p.paid);
  const refundEntries = entries
    .filter((e) => e.r.status === "storniert" || e.r.status === "abgelaufen")
    .map((e) => ({ r: e.r, payments: e.payments.filter((p) => p.paid) }))
    .filter((e) => e.payments.length > 0);

  const status = (p: Payment) => {
    if (p.paid) return `<strong class="paid">Bezahlt</strong><br><small>am ${day(p.paidAt)}</small>`;
    const late = new Date(p.r.expires_at) < now;
    return `<strong class="open">Offen</strong><br><small>${
      late ? `Frist abgelaufen<br>am ${day(p.r.expires_at)}` : `zahlbar bis ${day(p.r.expires_at)}`
    }</small>`;
  };

  const table = (title: string, list: typeof entries, statusCell: (p: Payment) => string) => {
    const payments = list.flatMap((e) => e.payments);
    const openSum = sum(payments.filter((p) => !p.paid));
    return `<section>
    <h2>${esc(title)}</h2>
    <table>
      <thead><tr>
        <th class="house">Haus</th><th class="check">Geprüft</th><th>Wer zahlt</th><th class="reference">Verwendungszweck</th>
        <th class="status">Status</th><th class="amount">Betrag</th>
      </tr></thead>
      ${list.map((e) => houseBlock(e.r, e.payments, statusCell)).join("")}
      <tbody><tr class="sum"><td colspan="5">Summe ${esc(title)}${
        openSum > 0 ? `, davon noch offen ${formatCurrency(openSum)}` : ""
      }</td><td class="amount">${formatCurrency(sum(payments))}</td></tr></tbody>
    </table>
  </section>`;
  };

  // Ein Abschnitt je Unterkunftsart, wie in der Verwaltung
  const types = new Map<string, typeof entries>();
  for (const e of activeEntries) {
    const id = e.r.house.house_type.id;
    types.set(id, [...(types.get(id) ?? []), e]);
  }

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
    tr, tbody { break-inside: avoid; }
    th { text-align: left; font-size: 10px; background: #f0f0f0; border-bottom: 1px solid #999; padding: 5px 6px; }
    td { border-bottom: 1px solid #ddd; padding: 5px 6px; vertical-align: top; }
    .check { width: 52px; text-align: center; }
    .box { display: inline-block; width: 13px; height: 13px; border: 1.5px solid #333; }
    .amount { text-align: right; white-space: nowrap; }
    .sum td { font-weight: bold; border-top: 1.5px solid #333; border-bottom: 0; }
    .house { width: 104px; }
    .status { width: 106px; }
    .reference { width: 206px; }
    td.reference { font-size: 10px; white-space: nowrap; }
    .paid { color: #2e7d4f; }
    .open { color: #a8281c; }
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
  ${
    types.size === 0
      ? `<p class="empty">Keine Einträge.</p>`
      : [...types.values()].map((list) => table(list[0].r.house.house_type.name, list, status)).join("")
  }
  ${
    refundEntries.length > 0
      ? table(
          "Storniert, aber bezahlt: Rückzahlung prüfen",
          refundEntries,
          (p) => `<strong>Storniert</strong><br><small>am ${day(p.r.cancelled_at)}</small>`
        )
      : ""
  }
  <script>window.onload = function () { window.print(); }</script>
</body>
</html>`;
}
