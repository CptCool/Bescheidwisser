# Bescheidtypen und was das Tool davon kann

Stand der Recherche: 22.12.2026. Keine Rechtsberatung, das Landes- und Ortsrecht geht vor. Beispiele stammen überwiegend aus NRW. Jeder Typ in der Tabelle hat einen automatischen Test ([tests/bescheidtypen.js](../tests/bescheidtypen.js)).

**geht** = das Tool rechnet vollständig. **mit Handarbeit** = der Betrag stimmt, aber ein Zwischenschritt passiert außerhalb des Tools und wird nicht geprüft.

| Typ | Berechnung | Beispiel | Stand |
|---|---|---|---|
| Zeitgebühr | Minuten, genau oder je angefangene Einheit | Brandverhütungsschau [1] | geht |
| Festgebühr | Stück × Satz | Auskunft, Beglaubigung [1] | geht |
| Wertgebühr | Tausendstel eines Werts, Wert vorher aufgerundet | Baugenehmigung: 6 ‰ der Rohbausumme, auf volle 500 € aufgerundet, mindestens 50 € [2] | geht, Mindestgebühr fehlt |
| Rahmengebühr | Betrag zwischen Unter- und Obergrenze, mit Begründung | Beseitigung einer Anlage: 50 bis 1.500 € [2] | mit Handarbeit |
| Fläche mal Zeit | angefangene m² × Monate, oft Mindestgebühr | Sondernutzung [3] | mit Handarbeit |
| Kostenersatz | Kräfte und Fahrzeuge × angefangene Viertelstunden | Feuerwehreinsatz [4] | mit Handarbeit |
| Benutzungsgebühr | Verbrauch × Satz, mehrere Maßstäbe | Abwasser: m³ und m² [5] | geht, Vorauszahlungen fehlen |
| Steuer, Jahresbetrag | Messbetrag × Hebesatz, vier Fälligkeiten | Grundsteuer [6] | mit Handarbeit |
| Steuer, anteilig | Satz je Hund, gestaffelt, nach Monaten | Hundesteuer [7] | mit Handarbeit |
| Beitrag | Fläche × Nutzungsfaktor × Satz, abzüglich Vorausleistung | Erschließungsbeitrag [8] | mit Handarbeit |
| Gebühr mit Auslagen | Gebühr plus Porto, Kopien. Auslagen auch bei Gebührenbefreiung [9] | Akteneinsicht | geht |
| Ermäßigte Gebühr | 10 bis 75 % bei Ablehnung oder Rücknahme [9] | abgelehnter Antrag | geht |
| Säumniszuschlag | 1 % je angefangenen Monat, Betrag auf volle 50 € **ab**gerundet [10] | Mahnung | mit Handarbeit |
| Sammelbescheid | mehrere Abgaben in einem Bescheid [11] | Grundbesitzabgaben | geht |

**Nicht vorgesehen:** Bußgeldbescheide. Sie folgen eigenen Regeln: Einspruch binnen zwei Wochen nach Zustellung, vorgeschriebener Inhalt zu Tat und Beweismitteln [12]. Das Tool sollte dafür nicht benutzt werden.

## Lücken

Diese Punkte stehen in jedem Testlauf als offen (`todo`).

1. Mindest- und Höchstgebühr, Prüfung eines Rahmens. **Das Tool warnt nicht**, wenn ein Betrag darunter oder darüber liegt.
2. Zwei Faktoren je Position, etwa Fläche × Monate.
3. Abzüge: Vorauszahlung, Anrechnung, Guthaben, Erstattung. Negative Mengen werden abgewiesen.
4. Mehrere Fälligkeiten und Raten. Bescheide mit Dauerwirkung müssen Tage und Beträge nennen [11].
5. Abrunden, auch der Endsumme auf volle Euro [11].
6. Bescheide über 0 € sowie Änderungs- und Aufhebungsbescheide. 0 € wird abgewiesen.
7. Anschriften mit mehr als sechs Zeilen rutschen ohne Warnung aus dem Brieffenster.

## Rechtsbehelf: Widerspruch oder Klage?

Das ist der Punkt, an dem sich Bescheide je nach Land am stärksten unterscheiden. Eine falsche Belehrung verlängert die Frist von einem Monat auf ein Jahr (§ 58 VwGO [13]).

| Land | Regel |
|---|---|
| Bund, Grundsatz | erst Widerspruch, dann Klage (§ 68 VwGO [13]), sofern ein Gesetz nichts anderes bestimmt |
| NRW | meist direkt Klage. **Ausnahme: Bescheide aufgrund einer kommunalen Abgabensatzung (§ 2 KAG) und Realsteuern, dort ist Widerspruch nötig** (§ 110 Abs. 2 Nr. 6 und 7 JustG NRW [14]) |
| Bayern | bei Kommunalabgaben Wahl zwischen Widerspruch und Klage (Art. 12 AGVwGO [15]) |
| Niedersachsen | direkt Klage, so die Stadt Alfeld in ihrem Musterbescheid [16]. Den Gesetzestext habe ich nicht geprüft. |

Andere Länder wurden nicht untersucht. Die Tests decken die drei Formen Widerspruch, Klage und Wahlrecht ab. Welche Form im Test zu welchem Typ gehört, ist keine rechtliche Aussage.

Weitere Pflichtangaben, die die Tests im PDF suchen: Behörde und Name der bearbeitenden Person (§ 37 VwVfG), Schuldner, Art und Betrag der Abgabe (§ 157 AO), Belehrung. Eine Begründung ist in der Regel nötig (§ 39 VwVfG), ihren Inhalt kann kein Test beurteilen. Ein Brief gilt seit 2025 am vierten Tag nach der Aufgabe zur Post als bekannt gegeben (§ 41 VwVfG, § 122 AO, ebenso VwVfG NRW). [17]

## Quellen

1. Gebührenarten: [§ 11 BGebG](https://www.gesetze-im-internet.de/bgebg/__11.html), [§ 4 KAG NRW](https://recht.nrw.de/lrgv/gesetz/01012024-kommunalabgabengesetz-fuer-das-land-nordrhein-westfalen-kag/)
2. [Allgemeiner Gebührentarif NRW, Tarifstelle 3, Stand 25.04.2026](https://recht.nrw.de/system/files/2026-04/agt_tarifstelle-03_stand-25.04.2026_0.pdf)
3. [Sondernutzungssatzung Mülheim an der Ruhr](https://cms.muelheim-ruhr.de/sites/default/files/2025-09/Sondernutzungssatzung%202023.pdf)
4. [Kostenersatz Feuerwehr, Bonn](https://www.bonn.de/service-bieten/stadtpolitik-ortsrecht/ortsrecht/recht-sicherheit/satzung-kostenersatz-bei-leistung-der-feuerwehr.php)
5. [Abwassergebühren Nürnberg](https://www.nuernberg.de/imperia/md/zentral/dokumente/pressemitteilungen/p07142023let_3_sun_abwassergebuehren_1_januar_2024_erhoehung_faqs.pdf), nur als Suchauszug gelesen
6. [§ 28 GrStG](https://www.gesetze-im-internet.de/grstg_1973/__28.html)
7. [Hundesteuersatzung Bornheim 2026](https://www.bornheim.de/fileadmin/dokumente/rechtsvorschriften-satzungen/2-finanzwesen/2.01_Hundesteuersatzung_ab_01.01.2026_01.pdf), nur als Suchauszug gelesen. Die Berechnung nach Monaten ist eine Annahme.
8. [§ 131](https://www.gesetze-im-internet.de/bbaug/__131.html), [§ 133](https://www.gesetze-im-internet.de/bbaug/__133.html), [§ 135 BauGB](https://www.gesetze-im-internet.de/bbaug/__135.html)
9. § 5 Abs. 2 und 7 [KAG NRW](https://recht.nrw.de/lrgv/gesetz/01012024-kommunalabgabengesetz-fuer-das-land-nordrhein-westfalen-kag/)
10. [§ 240 AO](https://www.gesetze-im-internet.de/ao_1977/__240.html)
11. §§ 13, 14 [KAG NRW](https://recht.nrw.de/lrgv/gesetz/01012024-kommunalabgabengesetz-fuer-das-land-nordrhein-westfalen-kag/)
12. [§ 66](https://www.gesetze-im-internet.de/owig_1968/__66.html), [§ 67 OWiG](https://www.gesetze-im-internet.de/owig_1968/__67.html)
13. [§ 58](https://www.gesetze-im-internet.de/vwgo/__58.html), [§ 68](https://www.gesetze-im-internet.de/vwgo/__68.html), [§ 70 VwGO](https://www.gesetze-im-internet.de/vwgo/__70.html)
14. [§ 110 JustG NRW](https://lexmea.de/gesetz/justg-nrw/110)
15. [Art. 12 AGVwGO Bayern](https://www.gesetze-bayern.de/Content/Document/BayAGVwGO-12)
16. [Musterbescheid Alfeld](https://www.alfeld.de/fileadmin/Redakteure/bilderarchiv/pdf_dateien/finanzen/MusterBescheid_Abgaben.pdf)
17. [§ 37](https://www.gesetze-im-internet.de/vwvfg/__37.html), [§ 39](https://www.gesetze-im-internet.de/vwvfg/__39.html), [§ 41 VwVfG](https://www.gesetze-im-internet.de/vwvfg/__41.html), [§ 122](https://www.gesetze-im-internet.de/ao_1977/__122.html), [§ 157 AO](https://www.gesetze-im-internet.de/ao_1977/__157.html), [VwVfG NRW](https://recht.nrw.de/lrgv/gesetz/01012025-verwaltungsverfahrensgesetz-fuer-das-land-nordrhein-westfalen/)
