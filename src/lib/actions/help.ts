"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminAccess } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { ASSIGNABLE_AREAS } from "@/lib/config/help-areas";

const schema = z.object({
  guestId: z.string().uuid(),
  area: z.string().refine((key) => ASSIGNABLE_AREAS.some((a) => a.key === key)),
  assigned: z.boolean(),
});

/** Gast in einen Bereich einteilen oder die Einteilung wieder aufheben */
export async function setHelpAssignment(
  guestId: string,
  area: string,
  assigned: boolean
): Promise<{ error?: string }> {
  await requireAdminAccess();

  const parsed = schema.safeParse({ guestId, area, assigned });
  if (!parsed.success) return { error: "Ungültige Angabe." };

  const table = createAdminClient().from("help_assignments");
  const { error } = assigned
    ? await table.upsert({ guest_id: guestId, area }, { onConflict: "guest_id,area" })
    : await table.delete().eq("guest_id", guestId).eq("area", area);

  if (error) {
    console.error("setHelpAssignment error:", error);
    return { error: "Die Einteilung konnte nicht gespeichert werden." };
  }

  revalidatePath("/admin/mithilfe");
  return {};
}
