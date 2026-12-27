import {
  INK,
  PAPER,
  PLAN_HEIGHT,
  PLAN_WIDTH,
  SPOTS,
  TAKEN_INK,
  spotOf,
  type Spot,
} from "@/lib/config/site-plan";
import { familyTitle, isPaid, type OccupancyReservation } from "@/lib/occupancy";
import type { House, HouseType } from "@/lib/types/database";
import { houseLabel } from "@/lib/utils/format";
import { escapeHtml as esc } from "@/lib/utils/html";

/** Farben der Belegung, im Lageplan und in der Legende */
export const OCCUPANCY_COLORS = { frei: "#ffffff", offen: "#f6c35b", bezahlt: "#7fcf9b" } as const;
const MARK = "#c8321e";
const HERE = "#006c87";

/** "Ihr seid hier": Pfeil vom Parkplatz zum Eingang des Haupthauses, dort bekommen die Familien die Mappe */
const YOU_ARE_HERE = `<g>
    <path d="M100 640Q134 604 152 556" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
    <path d="M157 540L142.5 556.5L161.5 563.5Z" fill="${HERE}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>
    <path d="M100 640Q134 604 151 560" fill="none" stroke="${HERE}" stroke-width="5"/>
    <rect x="22" y="634" width="130" height="31" rx="7" fill="${HERE}"/>
    <text x="87" y="650" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#fff">Ihr seid hier</text>
  </g>`;

function shell(content: string, label: string) {
  return `<svg viewBox="0 0 ${PLAN_WIDTH} ${PLAN_HEIGHT}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}" style="display:block;width:100%;height:auto"><image href="/images/lageplan-eckenhof.webp" width="${PLAN_WIDTH}" height="${PLAN_HEIGHT}" preserveAspectRatio="xMidYMid meet"/>${content}</svg>`;
}

function drawSpot(s: Spot, fill: string, ink: string, text = s.text) {
  const size = s.fontSize ?? 12.5;
  const line = size * 1.15;
  const first = s.cy - ((text.length - 1) * line) / 2;
  return `<polygon points="${s.points}" fill="${fill}" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round"/>${text
    .map(
      (t, i) =>
        `<text x="${s.cx}" y="${first + i * line}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="${size}" font-weight="700" fill="${ink}">${esc(t)}</text>`
    )
    .join("")}`;
}

/** Lageplan mit markierter Unterkunft und "Ihr seid hier" am Haupthaus, alle anderen Häuser sind blass */
export function markedPlanSvg(house: House & { house_type: HouseType }): string {
  const own = spotOf(house.house_type.slug, house.house_number);
  const others = SPOTS.filter((s) => s.id !== own?.id)
    .map((s) => drawSpot(s, PAPER, TAKEN_INK))
    .join("");
  if (!own) return shell(others, "Lageplan des Feriendorfs");

  // Fähnchen über dem Haus. Die Spitze steht auf dem oberen Rand, damit die Hausnummer lesbar bleibt
  const ys = own.points.split(" ").map((p) => Number(p.split(",")[1]));
  const tip = Math.min(...ys) + 4;
  const label = houseLabel(house);
  const width = Math.max(label.length * 11 + 26, 78);
  // Bei der Villa nach rechts gerückt, sonst wäre die Aufschrift "Haupthaus" verdeckt
  const start = own.id === "villa" ? own.cx - 20 : own.cx - width / 2;
  const left = Math.min(Math.max(start, 6), PLAN_WIDTH - width - 6);
  const flag = `<path d="M${own.cx - 9} ${tip - 17}L${own.cx} ${tip}L${own.cx + 9} ${tip - 17}Z" fill="${MARK}"/>
    <rect x="${left}" y="${tip - 47}" width="${width}" height="31" rx="7" fill="${MARK}"/>
    <text x="${left + width / 2}" y="${tip - 31}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#fff">${esc(label)}</text>`;
  const highlight = `<polygon points="${own.points}" fill="none" stroke="${MARK}" stroke-width="9" stroke-linejoin="round" opacity=".35"/>
    ${drawSpot(own, MARK, "#ffffff")}
    <polygon points="${own.points}" fill="none" stroke="${MARK}" stroke-width="2.4" stroke-linejoin="round"/>`;
  return shell(others + YOU_ARE_HERE + highlight + flag, `Lageplan, markiert ist ${label}`);
}

/**
 * Lageplan mit der Belegung aller Häuser: weiß frei, gelb reserviert, grün bezahlt.
 * Mit links=true führt jedes belegte Haus zu seiner Reservierung.
 */
export function occupancyPlanSvg(reservations: OccupancyReservation[], links = false): string {
  const bySpot = new Map<string, OccupancyReservation[]>();
  for (const r of reservations) {
    const spot = spotOf(r.house.house_type.slug, r.house.house_number);
    if (spot) bySpot.set(spot.id, [...(bySpot.get(spot.id) ?? []), r]);
  }
  const content = SPOTS.map((s) => {
    const list = bySpot.get(s.id) ?? [];
    const fill =
      list.length === 0
        ? OCCUPANCY_COLORS.frei
        : list.every(isPaid)
          ? OCCUPANCY_COLORS.bezahlt
          : OCCUPANCY_COLORS.offen;
    // Im Gästehaus liegen mehrere Wohnungen, dort steht die Anzahl
    const text = s.id === "gaestehaus" && list.length > 0 ? ["Gästehaus", `${list.length} belegt`] : s.text;
    const drawn = drawSpot(s, fill, list.length > 0 ? INK : TAKEN_INK, text);
    if (!links || list.length === 0) return drawn;
    const title = list
      .map((r) => `${houseLabel(r.house)}: ${familyTitle(r)}, ${r.guests.length} Personen`)
      .join("\n");
    const href = list.length === 1 ? `/admin/reservierungen/${list[0].id}` : "#belegung";
    return `<a href="${href}"><title>${esc(title)}</title>${drawn}</a>`;
  }).join("");
  return shell(content, "Lageplan mit Belegung der Häuser");
}
