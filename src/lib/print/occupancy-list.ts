import {
  activeByHouse,
  countPeople,
  familiesOf,
  familyTitle,
  isPaid,
  notesOf,
  peopleLabel,
  type OccupancyReservation,
} from "@/lib/occupancy";
import { OCCUPANCY_COLORS, occupancyPlanSvg } from "@/lib/print/site-plan-svg";
import type { Event, Guest, House, HouseType } from "@/lib/types/database";
import { houseLabel } from "@/lib/utils/format";
import { escapeHtml as esc } from "@/lib/utils/html";
import { getAgeAtDate } from "@/lib/utils/pricing";

type HouseTypeWithHouses = HouseType & { houses: House[] };

const box = `<span class="box"></span>`;

/** Häuser ohne aktive Reservierung, je Unterkunftsart */
export function freeHouses(houseTypes: HouseTypeWithHouses[], active: OccupancyReservation[]) {
  const taken = new Set(active.map((r) => r.house_id));
  return houseTypes
    .map((type) => ({ type, houses: type.houses.filter((h) => h.is_available && !taken.has(h.id)) }))
    .filter((t) => t.houses.length > 0);
}

/**
 * Mappe für die Freizeitleitung: Lageplan mit Belegung, Häuser mit Bewohnern, Schlüsselliste
 * zum Abhaken, Hinweise der Gäste und alle Namen von A bis Z.
 */
export function occupancyListHtml(
  event: Event,
  houseTypes: HouseTypeWithHouses[],
  reservations: OccupancyReservation[],
  today: string
): string {
  const active = activeByHouse(reservations);
  const people = countPeople(active.flatMap((r) => r.guests), event.start_date);
  const free = freeHouses(houseTypes, active);
  const total = active.length + free.reduce((sum, t) => sum + t.houses.length, 0);
  const age = (g: Guest) => {
    const a = getAgeAtDate(g.birth_date, event.start_date);
    return a === null ? "?" : String(a);
  };

  const head = (title: string) => `<header>
    <div><h1>${title}</h1><p>${esc(event.title)} · für die Freizeitleitung</p></div>
    <p>Stand ${esc(today)}</p>
  </header>`;

  const residents = active
    .map(
      (r) => `<div class="card">
      <div>
      <h3>${esc(houseLabel(r.house))}</h3>
      <p><strong>${esc(familyTitle(r))}</strong></p>
      <p class="meta">${r.guests.length} Personen<br>${esc(peopleLabel(countPeople(r.guests, event.start_date)))}${
        r.contact_phone ? `<br>${esc(r.contact_first_name)} ${esc(r.contact_last_name)}<br>Tel. ${esc(r.contact_phone)}` : ""
      }</p>
      </div>
      <div>
      ${familiesOf(r)
        .map(
          (f, i, all) => `${all.length > 1 ? `<h4>Familie ${i + 1}: ${esc(f.lastName)}</h4>` : ""}<ol>${f.guests
            .map((g) => `<li><span>${esc(g.first_name)} ${esc(g.last_name)}</span><i>${age(g)}</i></li>`)
            .join("")}</ol>`
        )
        .join("")}
      </div>
    </div>`
    )
    .join("");

  const keyRows = active
    .map(
      (r) => `<tr>
      <td><strong>${esc(houseLabel(r.house))}</strong></td>
      <td>${esc(familyTitle(r))}<br><small>${r.guests.length} Personen${r.contact_phone ? `<br>Tel. ${esc(r.contact_phone)}` : ""}</small></td>
      <td>${isPaid(r) ? "bezahlt" : `<strong class="open">offen</strong>`}</td>
      <td class="c">${box}</td><td></td><td class="c">${box}</td><td class="c">${box}</td>
    </tr>`
    )
    .join("");

  const notes = active.flatMap((r) => notesOf(r).map((n) => ({ ...n, house: houseLabel(r.house) })));

  const names = active
    .flatMap((r) => r.guests.map((g) => ({ g, house: houseLabel(r.house) })))
    .sort(
      (a, b) =>
        a.g.last_name.localeCompare(b.g.last_name, "de") || a.g.first_name.localeCompare(b.g.first_name, "de")
    );

  const legend = (color: string, label: string) =>
    `<span><i style="background:${color}"></i>${label}</span>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Belegung – ${esc(event.title)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; line-height: 1.4; color: #1f2d28; max-width: 186mm; margin: 0 auto; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    @media screen { body { padding: 8mm 0; } }
    .part { break-before: page; padding-top: .1mm; }
    .part:first-child { break-before: auto; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1mm solid #00ADD6; padding-bottom: 2.5mm; margin-bottom: 4mm; }
    header p, small, .meta, .hint { color: #4b5a54; font-size: 9.5pt; }
    h1 { font-size: 17pt; }
    .stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 3mm; margin-bottom: 4mm; }
    .stats div { background: #eef5f2; border-radius: 2mm; padding: 2.5mm 3mm; font-size: 9.5pt; }
    .stats strong { display: block; font-size: 16pt; }
    .map { border: .3mm solid #cfd6d2; border-radius: 2mm; overflow: hidden; }
    .legend { display: flex; gap: 6mm; margin: 2.5mm 0 4mm; font-size: 9.5pt; }
    .legend i { display: inline-block; width: 4mm; height: 4mm; border: .3mm solid #333; border-radius: .6mm; margin-right: 1.5mm; vertical-align: -.7mm; }
    .card { display: grid; grid-template-columns: 62mm 1fr; gap: 6mm; break-inside: avoid; border: .3mm solid #b9c4bf; border-radius: 2mm; padding: 3mm; margin-bottom: 4mm; }
    .card h3 { display: inline-block; font-size: 12pt; background: #006c87; color: #fff; border-radius: 1mm; padding: .6mm 2.5mm; margin-bottom: 1.5mm; }
    .card h4 { font-size: 10pt; margin-bottom: .8mm; }
    .card ol + h4 { margin-top: 3mm; }
    .meta { margin: 1mm 0; }
    ol { list-style: none; counter-reset: p; }
    ol li { display: flex; gap: 2mm; border-top: .2mm solid #dde4e0; padding: .8mm 0; counter-increment: p; }
    ol li::before { content: counter(p) "."; width: 5mm; text-align: right; color: #4b5a54; }
    ol li span { flex: 1; }
    i { font-style: normal; color: #4b5a54; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th { text-align: left; font-size: 9pt; background: #eef5f2; padding: 2mm; border-bottom: .3mm solid #7d8b85; }
    td { padding: 1.8mm 2mm; border-bottom: .2mm solid #b9c4bf; vertical-align: top; }
    .c { text-align: center; }
    .box { display: inline-block; width: 4mm; height: 4mm; border: .4mm solid #333; border-radius: .6mm; margin-top: .6mm; }
    .open { color: #a8281c; }
    .names { columns: 2; column-gap: 8mm; }
    .names p { display: flex; justify-content: space-between; gap: 3mm; break-inside: avoid; border-bottom: .2mm solid #dde4e0; padding: .8mm 0; }
    .names p i { white-space: nowrap; }
    .hint { margin-bottom: 3mm; }
    .privacy { margin-top: 5mm; font-size: 9pt; color: #4b5a54; }
  </style>
</head>
<body>
  <div class="part">
    ${head("Belegung der Häuser")}
    <div class="stats">
      <div>Belegt<strong>${active.length} von ${total}</strong></div>
      <div>Personen<strong>${people.total}</strong></div>
      <div>Erwachsene<strong>${people.adults}</strong></div>
      <div>6 bis 17 Jahre<strong>${people.children}</strong></div>
      <div>bis 5 Jahre<strong>${people.small}</strong></div>
    </div>
    <div class="map">${occupancyPlanSvg(active)}</div>
    <div class="legend">
      ${legend(OCCUPANCY_COLORS.bezahlt, "belegt und bezahlt")}
      ${legend(OCCUPANCY_COLORS.offen, "reserviert, Zahlung offen")}
      ${legend(OCCUPANCY_COLORS.frei, "frei")}
    </div>
    ${
      free.length === 0
        ? "<p><strong>Alle Häuser sind belegt.</strong></p>"
        : `<p><strong>Noch frei</strong></p>${free
            .map((t) => `<p>${esc(t.type.name)}: ${t.houses.map((h) => esc(houseLabel(h))).join(", ")}</p>`)
            .join("")}`
    }
    <p class="privacy">Enthält persönliche Daten. Bitte nur an die Freizeitleitung weitergeben und nach der Freizeit vernichten.</p>
  </div>
  ${
    active.length === 0
      ? ""
      : `<div class="part">
    ${head("Wer wohnt in welchem Haus")}
    <p class="hint">Die Zahl hinter dem Namen ist das Alter zu Beginn der Freizeit.</p>
    ${residents}
  </div>
  <div class="part">
    ${head("Schlüsselliste")}
    <table>
      <thead><tr><th>Haus</th><th>Familie</th><th>Zahlung</th><th class="c">Schlüssel<br>ausgegeben</th><th style="width:36mm">Wann, von wem</th><th class="c">Schlüssel<br>zurück</th><th class="c">Haus<br>geprüft</th></tr></thead>
      <tbody>${keyRows}</tbody>
    </table>
  </div>
  <div class="part">
    ${head("Alle Namen von A bis Z")}
    <div class="names">${names
      .map(({ g, house }) => `<p><span>${esc(g.last_name)}, ${esc(g.first_name)}</span><i>${age(g)} · ${esc(house)}</i></p>`)
      .join("")}</div>
  </div>
  ${
    notes.length === 0
      ? ""
      : `<div class="part">
    ${head("Hinweise der Gäste")}
    <p class="hint">Aus der Anmeldung, zum Beispiel Kinderbett, Essen oder Allergien. Wichtig für Küche und Hausübergabe.</p>
    <table>
      <thead><tr><th style="width:34mm">Haus</th><th style="width:52mm">Name</th><th>Hinweis</th></tr></thead>
      <tbody>${notes
        .map((n) => `<tr><td><strong>${esc(n.house)}</strong></td><td>${esc(n.name)}</td><td>${esc(n.note)}</td></tr>`)
        .join("")}</tbody>
    </table>
  </div>`
  }`
  }
  <script>window.onload = function () { window.print(); }</script>
</body>
</html>`;
}
