/**
 * Maße des Übersichtsplans, alle Koordinaten unten beziehen sich darauf.
 * Im Planbild (lageplan-eckenhof.webp) sind die braunen Häuser entfernt, sie werden hier farbig gezeichnet.
 */
export const PLAN_WIDTH = 847;
export const PLAN_HEIGHT = 717;
export const INK = "#263e36";
export const PAPER = "#fffdf8";
/** vergebene Häuser sind grau */
export const TAKEN_FILL = "#dcdad1";
export const TAKEN_INK = "#757c77";

export type GroupKey = "a" | "b" | "c" | "g" | "v";

export interface Group {
  key: GroupKey;
  /** Unterkunftstypen (Slug aus der Datenbank), die an dieser Stelle liegen */
  slugs: string[];
  /** Überschrift, wenn mehrere Typen in einem Gebäude liegen */
  title?: string;
  where: string;
  color: string;
}

/** Zuordnung laut Belegungsvereinbarung und Übersichtsplan des Feriendorfs */
export const GROUPS: Group[] = [
  { key: "a", slugs: ["ferienhaus-typ-a"], where: "Häuser 1 bis 4, 6, 7 und 9 bis 14", color: "#7cc0ea" },
  { key: "b", slugs: ["ferienhaus-typ-b"], where: "Häuser 5, 8, 15 und 19 bis 25", color: "#f4c95d" },
  { key: "c", slugs: ["ferienhaus-typ-c"], where: "Häuser 16 bis 18", color: "#f09ab3" },
  {
    key: "g",
    slugs: ["gaestehaus-g1-10", "gaestehaus-g11"],
    title: "Gästehaus",
    where: "Wohnungen G1 bis G11, unten im Plan",
    color: "#7fd3a4",
  },
  { key: "v", slugs: ["villa-iii"], where: "Wohnung in der Villa am Haupthaus", color: "#c3a6ee" },
];

export interface Spot {
  id: string;
  label: string;
  group: GroupKey;
  /** Umriss des Gebäudes im Planbild */
  points: string;
  /** Mitte der sichtbaren Fläche, dort steht die Beschriftung */
  cx: number;
  cy: number;
  /** Beschriftung im Plan, mehrere Zeilen möglich */
  text: string[];
  fontSize?: number;
  /** Hausnummer, wenn die Fläche genau ein buchbares Haus ist */
  houseNumber?: number;
}

const house = (n: number, group: GroupKey, points: string, cx: number, cy: number): Spot => ({
  id: String(n),
  label: `Haus ${n}`,
  group,
  points,
  cx,
  cy,
  text: [String(n)],
  houseNumber: n,
});

export const SPOTS: Spot[] = [
  house(1, "a", "293.5,508.8 311.3,518.4 297.6,543.9 279.8,534.3", 295.5, 526.4),
  house(2, "a", "314.3,514.6 332.3,524.3 318.5,550 300.5,540.3", 316.4, 532.3),
  house(3, "a", "334.3,521.6 352.3,531.3 338.5,557 320.5,547.3", 336.4, 539.3),
  house(4, "a", "354.2,528.7 372.3,538.4 358.5,564 340.4,554.3", 356.4, 546.4),
  house(5, "b", "374.5,535.6 400.3,549.5 386.4,575.3 360.6,561.4", 380.5, 555.5),
  house(6, "a", "457.5,519.7 475.1,529.1 461.4,554.8 443.8,545.4", 459.5, 537.3),
  house(7, "a", "473.2,533.5 491.3,543.2 477.6,568.9 459.5,559.2", 475.4, 551.2),
  house(8, "b", "490.2,546.7 514.6,559.7 500.9,585.4 476.5,572.4", 495.6, 566),
  house(9, "a", "449.2,423.7 467.1,433.3 453.4,458.8 435.5,449.2", 451.3, 441.2),
  house(10, "a", "432.3,409.6 450.4,419.3 436.6,445 418.5,435.3", 434.5, 427.3),
  house(11, "a", "415.2,395.7 433.4,405.5 419.7,430.9 401.5,421.2", 417.5, 413.3),
  house(12, "a", "398.6,383.9 416.1,393.3 402.3,418.9 384.9,409.5", 400.5, 401.4),
  house(13, "a", "369.3,353.7 387.2,363.3 373.4,389 355.5,379.4", 371.4, 371.3),
  house(14, "a", "350.4,340.7 369.9,351.2 356.1,376.9 336.6,366.4", 353.2, 358.8),
  house(15, "b", "327.7,323.7 351.3,336.4 337.6,362 314,349.4", 332.7, 342.9),
  house(16, "c", "304.9,182.7 326.8,194.5 315,216.3 293.1,204.5", 309.9, 199.5),
  house(17, "c", "333,203.6 354.8,215.4 343,237.4 321.2,225.6", 338, 220.5),
  house(18, "c", "361.9,227.7 383.8,239.5 372,261.3 350.2,249.5", 367, 244.5),
  house(19, "b", "391.8,270.7 419.9,285.8 406.6,310.7 378.5,295.6", 399.2, 290.7),
  house(20, "b", "415.9,242.8 443.8,257.7 430.5,282.5 402.6,267.6", 423.2, 262.6),
  house(21, "b", "437.8,213.7 465.9,228.7 452.5,253.5 424.5,238.5", 445.2, 233.6),
  house(22, "b", "504.6,346.8 526.7,358.5 515.2,380.3 493.1,368.7", 509.9, 363.6),
  house(23, "b", "537.8,359.7 559.6,371.2 548,393.2 526.2,381.7", 542.9, 376.4),
  house(24, "b", "573.6,369.5 595.7,381.1 584.2,403 562,391.4", 578.9, 386.3),
  house(25, "b", "569.6,433.7 591.7,445.4 580,467.3 557.9,455.5", 574.8, 450.5),
  {
    id: "gaestehaus",
    label: "Gästehaus",
    group: "g",
    points:
      "351.9,629.1 343.9,662.9 357.9,667.9 350.1,701.9 375.1,709.1 380.9,708.1 384.1,698.6 416.1,706.1 424.9,678.4 420.9,673.1 427.1,643.9 400.4,636.6 395.4,646.9 385.1,643.6 382.9,636.1",
    cx: 386,
    cy: 671,
    text: ["Gästehaus", "G1 bis G11"],
    fontSize: 11.5,
  },
  {
    id: "villa",
    label: "Villa",
    group: "v",
    points: "210.8,515.8 255,535.8 235,577.5 216.7,569.7 214.7,575.3 188,563.4",
    cx: 221,
    cy: 547,
    text: ["Villa III"],
    fontSize: 11.5,
  },
];

/** Umschließendes Rechteck eines Umrisses in Plankoordinaten */
export function boundsOf(points: string) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of points.split(" ")) {
    const [x, y] = p.split(",").map(Number);
    xs.push(x);
    ys.push(y);
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** Fläche im Plan zu einer Unterkunft: das Haus selbst, bei Gästehaus und Villa das Gebäude */
export function spotOf(slug: string, houseNumber: number): Spot | null {
  const group = GROUPS.find((g) => g.slugs.includes(slug));
  if (!group) return null;
  const spots = SPOTS.filter((s) => s.group === group.key);
  return spots.find((s) => s.houseNumber === houseNumber) ?? spots.find((s) => s.houseNumber === undefined) ?? null;
}
