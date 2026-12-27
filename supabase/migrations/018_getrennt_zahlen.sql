-- Migration 018: Unterkunft teilen und getrennt zahlen (27.12.2026)
-- Im Supabase SQL-Editor ausführen.
--
--   1) events.split_payment_enabled: schaltet die Möglichkeit auf der Webseite frei
--   2) guests.payer: zu welcher Familie ein Gast gehört (1 oder 2)
--   3) Neue Tabelle reservation_shares: Anteil, Verwendungszweck und Zahlung je Familie
--   4) Die Datenbank berechnet die Anteile: Hauspreis und Zustellbetten nach Personen,
--      dazu die Kurtaxe der eigenen Gäste. Beide Anteile ergeben genau den Gesamtbetrag.
--   5) Buchungsfunktion und Bestätigungsseite kennen die zweite Familie
--
-- Fest gebucht (Status "bestaetigt") ist ein geteiltes Haus erst, wenn beide Anteile bezahlt sind.
-- Bestehende Reservierungen bleiben unverändert.
-- Das Skript kann gefahrlos mehrfach ausgeführt werden.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1) und 2) Neue Spalten
-- ---------------------------------------------------------------------------
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS split_payment_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS payer smallint NOT NULL DEFAULT 1 CHECK (payer IN (1, 2));

-- ---------------------------------------------------------------------------
-- 3) Anteile je Familie
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reservation_shares (
  reservation_id    uuid          NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  payer             smallint      NOT NULL CHECK (payer IN (1, 2)),
  first_name        text          NOT NULL,
  last_name         text          NOT NULL,
  email             text          NOT NULL,
  amount            numeric(10,2) NOT NULL DEFAULT 0,
  payment_reference text          NOT NULL,
  paid_at           timestamptz,
  created_at        timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (reservation_id, payer)
);

-- Nur für die Verwaltung, nicht öffentlich lesbar
ALTER TABLE public.reservation_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins verwalten Anteile" ON public.reservation_shares;
CREATE POLICY "Admins verwalten Anteile" ON public.reservation_shares FOR ALL
  USING (is_admin())
  WITH CHECK (is_admin());

REVOKE ALL ON public.reservation_shares FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservation_shares TO service_role;

-- ---------------------------------------------------------------------------
-- 4) Anteile berechnen
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_reservation_shares(p_reservation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total numeric;
  v_base numeric;
  v_nights integer;
  v_start date;
  v_adult_rate numeric;
  v_child_rate numeric;
  v_child_min integer;
  v_adult_min integer;
  v_all integer;
  v_second integer;
  v_second_tax numeric;
  v_second_amount numeric;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM reservation_shares WHERE reservation_id = p_reservation_id) THEN
    RETURN;
  END IF;

  SELECT r.total_price, r.accommodation_price + COALESCE(r.extra_bed_total, 0), COALESCE(r.pricing_nights, 1),
         e.start_date, e.tourist_tax_adult_rate, e.tourist_tax_child_rate,
         e.tourist_tax_child_min_age, e.tourist_tax_adult_min_age
    INTO v_total, v_base, v_nights, v_start, v_adult_rate, v_child_rate, v_child_min, v_adult_min
  FROM reservations r
  JOIN events e ON e.id = r.event_id
  WHERE r.id = p_reservation_id;

  -- gleiche Altersregel wie in recalculate_reservation_tourist_tax
  SELECT COUNT(*),
         COUNT(*) FILTER (WHERE g.payer = 2),
         COALESCE(SUM(
           CASE
             WHEN g.birth_date IS NULL
               OR EXTRACT(YEAR FROM age(v_start, g.birth_date))::integer >= v_adult_min THEN v_adult_rate
             WHEN EXTRACT(YEAR FROM age(v_start, g.birth_date))::integer >= v_child_min THEN v_child_rate
             ELSE 0
           END
         ) FILTER (WHERE g.payer = 2), 0) * v_nights
    INTO v_all, v_second, v_second_tax
  FROM guests g
  WHERE g.reservation_id = p_reservation_id;

  IF v_all = 0 OR v_base IS NULL THEN
    RETURN;
  END IF;

  v_second_amount := ROUND(v_base * v_second / v_all, 2) + ROUND(v_second_tax, 2);

  -- Familie 1 bekommt den Rest, so geht die Summe immer auf den Cent auf
  UPDATE reservation_shares
  SET amount = CASE payer WHEN 2 THEN v_second_amount ELSE v_total - v_second_amount END
  WHERE reservation_id = p_reservation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.guests_recalculate_pricing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM recalculate_reservation_tourist_tax(OLD.reservation_id);
    PERFORM recalculate_reservation_shares(OLD.reservation_id);
  ELSE
    PERFORM recalculate_reservation_tourist_tax(NEW.reservation_id);
    PERFORM recalculate_reservation_shares(NEW.reservation_id);
    IF TG_OP = 'UPDATE' AND OLD.reservation_id IS DISTINCT FROM NEW.reservation_id THEN
      PERFORM recalculate_reservation_tourist_tax(OLD.reservation_id);
      PERFORM recalculate_reservation_shares(OLD.reservation_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_reservation_shares(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guests_recalculate_pricing() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5a) Buchungsfunktion mit zweiter Familie (neuer Parameter p_second_payer)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_public_reservation(uuid, uuid, text, text, text, text, text, text, text, jsonb, integer, boolean, uuid);
DROP FUNCTION IF EXISTS public.create_public_reservation(uuid, uuid, text, text, text, text, text, text, text, jsonb, integer, boolean, uuid, jsonb);

CREATE FUNCTION public.create_public_reservation(
  p_event_id uuid,
  p_house_type_id uuid,
  p_contact_first_name text,
  p_contact_last_name text,
  p_contact_email text,
  p_contact_phone text,
  p_contact_gender text DEFAULT NULL,
  p_contact_birth_date text DEFAULT NULL,
  p_contact_dietary_notes text DEFAULT NULL,
  p_guests jsonb DEFAULT '[]'::jsonb,
  p_extra_beds integer DEFAULT 0,
  p_rules_accepted boolean DEFAULT false,
  p_house_id uuid DEFAULT NULL,
  p_second_payer jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_reservation_id uuid := gen_random_uuid();
  v_house_id uuid;
  v_house_type record;
  v_event record;
  v_guest_count integer;
  v_payment_reference text;
  v_expires_at timestamptz;
  v_confirmation_token text;
  v_total numeric;
  v_split boolean := p_second_payer IS NOT NULL AND jsonb_typeof(p_second_payer) = 'object';
  v_second_guests integer;
BEGIN
  IF NOT COALESCE(p_rules_accepted, false) THEN
    RETURN jsonb_build_object('error', 'Bitte akzeptiert die Regeln der Gemeindefreizeit.');
  END IF;

  IF NULLIF(BTRIM(COALESCE(p_contact_phone, '')), '') IS NULL THEN
    RETURN jsonb_build_object('error', 'Bitte gebt eine Telefonnummer an.');
  END IF;

  SELECT * INTO v_event
  FROM events
  WHERE id = p_event_id AND is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Event nicht gefunden oder nicht aktiv.');
  END IF;

  IF now() < v_event.registration_start OR now() > v_event.registration_end THEN
    RETURN jsonb_build_object('error', 'Anmeldung ist aktuell nicht möglich.');
  END IF;

  SELECT * INTO v_house_type
  FROM house_types
  WHERE id = p_house_type_id AND event_id = p_event_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Unterkunftstyp nicht gefunden.');
  END IF;

  v_guest_count := jsonb_array_length(COALESCE(p_guests, '[]'::jsonb));

  IF v_guest_count < 1 THEN
    RETURN jsonb_build_object('error', 'Bitte tragt mindestens einen Gast ein.');
  END IF;

  -- Mithilfe: mindestens eine Person im Haus muss einen Bereich gewählt haben
  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_guests) AS elem
    WHERE jsonb_typeof(elem->'help_areas') = 'array'
      AND jsonb_array_length(elem->'help_areas') > 0
  ) THEN
    RETURN jsonb_build_object('error', 'Bitte wählt mindestens einen Bereich, in dem ihr mithelfen könnt.');
  END IF;

  IF v_guest_count > v_house_type.max_guests + v_event.max_extra_beds THEN
    RETURN jsonb_build_object('error', 'Zu viele Gäste für diese Unterkunft.');
  END IF;

  IF COALESCE(p_extra_beds, 0) < 0 OR COALESCE(p_extra_beds, 0) > v_event.max_extra_beds THEN
    RETURN jsonb_build_object('error', format('Höchstens %s Zustellbetten möglich.', v_event.max_extra_beds));
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_guests) AS elem
    WHERE COALESCE(elem->>'birth_date', '') <> ''
      AND (elem->>'birth_date')::date > v_event.start_date
  ) THEN
    RETURN jsonb_build_object('error', 'Ein Geburtsdatum liegt nach dem Freizeitbeginn.');
  END IF;

  -- Getrennt zahlen: Angaben zur zweiten Familie, und beide Familien brauchen mindestens einen Gast
  IF v_split THEN
    IF NOT v_event.split_payment_enabled THEN
      RETURN jsonb_build_object('error', 'Getrennt zahlen ist aktuell nicht möglich.');
    END IF;

    IF NULLIF(BTRIM(COALESCE(p_second_payer->>'first_name', '')), '') IS NULL
      OR NULLIF(BTRIM(COALESCE(p_second_payer->>'last_name', '')), '') IS NULL
      OR length(p_second_payer->>'first_name') > 100
      OR length(p_second_payer->>'last_name') > 100
      OR length(COALESCE(p_second_payer->>'email', '')) > 254
      OR COALESCE(BTRIM(p_second_payer->>'email'), '') !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]{2,}$'
    THEN
      RETURN jsonb_build_object('error', 'Bitte gebt Name und E-Mail-Adresse der zweiten Familie an.');
    END IF;

    SELECT COUNT(*) INTO v_second_guests
    FROM jsonb_array_elements(p_guests) AS elem
    WHERE elem->>'payer' = '2';

    IF v_second_guests < 1 OR v_second_guests >= v_guest_count THEN
      RETURN jsonb_build_object('error', 'Bitte ordnet jeder Familie mindestens einen Gast zu.');
    END IF;
  END IF;

  IF p_house_id IS NOT NULL THEN
    -- Wunschhaus: zuerst sperren, dann prüfen. Eine zweite Anfrage für dasselbe Haus
    -- wartet an der Sperre und sieht danach die Reservierung der ersten.
    PERFORM 1 FROM houses h WHERE h.id = p_house_id FOR UPDATE;

    SELECT h.id INTO v_house_id
    FROM houses h
    WHERE h.id = p_house_id
      AND h.house_type_id = p_house_type_id
      AND h.is_available = true
      AND NOT EXISTS (
        SELECT 1 FROM reservations r
        WHERE r.house_id = h.id
          AND r.status IN ('reserviert', 'bestaetigt')
      );

    IF v_house_id IS NULL THEN
      RETURN jsonb_build_object(
        'error', 'Das gewählte Haus ist nicht mehr frei.',
        'code', 'house_taken'
      );
    END IF;
  ELSE
    -- Ohne Wunsch: das freie Haus mit der niedrigsten Nummer
    SELECT h.id INTO v_house_id
    FROM houses h
    WHERE h.house_type_id = p_house_type_id
      AND h.is_available = true
      AND NOT EXISTS (
        SELECT 1 FROM reservations r
        WHERE r.house_id = h.id
          AND r.status IN ('reserviert', 'bestaetigt')
      )
    ORDER BY h.house_number
    LIMIT 1
    FOR UPDATE OF h;

    IF v_house_id IS NULL THEN
      RETURN jsonb_build_object('error', 'Kein Haus verfügbar.');
    END IF;
  END IF;

  v_payment_reference :=
    COALESCE(NULLIF(v_event.bank_reference_prefix, ''), 'GF') || '-' ||
    UPPER(split_part(v_reservation_id::text, '-', 1));
  v_expires_at := now() + (COALESCE(v_event.reservation_validity_days, 14) || ' days')::interval;
  v_confirmation_token := encode(gen_random_bytes(16), 'hex');

  INSERT INTO reservations (
    id, event_id, house_id,
    contact_first_name, contact_last_name, contact_email, contact_phone,
    contact_gender, contact_birth_date, contact_dietary_notes,
    total_price, extra_beds, rules_accepted_at,
    payment_reference, expires_at, confirmation_token_hash
  ) VALUES (
    v_reservation_id, p_event_id, v_house_id,
    BTRIM(p_contact_first_name), BTRIM(p_contact_last_name), BTRIM(p_contact_email),
    NULLIF(BTRIM(p_contact_phone), ''),
    NULLIF(BTRIM(p_contact_gender), ''),
    CASE WHEN COALESCE(p_contact_birth_date, '') <> '' THEN p_contact_birth_date::date ELSE NULL END,
    NULLIF(BTRIM(p_contact_dietary_notes), ''),
    v_house_type.price_per_house, COALESCE(p_extra_beds, 0), now(),
    v_payment_reference, v_expires_at,
    encode(digest(v_confirmation_token, 'sha256'), 'hex')
  );

  -- Beide Anteile anlegen. Die Beträge trägt die Datenbank ein, sobald die Gäste gespeichert sind.
  IF v_split THEN
    INSERT INTO reservation_shares (reservation_id, payer, first_name, last_name, email, payment_reference)
    VALUES
      (v_reservation_id, 1, BTRIM(p_contact_first_name), BTRIM(p_contact_last_name), BTRIM(p_contact_email),
       v_payment_reference || '-1'),
      (v_reservation_id, 2, BTRIM(p_second_payer->>'first_name'), BTRIM(p_second_payer->>'last_name'),
       BTRIM(p_second_payer->>'email'), v_payment_reference || '-2');
  END IF;

  INSERT INTO guests (
    reservation_id, first_name, last_name, birth_date, is_child, gender, dietary_notes, sort_order,
    help_areas, payer
  )
  SELECT
    v_reservation_id,
    BTRIM(elem->>'first_name'),
    BTRIM(elem->>'last_name'),
    CASE WHEN COALESCE(elem->>'birth_date', '') <> '' THEN (elem->>'birth_date')::date ELSE NULL END,
    COALESCE((elem->>'is_child')::boolean, false),
    NULLIF(elem->>'gender', ''),
    NULLIF(elem->>'dietary_notes', ''),
    COALESCE((elem->>'sort_order')::integer, 0),
    -- nur bekannte Bereiche übernehmen
    COALESCE(
      (
        SELECT array_agg(v.area)
        FROM jsonb_array_elements_text(
          CASE WHEN jsonb_typeof(elem->'help_areas') = 'array' THEN elem->'help_areas' ELSE '[]'::jsonb END
        ) AS v(area)
        WHERE v.area = ANY (ARRAY['kueche', 'spuelen_tischdienst', 'grillen', 'kinderbetreuung', 'kinderprogramm', 'spiele_sport', 'musik', 'technik', 'aufbau_abbau', 'erste_hilfe', 'egal'])
      ),
      '{}'::text[]
    ),
    CASE WHEN v_split AND elem->>'payer' = '2' THEN 2 ELSE 1 END
  FROM jsonb_array_elements(p_guests) AS elem;

  SELECT total_price INTO v_total FROM reservations WHERE id = v_reservation_id;

  RETURN jsonb_build_object(
    'id', v_reservation_id,
    'payment_reference', v_payment_reference,
    'expires_at', v_expires_at,
    'confirmation_token', v_confirmation_token,
    'total_price', v_total
  );
END;
$$;


REVOKE ALL ON FUNCTION public.create_public_reservation(uuid, uuid, text, text, text, text, text, text, text, jsonb, integer, boolean, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_reservation(uuid, uuid, text, text, text, text, text, text, text, jsonb, integer, boolean, uuid, jsonb)
  TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5b) Bestätigungsseite: Anteile mitliefern
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_public_reservation_confirmation(uuid, text);

CREATE FUNCTION public.get_public_reservation_confirmation(
  p_reservation_id uuid,
  p_access_token text
)
RETURNS TABLE (
  reservation_id uuid,
  contact_first_name text,
  contact_last_name text,
  contact_email text,
  contact_phone text,
  contact_gender text,
  total_price numeric,
  expires_at timestamptz,
  payment_reference text,
  status reservation_status,
  payment_status payment_status,
  house_label text,
  house_number integer,
  house_type_name text,
  bank_account_holder text,
  bank_iban text,
  bank_bic text,
  guests_json jsonb,
  accommodation_price numeric,
  tourist_tax numeric,
  extra_beds integer,
  extra_bed_total numeric,
  pricing_nights integer,
  shares_json jsonb
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    r.id,
    r.contact_first_name,
    r.contact_last_name,
    r.contact_email,
    r.contact_phone,
    r.contact_gender,
    r.total_price,
    r.expires_at,
    r.payment_reference,
    r.status,
    r.payment_status,
    COALESCE(h.label, 'Haus ' || h.house_number::text),
    h.house_number,
    ht.name,
    e.bank_account_holder,
    e.bank_iban,
    e.bank_bic,
    COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'first_name', g.first_name,
          'last_name', g.last_name,
          'birth_date', g.birth_date,
          'is_child', g.is_child,
          'gender', g.gender,
          'dietary_notes', g.dietary_notes,
          'payer', g.payer
        ) ORDER BY g.sort_order
      ) FROM guests g WHERE g.reservation_id = r.id),
      '[]'::jsonb
    ),
    r.accommodation_price,
    r.tourist_tax,
    r.extra_beds,
    r.extra_bed_total,
    r.pricing_nights,
    COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'payer', s.payer,
          'first_name', s.first_name,
          'last_name', s.last_name,
          'email', s.email,
          'amount', s.amount,
          'payment_reference', s.payment_reference,
          'paid', s.paid_at IS NOT NULL
        ) ORDER BY s.payer
      ) FROM reservation_shares s WHERE s.reservation_id = r.id),
      '[]'::jsonb
    )
  FROM reservations r
  JOIN houses h ON h.id = r.house_id
  JOIN house_types ht ON ht.id = h.house_type_id
  JOIN events e ON e.id = r.event_id
  WHERE p_access_token IS NOT NULL
    AND r.id = p_reservation_id
    AND r.confirmation_token_hash = encode(digest(p_access_token, 'sha256'), 'hex')
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_reservation_confirmation(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_reservation_confirmation(uuid, text)
  TO anon, authenticated, service_role;

COMMIT;

-- Schnittstelle neu einlesen, damit die Webseite die Änderungen sofort kennt
NOTIFY pgrst, 'reload schema';

-- Kontrolle: muss eine Zeile mit "reservation_shares" und "true" zeigen
SELECT to_regclass('public.reservation_shares') AS tabelle,
       (SELECT bool_and(split_payment_enabled) FROM public.events) AS getrennt_zahlen;
