import { siteConfig } from "@/lib/config/site";

interface PrivacyContentProps {
  contactEmail: string;
  reservationValidityDays: number;
}

/** Datenschutzhinweise, verwendet auf /datenschutz und im Prüfschritt der Anmeldung */
export function PrivacyContent({ contactEmail, reservationValidityDays }: PrivacyContentProps) {
  return (
    <div className="space-y-6 text-[16px] leading-relaxed">
      <Block title="Verantwortlicher">
        <p>
          {siteConfig.church}, {siteConfig.churchAddress.join(", ")}.
          <br />
          E-Mail:{" "}
          <a href={`mailto:${contactEmail}`} className="text-link text-[16px]">
            {contactEmail}
          </a>
        </p>
      </Block>

      <Block title="Welche Daten wir bei der Anmeldung erheben">
        <p>
          Zur Reservierung einer Unterkunft erfassen wir von der Kontaktperson Vorname, Nachname,
          E-Mail-Adresse, Handy- oder Telefonnummer und Geschlecht. Reist die Kontaktperson selbst
          mit, brauchen wir auch ihr Geburtsdatum, sonst ist es freiwillig. Zahlen zwei Familien
          getrennt, kommen Name und E-Mail-Adresse der zweiten Familie dazu. Von allen Mitreisenden
          erfassen wir Vorname, Nachname, Geschlecht und Geburtsdatum. Ab 14 Jahren kommen die
          Bereiche dazu, in denen jemand mithelfen kann, zum Beispiel Küche, Musik oder Erste Hilfe.
          Hinweise, zum Beispiel zu Unverträglichkeiten, sind immer freiwillig.
        </p>
      </Block>

      <Block title="Wofür wir die Daten brauchen">
        <ul className="list-disc space-y-1 pl-5">
          <li>Zuteilung der Unterkünfte und Organisation der Freizeit (Vertragserfüllung, Art. 6 Abs. 1 lit. b DSGVO).</li>
          <li>Berechnung der Kurtaxe nach dem Alter der Mitreisenden und Abführung an das Feriendorf (rechtliche Verpflichtung gegenüber dem Vermieter, Art. 6 Abs. 1 lit. b und c DSGVO).</li>
          <li>Versand von Reservierungs-, Zahlungs- und Erinnerungsmails an die Kontaktperson und bei getrennter Zahlung an die zweite Familie. Beide Familien sehen dann Name und Betrag der jeweils anderen.</li>
          <li>Rückfragen zur Buchung und kurzfristige Absprachen per Telefon mit der Kontaktperson (Art. 6 Abs. 1 lit. b DSGVO).</li>
          <li>Einteilung der Mithilfe bei der Freizeit durch das Organisationsteam (Art. 6 Abs. 1 lit. b DSGVO).</li>
          <li>Hinweise zu Unverträglichkeiten oder besonderem Bedarf verarbeiten wir nur, soweit ihr sie freiwillig angebt (Art. 9 Abs. 2 lit. a DSGVO). Sie sind ausschließlich für das Organisationsteam sichtbar.</li>
        </ul>
      </Block>

      <Block title="Fotos und Videos">
        <p>
          Bei der Freizeit machen wir Fotos und Videos, zum Beispiel bei Spielen, beim Wandern oder am
          Lagerfeuer. Wir zeigen sie in WhatsApp-Gruppen, im Gemeindebrief, auf der Webseite und in
          sozialen Medien der Gemeinde. Mit dem Haken bei der Anmeldung gebt ihr dafür euer
          Einverständnis (Art. 6 Abs. 1 lit. a DSGVO), und zwar für alle Personen, die ihr anmeldet.
          Sprecht bitte vorher mit ihnen. Bei Kindern entscheiden die Eltern, Jugendliche ab 14 Jahren
          sollen selbst zustimmen.
        </p>
        <p className="mt-3">
          Das Einverständnis ist freiwillig. Wer nicht zu sehen sein möchte, schreibt uns eine kurze
          E-Mail, auch schon vor der Freizeit, und kann trotzdem an allem teilnehmen. Ihr könnt das
          Einverständnis jederzeit widerrufen. Bereits geteilte Aufnahmen löschen wir dann, soweit es
          geht. Aus WhatsApp-Gruppen und dem Internet lassen sie sich nicht immer vollständig
          zurückholen, und Anbieter wie WhatsApp können Daten auch außerhalb der EU verarbeiten.
        </p>
      </Block>

      <Block title="Wer die Daten verarbeitet">
        <p>
          Die Website wird bei Vercel Inc. betrieben, die Buchungsdaten liegen in einer Datenbank
          bei Supabase Inc. im Rechenzentrum Frankfurt am Main (EU). E-Mails versenden wir über den
          Dienst Resend. Mit diesen Dienstleistern bestehen Auftragsverarbeitungsverträge. Eine
          Weitergabe an das Feriendorf erfolgt nur in Form der Teilnehmerzahl je Altersgruppe für
          die Kurtaxe und der Belegungsliste der Häuser.
        </p>
      </Block>

      <Block title="Wie lange wir die Daten speichern">
        <p>
          Reservierungen, die nicht innerhalb von {reservationValidityDays} Tagen bezahlt werden, verfallen.
          Buchungs- und Zahlungsdaten bewahren wir nach der Freizeit so lange auf, wie es die
          steuer- und vereinsrechtlichen Aufbewahrungspflichten verlangen, Teilnehmerlisten mit
          Hinweisen löschen wir spätestens drei Monate nach der Freizeit.
        </p>
      </Block>

      <Block title="Cookies und Zugriffsdaten">
        <p>
          Die öffentlichen Seiten setzen keine Cookies und verwenden keine Analyse- oder
          Werbedienste. Nur der Verwaltungsbereich nutzt ein technisch notwendiges Sitzungs-Cookie
          für die Anmeldung des Organisationsteams. Beim Aufruf der Seiten speichert der
          Hosting-Dienstleister technisch bedingt Zugriffsdaten wie IP-Adresse, Zeitpunkt und
          aufgerufene Seite für kurze Zeit in Protokolldateien.
        </p>
      </Block>

      <Block title="Eure Rechte">
        <p>
          Ihr habt das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung
          und Datenübertragbarkeit sowie ein Widerspruchsrecht. Eine erteilte Einwilligung könnt
          ihr jederzeit widerrufen. Wendet euch dafür an die oben genannte E-Mail-Adresse. Außerdem
          könnt ihr euch bei der zuständigen Aufsichtsbehörde beschweren, für Baden-Württemberg ist
          das der Landesbeauftragte für den Datenschutz und die Informationsfreiheit.
        </p>
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[19px] font-semibold">{title}</h2>
      <div className="mt-2 text-foreground/85">{children}</div>
    </div>
  );
}
