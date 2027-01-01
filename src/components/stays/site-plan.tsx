"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import { HOUSE_WISH_NOTE, nightsLabel, occupancyRange, stayNoun } from "@/lib/utils/stay";
import { getFloorPlan } from "@/lib/config/floor-plans";
import {
  GROUPS,
  INK,
  PAPER,
  PLAN_HEIGHT,
  PLAN_WIDTH,
  SPOTS,
  TAKEN_FILL,
  TAKEN_INK,
  boundsOf,
  type Group,
  type GroupKey,
  type Spot,
} from "@/lib/config/site-plan";
import type { Availability, HouseStatus, HouseType } from "@/lib/types/database";
import { AvailabilityBadge } from "./availability-badge";
import { cn } from "@/lib/utils";

/** Beschriftung des Knopfes im Fenster am Haus */
function bookLabel(soldOut: boolean, exactHouse: boolean, houseTaken: boolean, label: string) {
  if (soldOut) return "Auf die Warteliste";
  if (exactHouse) return `${label} buchen`;
  return houseTaken ? "Freies Haus buchen" : "Jetzt buchen";
}

interface SitePlanProps {
  houseTypes: HouseType[];
  availability: Availability[] | null;
  /** Belegung je Haus, null = feste Hauswahl nicht verfügbar */
  houseStatus: HouseStatus[] | null;
  nights: number;
  /** Zustellbetten je Unterkunft, daraus ergibt sich die Höchstbelegung */
  maxExtraBeds: number;
  /**
   * In der Anmeldung: Auswahl per Rückruf statt Link. house ist das gewählte freie Haus,
   * null bedeutet nur die Unterkunftsart (oder Warteliste).
   */
  onBook?: (houseType: HouseType, house: HouseStatus | null) => void;
  /** Anmeldung nicht offen: keine Belegung, kein Buchen-Knopf, dafür dieser Hinweis */
  hiddenNote?: string | null;
}

export function SitePlan({
  houseTypes,
  availability,
  houseStatus,
  nights,
  maxExtraBeds,
  onBook,
  hiddenNote = null,
}: SitePlanProps) {
  /** über die Farbliste hervorgehobene Art, alle anderen Häuser werden blass */
  const [filterGroup, setFilterGroup] = useState<GroupKey | null>(null);
  const [activeSpot, setActiveSpot] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auf dem Handy ist der Plan breiter als der Bildschirm: so verschieben, dass die Häuser zu sehen sind
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = el.scrollWidth * 0.47 - el.clientWidth / 2;
    }
  }, []);

  // Fenster am Haus schließen: Escape oder Klick irgendwo daneben
  useEffect(() => {
    if (!activeSpot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveSpot(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest("[data-plan-callout], [data-plan-spot]")) return;
      setActiveSpot(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [activeSpot]);

  const typesOf = (group: Group) =>
    group.slugs
      .map((slug) => houseTypes.find((ht) => ht.slug === slug))
      .filter((ht): ht is HouseType => Boolean(ht));

  // Nur Gruppen zeigen, die es bei dieser Freizeit gibt
  const groups = GROUPS.filter((g) => typesOf(g).length > 0);
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  const spots = SPOTS.filter((s) => groupByKey.has(s.group));

  const titleOf = (group: Group) => group.title ?? typesOf(group)[0]?.name ?? "";
  const spot = spots.find((s) => s.id === activeSpot) ?? null;
  const spotGroup = spot ? groupByKey.get(spot.group)! : null;

  function freeCount(ht: HouseType) {
    const a = availability?.find((x) => x.house_type_id === ht.id);
    return a ? { free: Math.max(a.available_count, 0), total: a.total_quantity } : null;
  }

  /** Das einzelne Haus hinter einer Fläche, wenn die feste Hauswahl verfügbar ist */
  function houseOf(s: Spot) {
    if (!houseStatus || s.houseNumber === undefined) return null;
    const type = typesOf(groupByKey.get(s.group)!)[0];
    if (!type) return null;
    return houseStatus.find((h) => h.house_type_id === type.id && h.house_number === s.houseNumber) ?? null;
  }

  /** true = vergeben (grau), false = frei, null = unbekannt */
  function isTaken(s: Spot): boolean | null {
    if (s.houseNumber !== undefined) {
      const h = houseOf(s);
      return h ? !h.is_free : null;
    }
    // Gebäude mit mehreren Wohnungen: erst grau, wenn gar nichts mehr frei ist
    const counts = typesOf(groupByKey.get(s.group)!).map(freeCount);
    if (counts.length === 0 || counts.some((c) => c === null)) return null;
    return counts.every((c) => c!.free <= 0);
  }

  const spotHouse = spot ? houseOf(spot) : null;
  const spotTaken = spot ? isTaken(spot) === true : false;
  const calloutNote = !spot || hiddenNote
    ? (hiddenNote ?? null)
    : !houseStatus
      ? "Ihr bucht eine Unterkunft dieser Art. Ein Anspruch auf genau dieses Haus besteht nicht, die Nummer wird automatisch vergeben."
      : spotHouse
        ? spotHouse.is_free
          ? HOUSE_WISH_NOTE
          : null
        : spot.id === "gaestehaus" && !spotTaken
          ? "Eure Wunschwohnung (G1 bis G10) wählt ihr in der Anmeldung. Ein Anspruch auf eine bestimmte Wohnung besteht jedoch nicht."
          : null;

  function selectSpot(s: Spot) {
    setFilterGroup(null);
    setActiveSpot((prev) => (prev === s.id ? null : s.id));
  }

  function toggleGroup(key: GroupKey) {
    setActiveSpot(null);
    setFilterGroup((prev) => (prev === key ? null : key));
  }

  /**
   * Setzt das Fenster neben das angewählte Haus, und zwar dorthin, wo es möglichst wenige
   * andere Häuser verdeckt und (auf dem Handy) im sichtbaren Teil des Plans liegt.
   */
  function placeCallout(el: HTMLDivElement | null) {
    const scroller = scrollRef.current;
    const plan = el?.offsetParent as HTMLElement | null;
    if (!el || !spot || !scroller || !plan) return;
    const W = plan.clientWidth;
    const H = plan.clientHeight;
    const k = W / PLAN_WIDTH;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const gap = 10;
    const edge = 8;
    const b = boundsOf(spot.points);
    const own = { x0: b.x0 * k, x1: b.x1 * k, y0: b.y0 * k, y1: b.y1 * k };
    const hx = spot.cx * k;
    const hy = spot.cy * k;
    const candidates: [number, number][] = [
      [own.x1 + gap, hy - h / 2],
      [own.x0 - gap - w, hy - h / 2],
      [hx - w / 2, own.y1 + gap],
      [hx - w / 2, own.y0 - gap - h],
      [own.x1 + gap, own.y0],
      [own.x1 + gap, own.y1 - h],
      [own.x0 - gap - w, own.y0],
      [own.x0 - gap - w, own.y1 - h],
      [own.x0, own.y1 + gap],
      [own.x1 - w, own.y1 + gap],
      [own.x0, own.y0 - gap - h],
      [own.x1 - w, own.y0 - gap - h],
    ];
    let best: { x: number; y: number; score: number } | null = null;
    for (const [cx, cy] of candidates) {
      const x = Math.min(Math.max(cx, edge), W - w - edge);
      const y = Math.min(Math.max(cy, edge), H - h - edge);
      let score = 0;
      // verdeckt das eigene Haus
      if (x < own.x1 && x + w > own.x0 && y < own.y1 && y + h > own.y0) score += 100;
      // liegt außerhalb des gerade sichtbaren Ausschnitts
      if (x < scroller.scrollLeft || x + w > scroller.scrollLeft + scroller.clientWidth) score += 50;
      for (const other of spots) {
        if (other.id === spot.id) continue;
        const ox = other.cx * k;
        const oy = other.cy * k;
        if (ox > x - 4 && ox < x + w + 4 && oy > y - 4 && oy < y + h + 4) score += 1;
      }
      if (!best || score < best.score) best = { x, y, score };
    }
    if (!best) return;
    el.style.left = `${(best.x / W) * 100}%`;
    el.style.top = `${(best.y / H) * 100}%`;
  }

  // Das angewählte Haus zuletzt zeichnen, damit sein Rand über den Nachbarn liegt
  const ordered = [...spots].sort((a, b) => Number(a.id === activeSpot) - Number(b.id === activeSpot));

  return (
    <div>
      <div ref={scrollRef} className="overflow-x-auto rounded-2xl border border-border bg-white">
        <div className="relative min-w-[800px] wide:min-w-0">
          <svg
            viewBox={`0 0 ${PLAN_WIDTH} ${PLAN_HEIGHT}`}
            className="block h-auto w-full select-none"
            role="group"
            aria-label="Lageplan des Feriendorfs Eckenhof mit den Häusern 1 bis 25, dem Gästehaus und dem Haupthaus mit Villa. Die Häuser lassen sich anwählen."
          >
            <image
              href="/images/lageplan-eckenhof.webp"
              width={PLAN_WIDTH}
              height={PLAN_HEIGHT}
              preserveAspectRatio="xMidYMid meet"
            />
            {ordered.map((s) => {
              const group = groupByKey.get(s.group)!;
              const selected = s.id === activeSpot;
              const dimmed = filterGroup !== null && filterGroup !== s.group;
              const taken = isTaken(s) === true;
              const stateLabel = isTaken(s) === null ? "" : taken ? ", vergeben" : ", frei";
              // Text beim Überfahren mit der Maus: Unterkunft, Stand und Belegung
              const spotTypes = typesOf(group);
              const occupancy = (ht: HouseType) => {
                const r = occupancyRange(ht.max_guests, maxExtraBeds);
                return `${stayNoun(ht.slug)} für ${ht.max_guests} Personen (mindestens ${r.min}, höchstens ${r.max})`;
              };
              const tooltip =
                spotTypes.length === 1
                  ? `${s.label}: ${spotTypes[0].name}${stateLabel}. ${occupancy(spotTypes[0])}`
                  : `${s.label}. ${spotTypes.map((ht) => `${ht.name}: ${occupancy(ht)}`).join(". ")}`;
              const fontSize = s.fontSize ?? 12.5;
              const lineHeight = fontSize * 1.15;
              const firstLine = s.cy - ((s.text.length - 1) * lineHeight) / 2;
              return (
                <g
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  data-plan-spot=""
                  aria-pressed={selected}
                  aria-label={`${s.label}: ${titleOf(group)}${stateLabel}`}
                  opacity={dimmed ? 0.3 : 1}
                  onClick={() => selectSpot(s)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectSpot(s);
                    }
                  }}
                  className="group/spot cursor-pointer outline-none"
                >
                  <title>{tooltip}</title>
                  {selected && (
                    <polygon points={s.points} fill="none" stroke={INK} strokeWidth={6.5} strokeLinejoin="round" />
                  )}
                  <polygon
                    points={s.points}
                    fill={taken ? TAKEN_FILL : group.color}
                    stroke={selected ? PAPER : taken ? TAKEN_INK : INK}
                    strokeWidth={selected ? 2.6 : 1.1}
                    strokeLinejoin="round"
                    className="transition-[fill,filter] duration-150 group-hover/spot:brightness-[1.08] group-focus-visible/spot:stroke-[3px]"
                  />
                  {s.text.map((line, i) => (
                    <text
                      key={line}
                      x={s.cx}
                      y={firstLine + i * lineHeight}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={fontSize}
                      fontWeight={700}
                      fill={taken ? TAKEN_INK : INK}
                      pointerEvents="none"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>

          {spot && spotGroup && (
            <div
              key={spot.id}
              ref={placeCallout}
              role="dialog"
              data-plan-callout=""
              aria-label={`${spot.label}: ${titleOf(spotGroup)}`}
              className="absolute left-2 top-2 z-10 w-[262px] rounded-xl border border-border bg-card p-[14px] shadow-[0_10px_30px_rgba(38,62,54,.28)]"
            >
              <button
                type="button"
                onClick={() => setActiveSpot(null)}
                aria-label="Schließen"
                className="absolute right-1.5 top-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="kicker mb-[5px] flex flex-wrap items-center gap-x-2 gap-y-1 pr-8">
                <span
                  className="h-[13px] w-[13px] shrink-0 rounded-[3px] border"
                  style={{
                    backgroundColor: spotTaken ? TAKEN_FILL : spotGroup.color,
                    borderColor: spotTaken ? TAKEN_INK : INK,
                  }}
                  aria-hidden="true"
                />
                {spot.label}
                {spotHouse && (
                  <AvailabilityBadge
                    free={spotHouse.is_free ? 1 : 0}
                    total={1}
                    label={spotHouse.is_free ? "frei" : "vergeben"}
                  />
                )}
              </p>
              <div className="space-y-3">
                {typesOf(spotGroup).map((ht) => {
                  const a = freeCount(ht);
                  const soldOut = a !== null && a.free <= 0;
                  const plan = getFloorPlan(ht.slug);
                  // genau dieses Haus buchen, sonst nur die Art
                  const exactHouse = spotHouse?.is_free ? spotHouse : null;
                  const houseTaken = spotHouse !== null && !spotHouse.is_free;
                  return (
                    <div key={ht.id}>
                      <p className="text-[17px] font-semibold leading-snug">{ht.name}</p>
                      <p className="text-[14px] leading-[1.5] text-muted-foreground">
                        {stayNoun(ht.slug)} für {ht.max_guests} Personen · {formatCurrency(ht.price_per_house)}{" "}
                        für {nightsLabel(nights)}
                      </p>
                      <p className="text-[13px] leading-[1.5] text-muted-foreground">
                        Buchbar mit mindestens {occupancyRange(ht.max_guests, maxExtraBeds).min} und
                        höchstens {occupancyRange(ht.max_guests, maxExtraBeds).max} Personen
                      </p>
                      {a && <AvailabilityBadge free={a.free} total={a.total} className="mt-1.5" />}
                      {houseTaken && (
                        <p className="mt-2 text-[14px] leading-[1.45]">
                          {soldOut
                            ? "Alle Häuser dieser Art sind vergeben. Auf der Warteliste rückt ihr automatisch nach, sobald eines frei wird."
                            : `${spot.label} ist schon vergeben. Andere Häuser dieser Art sind noch frei.`}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        {hiddenNote ? null : onBook ? (
                          <button
                            type="button"
                            className="btn-primary min-h-0 px-[13px] py-[7px] text-[15px]"
                            onClick={() => {
                              setActiveSpot(null);
                              onBook(ht, exactHouse && !soldOut ? exactHouse : null);
                            }}
                          >
                            {bookLabel(soldOut, exactHouse !== null, houseTaken, spot.label)}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : (
                          <Link
                            href={
                              exactHouse && !soldOut
                                ? `/anmeldung?unterkunft=${ht.slug}&haus=${exactHouse.house_number}`
                                : `/anmeldung?unterkunft=${ht.slug}`
                            }
                            className="btn-primary min-h-0 px-[13px] py-[7px] text-[15px]"
                          >
                            {bookLabel(soldOut, exactHouse !== null, houseTaken, spot.label)}
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        )}
                        {plan && (
                          <a href={plan} target="_blank" rel="noopener noreferrer" className="text-link text-[14px]">
                            Grundriss
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {calloutNote && (
                <p className="mt-2.5 text-[13px] leading-[1.45] text-muted-foreground">
                  {!hiddenNote && <strong className="font-semibold text-foreground">Wichtig: </strong>}
                  {calloutNote}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="text-small mt-2 wide:hidden">Den Plan könnt ihr mit dem Finger seitlich verschieben.</p>
      {houseStatus && (
        <p className="mt-2 flex items-center gap-2 text-[14px] text-muted-foreground">
          <span
            className="h-[15px] w-[15px] shrink-0 rounded-[3px] border"
            style={{ backgroundColor: TAKEN_FILL, borderColor: TAKEN_INK }}
            aria-hidden="true"
          />
          Graue Häuser sind schon vergeben.
        </p>
      )}

      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 wide:grid-cols-5">
        {groups.map((group) => {
          const active = filterGroup === group.key || spot?.group === group.key;
          const types = typesOf(group);
          return (
            <li key={group.key}>
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                aria-pressed={active}
                className={cn(
                  "flex h-full w-full cursor-pointer items-start gap-2.5 rounded-xl border bg-card p-3 text-left transition-colors",
                  active ? "border-foreground" : "border-border hover:border-[#bcc7b5]"
                )}
              >
                <span
                  className="mt-[3px] h-[17px] w-[17px] shrink-0 rounded-[4px] border"
                  style={{ backgroundColor: group.color, borderColor: INK }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-snug">{titleOf(group)}</span>
                  <span className="block text-[13px] leading-snug text-muted-foreground">{group.where}</span>
                  {types.map((ht) => {
                    const a = freeCount(ht);
                    const r = occupancyRange(ht.max_guests, maxExtraBeds);
                    return (
                      <span key={ht.id} className="mt-2 block text-[13px] leading-snug" data-occupancy="">
                        {types.length > 1 && <span className="block font-semibold">{ht.name}</span>}
                        <span className="block">
                          {stayNoun(ht.slug)} für {ht.max_guests} Personen
                        </span>
                        <span className="mb-1 block text-muted-foreground">
                          mindestens {r.min}, höchstens {r.max} Personen
                        </span>
                        {a && <AvailabilityBadge free={a.free} total={a.total} />}
                      </span>
                    );
                  })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
