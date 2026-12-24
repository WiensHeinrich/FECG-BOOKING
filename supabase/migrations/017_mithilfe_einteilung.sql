-- Migration 017: Einteilung der Mithilfe (24.12.2026)
-- Im Supabase SQL-Editor ausführen.
--
-- Neue Tabelle help_assignments: hier merkt sich die Verwaltung, wer am Ende welchen
-- Bereich übernimmt. Die Wünsche der Gäste (guests.help_areas) bleiben unverändert.
-- Wird ein Gast oder eine Reservierung gelöscht, verschwindet die Einteilung mit.
--
-- Bestehende Daten werden nicht verändert.
-- Das Skript kann gefahrlos mehrfach ausgeführt werden.

BEGIN;

CREATE TABLE IF NOT EXISTS public.help_assignments (
  guest_id   uuid        NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  area       text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guest_id, area)
);

-- Nur für die Verwaltung, nicht öffentlich lesbar
ALTER TABLE public.help_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins verwalten Einteilung" ON public.help_assignments;
CREATE POLICY "Admins verwalten Einteilung" ON public.help_assignments FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

REVOKE ALL ON public.help_assignments FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.help_assignments TO service_role;

COMMIT;

-- Damit die Seite die neue Tabelle sofort kennt
NOTIFY pgrst, 'reload schema';

-- Kontrolle: muss eine Zeile mit "help_assignments" zeigen
SELECT to_regclass('public.help_assignments') AS tabelle;
