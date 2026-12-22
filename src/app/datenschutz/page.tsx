import type { Metadata } from "next";
import { PageHead } from "@/components/site/section";
import { PrivacyContent } from "@/components/booking/privacy-content";
import { siteConfig } from "@/lib/config/site";
import { getActiveEvent } from "@/lib/queries/events";

export const metadata: Metadata = {
  title: "Datenschutz",
  robots: { index: false },
};

export default async function DatenschutzPage() {
  const event = await getActiveEvent();
  const email = event?.contact_email ?? siteConfig.contactEmail;
  const validity = event?.reservation_validity_days ?? 14;

  return (
    <div>
      <PageHead
        kicker="Rechtliches"
        title={"Datenschutz­hinweise."}
        text="Welche Daten wir bei der Anmeldung zur Gemeindefreizeit verarbeiten, wofür und wie lange."
      />
      <section className="site-container py-[30px] wide:py-[37px]">
        <div className="panel max-w-[760px]">
          <PrivacyContent contactEmail={email} reservationValidityDays={validity} />
        </div>
      </section>
    </div>
  );
}
