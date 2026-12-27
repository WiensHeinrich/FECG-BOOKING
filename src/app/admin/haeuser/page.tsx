import Link from "next/link";
import { ChevronDown, Printer } from "lucide-react";
import { ClickableEntry } from "@/components/admin/clickable-entry";
import { HandoverButton, HandoverPanel } from "@/components/admin/handover-print";
import { HouseTypeManager } from "@/components/admin/house-type-manager";
import { Badge } from "@/components/ui/badge";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { activeByHouse, countPeople, familyTitle, isPaid, peopleLabel } from "@/lib/occupancy";
import { freeHouses } from "@/lib/print/occupancy-list";
import { OCCUPANCY_COLORS, occupancyPlanSvg } from "@/lib/print/site-plan-svg";
import { getActiveEventAdmin, getHouseOccupancy, getReservations } from "@/lib/queries/admin";
import { houseLabel } from "@/lib/utils/format";

export default async function HaeuserPage() {
  const event = await getActiveEventAdmin();
  if (!event) return <p>Kein aktives Event.</p>;

  const [occupancy, reservations] = await Promise.all([getHouseOccupancy(event.id), getReservations(event.id)]);
  const active = activeByHouse(reservations);
  const free = freeHouses(occupancy, active);
  const freeCount = free.reduce((sum, t) => sum + t.houses.length, 0);
  const people = countPeople(active.flatMap((r) => r.guests), event.start_date);
  const phone = event.contact_phone ?? "";

  const stats = [
    { label: "Belegte Häuser", value: `${active.length} von ${active.length + freeCount}` },
    { label: "Personen", value: people.total },
    { label: "Erwachsene", value: people.adults },
    { label: "6 bis 17 Jahre", value: people.children },
    { label: "bis 5 Jahre", value: people.small },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hausbelegung</h1>
          <p className="text-sm text-muted-foreground">
            Wer in welchem Haus ist, dazu alle Unterlagen für die Schlüsselübergabe.
          </p>
        </div>
        <a
          href="/api/admin/belegung"
          target="_blank"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
        >
          <Printer className="h-4 w-4" />
          Liste für die Leitung drucken
        </a>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <div
          className="mx-auto max-w-[900px] overflow-hidden rounded-lg border bg-white [&_a:hover_polygon]:brightness-90"
          data-occupancy-plan=""
          dangerouslySetInnerHTML={{ __html: occupancyPlanSvg(active, true) }}
        />
        <div className="mx-auto flex max-w-[900px] flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <Legend color={OCCUPANCY_COLORS.bezahlt} label="belegt und bezahlt" />
          <Legend color={OCCUPANCY_COLORS.offen} label="reserviert, Zahlung offen" />
          <Legend color={OCCUPANCY_COLORS.frei} label="frei" />
          <span>Ein Klick auf ein belegtes Haus öffnet die Reservierung.</span>
        </div>
      </section>

      <section id="belegung" className="scroll-mt-6 space-y-3">
        <h2 className="text-lg font-semibold">Wer hat welches Haus</h2>
        {active.length === 0 ? (
          <p className="text-muted-foreground">Noch kein Haus ist belegt.</p>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">Haus</TableHead>
                  <TableHead>Familie</TableHead>
                  <TableHead className="w-60">Personen</TableHead>
                  <TableHead className="w-32">Zahlung</TableHead>
                  <TableHead className="w-28">Unterlagen</TableHead>
                </TableRow>
              </TableHeader>
              {active.map((r) => (
                <ClickableEntry key={r.id} href={`/admin/reservierungen/${r.id}`}>
                  <TableRow className="border-b-0 hover:bg-transparent">
                    <TableCell>
                      <p className="font-semibold">{houseLabel(r.house)}</p>
                      {houseLabel(r.house) !== r.house.house_type.name && (
                        <p className="text-xs text-muted-foreground">{r.house.house_type.name}</p>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Link
                        href={`/admin/reservierungen/${r.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {familyTitle(r)}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {r.contact_first_name} {r.contact_last_name}
                        {r.contact_phone && `, Tel. ${r.contact_phone}`}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="font-medium">{r.guests.length}</span>
                      <span className="text-sm text-muted-foreground">
                        {" "}
                        ({peopleLabel(countPeople(r.guests, event.start_date))})
                      </span>
                    </TableCell>
                    <TableCell>
                      {isPaid(r) ? <Badge variant="success">Bezahlt</Badge> : <Badge variant="outline">Offen</Badge>}
                    </TableCell>
                    <TableCell data-no-row-click="">
                      <HandoverButton reservationId={r.id} defaultPhone={phone} />
                    </TableCell>
                  </TableRow>
                </ClickableEntry>
              ))}
            </Table>
          </div>
        )}
        {free.length > 0 && (
          <div className="rounded-md border bg-card px-4 py-3 text-sm">
            <p className="mb-1 font-medium">Noch frei</p>
            {free.map((t) => (
              <p key={t.type.id} className="text-muted-foreground">
                {t.type.name}: {t.houses.map((h) => houseLabel(h)).join(", ")}
              </p>
            ))}
          </div>
        )}
      </section>

      <HandoverPanel defaultPhone={phone} houseCount={active.length} />

      <details className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 marker:content-none [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-lg font-semibold">Häuser und Preise bearbeiten</span>
            <span className="block text-sm text-muted-foreground">
              Beschreibung und Preis der Haustypen ändern, Häuser hinzufügen oder entfernen
            </span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t p-5">
          <HouseTypeManager houseTypes={occupancy} eventId={event.id} />
        </div>
      </details>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-3.5 w-3.5 rounded-[3px] border border-foreground/60" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
