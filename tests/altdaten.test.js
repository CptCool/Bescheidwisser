// Ein Update darf vorhandene Daten nicht unbrauchbar machen. altdaten/version-1.json ist der eingefrorene Stand der
// ersten Version und wird nie angepasst. Ändert sich das Datenformat, kommt eine weitere Datei dazu.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { test } = require("node:test");
const { BW, liesPdf, pruefeLayout, fuelle } = require("./hilfe.js");

const SUMMEN = { "version-1.json": [12123, 6000, 7795] }; // von Hand: 72,83+8,40+40,00 / 35+2*12,50 / 56+18,50+3,45
for (const datei of fs.readdirSync(path.join(__dirname, "altdaten"))) test(`Daten aus ${datei} funktionieren weiter`, async () => {
  const alt = JSON.parse(fs.readFileSync(path.join(__dirname, "altdaten", datei), "utf8")), ablage = new BW.Ablage(BW.speicherOrdner(), { sitzung: "neu", wer: () => "Test" });
  for (const bereich of ["bescheidarten", "briefkoepfe", "personen", "entwuerfe"]) for (const o of alt[bereich]) await ablage.schreib(bereich, `${o.id}.json`, JSON.stringify(o));
  for (const b of alt.bescheide) await ablage.schreib(`bescheide/2026/${b.nummer} ${b.id}`, "bescheid.json", JSON.stringify(b));
  // Alles wird gelesen, nichts gilt als Konfliktkopie
  for (const bereich of ["bescheidarten", "briefkoepfe", "personen", "entwuerfe"]) assert.deepEqual([(await ablage.liste(bereich)).gut.length, (await ablage.liste(bereich)).auffaellig], [alt[bereich].length, []]);
  assert.deepEqual((await ablage.bescheide()).auffaellig, []);
  // Festgesetzte Bescheide ergeben noch denselben Betrag und denselben Mailtext
  assert.deepEqual(alt.bescheide.map(b => b.summeCent), SUMMEN[datei]);
  for (const b of alt.bescheide) {
    assert.equal(BW.rechne(b.stand.art, b).summe, b.summeCent);
    assert.equal(BW.kontext({ bescheid: b, ...b.stand }).summe, BW.euro(b.summeCent));
  }
  // Ein alter Entwurf lässt sich speichern und festsetzen, die Nummer zählt weiter
  const e = await ablage.speichere("entwuerfe", { ...alt.entwuerfe[0], datum: "2026-12-18", frist: "2027-01-15" }), d = { bescheid: e, art: alt.bescheidarten.find(a => a.id === e.artId), kopf: alt.briefkoepfe[0], person: alt.personen[0] };
  assert.deepEqual(BW.pruefe(d).fehler, []);
  assert.equal((await ablage.festsetzen(d, x => BW.bescheidPdf(x))).nummer, "2026-0004");
});

// Läuft nur auf Rechnern mit eingerichtetem Datenordner. Liest dort, schreibt nichts und nennt keine Inhalte.
const daten = path.join(__dirname, "..", "daten"), lies = b => fs.existsSync(path.join(daten, b)) ? fs.readdirSync(path.join(daten, b)).filter(n => n.endsWith(".json")).map(n => JSON.parse(fs.readFileSync(path.join(daten, b, n), "utf8"))) : [];
test("Eigene Bescheidarten in daten/ funktionieren weiter", { skip: !lies("bescheidarten").length && "kein Datenordner vorhanden" }, async () => {
  const koepfe = lies("briefkoepfe"), person = lies("personen")[0];
  for (const art of lies("bescheidarten")) {
    const kopf = koepfe.find(k => k.id === art.briefkopfId);
    const b = fuelle(art, { felder: Object.fromEntries((art.felder ?? []).map(f => [f.key, f.typ === "datum" ? "2026-03-01" : f.typ === "auswahl" ? f.optionen.split(",")[0].trim() : "Angabe"])), mengen: Object.fromEntries(art.positionen.map(p => [p.key, p.satzMenge])) });
    assert.deepEqual(BW.pruefe({ bescheid: b, art, kopf, person }).fehler, [], art.name);
    pruefeLayout(liesPdf(await BW.bescheidPdf({ bescheid: b, art, kopf, person })), b.empfaenger);
  }
});
