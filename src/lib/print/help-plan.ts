import { ASSIGNABLE_AREAS, HELP_AREA_SHORT } from "@/lib/config/help-areas";
import type { HelpPerson } from "@/lib/queries/help";
import { escapeHtml as esc } from "@/lib/utils/html";

/** Druckansicht der Mithilfe: erst die Einteilung je Bereich, dann die Tabelle aller Personen. */
export function helpPlanHtml(eventTitle: string, people: HelpPerson[], today: string): string {
  const lists = ASSIGNABLE_AREAS.map((a) => ({
    label: a.label,
    team: people.filter((p) => p.assigned.includes(a.key)),
  })).filter((l) => l.team.length > 0);

  const assignedCount = people.filter((p) => p.assigned.length > 0).length;

  const plan =
    lists.length === 0
      ? ""
      : `<h2>Einteilung nach Bereich</h2>
  <div class="areas">
    ${lists
      .map(
        (l) => `<section>
      <h3>${esc(l.label)} (${l.team.length})</h3>
      <ul>${l.team
        .map(
          (p) =>
            `<li><strong>${esc(p.firstName)} ${esc(p.lastName)}</strong><br><small>${esc(p.house)}${
              p.phone ? ` · Tel. ${esc(p.phone)}` : ""
            }</small></li>`
        )
        .join("")}</ul>
    </section>`
      )
      .join("")}
  </div>
  <p class="note">Die Telefonnummer gehört zur Kontaktperson des Hauses.</p>`;

  const rows = people
    .map(
      (p) => `<tr>
        <td class="name"><strong>${esc(p.lastName)}, ${esc(p.firstName)}</strong><br><small>${
          p.age === null ? "Alter unbekannt" : `${p.age} Jahre`
        } · ${esc(p.house)}</small></td>
        ${ASSIGNABLE_AREAS.map((a) => {
          if (p.assigned.includes(a.key)) return `<td class="on">&#10003;</td>`;
          if (p.wishes.includes(a.key)) return `<td>&#10003;</td>`;
          return `<td>${p.any ? "&middot;" : ""}</td>`;
        }).join("")}
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <title>Mithilfe – ${esc(eventTitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #1a1a1a; padding: 16px; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #00ADD6; padding-bottom: 8px; margin-bottom: 14px; }
    h1 { font-size: 18px; }
    h2 { font-size: 14px; margin: 0 0 8px; }
    h3 { font-size: 12px; border-bottom: 1px solid #00ADD6; padding-bottom: 3px; margin-bottom: 4px; }
    small, .note, header p { color: #555; font-size: 10px; }
    .areas { columns: 4; column-gap: 18px; }
    .areas section { break-inside: avoid; margin-bottom: 14px; }
    ul { list-style: none; }
    li { padding: 2px 0; }
    .list { margin-top: 18px; }
    .with-plan .list { break-before: page; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td { border: 1px solid #ccc; padding: 3px 4px; text-align: center; }
    th { font-size: 9px; padding: 3px 2px; background: #f0f0f0; }
    td { font-size: 13px; }
    td.name, th.name { text-align: left; width: 20%; font-size: 11px; }
    td.on { background: #1a1a1a; color: #fff; font-weight: bold; }
    .note { margin: 6px 0; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body class="${plan ? "with-plan" : ""}">
  <header>
    <div>
      <h1>Mithilfe</h1>
      <p>${esc(eventTitle)}</p>
    </div>
    <p>Stand ${esc(today)} · ${assignedCount} von ${people.length} Personen eingeteilt</p>
  </header>
  ${plan}
  <div class="list">
    <h2>Alle Personen</h2>
    <p class="note">Haken = möchte hier helfen · Punkt = egal, frei einteilbar · dunkles Feld = eingeteilt</p>
    <table>
      <thead><tr><th class="name">Person</th>${ASSIGNABLE_AREAS.map(
        (a) => `<th>${esc(HELP_AREA_SHORT[a.key])}</th>`
      ).join("")}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <script>window.onload = function () { window.print(); }</script>
</body>
</html>`;
}
