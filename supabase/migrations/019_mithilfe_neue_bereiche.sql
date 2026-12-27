-- Migration 019: Vier neue Bereiche für die Mithilfe (27.12.2026)
-- Im Supabase SQL-Editor ausführen.
--
-- Neu: Einkauf und Getränke, Fotos und Videos, Begrüßung und Schlüssel, Sauberkeit und Müll.
-- Die Buchungsfunktion speichert nur bekannte Bereiche, deshalb kommen die vier hier dazu.
-- Sonst ist die Funktion genau gleich wie in Migration 018.
--
-- Bestehende Reservierungen und die Einteilung bleiben unverändert.
-- Das Skript kann gefahrlos mehrfach ausgeführt werden.

BEGIN;

CREATE OR REPLACE FUNCTION public.create_public_reservation(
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
        WHERE v.area = ANY (ARRAY[
          'kueche', 'spuelen_tischdienst', 'grillen', 'einkauf_getraenke', 'kinderbetreuung', 'kinderprogramm',
          'spiele_sport', 'musik', 'technik', 'fotos_videos', 'begruessung_schluessel', 'aufbau_abbau',
          'sauberkeit_muell', 'erste_hilfe', 'egal'
        ])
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

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Kontrolle: muss "true" zeigen
SELECT bool_and(prosrc LIKE '%sauberkeit_muell%') AS neue_bereiche_aktiv
FROM pg_proc
WHERE proname = 'create_public_reservation';
