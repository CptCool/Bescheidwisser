// Gemeinsame Helfer der Tests: lädt die Programmdateien, liest PDFs wieder ein und prüft das Layout.
const zlib = require("node:zlib"), assert = require("node:assert/strict");
for (const f of ["schrift", "pdf", "kern", "layout", "muster", "ablage"]) require(`../app/${f}.js`);
const BW = globalThis.BW, MM = 72 / 25.4;

// Liest ein PDF aus app/pdf.js zurück: je Textlauf Seite, Lage in mm (Ursprung oben links), Schriftgrad, Breite und Text.
// Absichtlich unabhängig vom Erzeuger: Der Text kommt aus der ToUnicode-Tabelle, wie beim Kopieren im PDF-Programm.
function liesPdf(bytes) {
  const roh = Buffer.from(bytes), s = roh.toString("latin1"), obj = new Map();
  for (const m of s.matchAll(/(?:^|\n)(\d+) 0 obj\n/g)) {
    const a = m.index + m[0].length, kopf = s.slice(a, s.indexOf("\nendobj", a)).split("stream\n")[0], o = { kopf };
    const len = /\/Length (\d+)/.exec(kopf);
    if (len) { const p = a + kopf.length + 7; o.strom = zlib.inflateSync(roh.subarray(p, p + Number(len[1]))).toString("latin1"); }
    obj.set(m[1], o);
  }
  const hex = h => h.match(/.{4}/g)?.map(x => String.fromCharCode(parseInt(x, 16))).join("") ?? "";
  const karte = ref => new Map([...obj.get(/\/ToUnicode (\d+)/.exec(obj.get(ref).kopf)[1]).strom.matchAll(/<(\w{4})> <(\w+)>/g)].map(m => [m[1], hex(m[2])]));
  const seiten = [...obj.values()].filter(o => /\/Type \/Page /.test(o.kopf)), laeufe = [];
  seiten.forEach((o, seite) => {
    const fonts = Object.fromEntries([...o.kopf.matchAll(/\/(F\d) (\d+) 0 R/g)].map(m => [m[1], karte(m[2])]));
    const inhalt = obj.get(/\/Contents (\d+)/.exec(o.kopf)[1]).strom;
    for (const m of inhalt.matchAll(/BT \S+ g \/(F\d) (\S+) Tf (\S+) (\S+) Td (.*?) ET/g)) {
      const text = [...m[5].matchAll(/<(\w*)>/g)].map(x => x[1].match(/.{4}/g)?.map(g => fonts[m[1]].get(g) ?? "\uFFFD").join("") ?? "").join("");
      const pt = Number(m[2]), dehnung = [...m[5].matchAll(/>(-[\d.]+)/g)].reduce((a, x) => a - Number(x[1]) * pt / 1000 / MM, 0);
      laeufe.push({ seite, x: Number(m[3]) / MM, y: 297 - Number(m[4]) / MM, pt, text, breite: BW.schrift(m[1] === "F2").breite(text, pt) + dehnung });
    }
  });
  const flach = t => t.replace(/\s+/g, " ").trim();
  // Läufe ohne sichtbaren Abstand gehören zusammen, etwa ein fetter Betrag mit Komma dahinter
  const naht = (a, b) => a && a.seite === b.seite && Math.abs(a.y - b.y) < 0.1 && Math.abs(b.x - a.x - a.breite) < 0.3 ? "" : " ";
  return { seiten: seiten.length, laeufe, text: flach(laeufe.map((l, i) => naht(laeufe[i - 1], l) + l.text).join("")), flach };
}

// Nichts ragt aus dem Satzspiegel, nichts überdeckt sich, die Anschrift bleibt im Fenster (DIN 5008 Form B: 45 mm ab 45 mm).
function pruefeLayout(pdf, empfaenger) {
  for (const l of pdf.laeufe) {
    assert.ok(l.x >= 24.9 && l.x + l.breite <= 190.3, `Text ragt über den Rand: „${l.text}“ (${l.x.toFixed(1)} bis ${(l.x + l.breite).toFixed(1)} mm)`);
    assert.ok(l.y > 10 && l.y <= 291, `Text außerhalb der Seite: „${l.text}“`);
  }
  const kasten = l => ({ o: l.y - l.pt * 0.25, u: l.y, l: l.x + 0.1, r: l.x + l.breite - 0.1 });
  for (let i = 0; i < pdf.laeufe.length; i++) for (let k = i + 1; k < pdf.laeufe.length; k++) {
    if (pdf.laeufe[i].seite !== pdf.laeufe[k].seite) continue;
    const a = kasten(pdf.laeufe[i]), b = kasten(pdf.laeufe[k]);
    assert.ok(a.u <= b.o || b.u <= a.o || a.r <= b.l || b.r <= a.l, `Texte überdecken sich: „${pdf.laeufe[i].text}“ und „${pdf.laeufe[k].text}“`);
  }
  if (empfaenger) {
    const ort = pdf.laeufe.find(l => l.seite === 0 && l.x < 26 && l.y > 62 && l.y < 105 && l.text.endsWith(empfaenger.ort));
    assert.ok(ort && ort.y <= 90, `Die Anschrift passt nicht ins Fenster (Ort bei ${ort?.y.toFixed(1) ?? "?"} mm, erlaubt bis 90 mm)`);
  }
}

const EMPFAENGER = { anrede: "Frau", name: "Erika Mustermann", zusatz: "", strasse: "Musterstraße 1", plz: "00000", ort: "Musterhausen", email: "erika@example.org", briefanrede: "Sehr geehrte Frau Mustermann," };
function fuelle(art, { mengen = {}, felder = {}, empfaenger = {}, datum = "2026-03-02" } = {}) {
  const b = BW.neuerBescheid(art, datum);
  Object.assign(b.empfaenger, EMPFAENGER, empfaenger);
  b.aktenzeichen ||= "Az. 12-34"; b.kassenzeichen = "4711/0815";
  Object.assign(b.felder, felder);
  for (const [k, v] of Object.entries(mengen)) b.mengen[k] = typeof v === "string" ? { menge: v } : { ...v };
  return b;
}
module.exports = { BW, liesPdf, pruefeLayout, fuelle, EMPFAENGER };
