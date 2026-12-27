"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { sendEmail } from "@/lib/email/send";
import { waitlistConfirmationEmail, adminNewWaitlistEmail } from "@/lib/email/templates";
import { ADMIN_EMAIL } from "@/lib/email/resend";
import type { GuestEmailData } from "@/lib/email/templates";
import { dbMessage } from "@/lib/utils/db-messages";
import { bookingFormSchema, type BookingFormInput } from "@/lib/validations/booking";
import type { WaitlistRequest } from "@/lib/waitlist";

// Die Warteliste verlangt dieselben Angaben wie eine Reservierung, damit die Familie automatisch
// nachrücken kann. Nur ein Wunschhaus gibt es nicht, vergeben wird das Haus, das frei wird.
const waitlistSchema = bookingFormSchema.refine((data) => data.guests.every((g) => g.birth_date), {
  message: "Bitte tragt bei allen Gästen das Geburtsdatum ein",
  path: ["guests"],
});

export async function joinWaitlist(formData: BookingFormInput) {
  const parsed = waitlistSchema.safeParse(formData);

  if (!parsed.success) {
    return { error: `Bitte überprüft eure Eingaben: ${parsed.error.issues[0].message}` };
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("dein-projekt") ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return { error: "Die Warteliste ist in dieser Umgebung nicht verfügbar." };
  }

  const data = parsed.data;
  const supabase = await createClient();

  // Für diese Angaben hat die Warteliste keine eigenen Spalten, sie stehen beim ersten Gast
  const request: WaitlistRequest = {
    rules_accepted_at: new Date().toISOString(),
    extra_beds: data.extra_beds,
    contact_birth_date: data.contact_birth_date || null,
    contact_dietary_notes: data.contact_dietary_notes?.trim() || null,
    second_payer: data.second_payer ?? null,
  };

  const { data: result, error } = await supabase.rpc("join_public_waitlist", {
    p_event_id: data.event_id,
    p_house_type_id: data.house_type_id,
    p_contact_first_name: data.contact_first_name,
    p_contact_last_name: data.contact_last_name,
    p_contact_email: data.contact_email,
    p_contact_phone: data.contact_phone ?? null,
    p_guest_count: data.guests.length,
    p_contact_gender: data.contact_gender ?? null,
    p_guests: data.guests.map((g, i) => (i === 0 ? { ...g, request } : g)),
  });

  if (error) {
    return { error: "Warteliste-Eintrag fehlgeschlagen." };
  }

  if (result?.error || !result?.position) {
    // Inzwischen ist wieder ein Haus frei: Die Seite lädt neu und bietet die normale Buchung an
    if (result?.error?.includes("freie Unterkünfte")) revalidatePath("/", "layout");
    // Geprüft wird nur die Adresse der Kontaktperson, bei zwei Familien muss das erkennbar sein
    if (result?.error?.includes("offener Wartelisteneintrag")) {
      const { data: type } = await supabase
        .from("house_types")
        .select("name")
        .eq("id", data.house_type_id)
        .single();
      return {
        error: `Die E-Mail-Adresse der Kontaktperson (${data.contact_email}) steht schon auf der Warteliste für ${type?.name ?? "diese Unterkunft"}. Euer Platz dort bleibt bestehen. Für einen weiteren Eintrag tragt bitte bei der Kontaktperson eine andere E-Mail-Adresse ein.`,
      };
    }
    return { error: dbMessage(result?.error) || "Warteliste-Eintrag fehlgeschlagen." };
  }

  // Haustyp-Name laden für E-Mails
  const { data: houseType } = await supabase
    .from("house_types")
    .select("name")
    .eq("id", data.house_type_id)
    .single();

  const houseTypeName = houseType?.name || "Unterkunft";

  // Gästedaten für E-Mail aufbereiten
  const emailGuests: GuestEmailData[] = data.guests.map((g) => ({
    first_name: g.first_name,
    last_name: g.last_name,
    birth_date: g.birth_date || null,
    is_child: g.is_child,
    gender: g.gender || null,
    dietary_notes: g.dietary_notes || null,
    help_areas: g.help_areas,
  }));

  // 1. Bestätigungs-E-Mail an den Gast
  const guestEmail = waitlistConfirmationEmail({
    firstName: data.contact_first_name,
    contactGender: data.contact_gender ?? null,
    houseTypeName,
    position: result.position,
    guests: emailGuests,
  });

  // 2. Info-E-Mail an Admin
  const adminEmail = adminNewWaitlistEmail({
    firstName: data.contact_first_name,
    lastName: data.contact_last_name,
    email: data.contact_email,
    phone: data.contact_phone ?? null,
    contactGender: data.contact_gender ?? null,
    houseTypeName,
    position: result.position,
    guestCount: data.guests.length,
    guests: emailGuests,
  });

  // Versand nach der Antwort, aber sicher zu Ende geführt (wie bei der Reservierung)
  after(async () => {
    await sendEmail({ to: data.contact_email, ...guestEmail }).catch(console.error);
    await sendEmail({ to: ADMIN_EMAIL, ...adminEmail }).catch(console.error);
  });

  redirect(`/anmeldung/warteliste?position=${result.position}`);
}
