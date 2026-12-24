import { helpAreaLabels } from "@/lib/config/help-areas";

// E-Mail Templates als HTML-Strings
// Einfach und robust - kein React-Email nötig

// HTML-Escape für alle Nutzereingaben, damit nichts ungewollt als HTML gerendert wird
function esc(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Outlook übernimmt Schrift und Abstände nicht aus umgebenden Elementen. Deshalb bekommt jede
// Tabellenzelle die Schrift direkt, und Kästen und Knöpfe sind Tabellen statt div-Elemente.
// 16px entspricht Arial 12 Punkt.
const FONT = "font-family: Arial, Helvetica, sans-serif;";
const TEXT = `${FONT} font-size: 16px; line-height: 1.5; color: #1a1a1a;`;
const SMALL = `${FONT} font-size: 14px; line-height: 1.5; color: #666666;`;
const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://fecg-trossingen-gemeindefreizeit.de").replace(/\/$/, "");

/** Rahmen aller Mails: Titel links, Logo rechts, Text in Arial 12, Fußzeile */
export function emailLayout(title: string, body: string) {
  return `<!--[if mso]><table role="presentation" width="640" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table ${TABLE} style="max-width: 640px; margin: 0 auto; background: #ffffff;">
      <tr><td style="${TEXT} padding: 24px 20px;">
        <table ${TABLE}>
          <tr>
            <td valign="middle" style="${FONT} font-size: 22px; line-height: 1.3; font-weight: bold; color: #00ADD6; border-bottom: 3px solid #00ADD6; padding: 0 12px 14px 0;">${title}</td>
            <td valign="middle" align="right" width="130" style="border-bottom: 3px solid #00ADD6; padding: 0 0 14px;"><img src="${SITE_URL}/logo-mail.png" width="130" alt="FECG Trossingen" style="display: block; border: 0; width: 130px; height: auto;"></td>
          </tr>
          <tr><td colspan="2" height="20" style="font-size: 1px; line-height: 20px;">&nbsp;</td></tr>
        </table>
        ${body}
        <table ${TABLE}>
          <tr><td height="28" style="font-size: 1px; line-height: 28px;">&nbsp;</td></tr>
          <tr><td align="center" style="${SMALL} border-top: 1px solid #e5e5e5; padding-top: 16px;">Mit freundlichen Grüßen<br/>Das Organisationsteam<br/>FECG Trossingen e.V. &middot; Gemeindefreizeit</td></tr>
        </table>
      </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->`;
}

/** Abstand nach einem Kasten, den auch Outlook beachtet */
const GAP = `<table ${TABLE}><tr><td height="16" style="font-size: 1px; line-height: 16px;">&nbsp;</td></tr></table>`;

/** Grauer Kasten */
function card(content: string) {
  return `<table ${TABLE}><tr><td bgcolor="#f5f7f8" style="${TEXT} background: #f5f7f8; border-radius: 8px; padding: 18px;">${content}</td></tr></table>${GAP}`;
}

/** Hellblauer Kasten mit blauem Rand links */
function highlight(content: string) {
  return `<table ${TABLE}><tr><td bgcolor="#e8f7fb" style="${TEXT} background: #e8f7fb; border-left: 4px solid #00ADD6; border-radius: 0 8px 8px 0; padding: 18px 16px;">${content}</td></tr></table>${GAP}`;
}

function hello(text: string) {
  return `<h2 style="${FONT} font-size: 20px; line-height: 1.3; color: #1a1a1a; margin: 0 0 12px;">${text},</h2>`;
}

function heading(text: string) {
  return `<h3 style="${FONT} font-size: 18px; line-height: 1.3; color: #00ADD6; margin: 0 0 10px;">${text}</h3>`;
}

function button(label: string, url: string, primary: boolean) {
  const color = primary ? "#ffffff" : "#1a1a1a";
  const background = primary ? "#006d85" : "#ffffff";
  const border = primary ? "#006d85" : "#8a9a94";
  return `<table role="presentation" align="left" cellpadding="0" cellspacing="0" border="0" style="margin: 0 12px 12px 0;"><tr><td align="center" bgcolor="${background}" style="background: ${background}; border: 1px solid ${border}; border-radius: 8px; mso-padding-alt: 12px 20px;"><a href="${url}" style="${FONT} display: inline-block; padding: 12px 20px; font-size: 16px; line-height: 1.3; font-weight: bold; color: ${color}; text-decoration: none;">${label}</a></td></tr></table>`;
}

/** Knöpfe nebeneinander, auf dem Handy untereinander */
function buttons(...items: string[]) {
  return `<table ${TABLE}><tr><td style="padding-top: 8px;">${items.join("\n")}</td></tr></table>`;
}

function row(label: string, value: string) {
  return `<tr>
    <td valign="top" style="${TEXT} color: #666666; padding: 5px 12px 5px 0;">${label}</td>
    <td valign="top" align="right" style="${TEXT} font-weight: bold; text-align: right; padding: 5px 0; word-break: break-word;">${value}</td>
  </tr>`;
}

/** Zeile für lange Werte ohne Trennstelle: rutscht auf dem Handy als Ganzes unter die Bezeichnung */
function longRow(label: string, value: string) {
  return `<tr><td colspan="2" style="${TEXT} padding: 5px 0;">
    <table role="presentation" align="left" cellpadding="0" cellspacing="0" border="0"><tr><td style="${TEXT} color: #666666;">${label}</td></tr></table>
    <table role="presentation" align="right" cellpadding="0" cellspacing="0" border="0"><tr><td align="right" style="${TEXT} font-weight: bold; text-align: right;">${value}</td></tr></table>
  </td></tr>`;
}

function formatIban(iban: string) {
  return iban.replace(/\s/g, "").replace(/(.{4})/g, "$1 ").trim();
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function greeting(firstName: string, gender: string | undefined | null) {
  const name = esc(firstName);
  if (gender === "weiblich") return `Liebe ${name}`;
  if (gender === "maennlich") return `Lieber ${name}`;
  return `Liebe/r ${name}`;
}

function formatGender(gender: string | undefined | null) {
  if (gender === "maennlich") return "Männlich";
  if (gender === "weiblich") return "Weiblich";
  return "–";
}

function formatBirthDate(date: string | undefined | null) {
  if (!date) return "–";
  return new Date(date).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export interface PriceBreakdown {
  accommodationPrice: number | null;
  touristTax: number | null;
  extraBeds: number;
  extraBedTotal: number | null;
  nights: number | null;
}

/** Preiszeilen für E-Mails: Hauspreis, Zustellbetten, Kurtaxe, Gesamtbetrag */
function priceRows(totalPrice: number, breakdown?: PriceBreakdown | null) {
  if (!breakdown || breakdown.accommodationPrice === null || breakdown.accommodationPrice === undefined) {
    return row("Gesamtbetrag", `${formatEuro(totalPrice)}`);
  }
  const nights = breakdown.nights ?? 1;
  return [
    row("Hauspreis", formatEuro(breakdown.accommodationPrice)),
    breakdown.extraBeds > 0
      ? row(`Zustellbetten (${breakdown.extraBeds} x ${nights} ${nights === 1 ? "Tag" : "Tage"})`, formatEuro(breakdown.extraBedTotal ?? 0))
      : "",
    row(`Kurtaxe (${nights} ${nights === 1 ? "Tag" : "Tage"})`, formatEuro(breakdown.touristTax ?? 0)),
    row("Gesamtbetrag", `${formatEuro(totalPrice)}`),
  ].join("");
}

export interface GuestEmailData {
  first_name: string;
  last_name: string;
  birth_date?: string | null;
  is_child?: boolean;
  gender?: string | null;
  dietary_notes?: string | null;
  help_areas?: readonly string[] | null;
}

function renderGuestList(guests: GuestEmailData[]) {
  if (!guests || guests.length === 0) return "";

  return `
    ${card(`
      ${heading(`Angemeldete Gäste (${guests.length})`)}
      ${guests
        .map(
          (g, i) => `
        <table ${TABLE}><tr><td bgcolor="#ffffff" style="${TEXT} background: #ffffff; border: 1px solid #e5e5e5; border-radius: 6px; padding: 12px 16px;">
          <strong>${i + 1}. ${esc(g.first_name)} ${esc(g.last_name)}</strong>
          ${g.is_child ? ' <span style="background: #fef3c7; color: #92400e; padding: 1px 6px; border-radius: 3px; font-size: 11px;">Kind</span>' : ""}
          <div style="margin-top: 4px; font-size: 14px; color: #666666;">
            Geb.: ${formatBirthDate(g.birth_date)} · Geschlecht: ${formatGender(g.gender)}${g.dietary_notes ? ` · Hinweise: ${esc(g.dietary_notes)}` : ""}
          </div>${
            g.help_areas && g.help_areas.length > 0
              ? `
          <div style="margin-top: 2px; font-size: 14px; color: #666666;">Hilft mit: ${esc(helpAreaLabels(g.help_areas))}</div>`
              : ""
          }
        </td></tr><tr><td height="8" style="font-size: 1px; line-height: 8px;">&nbsp;</td></tr></table>`
        )
        .join("")}
    `)}`;
}

// 1. Reservierungsbestätigung (nach Buchung)
export function reservationConfirmationEmail(data: {
  firstName: string;
  lastName: string;
  contactEmail: string;
  contactPhone: string | null;
  contactGender: string | null;
  houseTypeName: string;
  houseLabel: string;
  totalPrice: number;
  breakdown?: PriceBreakdown | null;
  paymentReference: string;
  expiresAt: string;
  bankAccountHolder: string;
  bankIban: string;
  bankBic: string | null;
  confirmationUrl: string;
  guests: GuestEmailData[];
}) {
  const expiryDate = new Date(data.expiresAt).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return {
    subject: `Reservierung bestätigt - ${data.houseTypeName}`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Eure Reservierung wurde erfolgreich erstellt! Bitte überweist den Gesamtbetrag (Hauspreis und Kurtaxe) bis zum <strong>${expiryDate}</strong>.</p>

      ${card(`
        ${heading("Eure Reservierung")}
        <table ${TABLE}>
          ${row("Unterkunft", `${esc(data.houseTypeName)} - ${esc(data.houseLabel)}`)}
          ${priceRows(data.totalPrice, data.breakdown)}
          ${row("Gültig bis", expiryDate)}
        </table>
        <p style="margin: 12px 0 0; font-size: 14px; color: #666666;">Wir bemühen uns, euch genau dieses Haus zu geben. Ein Anspruch auf eine bestimmte Hausnummer besteht jedoch nicht, in Ausnahmefällen kann sich die Nummer noch ändern.</p>
      `)}

      ${card(`
        ${heading("Kontaktperson")}
        <table ${TABLE}>
          ${row("Name", `${esc(data.firstName)} ${esc(data.lastName)}`)}
          ${row("E-Mail", esc(data.contactEmail))}
          ${data.contactPhone ? row("Telefon", esc(data.contactPhone)) : ""}
          ${data.contactGender ? row("Geschlecht", formatGender(data.contactGender)) : ""}
        </table>
      `)}

      ${renderGuestList(data.guests)}

      ${highlight(`
        ${heading("Überweisungsdaten")}
        <table ${TABLE}>
          ${row("Empfänger", esc(data.bankAccountHolder))}
          ${row("IBAN", esc(formatIban(data.bankIban)))}
          ${data.bankBic ? row("BIC", esc(data.bankBic)) : ""}
          ${longRow("Verwendungszweck", esc(data.paymentReference))}
          ${row("Betrag", `${formatEuro(data.totalPrice)}`)}
        </table>
      `)}

      <p style="font-size: 14px; color: #666666;">
        Bitte gebt unbedingt den <strong>Verwendungszweck</strong> an, damit wir eure Zahlung zuordnen können.
      </p>

      ${buttons(
        button("Bestätigungsseite öffnen", data.confirmationUrl, true),
        button("Reservierung stornieren", `${data.confirmationUrl}#stornieren`, false)
      )}
    `),
  };
}

// 1b. Admin-Benachrichtigung bei neuer Reservierung
export function adminNewReservationEmail(data: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  contactGender: string | null;
  houseTypeName: string;
  totalPrice: number;
  breakdown?: PriceBreakdown | null;
  paymentReference: string;
  guests: GuestEmailData[];
}) {
  return {
    subject: `Neue Reservierung: ${data.firstName} ${data.lastName} - ${data.houseTypeName}`,
    html: emailLayout("Neue Reservierung eingegangen", `
      <p>Es wurde eine neue Reservierung erstellt:</p>

      ${card(`
        ${heading("Kontaktperson")}
        <table ${TABLE}>
          ${row("Name", `${esc(data.firstName)} ${esc(data.lastName)}`)}
          ${row("E-Mail", esc(data.email))}
          ${data.phone ? row("Telefon", esc(data.phone)) : ""}
          ${data.contactGender ? row("Geschlecht", formatGender(data.contactGender)) : ""}
          ${row("Unterkunft", esc(data.houseTypeName))}
          ${priceRows(data.totalPrice, data.breakdown)}
          ${longRow("Verwendungszweck", esc(data.paymentReference))}
        </table>
      `)}

      ${renderGuestList(data.guests)}
    `),
  };
}

// 2. Buchungsbestätigung (nach Zahlungseingang)
export function bookingConfirmedEmail(data: {
  firstName: string;
  contactGender: string | null;
  houseTypeName: string;
  houseLabel: string;
  totalPrice: number;
}) {
  return {
    subject: `Zahlung bestätigt - eure Buchung ist sicher!`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Eure Zahlung ist eingegangen. Eure Buchung ist damit bestätigt!</p>

      ${card(`
        <table ${TABLE}>
          ${row("Unterkunft", `${esc(data.houseTypeName)} - ${esc(data.houseLabel)}`)}
          ${row("Betrag", formatEuro(data.totalPrice))}
          ${row("Status", '<span style="color: #16a34a; font-weight: bold;">Bestätigt</span>')}
        </table>
      `)}

      <p>Wir freuen uns auf eine wunderbare und gesegnete Zeit!</p>
    `),
  };
}

// 3. Zahlungserinnerung (3 Tage vor Ablauf)
export function paymentReminderEmail(data: {
  firstName: string;
  contactGender: string | null;
  houseTypeName: string;
  totalPrice: number;
  paymentReference: string;
  expiresAt: string;
  bankAccountHolder: string;
  bankIban: string;
  bankBic: string | null;
}) {
  const expiryDate = new Date(data.expiresAt).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return {
    subject: `Erinnerung: Zahlung bis ${expiryDate} fällig`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Eure Reservierung für <strong>${esc(data.houseTypeName)}</strong> läuft am <strong>${expiryDate}</strong> ab. Bitte überweist den Betrag rechtzeitig, damit eure Buchung nicht verfällt.</p>

      ${highlight(`
        ${heading("Überweisungsdaten")}
        <table ${TABLE}>
          ${row("Empfänger", esc(data.bankAccountHolder))}
          ${row("IBAN", esc(formatIban(data.bankIban)))}
          ${data.bankBic ? row("BIC", esc(data.bankBic)) : ""}
          ${longRow("Verwendungszweck", esc(data.paymentReference))}
          ${row("Betrag", `${formatEuro(data.totalPrice)}`)}
        </table>
      `)}
    `),
  };
}

// 4. Warteliste-Bestätigung (an den Gast)
export function waitlistConfirmationEmail(data: {
  firstName: string;
  contactGender: string | null;
  houseTypeName: string;
  position: number;
  guests: GuestEmailData[];
}) {
  return {
    subject: `Warteliste bestätigt - ${data.houseTypeName} (Platz ${data.position})`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Ihr wurdet erfolgreich auf die <strong>Warteliste</strong> für <strong>${esc(data.houseTypeName)}</strong> gesetzt.</p>

      ${card(`
        ${heading("Euer Platz auf der Warteliste")}
        <table ${TABLE}>
          ${row("Unterkunftstyp", esc(data.houseTypeName))}
          ${row("Position", `Platz ${data.position}`)}
        </table>
      `)}

      ${renderGuestList(data.guests)}

      ${highlight(`
        <p style="margin: 0;"><strong>Wie geht es weiter?</strong></p>
        <p style="margin: 8px 0 0 0;">Sobald eine Unterkunft dieses Typs frei wird, benachrichtigen wir euch und überführen eure Anmeldung in eine verbindliche Reservierung. Ihr erhaltet dann eine E-Mail mit allen Zahlungsdaten.</p>
      `)}
    `),
  };
}

// 5. Warteliste-Benachrichtigung (an Admin)
export function adminNewWaitlistEmail(data: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  contactGender: string | null;
  houseTypeName: string;
  position: number;
  guestCount: number;
  guests: GuestEmailData[];
}) {
  return {
    subject: `Neue Warteliste: ${data.firstName} ${data.lastName} - ${data.houseTypeName} (Platz ${data.position})`,
    html: emailLayout("Neuer Warteliste-Eintrag", `
      <p>Es wurde ein neuer Warteliste-Eintrag erstellt:</p>

      ${card(`
        ${heading("Kontaktperson")}
        <table ${TABLE}>
          ${row("Name", `${esc(data.firstName)} ${esc(data.lastName)}`)}
          ${row("E-Mail", esc(data.email))}
          ${data.phone ? row("Telefon", esc(data.phone)) : ""}
          ${data.contactGender ? row("Geschlecht", formatGender(data.contactGender)) : ""}
          ${row("Unterkunftstyp", esc(data.houseTypeName))}
          ${row("Gästeanzahl", String(data.guestCount))}
          ${row("Warteliste-Position", `Platz ${data.position}`)}
        </table>
      `)}

      ${renderGuestList(data.guests)}
    `),
  };
}

// 6. Stornierungsbenachrichtigung (an den Gast)
export function cancellationEmail(data: {
  firstName: string;
  contactGender: string | null;
  houseTypeName: string;
  reason: string;
}) {
  return {
    subject: `Reservierung storniert - ${data.houseTypeName}`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Eure Reservierung für <strong>${esc(data.houseTypeName)}</strong> wurde leider storniert.</p>

      ${highlight(`
        <p style="margin: 0;"><strong>Grund der Stornierung:</strong></p>
        <p style="margin: 8px 0 0 0;">${esc(data.reason)}</p>
      `)}

      <p>Falls ihr Fragen habt, wendet euch bitte an das Organisationsteam.</p>
      <p>Falls noch Unterkünfte verfügbar sind, könnt ihr euch gerne erneut anmelden.</p>
    `),
  };
}

// 7. Reservierung abgelaufen
export function reservationExpiredEmail(data: {
  firstName: string;
  contactGender: string | null;
  houseTypeName: string;
}) {
  return {
    subject: `Reservierung abgelaufen - ${data.houseTypeName}`,
    html: emailLayout("FECG Gemeindefreizeit 2027", `
      ${hello(greeting(data.firstName, data.contactGender))}
      <p>Leider ist eure Reservierung für <strong>${esc(data.houseTypeName)}</strong> abgelaufen, da keine Zahlung eingegangen ist.</p>
      <p>Falls noch Unterkünfte verfügbar sind, könnt ihr euch gerne erneut anmelden.</p>
    `),
  };
}
