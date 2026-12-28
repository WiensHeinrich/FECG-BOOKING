"use client";

import { useEffect, useState } from "react";
import { ClipboardList, KeyRound, Printer, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HandoverDetails, HandoverKind } from "@/lib/print/handover";

const STORAGE_KEY = "uebergabe-angaben";
const EMPTY: HandoverDetails = { contactName: "", contactPhone: "", wifiPassword: "", quietTime: "" };

/** Zuletzt eingetragene Angaben, sie bleiben nur auf diesem Gerät gespeichert */
function readDetails(): HandoverDetails | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved ? { ...EMPTY, ...saved } : null;
  } catch {
    return null;
  }
}

/** Öffnet die Druckansicht in einem neuen Tab. Per Formular, damit nichts in der Adresse steht */
function openPrint(kind: HandoverKind, details: HandoverDetails, id = "") {
  const form = document.createElement("form");
  form.method = "post";
  form.action = "/api/admin/uebergabe";
  form.target = "_blank";
  for (const [name, value] of Object.entries({ kind, id, ...details })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
  form.remove();
}

/** Angaben und Knöpfe für die Unterlagen aller belegten Häuser */
export function HandoverPanel({ defaultPhone, houseCount }: { defaultPhone: string; houseCount: number }) {
  const [details, setDetails] = useState<HandoverDetails>({ ...EMPTY, contactPhone: defaultPhone });

  useEffect(() => {
    const saved = readDetails();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- erst im Browser lesbar
    if (saved) setDetails(saved);
  }, []);

  function change(name: keyof HandoverDetails, value: string) {
    const next = { ...details, [name]: value };
    setDetails(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Speicher gesperrt: Die Angaben gelten dann nur für diesen Besuch
    }
  }

  const fields: { name: keyof HandoverDetails; label: string; placeholder: string }[] = [
    { name: "contactName", label: "Ansprechpartner vor Ort", placeholder: "Vor- und Nachname" },
    { name: "contactPhone", label: "Telefon vor Ort", placeholder: "Handynummer" },
    { name: "wifiPassword", label: "WLAN-Passwort", placeholder: "vom Feriendorf" },
    { name: "quietTime", label: "Nachtruhe ab", placeholder: "zum Beispiel 22 Uhr" },
  ];

  return (
    <div id="unterlagen" className="scroll-mt-6 rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">Unterlagen für die Hausübergabe</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
        Diese Angaben stehen in den Mappen. Was leer bleibt, wird als Linie zum Ausfüllen gedruckt.
        Sie werden nur auf diesem Gerät gemerkt.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {fields.map((f) => (
          <div key={f.name} className="space-y-1.5">
            <Label htmlFor={`uebergabe-${f.name}`}>{f.label}</Label>
            <Input
              id={`uebergabe-${f.name}`}
              value={details[f.name]}
              placeholder={f.placeholder}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => change(f.name, e.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-md border p-4">
          <p className="font-medium">Mappe für die Familien</p>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">
            Nur zur Information, ohne Unterschriften. Je Haus Vorder- und Rückseite: Lageplan mit markiertem
            Haus, Notfallnummern und Checkliste für die Abreise. Bitte beidseitig drucken.
          </p>
          <Button type="button" disabled={houseCount === 0} onClick={() => openPrint("familie", details)}>
            <Users className="mr-2 h-4 w-4" />
            Alle Familien drucken ({houseCount})
          </Button>
        </div>
        <div className="rounded-md border p-4">
          <p className="font-medium">Mappe für die Freizeitleitung</p>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">
            Bleibt bei euch. Zuerst die Übersicht mit Lageplan, Bewohnern und Schlüsselliste, dann je Haus ein
            Protokoll mit Unterschriften für die Schlüssel. Bitte einseitig drucken.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href="/api/admin/belegung" target="_blank">
                <ClipboardList className="mr-2 h-4 w-4" />
                Übersicht drucken
              </a>
            </Button>
            <Button type="button" disabled={houseCount === 0} onClick={() => openPrint("leitung", details)}>
              <KeyRound className="mr-2 h-4 w-4" />
              Protokolle drucken ({houseCount})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Beide Mappen für ein einzelnes Haus, jede mit eigenem Knopf */
export function HandoverButtons({
  reservationId,
  defaultPhone,
}: {
  reservationId: string;
  defaultPhone: string;
}) {
  const print = (kind: HandoverKind) =>
    openPrint(kind, readDetails() ?? { ...EMPTY, contactPhone: defaultPhone }, reservationId);
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        title="Mappe für die Familie drucken, nur zur Information"
        onClick={() => print("familie")}
      >
        <Printer className="mr-1.5 h-3.5 w-3.5" />
        Familie
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        title="Übergabeprotokoll mit Unterschriften für die Freizeitleitung drucken"
        onClick={() => print("leitung")}
      >
        <Printer className="mr-1.5 h-3.5 w-3.5" />
        Leitung
      </Button>
    </div>
  );
}
