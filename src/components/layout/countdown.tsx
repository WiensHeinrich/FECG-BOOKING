"use client";

import { useEffect, useState } from "react";

interface CountdownProps {
  startsAt: string;
  size?: "small" | "large";
}

/** Uhr bis zum Start der Anmeldung. Bis zum ersten Takt im Browser stehen Striche, damit nichts springt. */
export function Countdown({ startsAt, size = "small" }: CountdownProps) {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    const start = new Date(startsAt).getTime();
    const tick = () => setSeconds(Math.max(0, Math.ceil((start - Date.now()) / 1000)));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [startsAt]);

  const large = size === "large";
  const s = seconds ?? 0;
  const parts = [
    { value: Math.floor(s / 86_400), one: "Tag", many: "Tage", short: null },
    { value: Math.floor(s / 3_600) % 24, one: "Stunde", many: "Stunden", short: "Std." },
    { value: Math.floor(s / 60) % 60, one: "Minute", many: "Minuten", short: "Min." },
    { value: s % 60, one: "Sekunde", many: "Sekunden", short: "Sek." },
  ];

  return (
    <div
      role="timer"
      aria-label="Zeit bis zum Start der Anmeldung"
      data-countdown={size}
      className={large ? "grid w-full max-w-[460px] grid-cols-4 gap-2 wide:gap-3" : "grid shrink-0 grid-cols-4 gap-[6px]"}
    >
      {parts.map(({ value, one, many, short }) => (
        <div
          key={many}
          className={
            large
              ? "rounded-2xl border border-border bg-card px-1 py-4 text-center wide:py-5"
              : "min-w-[54px] rounded-lg border border-border bg-card px-1 py-[6px] text-center"
          }
        >
          <span
            className={`block font-semibold leading-none tabular-nums text-primary ${large ? "text-[34px] wide:text-[44px]" : "text-[22px]"}`}
          >
            {seconds === null ? "–" : value}
          </span>
          <span
            className={`block text-muted-foreground ${large ? "mt-2 text-[13px] wide:text-[15px]" : "mt-1 text-[13px] leading-tight"}`}
          >
            {!large && short ? short : value === 1 ? one : many}
          </span>
        </div>
      ))}
    </div>
  );
}
