import type { Event, HouseType, Availability, Document, HouseStatus } from "@/lib/types/database";

const MOCK_EVENT_ID = "00000000-0000-0000-0000-000000000001";

export const mockEvent: Event = {
  id: MOCK_EVENT_ID,
  title: "Gemeindefreizeit 2027",
  slug: "gemeindefreizeit-2027",
  description:
    "Gemeinsam. Glauben. Erleben. Wir verbringen ein Wochenende im autofreien Feriendorf Eckenhof im Schwarzwald. Mit Gottesdiensten, Gemeinschaft, Wanderungen, Lagerfeuer und vielem mehr.",
  location: "Feriendorf Eckenhof Schramberg",
  location_address: "Dr. Helmut-Junghans-Straße 50, 78713 Schramberg-Sulgen",
  location_url: "https://maps.google.com/?q=Dr.+Helmut-Junghans-Strasse+50,+78713+Schramberg-Sulgen",
  start_date: "2027-06-11",
  end_date: "2027-06-13",
  // Nur für lokale Tests des Anmeldestarts überschreibbar
  registration_start: process.env.MOCK_REGISTRATION_START ?? "2026-03-27T23:00:00Z",
  registration_end: "2027-06-08T21:59:59Z",
  reservation_validity_days: 14,
  bank_account_holder: "FECG Trossingen e.V.",
  bank_iban: "DE89 3704 0044 0532 0130 00",
  bank_bic: "COBADEFFXXX",
  bank_reference_prefix: "GF2027",
  contact_email: "kontakt@fecg-trossingen-gemeindefreizeit.de",
  contact_phone: null,
  is_active: true,
  hero_image_url: null,
  additional_info: {},
  tourist_tax_adult_rate: 2.6,
  tourist_tax_child_rate: 1.5,
  tourist_tax_child_min_age: 6,
  tourist_tax_adult_min_age: 18,
  extra_bed_price_per_day: 19,
  max_extra_beds: 2,
  split_payment_enabled: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const mockHouseTypes: HouseType[] = [
  {
    id: "00000000-0000-0000-0000-000000000010",
    event_id: MOCK_EVENT_ID,
    name: "Ferienhaus Typ A",
    slug: "ferienhaus-typ-a",
    description:
      "Zweigeschossiges Ferienhaus für bis zu 6 Personen. Im Erdgeschoss Wohn-Essbereich mit Küchenzeile, ein Stockbettzimmer, Dusche und WC. Im Dachgeschoss das Elternschlafzimmer, ein weiteres Stockbettzimmer und ein WC. Mit Terrasse.",
    max_guests: 6,
    price_per_house: 365,
    price_per_person: null,
    total_quantity: 12,
    features: ["Elternschlafzimmer mit Doppelbett", "2 Stockbettzimmer", "Küchenzeile mit Gasherd", "Dusche und 2 WC", "Terrasse mit Liegen", "Kleinkinderbett", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000015",
    event_id: MOCK_EVENT_ID,
    name: "Ferienhaus Typ B",
    slug: "ferienhaus-typ-b",
    description:
      "Zweigeschossiges Ferienhaus für bis zu 6 Personen mit drei Doppelbettzimmern. Im Erdgeschoss Wohn-Essbereich mit Küchenzeile, ein Doppelbettzimmer, Dusche und WC. Im Dachgeschoss zwei Doppelbettzimmer. Mit Terrasse. Die Häuser 19 bis 25 haben zusätzlich ein WC im Obergeschoss.",
    max_guests: 6,
    price_per_house: 365,
    price_per_person: null,
    total_quantity: 10,
    features: ["3 Doppelbettzimmer", "Küchenzeile mit Gasherd", "Dusche und WC", "Terrasse mit Liegen", "Kleinkinderbett", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000020",
    event_id: MOCK_EVENT_ID,
    name: "Ferienhaus Typ C",
    slug: "ferienhaus-typ-c",
    description:
      "Großes zweigeschossiges Ferienhaus für bis zu 10 Personen mit fünf Schlafzimmern. Im Erdgeschoss Wohn-Essbereich mit Küchenzeile, zwei Doppelbettzimmer, ein Stockbettzimmer, Dusche und WC. Das Erdgeschoss ist rollstuhlgerecht. Im Dachgeschoss zwei weitere Doppelbettzimmer und zwei Bäder. Mit Terrasse.",
    max_guests: 10,
    price_per_house: 460,
    price_per_person: null,
    total_quantity: 3,
    features: ["4 Doppelbettzimmer", "1 Stockbettzimmer", "3 Bäder", "Küchenzeile mit Gasherd, Backofen und Spülmaschine", "Erdgeschoss rollstuhlgerecht", "Terrasse mit Liegen", "Kleinkinderbett", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000030",
    event_id: MOCK_EVENT_ID,
    name: "Gästehaus G1-10",
    slug: "gaestehaus-g1-10",
    description:
      "Ferienwohnung im Gästehaus für bis zu 5 Personen: Elternschlafzimmer und Dreibettzimmer, jedes mit eigenem Bad, dazu ein Wohnzimmer mit Küchenzeile und Fernseher. Die Wohnungen im Erdgeschoss haben eine Terrasse, die in den Obergeschossen einen Balkon. Die Wohnungen 3 bis 6 sind rollstuhlgeeignet.",
    max_guests: 5,
    price_per_house: 330,
    price_per_person: null,
    total_quantity: 10,
    features: ["Elternschlafzimmer", "Dreibettzimmer", "2 Bäder", "Wohnzimmer mit Küchenzeile (2-Platten-Herd)", "Terrasse oder Balkon", "Fernseher", "Kinderbett möglich", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 4,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000040",
    event_id: MOCK_EVENT_ID,
    name: "Gästehaus G11",
    slug: "gaestehaus-g11",
    description:
      "Wohnung im Gästehaus für bis zu 4 Personen mit Vierbettzimmer, eigenem Bad und Küche.",
    max_guests: 4,
    price_per_house: 245,
    price_per_person: null,
    total_quantity: 1,
    features: ["Vierbettzimmer", "Eigenes Bad", "Küche", "Fernseher", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 5,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000060",
    event_id: MOCK_EVENT_ID,
    name: "Villa III (ohne Balkon)",
    slug: "villa-iii",
    description:
      "Drei-Zimmer-Wohnung im zweiten Obergeschoss der denkmalgeschützten Villa Junghans für bis zu 6 Personen, mit zwei Bädern und großem Wohn-Essraum. Ohne Balkon.",
    max_guests: 6,
    price_per_house: 345,
    price_per_person: null,
    total_quantity: 1,
    features: ["3 Zimmer mit 6 Betten", "2 Bäder", "Großer Wohn-Essraum mit Küche", "Ohne Balkon", "Kaffeemaschine und Wasserkocher", "Kühlschrank ohne Gefrierfach", "Bettwäsche inklusive", "WLAN"],
    image_url: null,
    sort_order: 6,
    created_at: new Date().toISOString(),
  },
];

export const mockAvailability: Availability[] = [
  { house_type_id: "00000000-0000-0000-0000-000000000010", house_type_name: "Ferienhaus Typ A", total_quantity: 12, reserved_count: 5, available_count: 7 },
  { house_type_id: "00000000-0000-0000-0000-000000000015", house_type_name: "Ferienhaus Typ B", total_quantity: 10, reserved_count: 4, available_count: 6 },
  { house_type_id: "00000000-0000-0000-0000-000000000020", house_type_name: "Ferienhaus Typ C", total_quantity: 3, reserved_count: 1, available_count: 2 },
  { house_type_id: "00000000-0000-0000-0000-000000000030", house_type_name: "Gästehaus G1-10", total_quantity: 10, reserved_count: 6, available_count: 4 },
  { house_type_id: "00000000-0000-0000-0000-000000000040", house_type_name: "Gästehaus G11", total_quantity: 1, reserved_count: 1, available_count: 0 },
  { house_type_id: "00000000-0000-0000-0000-000000000060", house_type_name: "Villa III (ohne Balkon)", total_quantity: 1, reserved_count: 0, available_count: 1 },
];

/** Häuser der Testdaten: echte Nummern laut Lageplan, einige davon vergeben */
function mockHouses(typeId: string, numbers: number[], taken: number[], label: (n: number) => string): HouseStatus[] {
  return numbers.map((n) => ({
    house_id: `00000000-0000-0000-${typeId.slice(-4)}-${String(n).padStart(12, "0")}`,
    house_type_id: typeId,
    house_number: n,
    label: label(n),
    is_free: !taken.includes(n),
  }));
}

export const mockHouseStatus: HouseStatus[] = [
  ...mockHouses("00000000-0000-0000-0000-000000000010", [1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14], [1, 2, 3, 9, 13], (n) => `Haus ${n}`),
  ...mockHouses("00000000-0000-0000-0000-000000000015", [5, 8, 15, 19, 20, 21, 22, 23, 24, 25], [5, 19, 20, 22], (n) => `Haus ${n}`),
  ...mockHouses("00000000-0000-0000-0000-000000000020", [16, 17, 18], [16], (n) => `Haus ${n}`),
  ...mockHouses("00000000-0000-0000-0000-000000000030", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 3, 4, 5, 6], (n) => `Gästehaus G${n}`),
  ...mockHouses("00000000-0000-0000-0000-000000000040", [1], [1], () => "Gästehaus G11"),
  ...mockHouses("00000000-0000-0000-0000-000000000060", [1], [], () => "Villa III"),
];

export const mockDocuments: Document[] = [
  {
    id: "00000000-0000-0000-0000-000000000100",
    event_id: MOCK_EVENT_ID,
    title: "Anreise-Informationen",
    description: "Wegbeschreibung und Anfahrtsskizze zum Feriendorf.",
    file_url: "/dokumente/anreise-info.pdf",
    file_size_bytes: 245000,
    sort_order: 1,
    is_published: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000101",
    event_id: MOCK_EVENT_ID,
    title: "Hausordnung",
    description: "Regeln und Hinweise für den Aufenthalt im Feriendorf.",
    file_url: "/dokumente/hausordnung.pdf",
    file_size_bytes: 120000,
    sort_order: 2,
    is_published: true,
    created_at: new Date().toISOString(),
  },
  {
    id: "00000000-0000-0000-0000-000000000102",
    event_id: MOCK_EVENT_ID,
    title: "Programmübersicht",
    description: "Vorläufiges Programm der Gemeindefreizeit 2027.",
    file_url: "/dokumente/programm.pdf",
    file_size_bytes: 380000,
    sort_order: 3,
    is_published: true,
    created_at: new Date().toISOString(),
  },
];
