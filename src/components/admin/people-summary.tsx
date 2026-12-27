import { Badge } from "@/components/ui/badge";
import { getAgeAtDate } from "@/lib/utils/pricing";

interface Person {
  first_name?: string | null;
  last_name?: string | null;
  birth_date?: string | null;
  payer?: 1 | 2 | null;
}

interface PeopleSummaryProps {
  people: Person[];
  /** Kontaktperson, zugleich Familie 1 */
  contact: { last_name: string };
  /** Zweite Familie bei getrennter Zahlung, sonst null */
  second: { first_name: string; last_name: string; email: string } | null;
  /** Für das Alter zu Beginn der Freizeit */
  eventStartDate: string;
}

/** Alle angemeldeten Personen in Kurzform, bei getrennter Zahlung nach Familien aufgeteilt */
export function PeopleSummary({ people, contact, second, eventStartDate }: PeopleSummaryProps) {
  const label = (p: Person) => {
    const name = [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "Ohne Namen";
    const age = getAgeAtDate(p.birth_date, eventStartDate);
    return age === null ? name : `${name} (${age}\u00a0J.)`;
  };

  if (people.length === 0) {
    return <p className="text-[13px] text-muted-foreground">Keine Personen hinterlegt</p>;
  }

  if (!second) {
    return (
      <p className="text-[13px] leading-relaxed" data-people="1">
        <span className="font-medium">Personen:</span> {people.map(label).join(", ")}
      </p>
    );
  }

  const families = [
    { payer: 1, name: contact.last_name, note: "" },
    { payer: 2, name: second.last_name, note: `${second.first_name} ${second.last_name}, ${second.email}` },
  ];
  return (
    <div className="space-y-1 text-[13px] leading-relaxed" data-people="2">
      <Badge variant="default">2 Familien, zahlen getrennt</Badge>
      {families.map((f) => (
        <p key={f.payer}>
          <span className="font-medium">
            Familie {f.payer}: {f.name}
          </span>{" "}
          – {people.filter((p) => (p.payer ?? 1) === f.payer).map(label).join(", ") || "keine Personen"}
          {f.note && <span className="text-muted-foreground"> · Kontakt: {f.note}</span>}
        </p>
      ))}
    </div>
  );
}
