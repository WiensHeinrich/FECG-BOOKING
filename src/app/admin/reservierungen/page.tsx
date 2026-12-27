import { getReservations, getActiveEventAdmin } from "@/lib/queries/admin";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate, houseLabel } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Printer } from "lucide-react";
import { DeleteReservationButton } from "@/components/admin/delete-reservation-button";
import { ClickableRow } from "@/components/admin/clickable-row";
import { PeopleSummary } from "@/components/admin/people-summary";

type Entry = Awaited<ReturnType<typeof getReservations>>[number];

const isActive = (r: Entry) => r.status === "reserviert" || r.status === "bestaetigt";

export default async function ReservierungenPage() {
  const event = await getActiveEventAdmin();
  if (!event) return <p>Kein aktives Event.</p>;

  const reservations = await getReservations(event.id);

  // Ein Abschnitt je Unterkunftsart, Reihenfolge wie auf der Seite
  const groups = new Map<string, { type: Entry["house"]["house_type"]; entries: Entry[] }>();
  for (const r of reservations) {
    const type = r.house.house_type;
    const group = groups.get(type.id) ?? { type, entries: [] };
    group.entries.push(r);
    groups.set(type.id, group);
  }
  const sorted = [...groups.values()].sort((a, b) => a.type.sort_order - b.type.sort_order);
  for (const group of sorted) {
    // Nach Hausnummer, beim selben Haus nach Zeitpunkt: erst die Stornierung, dann die neue Buchung
    group.entries.sort(
      (a, b) =>
        a.house.house_number - b.house.house_number ||
        Date.parse(a.created_at) - Date.parse(b.created_at)
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Reservierungen</h1>
        {reservations.length > 0 && (
          <a
            href="/api/admin/export-pdf"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
          >
            <Printer className="h-4 w-4" />
            Zahlungsliste drucken
          </a>
        )}
      </div>

      {reservations.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Reservierungen.</p>
      ) : (
        sorted.map(({ type, entries }) => {
          const taken = entries.filter(isActive).length;
          return (
            <section key={type.id} className="space-y-3" data-reservation-type={type.name}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-1 text-lg font-semibold">{type.name}</h2>
                <Badge variant="secondary">
                  {taken} von {type.total_quantity} vergeben
                </Badge>
              </div>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-32">Haus</TableHead>
                      <TableHead className="w-16">Gäste</TableHead>
                      <TableHead className="w-24">Betrag</TableHead>
                      <TableHead className="w-28">Status</TableHead>
                      <TableHead className="w-36">Zahlung</TableHead>
                      <TableHead className="w-36">Ablauf</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  {entries.map((r) => (
                    <tbody key={r.id} className="group border-b last:border-b-0">
                      <ClickableRow
                        href={`/admin/reservierungen/${r.id}`}
                        className={cn(
                          "border-b-0 hover:bg-transparent group-hover:bg-muted/50",
                          !isActive(r) && "text-muted-foreground"
                        )}
                      >
                        <TableCell>
                          <Link
                            href={`/admin/reservierungen/${r.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {r.contact_first_name} {r.contact_last_name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {r.contact_email}
                          </p>
                        </TableCell>
                        <TableCell className="text-sm">{houseLabel(r.house)}</TableCell>
                        <TableCell>{r.guests.length}</TableCell>
                        <TableCell className="font-medium">
                          {formatCurrency(r.total_price)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={r.status} />
                        </TableCell>
                        <TableCell>
                          {r.shares.length > 0 && r.shares.some((s) => !s.paid_at) ? (
                            <Badge variant="outline">
                              {r.shares.filter((s) => s.paid_at).length} von {r.shares.length} bezahlt
                            </Badge>
                          ) : (
                            <PaymentBadge status={r.payment_status} />
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {r.status === "reserviert"
                            ? formatDate(r.expires_at)
                            : "–"}
                        </TableCell>
                        <TableCell data-no-row-click="">
                          <DeleteReservationButton
                            reservationId={r.id}
                            name={`${r.contact_first_name} ${r.contact_last_name}`}
                          />
                        </TableCell>
                      </ClickableRow>
                      <ClickableRow
                        href={`/admin/reservierungen/${r.id}`}
                        className={cn(
                          "border-b-0 hover:bg-transparent group-hover:bg-muted/50",
                          !isActive(r) && "text-muted-foreground"
                        )}
                      >
                        <TableCell colSpan={8} className="pb-3 pt-0 whitespace-normal">
                          <PeopleSummary
                            people={[...r.guests].sort((a, b) => a.sort_order - b.sort_order)}
                            contact={{ last_name: r.contact_last_name }}
                            second={r.shares.find((s) => s.payer === 2) ?? null}
                            eventStartDate={event.start_date}
                          />
                        </TableCell>
                      </ClickableRow>
                    </tbody>
                  ))}
                </Table>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    reserviert: { label: "Reserviert", variant: "outline" },
    bestaetigt: { label: "Bestätigt", variant: "default" },
    storniert: { label: "Storniert", variant: "destructive" },
    abgelaufen: { label: "Abgelaufen", variant: "secondary" },
  };
  const v = map[status] || { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}

function PaymentBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    ausstehend: { label: "Ausstehend", variant: "outline" },
    eingegangen: { label: "Bezahlt", variant: "default" },
    erstattet: { label: "Erstattet", variant: "secondary" },
  };
  const v = map[status] || { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
