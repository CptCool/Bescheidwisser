# Bescheidwisser

**Gebührenbescheide, die wissen, was sie kosten.**

Ein kleines Werkzeug für Verwaltungen, die für ihre Gebührenbescheide keine große Fachanwendung brauchen, aber auch keine Word-Datei mit eingebetteter Excel-Tabelle mehr wollen. Es läuft ohne Installation im Browser und speichert alles in einem Ordner.

![Entwurf bearbeiten mit Vorschau](docs/entwurf.png)

## Was es kann

- **Mehrere Bescheidarten**, umschaltbar: zum Beispiel Brandverhütungsschau, Sondernutzung, Akteneinsicht. Texte, Felder, Gebühren und Fristen sind einstellbar.
- **Eigene Briefköpfe** mit Logo, Infoblock und Bankverbindungen. Die Anschrift orientiert sich am Fensterumschlag nach DIN 5008, Form B.
- **Abrechnung genau oder je angefangene Einheit**, je Gebühr einstellbar und im einzelnen Bescheid änderbar. Tabelle und Text nutzen dieselbe Summe.
- **PDF** mit Vorschau. Beim Festsetzen gibt es eine Nummer, das PDF bleibt danach unverändert liegen.
- **E-Mail als fertiger Entwurf** mit PDF im Anhang (`.eml`), etwa an die Buchhaltung.
- **Mehrere Personen** im selben Ordner, mit Sperre und Schutz vor versehentlichem Überschreiben.
- **Keine Internetverbindung, keine Fremdbibliotheken.** Eine Content Security Policy blockiert Netzwerkzugriffe.

## Loslegen

1. Oben auf **Code → Download ZIP** klicken und entpacken, gern in einen synchronisierten Ordner (WebDAV, Nextcloud, Netzlaufwerk).
2. `Bescheidwisser.html` mit **Microsoft Edge** oder **Google Chrome** öffnen. Firefox und Safari können nicht direkt in Ordner speichern.
3. **Ordner wählen** und den Ordner auswählen, in dem `Bescheidwisser.html` liegt. Zum Ausprobieren reicht **Demo ansehen**.
4. Unter **Personen**, **Briefköpfe** und **Bescheidarten** die fiktiven Musterdaten anpassen.

Klappt die Ordnerauswahl nicht, kann eine Richtlinie der IT den Dateizugriff im Browser sperren (`DefaultFileSystemWriteGuardSetting`).

## Wo liegen die Daten?

```
Bescheidwisser.html        das Tool
app/                       Programmdateien
daten/
  bescheidarten/           je Bescheidart eine Datei
  briefkoepfe/  personen/
  entwuerfe/               je Entwurf eine Datei
  bescheide/2026/…/        PDF und Daten je festgesetztem Bescheid
  sperren/                 wer gerade was bearbeitet
```

Backup heißt: den Ordner kopieren. Für ein Update werden `Bescheidwisser.html` und `app/` ersetzt, `daten/` bleibt.

**Gleichzeitiges Arbeiten:** Über eine Synchronisation kommen Sperren verspätet an. Vor jedem Speichern wird deshalb geprüft, ob sich der Datensatz geändert hat. Ganz ausschließen lassen sich Konflikte so nicht. Konfliktkopien und doppelt vergebene Nummern meldet die Übersicht.

## Bitte beachten

- Die Mustertexte sind **keine Rechtsberatung**. Satzungsbezüge und Rechtsbehelfsbelehrung müssen vor dem Einsatz geprüft werden. Das Tool erinnert daran, bis das Häkchen gesetzt ist.
- Der Ordner enthält personenbezogene Daten. Zugriffsrechte, Verschlüsselung, Löschfristen und Aufbewahrung regelt die Verwaltung.
- Die Prüfsumme zeigt versehentliche Änderungen am PDF. Sie ist keine elektronische Signatur.
- Mail-Dateien liegen im Download-Ordner und sollten nach dem Versand gelöscht werden.

## Hilfe bei der Einrichtung

Ich unterstütze Verwaltungen gern bei der Einrichtung, bei Briefköpfen und eigenen Bescheidarten. Einfach ein [Issue eröffnen](https://github.com/CptCool/Bescheidwisser/issues), bitte ohne personenbezogene Daten.

## Entwicklung

Kein Build, keine Abhängigkeiten. Vor jedem Update laufen die Tests (Node 22 oder neuer), auf GitHub automatisch:

```bash
node --test
```

- [Bescheidtypen](docs/Bescheidtypen.md): welche Arten von Bescheiden das Tool abdeckt und wo es Lücken hat
- [Testprozedur](docs/Testprozedur.md): was automatisch und was von Hand geprüft wird

## Lizenz

[MIT](LICENSE). Die mitgelieferte Schrift Liberation Sans steht unter der [SIL Open Font License](app/LIZENZ-Schrift.txt).
