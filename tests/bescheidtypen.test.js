// Prüft jeden Bescheidtyp vom Eintrag bis zum abgelegten PDF und zur E-Mail.
const assert = require("node:assert/strict"), fs = require("node:fs"), { test } = require("node:test");
const { BW, liesPdf, pruefeLayout, fuelle } = require("./hilfe.js"), { TYPEN, LUECKEN, RECHTSBEHELF, art: baue } = require("./bescheidtypen.js");
const M = BW.muster(), kopf = M.briefkoepfe[0], person = M.personen[0];

for (const t of TYPEN) test(`Bescheidtyp: ${t.name}`, async s => {
  const art = baue(t, M.bescheidarten[0]);
  for (const [i, fall] of t.faelle.entries()) await s.test(`Fall ${i + 1}`, async () => {
    const summe = fall.zeilen.reduce((a, b) => a + b, 0), b = fuelle(art, fall), d = { bescheid: b, art, kopf, person };
    // 1. Beträge
    const r = BW.rechne(art, b);
    assert.deepEqual(r.zeilen.map(z => z.cent), fall.zeilen);
    assert.equal(r.summe, summe);
    // 2. Prüfung vor dem Festsetzen
    assert.deepEqual(BW.pruefe(d), { fehler: [], hinweise: [] });
    // 3. Festsetzen und ablegen
    const ablage = new BW.Ablage(BW.speicherOrdner(), { sitzung: "T", wer: () => "Test" });
    d.bescheid = await ablage.speichere("entwuerfe", b);
    const fest = await ablage.festsetzen(d, x => BW.bescheidPdf(x));
    assert.equal(fest.summeCent, summe);
    const bytes = new Uint8Array(await (await ablage.liesDatei(fest.pfad, fest.pdf)).arrayBuffer());
    if (process.env.AUS) fs.writeFileSync(`${process.env.AUS}/typ-${t.id}-${i + 1}.pdf`, bytes);
    // 4. Das PDF enthält, was ein Bescheid braucht: Behörde, Adressat, Betrag, Frist, Belehrung, Name
    const pdf = liesPdf(bytes), hat = (x, was) => assert.ok(pdf.text.includes(pdf.flach(x)), `${was} fehlt im PDF: ${x}`);
    hat(kopf.behoerde, "Behörde"); hat(b.empfaenger.name, "Adressat"); hat(BW.datumDe(b.datum), "Datum"); hat(b.kassenzeichen, "Kassenzeichen");
    hat(`Festgesetzt werden ${BW.euro(summe)}, zahlbar bis zum ${BW.datumDe(b.frist)}`, "Betrag und Frist");
    hat(`Gesamt ${BW.euro(summe)}`, "Tabellensumme");
    r.zeilen.filter(z => z.cent).forEach(z => hat(BW.euro(z.cent), z.pos.bezeichnung));
    hat("Rechtsbehelfsbelehrung " + RECHTSBEHELF[t.rechtsbehelf], "Rechtsbehelfsbelehrung"); hat(person.name, "Bearbeitung");
    for (const v of Object.values(fall.felder ?? {})) hat(BW.datumDe(v) || v, "Angabe");
    assert.doesNotMatch(pdf.text, /\{\{|\}\}|undefined|NaN|\uFFFD|\*\*/);
    pruefeLayout(pdf, b.empfaenger);
    // 5. E-Mail mit genau diesem PDF
    const werte = BW.kontext({ bescheid: fest, ...fest.stand }), m = art.mails[0], roh = x => BW.ersetze(x, werte, { roh: true });
    const mail = BW.eml({ an: roh(m.an), betreff: roh(m.betreff), text: roh(m.text), datei: fest.pdf, pdf: bytes }), teile = mail.split(/--=_Bescheidwisser_\w+(?:--)?\r\n/);
    const inhalt = i => Buffer.from(teile[i].split("\r\n\r\n")[1], "base64");
    assert.ok(inhalt(2).equals(Buffer.from(bytes)));
    assert.ok(inhalt(1).toString("utf8").includes(`Betrag: ${BW.euro(summe)}`));
  });
});

test("Schwierige Anschriften bleiben im Fenster und werden nicht verändert", async () => {
  const t = TYPEN[1], art = baue(t, M.bescheidarten[0]);
  for (const empfaenger of [
    { anrede: "Eheleute", name: "Erika und Max Mustermann", zusatz: "c/o Hausverwaltung Muster GmbH" },
    { anrede: "", name: "Wohnungseigentümergemeinschaft Musterstraße 1 bis 17", zusatz: "vertreten durch die Verwalterin Beispiel & Söhne KG" },
    { anrede: "Firma", name: "**Stern** #1 > Handel Łódź-Šibenik e. K.", zusatz: "" },
  ]) {
    const b = fuelle(art, { ...t.faelle[0], empfaenger }), pdf = liesPdf(await BW.bescheidPdf({ bescheid: b, art, kopf, person }));
    pruefeLayout(pdf, b.empfaenger);
    assert.ok(pdf.text.includes(empfaenger.name));
  }
});

test("Schutz: Was das Tool nicht kann, führt nicht zu einem falschen Bescheid", () => {
  const t = TYPEN.find(x => x.id === "benutzungsgebuehr"), art = baue(t, M.bescheidarten[0]), pruefe = mengen => BW.pruefe({ bescheid: fuelle(art, { ...t.faelle[0], mengen }), art, kopf, person }).fehler;
  assert.deepEqual(pruefe({ schmutz: "-10", regen: "80" }), ["Schmutzwasser: Menge oder Satz ist keine gültige Zahl."]);
  assert.deepEqual(pruefe({}), ["Die Gebühr beträgt 0,00 €."]);
});

for (const l of LUECKEN) test.todo(`Lücke: ${l}`);
