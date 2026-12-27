import type { createAdminClient } from "@/lib/supabase/admin";
import type { ReservationShare } from "@/lib/types/database";

/** Tabelle fehlt noch, weil Migration 018 nicht ausgeführt ist */
const TABLE_MISSING = ["42P01", "PGRST205"];

/**
 * Anteile bei getrennter Zahlung, je Reservierung nach Familie sortiert.
 * Reservierungen mit einer gemeinsamen Zahlung kommen darin nicht vor.
 * Andere Fehler werden geworfen: sonst würde ein geteiltes Haus wie ein ganz bezahltes behandelt.
 */
export async function loadShares(
  supabase: ReturnType<typeof createAdminClient>,
  reservationIds: string[]
): Promise<Map<string, ReservationShare[]>> {
  const result = new Map<string, ReservationShare[]>();
  if (reservationIds.length === 0) return result;

  const { data, error } = await supabase
    .from("reservation_shares")
    .select("*")
    .in("reservation_id", reservationIds)
    .order("payer");

  if (error) {
    if (TABLE_MISSING.includes(error.code)) return result;
    throw new Error(`Anteile konnten nicht geladen werden: ${error.message}`);
  }

  for (const row of data as ReservationShare[]) {
    const share = { ...row, amount: Number(row.amount) };
    result.set(share.reservation_id, [...(result.get(share.reservation_id) ?? []), share]);
  }
  return result;
}
