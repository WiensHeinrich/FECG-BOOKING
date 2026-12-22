"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { formatDateTimeLong } from "@/lib/utils/format";

interface RegistrationNoticeProps {
  startsAt: string;
}

const CHECK_INTERVAL_MS = 5_000;
const MAX_REFRESHES = 24;

/**
 * Hinweisband vor dem Start der Anmeldung. Verschwindet zum Startzeitpunkt von selbst,
 * auch wenn die Seite schon länger offen ist oder noch aus dem Zwischenspeicher kommt.
 */
export function RegistrationNotice({ startsAt }: RegistrationNoticeProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const start = new Date(startsAt).getTime();
    let refreshes = 0;
    const check = () => {
      if (Date.now() < start) return;
      setStarted(true);
      // Geht die Uhr des Geräts vor, ist die Anmeldung auf dem Server noch zu. Deshalb wird wiederholt
      // nachgefragt, bis der Server sie öffnet und dieser Hinweis nicht mehr ausgeliefert wird.
      if (pathname !== "/anmeldung" || refreshes >= MAX_REFRESHES) {
        clearInterval(timer);
        return;
      }
      refreshes += 1;
      router.refresh();
    };
    const timer = setInterval(check, CHECK_INTERVAL_MS);
    const first = setTimeout(check, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [startsAt, router, pathname]);

  if (started || pathname.startsWith("/admin") || pathname.startsWith("/login")) return null;

  return (
    <div className="border-b border-border bg-sage" data-registration-notice="">
      <p className="site-container py-3 text-[15px] leading-relaxed">
        <strong>Reservieren könnt ihr ab {formatDateTimeLong(startsAt)}.</strong> Bis dahin könnt ihr euch
        alle Häuser und Informationen in Ruhe ansehen.
      </p>
    </div>
  );
}
