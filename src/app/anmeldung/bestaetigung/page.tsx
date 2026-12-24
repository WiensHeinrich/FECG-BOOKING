import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ArrowLeft, User, Users, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateShort } from "@/lib/utils/format";
import { PublicCancelButton } from "@/components/booking/public-cancel-button";

export const metadata: Metadata = {
  title: "Reservierung bestätigt",
};

interface GuestInfo {
  first_name: string;
  last_name: string;
  birth_date: string | null;
  is_child: boolean;
  gender: string | null;
  dietary_notes: string | null;
}

interface Props {
  searchParams: Promise<{ id?: string; token?: string }>;
}

function formatGender(gender: string | null) {
  if (gender === "maennlich") return "Männlich";
  if (gender === "weiblich") return "Weiblich";
  return "–";
}

function formatBirthDate(date: string | null) {
  if (!date) return "–";
  return new Date(date).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default async function BestaetigungPage({ searchParams }: Props) {
  const { id, token } = await searchParams;

  if (!id || !token) {
    return (
      <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-muted-foreground">Ungültiger Bestätigungslink.</p>
      </div>
    );
  }

  const supabase = await createClient();

  const { data: rows } = await supabase.rpc(
    "get_public_reservation_confirmation",
    {
      p_reservation_id: id,
      p_access_token: token,
    }
  );

  const reservation = rows?.[0] as
    | {
        reservation_id: string;
        contact_first_name: string;
        contact_last_name: string;
        contact_email: string;
        contact_phone: string | null;
        contact_gender: string | null;
        total_price: number;
        expires_at: string;
        payment_reference: string;
        house_label: string;
        house_type_name: string;
        bank_account_holder: string;
        bank_iban: string;
        bank_bic: string | null;
        status: string;
        payment_status: string;
        guests_json: GuestInfo[];
        accommodation_price?: number | null;
        tourist_tax?: number | null;
        extra_beds?: number | null;
        extra_bed_total?: number | null;
        pricing_nights?: number | null;
      }
    | undefined;

  if (!reservation) {
    return (
      <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-muted-foreground">
          Reservierung nicht gefunden oder Link nicht mehr gültig.
        </p>
      </div>
    );
  }

  const guests: GuestInfo[] = reservation.guests_json || [];

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          {reservation.status === "storniert" ? (
            <>
              <XCircle className="mx-auto h-16 w-16 text-red-500" />
              <h1 className="page-title mt-4">Reservierung storniert</h1>
              <p className="mt-2 text-muted-foreground">
                Diese Reservierung wurde storniert.
              </p>
            </>
          ) : reservation.status === "bestaetigt" ? (
            <>
              <CheckCircle2 className="mx-auto h-16 w-16 text-[#00ADD6]" />
              <h1 className="page-title mt-4">Buchung bestätigt!</h1>
              <p className="mt-2 text-muted-foreground">
                Eure Zahlung ist eingegangen. Wir freuen uns auf euch!
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 className="mx-auto h-16 w-16 text-[#00ADD6]" />
              <h1 className="page-title mt-4">Reservierung erfolgreich!</h1>
              <p className="mt-2 text-muted-foreground">
                Eure Reservierung wurde erstellt. Bitte überweist den Gesamtbetrag
                aus Hauspreis und Kurtaxe bis spätestens zum angegebenen Datum.
              </p>
              <p className="mx-auto mt-3 max-w-[52ch] rounded-lg bg-sage px-4 py-3 text-[15px] leading-[1.55]">
                Die Bestätigung haben wir an <strong>{reservation.contact_email}</strong> geschickt.
                Nichts angekommen? Schaut bitte auch im Spam-Ordner nach und markiert die Mail dort
                als „Kein Spam“.
              </p>
            </>
          )}
        </div>

        <Card>
          <CardContent className="pt-6">
            {/* Reservierungsdetails */}
            <h2 className="font-semibold">Reservierungsdetails</h2>
            <div className="mt-4 space-y-2 text-base">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Unterkunft</span>
                <span className="font-medium">
                  {reservation.house_label && reservation.house_label !== reservation.house_type_name
                    ? `${reservation.house_type_name} – ${reservation.house_label}`
                    : reservation.house_type_name}
                </span>
              </div>
              {reservation.status !== "storniert" && reservation.status !== "abgelaufen" && (
                <p className="text-sm text-muted-foreground">
                  Wir bemühen uns, euch genau dieses Haus zu geben. Ein Anspruch auf eine bestimmte
                  Hausnummer besteht jedoch nicht.
                </p>
              )}
              {reservation.accommodation_price !== null && reservation.accommodation_price !== undefined && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Hauspreis ({reservation.pricing_nights ?? 1} {(reservation.pricing_nights ?? 1) === 1 ? "Nacht" : "Nächte"})
                    </span>
                    <span>{formatCurrency(reservation.accommodation_price)}</span>
                  </div>
                  {(reservation.extra_beds ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{reservation.extra_beds}x Zustellbett</span>
                      <span>{formatCurrency(reservation.extra_bed_total ?? 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Kurtaxe</span>
                    <span>{formatCurrency(reservation.tourist_tax ?? 0)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gesamtbetrag</span>
                <span className="font-semibold">
                  {formatCurrency(reservation.total_price)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gültig bis</span>
                <span>{formatDateShort(reservation.expires_at)}</span>
              </div>
            </div>

            <Separator className="my-4" />

            {/* Kontaktperson */}
            <h2 className="flex items-center gap-2 font-semibold">
              <User className="h-4 w-4 text-primary" />
              Kontaktperson
            </h2>
            <div className="mt-3 space-y-1.5 rounded-md bg-primary/5 p-4 text-base">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">
                  {reservation.contact_first_name} {reservation.contact_last_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">E-Mail</span>
                <span>{reservation.contact_email}</span>
              </div>
              {reservation.contact_phone && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Telefon</span>
                  <span>{reservation.contact_phone}</span>
                </div>
              )}
              {reservation.contact_gender && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Geschlecht</span>
                  <span>{formatGender(reservation.contact_gender)}</span>
                </div>
              )}
            </div>

            {/* Gästeliste */}
            {guests.length > 0 && (
              <>
                <Separator className="my-4" />
                <h2 className="flex items-center gap-2 font-semibold">
                  <Users className="h-4 w-4 text-primary" />
                  Angemeldete Gäste ({guests.length})
                </h2>
                <div className="mt-3 space-y-3">
                  {guests.map((guest, index) => (
                    <div
                      key={index}
                      className="rounded-md border bg-card p-3 text-base"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">
                          {index + 1}. {guest.first_name} {guest.last_name}
                        </span>
                        {guest.is_child && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-700">
                            Kind
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span>Geburtsdatum: {formatBirthDate(guest.birth_date)}</span>
                        <span>Geschlecht: {formatGender(guest.gender)}</span>
                        {guest.dietary_notes && (
                          <span className="col-span-2">
                            Hinweise: {guest.dietary_notes}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <Separator className="my-4" />

            {reservation.status === "storniert" && (
              <div className="rounded-md border border-red-200 bg-red-50 p-4 text-base text-red-800">
                <p className="font-semibold">Diese Reservierung ist storniert.</p>
                <p className="mt-1">
                  Bitte überweist nichts mehr. Die Unterkunft ist wieder freigegeben, eine
                  Bestätigung der Stornierung kommt per E-Mail. Falls ihr bereits überwiesen habt,
                  meldet euch bitte beim Freizeitteam.
                </p>
              </div>
            )}

            {reservation.status === "reserviert" && (
              <>
            {/* Überweisungsdaten */}
            <h2 className="font-semibold">Überweisungsdaten</h2>
            <div className="mt-4 space-y-2 rounded-md bg-muted p-4 text-base">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-muted-foreground">Empfänger</span>
                <span>{reservation.bank_account_holder}</span>
              </div>
              <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-muted-foreground">IBAN</span>
                <span>{reservation.bank_iban.replace(/\s/g, "").replace(/(.{4})/g, "$1 ").trim()}</span>
              </div>
              {reservation.bank_bic && (
                <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                  <span className="text-muted-foreground">BIC</span>
                  <span>{reservation.bank_bic}</span>
                </div>
              )}
              <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-muted-foreground">Verwendungszweck</span>
                <span className="break-words font-semibold">
                  {reservation.payment_reference}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-muted-foreground">Betrag</span>
                <span className="font-semibold">
                  {formatCurrency(reservation.total_price)}
                </span>
              </div>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">
              Bitte gebt unbedingt den <strong>Verwendungszweck</strong> an, damit wir eure
              Zahlung zuordnen können.
            </p>
              </>
            )}

            {reservation.status === "bestaetigt" && (
              <p className="text-base text-muted-foreground">
                Eure Zahlung ist eingegangen, es ist nichts weiter zu tun.
              </p>
            )}

            {/* Stornierungsmöglichkeit für den Gast */}
            {reservation.status === "reserviert" && (
              <>
                <Separator className="my-4" />
                <div id="stornieren" className="scroll-mt-28">
                  <PublicCancelButton
                    reservationId={reservation.reservation_id}
                    token={token!}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="mt-8 text-center">
          <Button asChild variant="outline" className="gap-2">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Zurück zur Startseite
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
