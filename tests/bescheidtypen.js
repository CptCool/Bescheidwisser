// Katalog der Bescheidtypen für die Tests. Herleitung und Quellen: docs/Bescheidtypen.md
// Alle Empfänger, Satzungen und Behörden sind erfunden. Die Beträge unter "zeilen" sind von Hand gerechnet
// (Rechenweg im Kommentar) und dürfen nie aus der Programmausgabe übernommen werden.
const pos = (key, bezeichnung, satz, satzMenge, einheit, takt = "0", mehr = {}) => ({ key, gruppe: "", rechtsgrundlage: "", bezeichnung, satz, satzMenge, einheit, takt, vorgabe: "", ...mehr });
const feld = (key, label, typ = "text") => ({ key, label, typ, pflicht: true, standard: "" });

// Die drei Grundformen der Rechtsbehelfsbelehrung
const RECHTSBEHELF = {
  klage: "Gegen diesen Bescheid kann innerhalb eines Monats nach Bekanntgabe Klage beim Verwaltungsgericht Musterstadt, Gerichtsweg 1, 00000 Musterstadt, erhoben werden.",
  widerspruch: "Gegen diesen Bescheid kann innerhalb eines Monats nach Bekanntgabe Widerspruch bei der Gemeinde Musterhausen, Rathausplatz 1, 00000 Musterhausen, erhoben werden.",
  wahl: "Gegen diesen Bescheid kann innerhalb eines Monats nach Bekanntgabe entweder Widerspruch bei der Gemeinde Musterhausen, Rathausplatz 1, 00000 Musterhausen, eingelegt oder unmittelbar Klage beim Verwaltungsgericht Musterstadt, Gerichtsweg 1, 00000 Musterstadt, erhoben werden.",
};

// umweg: Das Tool rechnet richtig, aber jemand muss vorher etwas von Hand rechnen oder in Textfelder schreiben.
const TYPEN = [
  {
    id: "zeitgebuehr", name: "Zeitgebühr (Brandverhütungsschau)", rechtsbehelf: "widerspruch", einleitung: "am {{schaudatum}} wurde eine Brandverhütungsschau durchgeführt.",
    felder: [feld("schaudatum", "Datum der Schau", "datum")],
    positionen: [pos("zeit", "Brandschau", "46,00", "60", "Min."), pos("km", "Gefahrene Kilometer", "0,35", "1", "km"), pos("buero", "Vor- und Nachbereitung", "20,00", "30", "Min.", "30")],
    faelle: [
      { felder: { schaudatum: "2026-02-10" }, mengen: { zeit: "95", km: "24", buero: "31" }, zeilen: [7283, 840, 4000] }, // 95/60*46=72,83; 24*0,35; 2 angefangene halbe Stunden
      { felder: { schaudatum: "2026-02-10" }, mengen: { zeit: { menge: "95", takt: "60" }, km: "24", buero: { menge: "31", takt: "0" } }, zeilen: [9200, 840, 2067] }, // im Bescheid übersteuert: 2*46; 31/30*20=20,67
    ],
  },
  {
    id: "festgebuehr", name: "Festgebühr (Auskunft, Beglaubigung)", rechtsbehelf: "klage", einleitung: "auf Ihren Antrag wurde die Leistung erbracht.",
    positionen: [pos("auskunft", "Auskunft aus dem Melderegister", "11,00", "1", "Stück"), pos("beglaubigung", "Beglaubigung", "4,50", "1", "Stück")],
    faelle: [{ mengen: { auskunft: "1", beglaubigung: "3" }, zeilen: [1100, 1350] }],
  },
  {
    id: "wertgebuehr", name: "Wertgebühr (Baugenehmigung)", rechtsbehelf: "klage", einleitung: "für die Entscheidung über Ihren Bauantrag wird eine Gebühr nach der Rohbausumme erhoben.",
    positionen: [pos("bau", "Baugenehmigung, sechs Tausendstel der Rohbausumme", "6,00", "1000", "€", "500")],
    faelle: [
      { mengen: { bau: "187.340" }, zeilen: [112500] }, // aufgerundet auf 187.500; 187,5*6
      { mengen: { bau: "187.500" }, zeilen: [112500] }, // schon volle 500: nicht weiter aufrunden
      { mengen: { bau: "187.500,01" }, zeilen: [112800] }, // 188.000
    ],
  },
  {
    id: "rahmengebuehr", name: "Rahmengebühr (Beseitigungsverfügung)", rechtsbehelf: "klage", umweg: "Das Tool prüft den Rahmen (hier 50 bis 1.500 €) nicht.", einleitung: "die Gebühr wurde innerhalb des Rahmens von 50 bis 1.500 € nach Aufwand und Bedeutung bemessen. {{ermessen}}",
    felder: [feld("ermessen", "Begründung der Höhe", "mehrzeilig")],
    positionen: [pos("rahmen", "Ordnungsverfügung, festgesetzte Gebühr", "1,00", "1", "€")],
    faelle: [{ felder: { ermessen: "Der Aufwand lag mit zwei Ortsterminen über dem Durchschnitt." }, mengen: { rahmen: "380" }, zeilen: [38000] }],
  },
  {
    id: "flaeche-zeit", name: "Fläche mal Zeit (Sondernutzung)", rechtsbehelf: "klage", umweg: "Fläche mal Monate muss von Hand multipliziert werden.", einleitung: "für {{flaeche}} m² öffentliche Verkehrsfläche über {{monate}} Monate werden Gebühren erhoben.",
    felder: [feld("flaeche", "Fläche in m²", "zahl"), feld("monate", "Monate", "zahl")],
    positionen: [pos("geruest", "Gerüst", "3,60", "1", "m² × Monat", "1"), pos("erlaubnis", "Erlaubnis", "35,00", "1", "Stück")],
    faelle: [{ felder: { flaeche: "12,3", monate: "2" }, mengen: { geruest: "26", erlaubnis: "1" }, zeilen: [9360, 3500] }], // 13 angefangene m² * 2 Monate * 3,60
  },
  {
    id: "kostenersatz", name: "Kostenersatz (Feuerwehreinsatz)", rechtsbehelf: "widerspruch", umweg: "Kräfte mal Viertelstunden muss von Hand multipliziert werden.", einleitung: "für den Einsatz am {{einsatz}} ist Kostenersatz zu leisten.",
    felder: [feld("einsatz", "Einsatztag", "datum")],
    positionen: [pos("kraft", "Einsatzkräfte", "7,57", "1", "Kraft × Viertelstunde", "1", { gruppe: "Personal" }), pos("fahrzeug", "Löschfahrzeug", "12,15", "15", "Min.", "15", { gruppe: "Fahrzeuge" })],
    faelle: [{ felder: { einsatz: "2026-01-31" }, mengen: { kraft: "24", fahrzeug: "50" }, zeilen: [18168, 4860] }], // 6 Kräfte * 4 Viertelstunden * 7,57; 4 * 12,15
  },
  {
    id: "benutzungsgebuehr", name: "Benutzungsgebühr (Abwasser)", rechtsbehelf: "widerspruch", einleitung: "für das Jahr {{zeitraum}} werden Abwassergebühren festgesetzt.",
    felder: [feld("zeitraum", "Abrechnungsjahr")],
    positionen: [pos("schmutz", "Schmutzwasser", "2,42", "1", "m³"), pos("regen", "Niederschlagswasser", "0,60", "1", "m²")],
    faelle: [{ felder: { zeitraum: "2025" }, mengen: { schmutz: "150", regen: "80" }, zeilen: [36300, 4800] }],
  },
  {
    id: "realsteuer", name: "Steuer (Grundsteuer)", rechtsbehelf: "widerspruch", umweg: "Vier Fälligkeiten müssen als Text eingetragen werden, das Tool kennt nur eine Zahlungsfrist.", einleitung: "für {{jahr}} wird die Grundsteuer B festgesetzt (Hebesatz 577 v. H.). Fällig: {{raten}}",
    felder: [feld("raten", "Fälligkeiten", "mehrzeilig")],
    positionen: [pos("steuer", "Grundsteuer B, Messbetrag mal Hebesatz", "5,77", "1", "€ Messbetrag")],
    faelle: [{ felder: { raten: "15.02., 15.05. und 15.08. je 117,23 €, 15.11. 117,24 €" }, mengen: { steuer: "81,27" }, zeilen: [46893] }], // 81,27*5,77=468,9279
  },
  {
    id: "aufwandsteuer", name: "Steuer anteilig (Hundesteuer)", rechtsbehelf: "widerspruch", umweg: "Hunde mal Monate muss von Hand multipliziert werden, die Staffel wird von Hand gewählt.", einleitung: "Sie halten seit dem {{beginn}} zwei Hunde.",
    felder: [feld("beginn", "Beginn der Haltung", "datum")],
    positionen: [pos("zwei", "Hundesteuer bei zwei Hunden, je Hund", "155,00", "12", "Monate")],
    faelle: [{ felder: { beginn: "2026-08-01" }, mengen: { zwei: "10" }, zeilen: [12917] }], // 2 Hunde * 5 Monate; 155/12*10=129,1667
  },
  {
    id: "beitrag", name: "Beitrag (Erschließung)", rechtsbehelf: "widerspruch", umweg: "Grundstücksfläche mal Nutzungsfaktor muss von Hand multipliziert werden.", einleitung: "für das Grundstück {{grundstueck}} wird ein Erschließungsbeitrag erhoben (642 m², Nutzungsfaktor 1,25).",
    felder: [feld("grundstueck", "Grundstück")],
    positionen: [pos("beitrag", "Erschließungsbeitrag je m² gewichteter Fläche", "14,3275", "1", "m²")],
    faelle: [{ felder: { grundstueck: "Gemarkung Musterhausen, Flur 3, Flurstück 112" }, mengen: { beitrag: "802,5" }, zeilen: [1149782] }], // 642*1,25*14,3275=11.497,81875
  },
  {
    id: "auslagen", name: "Gebühr mit Auslagen (Akteneinsicht)", rechtsbehelf: "klage", einleitung: "Sie haben Akteneinsicht erhalten.",
    positionen: [pos("antrag", "Bearbeitung", "14,00", "15", "Min.", "15"), pos("kopien", "Kopien", "0,50", "1", "Stück"), pos("porto", "Auslagen", "1,00", "1", "€")],
    faelle: [
      { mengen: { antrag: "47", kopien: "37", porto: "3,45" }, zeilen: [5600, 1850, 345] },
      { mengen: { antrag: "", kopien: "", porto: "3,45" }, zeilen: [0, 0, 345] }, // gebührenbefreit, aber Auslagen sind zu ersetzen
    ],
  },
  {
    id: "ablehnung", name: "Ermäßigte Gebühr (Ablehnung, Rücknahme)", rechtsbehelf: "klage", einleitung: "Ihr Antrag wurde abgelehnt. Es sind 75 v. H. der vollen Gebühr zu erheben.",
    positionen: [pos("teil", "75 v. H. der vollen Gebühr", "0,75", "1", "€")],
    faelle: [{ mengen: { teil: "35" }, zeilen: [2625] }],
  },
  {
    id: "saeumnis", name: "Säumniszuschlag und Mahngebühr", rechtsbehelf: "widerspruch", umweg: "Das Abrunden auf volle 50 € und das Vervielfachen mit den Monaten geschehen von Hand.", einleitung: "Sie haben 468,93 € nicht rechtzeitig gezahlt. Säumnis: drei angefangene Monate.",
    positionen: [pos("zuschlag", "Säumniszuschlag, 1 v. H. je angefangenen Monat", "1,00", "100", "€"), pos("mahnung", "Mahngebühr", "6,00", "1", "Stück")],
    faelle: [{ mengen: { zuschlag: "1.350", mahnung: "1" }, zeilen: [1350, 600] }], // 450 * 3 Monate * 1 %
  },
  {
    id: "sammelbescheid", name: "Sammelbescheid (Grundbesitzabgaben)", rechtsbehelf: "wahl", einleitung: "für {{jahr}} werden folgende Abgaben in einem Bescheid zusammengefasst:",
    positionen: [
      pos("a", "Grundsteuer B", "5,77", "1", "€ Messbetrag", "0", { gruppe: "Grundsteuer", rechtsgrundlage: "Hebesatzsatzung" }),
      pos("b", "Straßenreinigung", "2,1850", "1", "Frontmeter", "1", { gruppe: "Straßenreinigung", rechtsgrundlage: "Straßenreinigungssatzung" }),
      pos("c", "Restmüll 80 l", "148,20", "1", "Behälter", "0", { gruppe: "Abfall", rechtsgrundlage: "Abfallgebührensatzung" }),
      pos("d", "Biotonne 120 l", "61,90", "1", "Behälter", "0", { gruppe: "Abfall", rechtsgrundlage: "Abfallgebührensatzung" }),
      pos("e", "Schmutzwasser", "2,42", "1", "m³", "0", { gruppe: "Entwässerung", rechtsgrundlage: "Gebührensatzung Entwässerung" }),
      pos("f", "Niederschlagswasser", "0,60", "1", "m²", "0", { gruppe: "Entwässerung", rechtsgrundlage: "Gebührensatzung Entwässerung" }),
    ],
    faelle: [{ mengen: { a: "81,27", b: "17,4", c: "2", d: "1", e: "150", f: "80" }, zeilen: [46893, 3933, 29640, 6190, 36300, 4800] }], // b: 18 * 2,185 = 39,33
  },
];

// Was das Tool heute nicht kann. Jede Lücke erscheint im Testlauf als offener Punkt (todo).
const LUECKEN = [
  "Mindest- und Höchstgebühr je Position, Prüfung eines Gebührenrahmens",
  "Zwei Faktoren je Position (Fläche × Monate, Kräfte × Viertelstunden, Hunde × Monate)",
  "Abzüge: Vorauszahlung, Anrechnung, Guthaben, Erstattung",
  "Mehrere Fälligkeiten und Raten mit Teilbeträgen",
  "Abrunden (Säumniszuschlag auf volle 50 €, Festsetzung auf volle Euro)",
  "Bescheid über 0 € (Gebührenbefreiung) sowie Änderungs- und Aufhebungsbescheid",
  "Warnung, wenn die Anschrift mehr als sechs Zeilen braucht und aus dem Fenster rutscht",
];

const art = (t, basis) => ({
  ...basis, id: "test-" + t.id, name: t.name, felder: t.felder ?? [], positionen: t.positionen, rechtsbehelf: RECHTSBEHELF[t.rechtsbehelf], rechtsbehelfGeprueft: "2026-01-01 Test",
  text: `# Bescheid\n> ${t.name}\n\n{{briefanrede}}\n\n${t.einleitung}\n\n{{gebuehrentabelle}}\n\nFestgesetzt werden **{{summe}}**, zahlbar bis zum **{{frist}}** unter Angabe des Kassenzeichens {{kassenzeichen}}.\n\n## Rechtsbehelfsbelehrung\n\n{{rechtsbehelf}}\n\nMit freundlichen Grüßen\nIm Auftrag\n\n\n\n{{bearbeiter}}`,
});
module.exports = { TYPEN, LUECKEN, RECHTSBEHELF, art };
