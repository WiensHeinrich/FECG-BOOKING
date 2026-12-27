import { format, formatDistanceToNow } from "date-fns";
import { de } from "date-fns/locale";

/** Bezeichnung des Hauses, z. B. "Haus 16", "Gästehaus G11" oder "Villa III" */
export function houseLabel(house: { house_number: number; label?: string | null }): string {
  return house.label || `Haus ${house.house_number}`;
}

export function formatDate(date: string | Date): string {
  return format(new Date(date), "dd. MMMM yyyy", { locale: de });
}

// Datum eines Zeitpunkts in deutscher Zeit, unabhängig von der Server-Zeitzone (Vercel läuft in UTC)
export function formatDateBerlin(date: string | Date): string {
  return new Date(date).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });
}

export function formatDateShort(date: string | Date): string {
  return format(new Date(date), "dd.MM.yyyy", { locale: de });
}

export function formatDateRange(start: string | Date, end: string | Date): string {
  const s = new Date(start);
  const e = new Date(end);

  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${format(s, "dd.")} - ${format(e, "dd. MMMM yyyy", { locale: de })}`;
  }

  return `${format(s, "dd. MMMM", { locale: de })} - ${format(e, "dd. MMMM yyyy", { locale: de })}`;
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

// Zeitpunkt in deutscher Zeit, z. B. "10. Januar 2027, 15:00 Uhr"
export function formatDateTimeLong(date: string | Date): string {
  const time = new Date(date).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
  return `${formatDateBerlin(date)}, ${time} Uhr`;
}

function berlinOffsetMs(time: number): number {
  const berlin = new Date(time).toLocaleString("sv-SE", { timeZone: "Europe/Berlin" });
  return new Date(`${berlin.replace(" ", "T")}Z`).getTime() - Math.floor(time / 1000) * 1000;
}

// Wert für <input type="datetime-local"> in deutscher Zeit, unabhängig von der Zeitzone des Geräts
export function toBerlinInputValue(date: string | Date): string {
  const time = new Date(date).getTime();
  return new Date(time + berlinOffsetMs(time)).toISOString().slice(0, 16);
}

// Umkehrung von toBerlinInputValue: Eingabe in deutscher Zeit als ISO-Zeitpunkt
export function berlinInputToIso(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return undefined;
  const asUtc = new Date(`${value.slice(0, 16)}:00Z`).getTime();
  if (Number.isNaN(asUtc)) return undefined;
  const guess = asUtc - berlinOffsetMs(asUtc);
  return new Date(asUtc - berlinOffsetMs(guess)).toISOString();
}

export function formatTimeUntil(date: string | Date): string {
  return formatDistanceToNow(new Date(date), { locale: de, addSuffix: true });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
