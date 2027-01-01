"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatDateTimeLong } from "@/lib/utils/format";
import { Countdown } from "@/components/layout/countdown";

interface RegistrationNoticeProps {
  startsAt: string;
}

const CHECK_INTERVAL_MS = 1_000;
const REFRESH_INTERVAL_MS = 5_000;
const MAX_REFRESHES = 24;

/**
 * Hinweisband mit Countdown vor dem Start der Anmeldung. Wechselt zum Startzeitpunkt von selbst auf
 * "geöffnet", auch wenn die Seite schon länger offen ist oder noch aus dem Zwischenspeicher kommt.
 * Auf /anmeldung steht die große Uhr in der Seite, hier läuft dann nur das automatische Öffnen.
 */
export function RegistrationNotice({ startsAt }: RegistrationNoticeProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const start = new Date(startsAt).getTime();
    let refreshes = 0;
    let lastRefresh = 0;
    const check = () => {
      if (Date.now() < start) return;
      setStarted(true);
      // Geht die Uhr des Geräts vor, ist die Anmeldung auf dem Server noch zu. Deshalb wird wiederholt
      // nachgefragt, bis der Server sie öffnet und dieser Hinweis nicht mehr ausgeliefert wird.
      // Auf /unterkuenfte erscheint dadurch von selbst, welche Häuser frei sind.
      if (!["/anmeldung", "/unterkuenfte"].includes(pathname) || refreshes >= MAX_REFRESHES) {
        clearInterval(timer);
        return;
      }
      if (Date.now() - lastRefresh < REFRESH_INTERVAL_MS) return;
      lastRefresh = Date.now();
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

  if (pathname === "/anmeldung" || pathname.startsWith("/admin") || pathname.startsWith("/login")) return null;

  if (started) {
    return (
      <div className="border-b border-border bg-sage" data-registration-notice="open">
        <div className="site-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 text-[15px] leading-relaxed">
          <strong>Die Anmeldung ist geöffnet.</strong>
          <Link href="/anmeldung" className="btn-primary">
            Jetzt anmelden
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-border bg-sage" data-registration-notice="">
      <div className="site-container flex flex-col gap-3 py-3 wide:flex-row wide:items-center wide:justify-between wide:gap-8">
        <p className="text-[15px] leading-relaxed">
          <strong>Reservieren könnt ihr ab {formatDateTimeLong(startsAt)}.</strong> Bis dahin könnt ihr euch
          alle Häuser und Informationen in Ruhe ansehen.
        </p>
        <Countdown startsAt={startsAt} />
      </div>
    </div>
  );
}
