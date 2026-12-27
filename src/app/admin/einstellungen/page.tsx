"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateEventSettings } from "@/lib/actions/admin";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { berlinInputToIso, formatDateTimeLong, toBerlinInputValue } from "@/lib/utils/format";
import type { Event } from "@/lib/types/database";

function parseAmount(value: FormDataEntryValue | null): number | undefined {
  if (value === null || value === "") return undefined;
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
}

function parseWhole(value: FormDataEntryValue | null): number | undefined {
  if (value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

export default function EinstellungenPage() {
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("events")
        .select("*")
        .eq("is_active", true)
        .single();
      setEvent(data);
      setLoading(false);
    }
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;

    const form = new FormData(e.currentTarget);
    const registrationStart = berlinInputToIso(String(form.get("registration_start") ?? ""));
    const registrationEnd = berlinInputToIso(String(form.get("registration_end") ?? ""));
    if (!registrationStart || !registrationEnd) {
      toast.error("Bitte Datum und Uhrzeit für Beginn und Ende der Anmeldung angeben.");
      return;
    }
    if (registrationEnd <= registrationStart) {
      toast.error("Das Ende der Anmeldung muss nach dem Beginn liegen.");
      return;
    }

    setSaving(true);

    const result = await updateEventSettings(event.id, {
      title: form.get("title") as string,
      description: form.get("description") as string,
      location: form.get("location") as string,
      location_address: form.get("location_address") as string,
      start_date: form.get("start_date") as string,
      end_date: form.get("end_date") as string,
      registration_start: registrationStart,
      registration_end: registrationEnd,
      contact_email: form.get("contact_email") as string,
      contact_phone: form.get("contact_phone") as string,
      bank_account_holder: form.get("bank_account_holder") as string,
      bank_iban: form.get("bank_iban") as string,
      bank_bic: form.get("bank_bic") as string,
      bank_reference_prefix: form.get("bank_reference_prefix") as string,
      tourist_tax_adult_rate: parseAmount(form.get("tourist_tax_adult_rate")),
      tourist_tax_child_rate: parseAmount(form.get("tourist_tax_child_rate")),
      tourist_tax_child_min_age: parseWhole(form.get("tourist_tax_child_min_age")),
      tourist_tax_adult_min_age: parseWhole(form.get("tourist_tax_adult_min_age")),
      extra_bed_price_per_day: parseAmount(form.get("extra_bed_price_per_day")),
      max_extra_beds: parseWhole(form.get("max_extra_beds")),
    });

    if (result.error) {
      toast.error(result.error);
    } else {
      setEvent({ ...event, registration_start: registrationStart, registration_end: registrationEnd });
      toast.success("Einstellungen gespeichert!");
    }
    setSaving(false);
  }

  if (loading) return <p>Laden...</p>;
  if (!event) return <p>Kein aktives Event.</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Einstellungen</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Anmeldezeitraum */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Start der Anmeldung</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Gespeichert: Reservieren ist möglich ab {formatDateTimeLong(event.registration_start)} bis{" "}
              {formatDateTimeLong(event.registration_end)}. Davor ist die Seite sichtbar, aber niemand kann
              reservieren, und auf der Seite läuft ein Countdown bis zum Start. Alle Uhrzeiten sind deutsche Zeit.
            </p>
            <div className="space-y-2">
              <Label htmlFor="registration_start">Anmeldung ab (Datum und Uhrzeit)</Label>
              <Input
                id="registration_start"
                name="registration_start"
                type="datetime-local"
                required
                defaultValue={toBerlinInputValue(event.registration_start)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="registration_end">Anmeldung bis (Datum und Uhrzeit)</Label>
              <Input
                id="registration_end"
                name="registration_end"
                type="datetime-local"
                required
                defaultValue={toBerlinInputValue(event.registration_end)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Event-Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Event-Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="title">Titel</Label>
              <Input id="title" name="title" defaultValue={event.title} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Beschreibung</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={event.description || ""}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="start_date">Startdatum</Label>
              <Input
                id="start_date"
                name="start_date"
                type="date"
                defaultValue={event.start_date}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">Enddatum</Label>
              <Input
                id="end_date"
                name="end_date"
                type="date"
                defaultValue={event.end_date}
              />
            </div>
          </CardContent>
        </Card>

        {/* Ort */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ort</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="location">Ortsname</Label>
              <Input
                id="location"
                name="location"
                defaultValue={event.location}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location_address">Adresse</Label>
              <Input
                id="location_address"
                name="location_address"
                defaultValue={event.location_address || ""}
              />
            </div>
          </CardContent>
        </Card>

        {/* Kontakt */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kontakt</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contact_email">E-Mail</Label>
              <Input
                id="contact_email"
                name="contact_email"
                type="email"
                defaultValue={event.contact_email}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_phone">Telefon</Label>
              <Input
                id="contact_phone"
                name="contact_phone"
                defaultValue={event.contact_phone || ""}
              />
            </div>
          </CardContent>
        </Card>

        {/* Kurtaxe und Zustellbetten */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kurtaxe und Zustellbetten</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tourist_tax_adult_rate">Kurtaxe Erwachsene (Euro pro Person und Tag)</Label>
              <Input id="tourist_tax_adult_rate" name="tourist_tax_adult_rate" type="number" step="0.01" min="0"
                defaultValue={event.tourist_tax_adult_rate ?? 2.6} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tourist_tax_adult_min_age">Erwachsenentarif ab Alter (Jahre)</Label>
              <Input id="tourist_tax_adult_min_age" name="tourist_tax_adult_min_age" type="number" step="1" min="0"
                defaultValue={event.tourist_tax_adult_min_age ?? 18} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tourist_tax_child_rate">Kurtaxe Kinder (Euro pro Person und Tag)</Label>
              <Input id="tourist_tax_child_rate" name="tourist_tax_child_rate" type="number" step="0.01" min="0"
                defaultValue={event.tourist_tax_child_rate ?? 1.5} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tourist_tax_child_min_age">Kindertarif ab Alter (Jahre, darunter frei)</Label>
              <Input id="tourist_tax_child_min_age" name="tourist_tax_child_min_age" type="number" step="1" min="0"
                defaultValue={event.tourist_tax_child_min_age ?? 6} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="extra_bed_price_per_day">Zustellbett (Euro pro Bett und Tag)</Label>
              <Input id="extra_bed_price_per_day" name="extra_bed_price_per_day" type="number" step="0.01" min="0"
                defaultValue={event.extra_bed_price_per_day ?? 19} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="max_extra_beds">Maximale Zustellbetten pro Unterkunft</Label>
              <Input id="max_extra_beds" name="max_extra_beds" type="number" step="1" min="0"
                defaultValue={event.max_extra_beds ?? 2} />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Die Werte gelten für neue Reservierungen. Das Alter wird zum Freizeitbeginn berechnet.
            </p>
          </CardContent>
        </Card>

        {/* Bankdaten */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Bankdaten</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="bank_account_holder">Kontoinhaber</Label>
              <Input
                id="bank_account_holder"
                name="bank_account_holder"
                defaultValue={event.bank_account_holder}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_iban">IBAN</Label>
              <Input
                id="bank_iban"
                name="bank_iban"
                defaultValue={event.bank_iban}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_bic">BIC</Label>
              <Input
                id="bank_bic"
                name="bank_bic"
                defaultValue={event.bank_bic || ""}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="bank_reference_prefix">
                Verwendungszweck-Präfix
              </Label>
              <Input
                id="bank_reference_prefix"
                name="bank_reference_prefix"
                defaultValue={event.bank_reference_prefix || ""}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Speichern..." : "Einstellungen speichern"}
        </Button>
      </form>
    </div>
  );
}
