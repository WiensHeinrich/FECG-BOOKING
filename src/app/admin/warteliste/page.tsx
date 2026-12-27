import { cn } from "@/lib/utils";
import Link from "next/link";
import { getWaitlist, getActiveEventAdmin, getAvailableHouseCountByType } from "@/lib/queries/admin";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils/format";
import { readyForPromotion, type StoredGuest } from "@/lib/waitlist";
import { ClickableEntry } from "@/components/admin/clickable-entry";
import { PeopleSummary } from "@/components/admin/people-summary";
import { WaitlistRemoveButton } from "@/components/admin/waitlist-remove-button";
import { ConvertWaitlistButton } from "@/components/admin/convert-waitlist-button";

type Entry = Awaited<ReturnType<typeof getWaitlist>>[number];

export default async function WaitlistPage() {
  const event = await getActiveEventAdmin();
  if (!event) return <p>Kein aktives Event.</p>;

  const [waitlist, availableByType] = await Promise.all([
    getWaitlist(event.id),
    getAvailableHouseCountByType(event.id),
  ]);

  // Jede Unterkunftsart hat ihre eigene Warteliste
  const groups = new Map<string, { name: string; entries: Entry[]; waiting: Entry[] }>();
  for (const entry of waitlist) {
    const group = groups.get(entry.house_type_id) ?? { name: entry.house_type.name, entries: [], waiting: [] };
    group.entries.push(entry);
    // Die Abfrage liefert die Wartenden schon in der Reihenfolge, in der sie nachrücken
    if (entry.status === "wartend") group.waiting.push(entry);
    groups.set(entry.house_type_id, group);
  }
  // Angezeigt wird nach Zeitpunkt, wer schon nachgerückt ist, steht also oben
  for (const group of groups.values()) {
    group.entries.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  }
  const sorted = [...groups].sort(([, a], [, b]) => a.name.localeCompare(b.name, "de"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Warteliste</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Jede Unterkunftsart hat ihre eigene Reihenfolge. Wird ein Haus frei, rückt die nächste Familie
          automatisch nach und bekommt die Zahlungsdaten per E-Mail.
        </p>
      </div>

      {sorted.length === 0 && <p className="text-muted-foreground">Die Warteliste ist leer.</p>}

      {sorted.map(([typeId, group]) => {
        const free = availableByType[typeId] || 0;
        return (
          <section key={typeId} className="space-y-3" data-waitlist-type={group.name}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-1 text-lg font-semibold">{group.name}</h2>
              <Badge variant="secondary">{group.waiting.length} wartend</Badge>
              <Badge variant="outline">{free === 0 ? "ausgebucht" : `${free} frei`}</Badge>
            </div>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Platz</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="w-16">Gäste</TableHead>
                    <TableHead className="w-60">Status</TableHead>
                    <TableHead className="w-40">Eingetragen</TableHead>
                    <TableHead className="w-52">Aktionen</TableHead>
                  </TableRow>
                </TableHeader>
                {group.entries.map((w) => (
                  <EntryRow
                    key={w.id}
                    entry={w}
                    place={group.waiting.indexOf(w) + 1 || null}
                    free={free}
                    eventStartDate={event.start_date}
                  />
                ))}
              </Table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function EntryRow({
  entry: w,
  place,
  free,
  eventStartDate,
}: {
  entry: Entry;
  place: number | null;
  free: number;
  eventStartDate: string;
}) {
  const people = Array.isArray(w.guests_json) ? (w.guests_json as StoredGuest[]) : [];
  const name = `${w.contact_first_name} ${w.contact_last_name}`;
  const waiting = w.status === "wartend";
  // Nachgerückt, aber die Reservierung gibt es nicht mehr
  const dropped =
    w.status !== "umgewandelt"
      ? null
      : !w.converted_reservation_id
        ? "geloescht"
        : w.reservation_status === "storniert" || w.reservation_status === "abgelaufen"
          ? w.reservation_status
          : null;
  const rows = (
    <>
      <TableRow className="border-b-0 hover:bg-transparent">
        <TableCell className="font-medium">{place ?? "–"}</TableCell>
        <TableCell>
          <p className="font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{w.contact_email}</p>
          {w.contact_phone && <p className="text-xs text-muted-foreground">{w.contact_phone}</p>}
        </TableCell>
        <TableCell>{w.guest_count}</TableCell>
        <TableCell>
          <WaitlistStatusBadge status={dropped ?? w.status} />
        {dropped && <p className="mt-1 text-xs text-muted-foreground">war nachgerückt</p>}
          {waiting && !readyForPromotion(w.guests_json) && (
            <p className="mt-1 max-w-[230px] whitespace-normal text-xs text-muted-foreground">
              Zustimmungen oder Geburtsdaten fehlen, rückt nur von Hand nach
            </p>
          )}
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">{formatDateTime(w.created_at)}</TableCell>
        <TableCell>
          <div className="flex items-center gap-2">
            {waiting && <ConvertWaitlistButton entryId={w.id} name={name} hasAvailableHouse={free > 0} />}
            {w.converted_reservation_id && (
              <Link href={`/admin/reservierungen/${w.converted_reservation_id}`} className="text-link text-sm">
                Zur Reservierung
              </Link>
            )}
            <WaitlistRemoveButton entryId={w.id} />
          </div>
        </TableCell>
      </TableRow>
      <TableRow className="border-b-0 hover:bg-transparent">
        <TableCell />
        <TableCell colSpan={5} className="pb-3 pt-0 whitespace-normal">
          <PeopleSummary
            people={people}
            contact={{
              first_name: w.contact_first_name,
              last_name: w.contact_last_name,
              email: w.contact_email,
            }}
            second={people[0]?.request?.second_payer ?? null}
            eventStartDate={eventStartDate}
          />
        </TableCell>
      </TableRow>
    </>
  );
  const color = waiting ? undefined : "text-muted-foreground";
  // Nur Nachgerückte haben eine Reservierung, die sich öffnen lässt
  return w.converted_reservation_id ? (
    <ClickableEntry href={`/admin/reservierungen/${w.converted_reservation_id}`} className={color}>
      {rows}
    </ClickableEntry>
  ) : (
    <tbody className={cn("border-b last:border-b-0", color)}>{rows}</tbody>
  );
}

function WaitlistStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    wartend: { label: "Wartend", variant: "outline" },
    benachrichtigt: { label: "Benachrichtigt", variant: "default" },
    abgelaufen: { label: "Abgelaufen", variant: "secondary" },
    storniert: { label: "Storniert", variant: "destructive" },
    geloescht: { label: "Reservierung gelöscht", variant: "secondary" },
    umgewandelt: { label: "Nachgerückt", variant: "default" },
  };
  const v = map[status] || { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
