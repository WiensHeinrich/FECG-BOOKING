import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/auth/admin";
import { paymentListHtml } from "@/lib/print/payment-list";
import { getActiveEventAdmin, getReservations } from "@/lib/queries/admin";

/** Zahlungsliste für die Buchhaltung, öffnet direkt das Druckfenster */
export async function GET() {
  await requireAdminAccess();

  const event = await getActiveEventAdmin();
  if (!event) return NextResponse.json({ error: "Kein aktives Event" }, { status: 404 });

  const html = paymentListHtml(event, await getReservations(event.id), new Date());
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
