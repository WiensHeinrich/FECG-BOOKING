import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/auth/admin";
import { occupancyListHtml } from "@/lib/print/occupancy-list";
import { getActiveEventAdmin, getHouseOccupancy, getReservations } from "@/lib/queries/admin";
import { formatDateBerlin } from "@/lib/utils/format";

/** Belegung zum Ausdrucken für die Freizeitleitung */
export async function GET() {
  await requireAdminAccess();

  const event = await getActiveEventAdmin();
  if (!event) return NextResponse.json({ error: "Kein aktives Event" }, { status: 404 });

  const [houseTypes, reservations] = await Promise.all([getHouseOccupancy(event.id), getReservations(event.id)]);
  return new NextResponse(occupancyListHtml(event, houseTypes, reservations, formatDateBerlin(new Date())), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
