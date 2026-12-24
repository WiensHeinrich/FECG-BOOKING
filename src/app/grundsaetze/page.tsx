import type { Metadata } from "next";
import { PageHead } from "@/components/site/section";
import { PrinciplesContent } from "@/components/booking/principles-content";

export const metadata: Metadata = {
  title: "Grundsätze der Gemeindefreizeit",
  description: "Werte und Grundsätze der Freien Evangeliums-Christengemeinde Trossingen e.V. für die Gemeindefreizeit.",
};

export default function GrundsaetzePage() {
  return (
    <div>
      <PageHead
        kicker="Eine Veranstaltung der Gemeinde"
        title="Grundsätze der Gemeindefreizeit."
        text="Woran wir uns während der Freizeit orientieren. Die Grundsätze gelten für alle Teilnehmenden."
      />
      <section className="site-container py-[30px] wide:py-[37px]">
        <div className="panel max-w-[760px]">
          <PrinciplesContent />
        </div>
      </section>
    </div>
  );
}
