// Grundlagen. Alle Tests: node --test (siehe docs/Testprozedur.md)
const assert = require("node:assert/strict"), fs = require("node:fs"), { test } = require("node:test");
for (const f of ["schrift", "pdf", "kern", "layout", "muster", "ablage"]) require(`../app/${f}.js`);
const BW = globalThis.BW;

const speicher = BW.speicherOrdner;
const M = BW.muster(), art = M.bescheidarten[0], kopf = M.briefkoepfe[0], person = M.personen[0];
function beispiel(a = art) {
  const b = BW.neuerBescheid(a, "2026-12-17");
  Object.assign(b.empfaenger, { anrede: "Herrn", name: "Max Mustermann", strasse: "Musterstraße 1", plz: "00000", ort: "Musterhausen", email: "max@example.org" });
  b.kassenzeichen = "4711/0815";
  Object.assign(b.felder, { objekt: "Gasthof Zum Löschteich", objektadresse: "Dorfstraße 5", schaudatum: "2026-12-01" });
  return b;
}

test("Zahlen", () => {
  assert.equal(BW.alsGanzzahl("1.234,5", 2), 123450);
  assert.equal(BW.alsGanzzahl("0,35", 4), 3500);
  assert.equal(BW.alsGanzzahl("12.5", 2), 1250);
  assert.equal(BW.alsGanzzahl("1.000", 2), 100000);
  assert.equal(BW.alsGanzzahl("", 2), null);
  for (const x of ["-5", "abc", "1,234", "1,2,3"]) assert.ok(Number.isNaN(BW.alsGanzzahl(x, 2)), x);
});
test("Berechnung genau, je angefangene Einheit, je Bescheid übersteuert", () => {
  const p = art.positionen[0], c = (pos, menge, takt) => BW.rechnePosition(pos, { menge, takt }).cent;
  assert.equal(c(p, "60"), 4600);
  assert.equal(c(p, "95"), 7283); // 72,8333
  assert.equal(c(p, "61", "60"), 9200);
  assert.equal(c(p, "61", "15"), 5750);
  assert.equal(c(art.positionen[2], "31"), 4000);
  assert.equal(c(art.positionen[2], "31", "0"), 2067);
  assert.equal(c(art.positionen[1], "0,1"), 4); // 3,5 Cent kaufmännisch
  assert.equal(c(p, ""), 0);
  assert.ok(BW.rechnePosition(p, { menge: "x" }).fehler);
});
test("Muster wie im Beispiel: 46 + 20 = 66 Euro, Text und Tabelle gleich", () => {
  const b = beispiel(); b.mengen.p1.menge = "60";
  assert.equal(BW.rechne(art, b).summe, 6600);
  assert.equal(BW.kontext({ bescheid: b, art, kopf, person }).summe, "66,00 €");
  assert.equal(b.frist, "2027-01-14");
  assert.deepEqual(BW.pruefe({ bescheid: b, art, kopf, person }).fehler, []);
});
test("Prüfung findet Lücken und unbekannte Platzhalter", () => {
  const b = beispiel(); b.kassenzeichen = "";
  const { fehler } = BW.pruefe({ bescheid: b, art: { ...art, text: art.text + "\n\n{{quatsch}}" }, kopf, person });
  assert.ok(fehler.some(f => f.includes("quatsch")) && fehler.some(f => f.includes("kassenzeichen")));
});
test("E-Mail", () => {
  const pdf = new TextEncoder().encode("%PDF-Test"), t = BW.eml({ an: "a@example.org\r\nBcc: x@example.org", betreff: "Gebührenbescheid für Müller & Söhne mit sehr langem Betreff äöü", text: "Grüße\nZeile", datei: "Bescheid für Öz.pdf", pdf });
  assert.ok(!/^Bcc:/m.test(t));
  assert.match(t, /^X-Unsent: 1\r$/m);
  assert.ok(t.split("\r\n").every(z => z.length <= 200));
  assert.ok(t.includes(btoa("%PDF-Test")));
  if (process.env.AUS) fs.writeFileSync(`${process.env.AUS}/mail.eml`, t);
});
test("Ablage: Konflikt, Sperre, Festsetzen", async () => {
  const w = speicher(), a = new BW.Ablage(w, { sitzung: "A", wer: () => "Anna" }), c = new BW.Ablage(w, { sitzung: "B", wer: () => "Bert" });
  assert.ok(await a.leer());
  let b = beispiel(); b.mengen.p1.menge = "60";
  b = await a.speichere("entwuerfe", b);
  const alt = structuredClone(b);
  b = await a.speichere("entwuerfe", b);
  await assert.rejects(c.speichere("entwuerfe", alt), BW.Konflikt);
  assert.ok((await a.sperre("x")).ok);
  assert.equal((await c.sperre("x")).wer, "Anna");
  assert.ok((await c.sperre("x", { erzwingen: true })).ok);
  await a.entsperre("x");
  assert.equal((await a.sperre("x")).wer, "Bert");
  await c.entsperre("x");
  await a.schreib("sperren", "alt.json", JSON.stringify({ sitzung: "Z", wer: "Z", zeit: "2020-01-01T00:00:00Z" }));
  assert.ok((await a.sperre("alt")).ok); await a.entsperre("alt");
  await a.schreib("entwuerfe", "x (Konflikt).json", "{}");
  assert.equal((await a.liste("entwuerfe")).auffaellig.length, 1);
  const f = await a.festsetzen({ bescheid: b, art, kopf, person }, d => BW.bescheidPdf(d));
  assert.equal(f.nummer, "2026-0001");
  assert.equal((await a.liste("entwuerfe")).gut.length, 0);
  await assert.rejects(c.festsetzen({ bescheid: b, art, kopf, person }, d => BW.bescheidPdf(d)), BW.Konflikt);
  const zwei = await c.speichere("entwuerfe", { ...beispiel(), mengen: { p1: { menge: "5" } } });
  assert.equal((await c.festsetzen({ bescheid: zwei, art, kopf, person }, d => BW.bescheidPdf(d))).nummer, "2026-0002");
  assert.equal(w.m.get("daten").m.get("sperren").m.size, 0);
});
test("PDF für alle Musterarten", async () => {
  for (const a of M.bescheidarten) {
    const b = beispiel(a);
    b.empfaenger.name = "Łukasz Yılmaz-Šimić **GmbH**"; b.nummer = "2026-0001";
    Object.assign(b.felder, { strasse: "Marktplatz", von: "2026-12-01", bis: "2026-12-09", vorgang: "Bauakte 12", antragsdatum: "2026-12-01" });
    for (const p of a.positionen) b.mengen[p.key].menge = "61";
    const pdf = await BW.bescheidPdf({ bescheid: b, art: a, kopf, person, logo: { b: 2, h: 1, rgb: new Uint8Array([255, 0, 0, 0, 0, 255]), alpha: new Uint8Array([255, 128]) } }, { entwurf: a !== art });
    assert.ok(pdf.length > 5000);
    if (process.env.AUS) fs.writeFileSync(`${process.env.AUS}/${a.id}.pdf`, pdf);
  }
  const viel = { ...art, positionen: Array.from({ length: 40 }, (_, i) => ({ ...art.positionen[i % 4], key: "k" + i })) }, b = beispiel(viel);
  viel.positionen.forEach(p => b.mengen[p.key].menge = "10");
  const pdf = await BW.bescheidPdf({ bescheid: b, art: viel, kopf, person });
  if (process.env.AUS) fs.writeFileSync(`${process.env.AUS}/viel.pdf`, pdf);
});
