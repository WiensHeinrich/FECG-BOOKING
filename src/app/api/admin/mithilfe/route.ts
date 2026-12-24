import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/auth/admin";
import { helpPlanHtml } from "@/lib/print/help-plan";
import { getHelpOverview } from "@/lib/queries/help";

/** Druckansicht der Mithilfe-Einteilung */
export async function GET() {
  await requireAdminAccess();

  const overview = await getHelpOverview();
  if (!overview) return NextResponse.json({ error: "Kein aktives Event" }, { status: 404 });

  const today = new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });

  return new NextResponse(helpPlanHtml(overview.event.title, overview.people, today), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
