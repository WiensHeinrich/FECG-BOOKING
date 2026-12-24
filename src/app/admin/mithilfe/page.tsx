import Link from "next/link";
import { Printer } from "lucide-react";
import { HelpMatrix } from "@/components/admin/help-matrix";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { setHelpAssignment } from "@/lib/actions/help";
import { HELP_ANY, HELP_AREAS } from "@/lib/config/help-areas";
import { getHelpOverview, type HelpPerson } from "@/lib/queries/help";

export default async function MithilfePage() {
  const overview = await getHelpOverview();
  if (!overview) return <p>Kein aktives Event.</p>;

  const { people, state } = overview;
  const byArea = new Map<string, HelpPerson[]>(
    HELP_AREAS.map((a) => [
      a.key,
      people.filter((p) => (a.key === HELP_ANY ? p.any : p.wishes.includes(a.key) || p.assigned.includes(a.key))),
    ])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Mithilfe</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Alle Gäste ab 14 Jahren aus reservierten und bestätigten Buchungen. Zum Einteilen das Feld
            bei der Person anklicken, ein zweiter Klick nimmt die Einteilung zurück.
          </p>
        </div>
        {people.length > 0 && (
          <a
            href="/api/admin/mithilfe"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
          >
            <Printer className="h-4 w-4" />
            Liste drucken
          </a>
        )}
      </div>

      {state !== "ok" && (
        <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {state === "missing"
            ? "Zum Einteilen fehlt noch ein Schritt: Bitte Migration 017 im Supabase SQL-Editor ausführen. Die Wünsche sind schon sichtbar."
            : "Die Einteilung konnte gerade nicht geladen werden. Bitte die Seite neu laden."}
        </p>
      )}

      {people.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Anmeldungen.</p>
      ) : (
        <Tabs defaultValue="einteilung">
          <TabsList>
            <TabsTrigger value="einteilung">Einteilung</TabsTrigger>
            <TabsTrigger value="bereiche">Nach Bereich</TabsTrigger>
          </TabsList>

          <TabsContent value="einteilung" className="mt-4">
            <HelpMatrix people={people} editable={state === "ok"} save={setHelpAssignment} />
          </TabsContent>

          <TabsContent value="bereiche" className="mt-4 space-y-6">
            <div className="flex flex-wrap gap-2">
              {HELP_AREAS.map((area) => (
                <a
                  key={area.key}
                  href={`#${area.key}`}
                  className="rounded-full border bg-card px-3 py-1 text-sm hover:bg-accent"
                >
                  {area.label}: <strong>{byArea.get(area.key)?.length ?? 0}</strong>
                </a>
              ))}
            </div>

            {HELP_AREAS.map((area) => {
              const helpers = byArea.get(area.key) ?? [];
              return (
                <Card key={area.key} id={area.key} className="scroll-mt-6">
                  <CardHeader>
                    <CardTitle className="text-base">
                      {area.label} ({helpers.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {helpers.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Noch niemand.</p>
                    ) : (
                      <div className="rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Name</TableHead>
                              <TableHead>Unterkunft</TableHead>
                              <TableHead>Kontaktperson</TableHead>
                              <TableHead>Telefon</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {helpers.map((h) => (
                              <TableRow key={h.guestId}>
                                <TableCell>
                                  <Link
                                    href={`/admin/reservierungen/${h.reservationId}`}
                                    className="font-medium text-primary hover:underline"
                                  >
                                    {h.firstName} {h.lastName}
                                  </Link>
                                  {h.assigned.includes(area.key) && <Badge className="ml-2">eingeteilt</Badge>}
                                </TableCell>
                                <TableCell className="text-sm">{h.house}</TableCell>
                                <TableCell className="text-sm">{h.contact}</TableCell>
                                <TableCell className="text-sm">
                                  {h.phone ? (
                                    <a href={`tel:${h.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">
                                      {h.phone}
                                    </a>
                                  ) : (
                                    "–"
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
