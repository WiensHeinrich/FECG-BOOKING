import { Badge } from "@/components/ui/badge";

const STATUS = {
  reserviert: { label: "Reserviert", variant: "success" },
  bestaetigt: { label: "Bestätigt", variant: "default" },
  storniert: { label: "Storniert", variant: "destructive" },
  abgelaufen: { label: "Abgelaufen", variant: "secondary" },
} as const;

/** Status einer Reservierung, in der ganzen Verwaltung gleich eingefärbt */
export function StatusBadge({ status }: { status: string }) {
  const v = STATUS[status as keyof typeof STATUS] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={v.variant}>{v.label}</Badge>;
}
