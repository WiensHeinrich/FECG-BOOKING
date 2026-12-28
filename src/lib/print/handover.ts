import {
  DEPARTURE_CHECKLIST,
  HOUSE_HINTS,
  RESORT,
  RETURN_CHECKS,
  SITE_HINTS,
} from "@/lib/config/handover";
import { siteConfig } from "@/lib/config/site";
import { ARRIVAL_TIME_LONG, DEPARTURE_TIME_LONG } from "@/lib/config/stay-times";
import { countPeople, familiesOf, familyTitle, isPaid, peopleLabel, type OccupancyReservation } from "@/lib/occupancy";
import { markedPlanSvg } from "@/lib/print/site-plan-svg";
import type { Event } from "@/lib/types/database";
import { houseLabel } from "@/lib/utils/format";
import { escapeHtml as esc } from "@/lib/utils/html";

/** familie = Infoblatt ohne Unterschriften (2 Seiten je Haus), leitung = Übergabeprotokoll (1 Seite je Haus) */
export type HandoverKind = "familie" | "leitung";

/** Angaben, die die Leitung vor dem Drucken einträgt. Leere Felder werden zu Linien zum Ausfüllen */
export interface HandoverDetails {
  contactName: string;
  contactPhone: string;
  wifiPassword: string;
  /** Beginn der Nachtruhe, zum Beispiel "22 Uhr". Leer = Linie zum Ausfüllen */
  quietTime: string;
}

const TITLES: Record<HandoverKind, string> = {
  familie: "Mappe für die Familien",
  leitung: "Mappe für die Freizeitleitung",
};

const line = (width: string) => `<span class="line" style="width:${width}"></span>`;
const orLine = (value: string, width: string) => (value ? esc(value) : line(width));
const box = `<span class="box"></span>`;
/** Zahl und Wort bleiben in einer Zeile: "12:00 Uhr", "2 Stockbettzimmer" */
const keep = (text: string) => esc(text).replace(/(\d) /g, "$1&nbsp;");

function longDay(date: string) {
  return new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function head(event: Event, title: string) {
  return `<header>
    <img src="/logo.png" alt="FECG Trossingen">
    <div><strong>${esc(event.title)}</strong><br>${esc(title)}</div>
  </header>`;
}

function infoPages(event: Event, r: OccupancyReservation, d: HandoverDetails) {
  const families = familiesOf(r);
  const split = families.length > 1;
  // Nur eine Zahl eingetragen (22 oder 22:30): "Uhr" ergänzen
  const quiet = d.quietTime === "" || /^\d{1,2}([:.]\d{2})?$/.test(d.quietTime)
    ? `${orLine(d.quietTime, "14mm")} Uhr`
    : esc(d.quietTime);
  return `<article class="page">
    ${head(event, "Eure Mappe zur Anreise")}
    <div class="hero">
      <div class="house">
        <small>Eure Unterkunft</small>
        <strong>${esc(houseLabel(r.house))}</strong>
        ${houseLabel(r.house) === r.house.house_type.name ? "" : `<span>${esc(r.house.house_type.name)}</span>`}
      </div>
      <div class="people">
        <h1>Herzlich willkommen,<br>${esc(familyTitle(r))}!</h1>
        <div class="names${split ? " split" : ""}">
          ${families
            .map(
              (f) => `<div>${split ? `<b>Familie ${esc(f.lastName)}</b>` : ""}<ul>${f.guests
                .map((g) => `<li>${esc(g.first_name)} ${esc(g.last_name)}</li>`)
                .join("")}</ul></div>`
            )
            .join("")}
        </div>
      </div>
    </div>
    <div class="map">${markedPlanSvg(r.house)}</div>
    <div class="facts">
      <div><small>Anreise</small><strong>${esc(longDay(event.start_date))}</strong><br>${keep(ARRIVAL_TIME_LONG)}</div>
      <div><small>Abreise</small><strong>${esc(longDay(event.end_date))}</strong><br>${keep(DEPARTURE_TIME_LONG)}</div>
      <div><small>Freizeitleitung</small><strong>${orLine(d.contactName, "100%")}</strong><br>Tel. ${orLine(d.contactPhone, "70%")}</div>
      <div><small>WLAN</small><strong>Passwort</strong><br>${orLine(d.wifiPassword, "100%")}</div>
    </div>
  </article>
  <article class="page info">
    ${head(event, `${houseLabel(r.house)} · Gut zu wissen`)}
    <div class="sos">
      <div><strong>Notfall: 112</strong><br>Feuerwehr und Rettungsdienst</div>
      <div><strong>Adresse für den Notruf</strong><br>${esc(RESORT.name)}, ${esc(houseLabel(r.house))}<br>${RESORT.address.map(esc).join("<br>")}</div>
      <div><strong>Danach gleich anrufen</strong><br>Freizeitleitung: ${orLine(d.contactPhone, "24mm")}<br>Rezeption: ${esc(RESORT.phone)}</div>
    </div>
    <div class="cols">
      <section>
        <h2>In eurer Unterkunft</h2>
        <ul class="hints">${HOUSE_HINTS.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      </section>
      <section>
        <h2>Auf dem Gelände</h2>
        <ul class="hints"><li>Nachtruhe ist ab ${quiet}. Bitte seid dann auch draußen und auf der Terrasse leise.</li>${SITE_HINTS.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      </section>
    </div>
    <div class="notice"><strong>Etwas ist kaputt oder passt nicht?</strong><br>Schaut euch nach der Ankunft kurz im Haus um und meldet es bitte gleich der Freizeitleitung, auch Kleinigkeiten. Das gilt auch, wenn ein Schlüssel verloren geht.</div>
    <section class="departure">
      <h2>Eure Checkliste für die Abreise</h2>
      <p>${keep(longDay(event.end_date))}, ${keep(DEPARTURE_TIME_LONG)}. Eine Person aus eurem Haus kommt dann zur Schlüsselrückgabe.</p>
      <ul>${DEPARTURE_CHECKLIST.map((c) => `<li>${box}<span>${esc(c)}</span></li>`).join("")}</ul>
    </section>
    <p class="verse">Wie gut und schön ist es, wenn Geschwister einträchtig beieinander sind. <span>nach Psalm 133,1</span></p>
    <footer>${esc(siteConfig.church)} · ${esc(event.contact_email)}</footer>
  </article>`;
}

function signatures(family: string) {
  return `<div class="sign">
    <div>${line("100%")}<small>Datum, Uhrzeit</small></div>
    <div>${line("100%")}<small>Unterschrift ${esc(family)}</small></div>
    <div>${line("100%")}<small>Unterschrift Freizeitleitung</small></div>
  </div>`;
}

function protocolPage(event: Event, r: OccupancyReservation, d: HandoverDetails) {
  const count = countPeople(r.guests, event.start_date);
  const family = familyTitle(r);
  const typeName = r.house.house_type.name;
  return `<article class="page protocol">
    ${head(event, "Für die Freizeitleitung · Übergabeprotokoll")}
    <div class="top">
      <div>
        <h1>${esc(houseLabel(r.house))}</h1>
        <table class="data">
          ${houseLabel(r.house) === typeName ? "" : `<tr><td>Unterkunft</td><td>${esc(typeName)}</td></tr>`}
          <tr><td>Übernommen von</td><td><strong>${esc(family)}</strong></td></tr>
          <tr><td>Kontaktperson</td><td>${esc(r.contact_first_name)} ${esc(r.contact_last_name)}${r.contact_phone ? `, Tel. ${esc(r.contact_phone)}` : ""}</td></tr>
          <tr><td>Angemeldet</td><td>${count.total} ${count.total === 1 ? "Person" : "Personen"} (${esc(peopleLabel(count))})</td></tr>
          <tr><td>Angereist</td><td>${line("16mm")} Personen</td></tr>
          <tr><td>Zahlung</td><td>${isPaid(r) ? "<strong>vollständig eingegangen</strong>" : `<strong class="open">noch nicht vollständig eingegangen</strong>`}</td></tr>
        </table>
      </div>
      <div class="mini">${markedPlanSvg(r.house)}</div>
    </div>
    <section>
      <h2><span>1</span>Schlüsselübergabe bei der Anreise</h2>
      <p class="keys">Schlüssel erhalten: Anzahl ${line("14mm")} Nummer ${line("40mm")}</p>
      <p class="statement">Wir haben die oben genannten Schlüssel erhalten. Wir gehen sorgsam mit Schlüsseln und Unterkunft um und geben die Schlüssel nicht an andere weiter.</p>
      <div class="notice"><strong>Etwas ist kaputt oder passt nicht?</strong><br>Bitte gleich nach der Ankunft bei der Freizeitleitung melden${d.contactPhone ? `, Tel. ${esc(d.contactPhone)}` : ""}. Das gilt auch, wenn ein Schlüssel verloren geht.</div>
      ${signatures("der Familie")}
    </section>
    <section>
      <h2 class="reports">Gemeldete Mängel <small>trägt die Freizeitleitung ein</small></h2>
      <table class="reported"><thead><tr><th>Wann</th><th>Was</th><th>Erledigt</th></tr></thead>
      <tbody>${`<tr><td></td><td></td><td>${box}</td></tr>`.repeat(2)}</tbody></table>
    </section>
    <section>
      <h2><span>2</span>Rückgabe bei der Abreise</h2>
      <p class="keys">Schlüssel zurück: Anzahl ${line("14mm")}</p>
      <ul class="ticks">${RETURN_CHECKS.map((c) => `<li>${box}${esc(c)}</li>`).join("")}</ul>
      <p class="damage">Neue Schäden: ${box} keine ${box} folgende: ${line("112mm")}</p>
      <p class="damage">${line("100%")}</p>
      ${signatures("der Familie")}
    </section>
  </article>`;
}

/**
 * Unterlagen zur Hausübergabe, je Haus: für die Familie ein Infoblatt mit markiertem Haus (Vorder- und
 * Rückseite), für die Freizeitleitung das Übergabeprotokoll mit Unterschriften.
 */
export function handoverHtml(
  event: Event,
  reservations: OccupancyReservation[],
  kind: HandoverKind,
  details: HandoverDetails
): string {
  const pages = reservations
    .map((r) => (kind === "familie" ? infoPages(event, r, details) : protocolPage(event, r, details)))
    .join("");
  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${TITLES[kind]} – ${esc(event.title)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.4; color: #1f2d28; background: #ddd; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .page { position: relative; width: 210mm; height: 297mm; padding: 11mm 13mm; margin: 6mm auto; background: #fff; overflow: hidden; break-after: page; }
    .page:last-of-type { break-after: auto; }
    @media print { body { background: #fff; } .page { margin: 0; } }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1mm solid #00ADD6; padding-bottom: 3mm; margin-bottom: 5mm; }
    header img { height: 13mm; }
    header div { text-align: right; font-size: 10pt; color: #4b5a54; }
    header strong { font-size: 12pt; color: #1f2d28; }
    h1 { font-size: 18pt; line-height: 1.2; }
    h2 { font-size: 13pt; margin-bottom: 2mm; color: #006c87; }
    ul { list-style: none; }
    small { font-size: 9pt; color: #4b5a54; }
    .line { display: inline-block; border-bottom: .3mm solid #333; height: 4.6mm; vertical-align: baseline; }
    .box { display: inline-block; flex: none; width: 4mm; height: 4mm; border: .4mm solid #333; border-radius: .6mm; vertical-align: -.6mm; }
    .hero { display: flex; gap: 6mm; align-items: stretch; min-height: 42mm; margin-bottom: 4mm; }
    .house { flex: none; width: 58mm; background: #006c87; color: #fff; border-radius: 3mm; padding: 5mm; display: flex; flex-direction: column; justify-content: center; }
    .house small { color: #fff; font-size: 10pt; }
    .house strong { font-size: 25pt; line-height: 1.1; margin: 1mm 0; }
    .people { flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .names { margin-top: 2.5mm; font-size: 10pt; }
    .names ul { columns: 2; column-gap: 6mm; }
    .names.split { display: flex; gap: 6mm; }
    .names.split > div { flex: 1; }
    .names.split ul { columns: 1; }
    .map { margin-bottom: 4mm; border: .3mm solid #cfd6d2; border-radius: 3mm; overflow: hidden; }
    .facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
    .facts > div { background: #eef5f2; border-radius: 2mm; padding: 3mm; font-size: 10pt; }
    .facts small { display: block; margin-bottom: .5mm; }
    .sos { display: grid; grid-template-columns: 1fr 1.6fr 1.3fr; gap: 5mm; border: .6mm solid #c8321e; border-radius: 3mm; padding: 4mm; font-size: 10pt; margin-bottom: 6mm; }
    .sos strong { color: #a8281c; }
    .sos > div:first-child strong { font-size: 14pt; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; }
    .hints li { padding-left: 4.5mm; position: relative; margin-bottom: 1.8mm; }
    .hints li::before { content: ""; position: absolute; left: 0; top: 2mm; width: 1.8mm; height: 1.8mm; border-radius: 50%; background: #00ADD6; }
    .departure { background: #eef5f2; border-radius: 3mm; padding: 5mm; margin-top: 5mm; }
    .departure ul { columns: 2; column-gap: 7mm; margin-top: 3mm; }
    .departure li { display: flex; gap: 2.5mm; align-items: flex-start; break-inside: avoid; padding-bottom: 2.4mm; }
    .departure .box { margin-top: .6mm; background: #fff; }
    .verse { text-align: center; margin-top: 6mm; font-style: italic; }
    .verse span { display: block; font-style: normal; font-size: 9pt; color: #4b5a54; }
    footer { position: absolute; bottom: 9mm; left: 13mm; right: 13mm; text-align: center; font-size: 9pt; color: #4b5a54; }
    .info, .protocol { font-size: 10.5pt; }
    .protocol h1 { font-size: 24pt; margin-bottom: 2mm; color: #006c87; }
    .protocol header { margin-bottom: 4mm; }
    .protocol section { border-top: .3mm solid #b9c4bf; padding-top: 3mm; margin-top: 3mm; }
    .protocol h2 span { display: inline-block; width: 7mm; height: 7mm; line-height: 7mm; margin-right: 2.5mm; border-radius: 50%; background: #006c87; color: #fff; text-align: center; font-size: 11pt; }
    .top { display: flex; gap: 6mm; justify-content: space-between; }
    .top > div:first-child { flex: 1; }
    .mini { flex: none; width: 66mm; border: .3mm solid #cfd6d2; border-radius: 2mm; overflow: hidden; align-self: flex-start; }
    .data td { padding: 1mm 4mm 1mm 0; vertical-align: top; }
    .data td:first-child { color: #4b5a54; white-space: nowrap; }
    .open { color: #a8281c; }
    .keys { margin: 2.5mm 0; font-weight: bold; }
    .notice { background: #fff4d6; border: .4mm solid #e0a92e; border-radius: 2mm; padding: 3mm 4mm; margin-top: 4mm; }
    .reports small { font-weight: normal; margin-left: 2mm; }
    .reported { width: 100%; border-collapse: collapse; }
    .reported th { text-align: left; font-size: 9pt; background: #eef5f2; padding: 1.5mm 2mm; }
    .reported td { height: 8mm; border-bottom: .2mm solid #b9c4bf; padding: 1.8mm 2mm; }
    .reported th:first-child { width: 32mm; }
    .reported th:last-child, .reported td:last-child { width: 22mm; text-align: center; }
    .statement { margin: 3mm 0 0; }
    .sign { display: grid; grid-template-columns: 1fr 1.5fr 1.5fr; gap: 6mm; margin-top: 10mm; }
    .sign .line { display: block; height: 0; margin-bottom: 1mm; }
    .ticks { display: grid; grid-template-columns: repeat(4, auto); gap: 2.5mm 5mm; justify-content: space-between; margin: 3mm 0 4mm; font-size: 10pt; }
    .ticks .box, .damage .box { margin-right: 1.8mm; }
    .damage { margin-top: 2.5mm; }
    .damage .box:not(:first-child) { margin-left: 3mm; }
  </style>
</head>
<body>
  ${pages || `<article class="page"><p>Keine belegten Häuser.</p></article>`}
  <script>window.onload = function () { window.print(); }</script>
</body>
</html>`;
}
