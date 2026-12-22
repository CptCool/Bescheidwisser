# Testprozedur für jedes Update

Ein Update geht erst nach `main`, wenn Teil 1 grün ist. Teil 2 kommt dazu, wenn sich Ablage, PDF, E-Mail oder Oberfläche geändert haben.

## 1. Automatisch

GitHub führt die Tests bei jedem Pull Request und jedem Stand auf `main` aus, unter Linux mit Chrome und unter Windows. Lokal (Node 22 oder neuer, Chrome oder Edge):

```bash
node --test
```

| Datei in `tests/` | Prüft |
|---|---|
| `bescheidtypen.test.js` | jeden [Bescheidtyp](Bescheidtypen.md): von Hand gerechnete Beträge, Prüfung, Festsetzen, Pflichtangaben im PDF, Layout und Anschriftfenster, E-Mail mit PDF |
| `browser.test.js` | dieselben Fälle durch Klicken und Tippen im echten Browser, Speichern über den Dateizugriff des Browsers, Neuladen, E-Mail-Datei, kein Netzzugriff |
| `altdaten.test.js` | Daten früherer Versionen funktionieren weiter, lokal auch die eigenen Bescheidarten in `daten/` (nur lesend) |
| `test.js` | Zahlen, Rundung, Sperren, Konflikte |

`todo` im Ergebnis sind bekannte Lücken, keine Fehler.

## 2. Von Hand

- [ ] `Bescheidwisser.html` per Doppelklick in Edge öffnen, den echten Ordner auswählen und den Zugriff erlauben
- [ ] Testbescheid festsetzen, PDF drucken und in einen Fensterumschlag stecken
- [ ] E-Mail-Datei im Mailprogramm des Amts öffnen: Empfänger, Text und Anhang vorhanden, noch nicht gesendet
- [ ] Denselben Entwurf an zwei Rechnern öffnen: Sperre erscheint, keine Konfliktkopien

## Regeln

- **Neuer Bescheidtyp:** Eintrag in `tests/bescheidtypen.js`, Beträge von Hand rechnen und nie aus dem Programm übernehmen. Nur erfundene Daten.
- **Fehler gefunden:** erst ein Test, der ihn zeigt, dann die Korrektur.
- **Datenformat geändert:** neue Datei in `tests/altdaten/` ergänzen, alte nie anpassen.
- **Lücke geschlossen:** aus `LUECKEN` streichen und als Testfall aufnehmen.
