import type { Metadata } from "next";
import Link from "next/link";
import { getActiveEvent } from "@/lib/queries/events";
import { getAvailability, getHouseStatus, getHouseTypes } from "@/lib/queries/houses";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { getRegistrationInfo } from "@/lib/utils/registration";
import { ratesFromEvent } from "@/lib/utils/pricing";
import { formatDateTimeLong } from "@/lib/utils/format";
import { siteConfig } from "@/lib/config/site";
import { PageHead } from "@/components/site/section";
import { Countdown } from "@/components/layout/countdown";

export const metadata: Metadata = {
  title: "Anmeldung",
  description: "Meldet euch für die Gemeindefreizeit an und reserviert eure Unterkunft.",
};

interface Props {
  searchParams: Promise<{ unterkunft?: string; haus?: string }>;
}

export default async function AnmeldungPage({ searchParams }: Props) {
  const event = await getActiveEvent();
  const { unterkunft, haus } = await searchParams;

  if (!event) {
    return (
      <div className="site-container flex min-h-[60vh] items-center justify-center">
        <p className="text-muted-foreground">Keine aktive Freizeit gefunden.</p>
      </div>
    );
  }

  const registration = getRegistrationInfo(event);

  if (registration.status !== "open") {
    return (
      <div className="site-container flex min-h-[60vh] items-center justify-center">
        <div className="max-w-[60ch] text-center">
          {registration.status === "upcoming" ? (
            <>
              <h1 className="page-title">Bald geht es los</h1>
              <p className="mt-3 text-muted-foreground">
                Die Anmeldung startet am {formatDateTimeLong(event.registration_start)}. Schaut euch bis
                dahin schon einmal die Häuser an und überlegt, wer mitkommt.
              </p>
              <div className="mt-7 flex justify-center">
                <Countdown startsAt={event.registration_start} size="large" />
              </div>
              <p className="text-small mt-3">
                Ihr könnt die Seite offen lassen, die Anmeldung öffnet sich von selbst.
              </p>
              <Link href="/unterkuenfte" className="btn-primary mt-6">
                Unterkünfte ansehen
              </Link>
            </>
          ) : (
            <>
              <h1 className="page-title">Anmeldung nicht möglich</h1>
              <p className="mt-3 text-muted-foreground">Die Anmeldefrist ist leider abgelaufen.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const [houseTypes, availability, houseStatus] = await Promise.all([
    getHouseTypes(event.id),
    getAvailability(event.id).catch(() => null),
    getHouseStatus(event.id).catch(() => null),
  ]);
  const houseNumber = haus && /^\d{1,3}$/.test(haus) ? Number(haus) : null;

  const rates = ratesFromEvent(event);
  const initial = unterkunft
    ? houseTypes.find((ht) => ht.slug === unterkunft || ht.id === unterkunft)
    : undefined;

  return (
    <div>
      <PageHead
        kicker="Schön, dass ihr dabei seid"
        title="Ein paar Angaben. Dann seid ihr dabei."
        text="Wählt eure Unterkunft und tragt alle Mitreisenden ein. Vor dem Absenden könnt ihr alles noch einmal prüfen."
      />
      <section className="site-container pb-[38px] pt-7">
        <BookingWizard
          eventId={event.id}
          eventStartDate={event.start_date}
          eventEndDate={event.end_date}
          houseTypes={houseTypes}
          availability={availability}
          houseStatus={houseStatus}
          reservationValidityDays={event.reservation_validity_days}
          contactEmail={event.contact_email ?? siteConfig.contactEmail}
          rates={rates}
          splitPaymentEnabled={event.split_payment_enabled === true}
          initialHouseTypeId={initial?.id ?? null}
          initialHouseNumber={initial ? houseNumber : null}
        />
      </section>
    </div>
  );
}
