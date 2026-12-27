import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
  contact: { first_name: string; last_name: string; email: string };
  /** Zweite Familie bei getrennter Zahlung, sonst null */
  second: { first_name: string; last_name: string; email: string } | null;
  /** Für das Alter zu Beginn der Freizeit */
  eventStartDate: string;
}

/** Alle angemeldeten Personen als Liste, bei getrennter Zahlung ein Kasten je Familie */
export function PeopleSummary({ people, contact, second, eventStartDate }: PeopleSummaryProps) {
  if (people.length === 0) {
    return <p className="text-[13px] text-muted-foreground">Keine Personen hinterlegt</p>;
  }

  if (!second) {
    return (
      <div className="rounded-lg border bg-card px-3 py-2" data-people="1">
        <PeopleList people={people} eventStartDate={eventStartDate} wide />
      </div>
    );
  }

  const families = [
    { payer: 1, person: contact },
    { payer: 2, person: second },
  ];
  return (
    <div data-people="2">
      <Badge variant="default">2 Familien, zahlen getrennt</Badge>
      <div className="mt-2 grid items-start gap-3 md:grid-cols-2">
        {families.map(({ payer, person }) => {
          const members = people.filter((p) => (p.payer ?? 1) === payer);
          return (
            <div key={payer} className="min-w-0 rounded-lg border bg-card px-3 py-2">
              <p className="text-sm font-semibold">
                Familie {payer}: {person.last_name}
              </p>
              <p className="mb-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                {person.first_name} {person.last_name}, {person.email}
              </p>
              <PeopleList people={members} eventStartDate={eventStartDate} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PeopleList({
  people,
  eventStartDate,
  wide = false,
}: {
  people: Person[];
  eventStartDate: string;
  /** Platz für zwei Spalten, gelesen wird von oben nach unten */
  wide?: boolean;
}) {
  return (
    <ol
      className={cn(
        "text-[13px]",
        wide && (people.length > 3 ? "gap-x-8 md:columns-2" : "md:w-[calc(50%-1rem)]")
      )}
    >
      {people.map((p, i) => {
        const name = [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "Ohne Namen";
        const age = getAgeAtDate(p.birth_date, eventStartDate);
        return (
          <li
            key={i}
            className="flex break-inside-avoid items-baseline gap-2 border-b border-border/60 py-1"
          >
            <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}.</span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {age === null ? "Alter unbekannt" : `${age} ${age === 1 ? "Jahr" : "Jahre"}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
