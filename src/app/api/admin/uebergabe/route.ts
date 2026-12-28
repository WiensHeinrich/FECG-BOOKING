import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/auth/admin";
import { activeByHouse } from "@/lib/occupancy";
import { handoverHtml, type HandoverKind } from "@/lib/print/handover";
import { getActiveEventAdmin, getReservations } from "@/lib/queries/admin";

const KINDS: HandoverKind[] = ["familie", "leitung"];

/**
 * Unterlagen zur Hausübergabe zum Ausdrucken, für alle belegten Häuser oder eine Reservierung.
 * Als POST, damit Telefonnummer und WLAN-Passwort nicht in der Adresse stehen.
 */
export async function POST(request: Request) {
  await requireAdminAccess();

  const form = await request.formData();
  const text = (name: string) => String(form.get(name) ?? "").trim().slice(0, 80);
  const kind = KINDS.find((k) => k === text("kind")) ?? "familie";
  const id = text("id");

  const event = await getActiveEventAdmin();
  if (!event) return NextResponse.json({ error: "Kein aktives Event" }, { status: 404 });

  const active = activeByHouse(await getReservations(event.id));
  const html = handoverHtml(event, id ? active.filter((r) => r.id === id) : active, kind, {
    contactName: text("contactName"),
    contactPhone: text("contactPhone"),
    wifiPassword: text("wifiPassword"),
    quietTime: text("quietTime"),
  });
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
