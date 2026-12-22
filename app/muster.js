// Fiktive Musterdaten. Alle Namen, Satzungen, Nummern und Konten sind frei erfunden.
(() => {
  const BW = (globalThis.BW ??= {});
  const wappen = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="220" viewBox="0 0 600 220"><path d="M20 15h150v105q0 60-75 90q-75-30-75-90z" fill="#1d4d4f"/><path d="M55 145V65l40 42 40-42v80" fill="none" stroke="#fff" stroke-width="17"/><text x="200" y="100" font-family="Arial,sans-serif" font-weight="bold" font-size="48" fill="#1d4d4f">Gemeinde</text><text x="200" y="155" font-family="Arial,sans-serif" font-weight="bold" font-size="48" fill="#1d4d4f">Musterhausen</text></svg>`;

  const rechtsbehelf = `Gegen diesen Bescheid kann innerhalb eines Monats nach seiner Bekanntgabe Klage beim Verwaltungsgericht Musterstadt, Gerichtsweg 1, 00000 Musterstadt, schriftlich oder zur Niederschrift des Urkundsbeamten der Geschäftsstelle erhoben werden.

Die Klage kann auch als elektronisches Dokument nach Maßgabe des § 55a der Verwaltungsgerichtsordnung (VwGO) und der Elektronischer-Rechtsverkehr-Verordnung (ERVV) erhoben werden. Eine einfache E-Mail genügt nicht. Für Rechtsanwältinnen und Rechtsanwälte, Behörden und juristische Personen des öffentlichen Rechts gilt die Nutzungspflicht nach § 55d VwGO.`;
  const schluss = `Somit ist von Ihnen eine Gebühr in Höhe von insgesamt **{{summe}}** zu entrichten, die hiermit festgesetzt wird. Der Betrag ist bis zum **{{frist}}** auf eines der unten genannten Konten der Gemeindekasse unter Angabe des folgenden Kassenzeichens zu überweisen:

> **{{kassenzeichen}}**

## Rechtsbehelfsbelehrung

{{rechtsbehelf}}

Mit freundlichen Grüßen
Im Auftrag



{{bearbeiter}}`;
  const mails = [
    { name: "An die Buchhaltung", an: "buchhaltung@musterhausen.example", cc: "", betreff: "{{bescheidart}} {{nummer}}, Kassenzeichen {{kassenzeichen}}", text: "Guten Tag,\n\nanbei der Gebührenbescheid {{nummer}} vom {{datum}} zur Sollstellung.\n\nEmpfänger: {{empfaenger_name}}\nBetrag: {{summe}}\nFällig am: {{frist}}\nKassenzeichen: {{kassenzeichen}}\n\nFreundliche Grüße\n{{bearbeiter}}" },
    { name: "An Empfänger", an: "{{empfaenger_email}}", cc: "", betreff: "Gebührenbescheid {{nummer}} der {{behoerde}}", text: "{{briefanrede}}\n\nanbei erhalten Sie den Gebührenbescheid {{nummer}} vom {{datum}}.\n\nFreundliche Grüße\n{{bearbeiter}}\n{{behoerde}}" },
  ];
  const art = o => ({ schema: 1, rev: 0, briefkopfId: "musterhausen", nummernformat: "{{jahr}}-{{lfd}}", fristTage: "28", schriftgrad: "10.5", nullzeilen: false, rechtsbehelf, rechtsbehelfGeprueft: "", mails, aktenzeichen: "", kassenzeichen: "", ...o });

  BW.muster = () => structuredClone({
    briefkoepfe: [{
      schema: 1, rev: 0, id: "musterhausen", name: "Gemeinde Musterhausen", behoerde: "Gemeinde Musterhausen", ort: "Musterhausen",
      absenderzeile: "Gemeinde Musterhausen · Die Bürgermeisterin · Rathausplatz 1 · 00000 Musterhausen",
      kopftext: "", logo: "data:image/svg+xml;base64," + btoa(wappen), logoHoehe: "24", logoPosition: "rechts",
      infoblock: "Dienststelle: Ordnungsamt\nAktenzeichen: {{aktenzeichen}}\nAuskunft erteilt: {{bearbeiter}}\nZimmer Nr.: {{bearbeiter_zimmer}}\nTelefon: 00000/123-0\nDurchwahl: {{bearbeiter_durchwahl}}\nInternet: www.musterhausen.example\nE-Mail: {{bearbeiter_email}}",
      fusszeile: "Gemeindekasse Musterhausen:\nMusterbank | IBAN: DE00 0000 0000 0000 0000 01 | BIC: MUSTERXX001\nBeispielkasse | IBAN: DE00 0000 0000 0000 0000 02 | BIC: MUSTERXX002",
    }],
    personen: [{ schema: 1, rev: 0, id: "amtsmann", name: "A. Amtsmann", zimmer: "007", durchwahl: "00000/123-45", email: "a.amtsmann@musterhausen.example" }],
    bescheidarten: [
      art({
        id: "brandverhuetungsschau", name: "Brandverhütungsschau", aktenzeichen: "Brandschauakte",
        felder: [
          { key: "objekt", label: "Objekt / Betrieb", typ: "text", pflicht: true, standard: "" },
          { key: "objektadresse", label: "Adresse des Objekts", typ: "text", pflicht: true, standard: "" },
          { key: "schaudatum", label: "Datum der Brandverhütungsschau", typ: "datum", pflicht: true, standard: "" },
        ],
        positionen: [
          { key: "p1", gruppe: "Gebühren Kreis", rechtsgrundlage: "§ 3 Abs. 1 der Gebührensatzung Brandverhütungsschau", bezeichnung: "Brandschau / Nachschau einschließlich Vor- und Nachbereitung", satz: "46,00", satzMenge: "60", einheit: "Min.", takt: "0", vorgabe: "" },
          { key: "p2", gruppe: "Gebühren Kreis", rechtsgrundlage: "§ 3 Abs. 1 der Gebührensatzung Brandverhütungsschau", bezeichnung: "Gefahrene Kilometer", satz: "0,35", satzMenge: "1", einheit: "km", takt: "0", vorgabe: "" },
          { key: "p3", gruppe: "Gebühren Gemeinde", rechtsgrundlage: "§ 3 Abs. 2 der Gebührensatzung Brandverhütungsschau", bezeichnung: "Vorbereitung / Nachbereitung", satz: "20,00", satzMenge: "30", einheit: "Min.", takt: "30", vorgabe: "30" },
          { key: "p4", gruppe: "Gebühren Gemeinde", rechtsgrundlage: "§ 3 Abs. 2 der Gebührensatzung Brandverhütungsschau", bezeichnung: "Nachkontrolle", satz: "40,00", satzMenge: "60", einheit: "Min.", takt: "60", vorgabe: "" },
        ],
        text: `# Gebührenbescheid
> aus Anlass der Durchführung der Brandverhütungsschau

{{briefanrede}}

aufgrund § 26 des Gesetzes über den Brandschutz, die Hilfeleistung und den Katastrophenschutz (BHKG) wurde in Ihrem Objekt {{objekt}}, {{objektadresse}}, am {{schaudatum}} eine Brandverhütungsschau durchgeführt.

Entsprechend der Satzung der Gemeinde Musterhausen über die Erhebung von Gebühren für die Durchführung der Brandverhütungsschau werden die nachfolgend aufgeführten Gebühren berechnet:

{{gebuehrentabelle}}

${schluss}`,
      }),
      art({
        id: "sondernutzung", name: "Sondernutzung Straße", fristTage: "14",
        felder: [
          { key: "zweck", label: "Zweck", typ: "auswahl", optionen: "Container, Gerüst, Umzug, Veranstaltung", pflicht: true, standard: "Container" },
          { key: "strasse", label: "Ort der Sondernutzung", typ: "text", pflicht: true, standard: "" },
          { key: "von", label: "Beginn", typ: "datum", pflicht: true, standard: "" },
          { key: "bis", label: "Ende", typ: "datum", pflicht: true, standard: "" },
        ],
        positionen: [
          { key: "p1", gruppe: "", rechtsgrundlage: "", bezeichnung: "Verwaltungsgebühr für die Erlaubnis", satz: "35,00", satzMenge: "1", einheit: "Stück", takt: "0", vorgabe: "1" },
          { key: "p2", gruppe: "", rechtsgrundlage: "", bezeichnung: "Nutzung öffentlicher Verkehrsfläche", satz: "12,50", satzMenge: "7", einheit: "Tage", takt: "7", vorgabe: "" },
        ],
        text: `# Gebührenbescheid
> für die Sondernutzung öffentlicher Verkehrsflächen

{{briefanrede}}

für die Ihnen erlaubte Sondernutzung (Zweck: {{zweck}}) im Bereich {{strasse}} vom {{von}} bis zum {{bis}} werden nach der Sondernutzungssatzung der Gemeinde Musterhausen folgende Gebühren erhoben:

{{gebuehrentabelle}}

${schluss}`,
      }),
      art({
        id: "akteneinsicht", name: "Akteneinsicht und Kopien", fristTage: "14",
        felder: [{ key: "vorgang", label: "Vorgang", typ: "text", pflicht: true, standard: "" }, { key: "antragsdatum", label: "Antrag vom", typ: "datum", pflicht: true, standard: "" }],
        positionen: [
          { key: "p1", gruppe: "", rechtsgrundlage: "", bezeichnung: "Bearbeitung des Antrags", satz: "14,00", satzMenge: "15", einheit: "Min.", takt: "15", vorgabe: "" },
          { key: "p2", gruppe: "", rechtsgrundlage: "", bezeichnung: "Kopien DIN A4", satz: "0,50", satzMenge: "1", einheit: "Stück", takt: "0", vorgabe: "" },
          { key: "p3", gruppe: "", rechtsgrundlage: "", bezeichnung: "Auslagen", satz: "1,00", satzMenge: "1", einheit: "€", takt: "0", vorgabe: "" },
        ],
        text: `# Gebührenbescheid
> für Akteneinsicht und Kopien

{{briefanrede}}

auf Ihren Antrag vom {{antragsdatum}} haben Sie Einsicht in den Vorgang „{{vorgang}}“ erhalten. Nach der Verwaltungsgebührensatzung der Gemeinde Musterhausen werden folgende Gebühren erhoben:

{{gebuehrentabelle}}

${schluss}`,
      }),
    ],
  });
})();
