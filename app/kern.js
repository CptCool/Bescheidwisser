// Fachlogik ohne Browser-Oberfläche: Beträge, Platzhalter, Prüfung, E-Mail.
(() => {
  const BW = (globalThis.BW ??= {});

  // ---------- Zahlen und Datum ----------
  // Liest deutsche Eingaben ("1.234,5", "0,35") als Ganzzahl mit festen Nachkommastellen; null bei leer, NaN bei ungültig.
  const alsGanzzahl = (v, stellen) => {
    const t = String(v ?? "").trim();
    if (!t) return null;
    const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(t) ?? /^(\d+)\.(\d{1,2})$/.exec(t);
    if (!m || (m[2] ?? "").replace(/0+$/, "").length > stellen) return NaN;
    return Number(m[1].replaceAll(".", "")) * 10 ** stellen + Number((m[2] ?? "").slice(0, stellen).padEnd(stellen, "0"));
  };
  const zahl = (v, max = 2, min = 0) => v.toLocaleString("de-DE", { maximumFractionDigits: max, minimumFractionDigits: min });
  const euro = cent => zahl(cent / 100, 2, 2) + " €";
  const datumDe = iso => /^\d{4}-\d\d-\d\d$/.test(iso ?? "") ? iso.split("-").reverse().join(".") : "";
  const isoLokal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plusTage = (iso, tage) => {
    const [j, m, t] = iso.split("-").map(Number);
    return new Date(Date.UTC(j, m - 1, t + Number(tage))).toISOString().slice(0, 10);
  };

  // ---------- Berechnung ----------
  // Position: satz (Euro) je satzMenge Einheiten; takt 0 = genau, sonst Aufrunden auf angefangene Takte.
  // Eine Eingabe im Bescheid kann den Takt der Bescheidart übersteuern.
  function rechnePosition(pos, eingabe = {}) {
    const menge = alsGanzzahl(eingabe.menge, 2);
    const satz = alsGanzzahl(pos.satz, 4), je = alsGanzzahl(pos.satzMenge, 2);
    const takt = alsGanzzahl(eingabe.takt ?? pos.takt ?? "0", 2);
    if ([menge, satz, je, takt].some(Number.isNaN) || !je || satz === null) return { fehler: true, cent: 0, menge: 0, berechnet: 0, takt: 0 };
    if (!menge) return { cent: 0, menge: 0, berechnet: 0, takt: takt / 100 };
    const berechnet = takt ? Math.ceil(menge / takt) * takt : menge;
    // kaufmännisch auf Cent runden, durchgehend in Ganzzahlen
    const z = BigInt(satz) * BigInt(berechnet), t = BigInt(je) * 100n;
    return { cent: Number((2n * z + t) / (2n * t)), menge: menge / 100, berechnet: berechnet / 100, takt: takt / 100 };
  }
  function rechne(art, bescheid) {
    const zeilen = (art.positionen ?? []).map(pos => ({ pos, ...rechnePosition(pos, bescheid.mengen?.[pos.key]) }));
    return { zeilen, summe: zeilen.reduce((s, z) => s + z.cent, 0), fehler: zeilen.some(z => z.fehler) };
  }
  const satzText = (pos, takt) => {
    const satz = zahl(alsGanzzahl(pos.satz, 4) / 10000, 4, 2) + " €", je = alsGanzzahl(pos.satzMenge, 2) / 100;
    const einheit = `${je === 1 ? "" : zahl(je) + " "}${pos.einheit}`;
    if (!takt) return `${satz} je ${einheit}`;
    if (takt === je) return `${satz} je angefangene ${einheit}`;
    return `${satz} je ${einheit}, je angefangene ${zahl(takt)} ${pos.einheit}`;
  };

  // ---------- Platzhalter ----------
  // Werte werden maskiert, damit Eingaben nie als Formatierung gelesen werden.
  const MASKE = { "*": "\uE000", "#": "\uE001", ">": "\uE002" };
  const maskiere = t => String(t).replace(/[*#>]/g, z => MASKE[z]);
  const demaskiere = t => t.replace(/[\uE000-\uE002]/g, z => "*#>"[z.charCodeAt(0) - 0xe000]);
  const STEUER = ["gebuehrentabelle", "seitenumbruch", "rechtsbehelf"];
  const PLATZ = /\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu;

  const anschrift = e => [e.anrede, e.name, e.zusatz, e.strasse, [e.plz, e.ort].filter(Boolean).join(" ")].map(t => (t ?? "").trim()).filter(Boolean);

  function kontext({ bescheid: b, art, kopf, person }) {
    const e = b.empfaenger ?? {}, w = {
      nummer: b.nummer || "", datum: datumDe(b.datum), frist: datumDe(b.frist), jahr: (b.datum ?? "").slice(0, 4),
      summe: euro(rechne(art, b).summe), aktenzeichen: b.aktenzeichen, kassenzeichen: b.kassenzeichen,
      briefanrede: e.briefanrede, empfaenger_name: e.name, empfaenger_anschrift: anschrift(e).join(", "), empfaenger_email: e.email,
      behoerde: kopf?.behoerde, ort: kopf?.ort, bescheidart: art.name,
      bearbeiter: person?.name, bearbeiter_zimmer: person?.zimmer, bearbeiter_durchwahl: person?.durchwahl, bearbeiter_email: person?.email,
    };
    for (const f of art.felder ?? []) {
      const v = b.felder?.[f.key];
      w[f.key] = f.typ === "datum" ? datumDe(v) : v;
    }
    return w;
  }
  // Setzt Werte ein und sammelt unbekannte und leere Platzhalter.
  function ersetze(text, werte, { roh = false, unbekannt, leer } = {}) {
    return String(text ?? "").replace(PLATZ, (ganz, k) => {
      if (STEUER.includes(k)) return ganz;
      if (!Object.hasOwn(werte, k)) { unbekannt?.add(k); return ganz; }
      const v = String(werte[k] ?? "").trim();
      if (!v) { leer?.add(k); return ""; }
      return roh ? v : maskiere(v);
    });
  }
  const volltext = art => String(art.text ?? "").replace(/\{\{\s*rechtsbehelf\s*\}\}/g, () => art.rechtsbehelf ?? "");

  // ---------- Prüfung vor dem Festsetzen ----------
  function pruefe(d) {
    const { bescheid: b, art, kopf, person } = d, fehler = [], hinweise = [];
    if (!kopf) fehler.push("Der Bescheidart ist kein vorhandener Briefkopf zugeordnet.");
    if (!person) fehler.push("Es ist keine bearbeitende Person ausgewählt.");
    const e = b.empfaenger ?? {};
    for (const [k, l] of [["name", "Name"], ["strasse", "Straße"], ["plz", "PLZ"], ["ort", "Ort"], ["briefanrede", "Briefanrede"]])
      if (!e[k]?.trim()) fehler.push(`Empfänger: ${l} fehlt.`);
    if (!datumDe(b.datum)) fehler.push("Bescheiddatum fehlt.");
    if (!datumDe(b.frist)) fehler.push("Zahlungsfrist fehlt.");
    else if (b.frist < b.datum) fehler.push("Die Zahlungsfrist liegt vor dem Bescheiddatum.");
    for (const f of art.felder ?? []) if (f.pflicht && !String(b.felder?.[f.key] ?? "").trim()) fehler.push(`${f.label} fehlt.`);
    const r = rechne(art, b);
    r.zeilen.filter(z => z.fehler).forEach(z => fehler.push(`${z.pos.bezeichnung}: Menge oder Satz ist keine gültige Zahl.`));
    if (!r.fehler && !r.summe) fehler.push("Die Gebühr beträgt 0,00 €.");
    const unbekannt = new Set(), leer = new Set(), text = ersetze(volltext(art), kontext(d), { unbekannt, leer });
    if (!/\{\{\s*gebuehrentabelle\s*\}\}/.test(text)) hinweise.push("Der Text enthält keine {{gebuehrentabelle}}.");
    if (!/\{\{\s*summe\s*\}\}/.test(volltext(art))) hinweise.push("Der Text nennt die {{summe}} nicht.");
    unbekannt.forEach(k => fehler.push(`Unbekannter Platzhalter im Text: {{${k}}}`));
    leer.delete("nummer");
    for (const f of art.felder ?? []) if (f.pflicht) leer.delete(f.key); // schon oben gemeldet
    leer.forEach(k => fehler.push(`Im Text wird {{${k}}} verwendet, ist aber leer.`));
    if (!art.rechtsbehelf?.trim()) fehler.push("Die Bescheidart hat keine Rechtsbehelfsbelehrung.");
    else if (!/\{\{\s*rechtsbehelf\s*\}\}/.test(art.text ?? "")) fehler.push("Der Text enthält den Platzhalter {{rechtsbehelf}} nicht.");
    else if (!art.rechtsbehelfGeprueft) hinweise.push("Die Rechtsbehelfsbelehrung ist noch nicht als rechtlich geprüft markiert.");
    const zeichen = new Set(BW.schrift?.(false).fehlende(demaskiere(text) + anschrift(e).join("")) ?? []);
    if (zeichen.size) fehler.push(`Zeichen fehlen in der Schrift: ${[...zeichen].join(" ")}`);
    return { fehler, hinweise };
  }

  // ---------- E-Mail (.eml) ----------
  const utf8 = t => new TextEncoder().encode(t);
  const b64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const umbruch = s => s.replace(/.{76}(?=.)/g, "$&\r\n");
  const einzeilig = t => String(t ?? "").replace(/[\r\n]+/g, " ").trim();
  function kopfText(t) {
    t = einzeilig(t);
    if (/^[\x20-\x7e]*$/.test(t)) return t;
    const teile = [""];
    for (const z of t) {
      if (utf8(teile.at(-1) + z).length > 42) teile.push("");
      teile[teile.length - 1] += z;
    }
    return teile.map(x => `=?UTF-8?B?${b64(utf8(x))}?=`).join("\r\n ");
  }
  function eml({ an, cc, betreff, text, datei, pdf }) {
    const g = "=_Bescheidwisser_" + Math.random().toString(36).slice(2);
    const ascii = datei.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss").replace(/[^\x20-\x7e]|["\\]/g, "_");
    const name = `filename="${ascii}"${ascii === datei ? "" : `;\r\n filename*=UTF-8''${encodeURIComponent(datei).replace(/['()*]/g, z => "%" + z.charCodeAt(0).toString(16).toUpperCase())}`}`;
    return [
      ...(einzeilig(an) ? [`To: ${einzeilig(an)}`] : []), ...(einzeilig(cc) ? [`Cc: ${einzeilig(cc)}`] : []),
      `Subject: ${kopfText(betreff)}`, "X-Unsent: 1", "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${g}"`, "",
      `--${g}`, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "",
      umbruch(b64(utf8(String(text ?? "").replace(/\r?\n/g, "\r\n")))),
      `--${g}`, `Content-Type: application/pdf; name="${ascii}"`, "Content-Transfer-Encoding: base64", `Content-Disposition: attachment; ${name}`, "",
      umbruch(b64(pdf)), `--${g}--`, "",
    ].join("\r\n");
  }

  // ---------- Verschiedenes ----------
  const neueId = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, "0")).join("");
  const dateiname = t => t.normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).replace(/[. ]+$/, "");
  const sha256 = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
  function neuerBescheid(art, heute = isoLokal()) {
    const felder = {};
    for (const f of art.felder ?? []) felder[f.key] = f.standard ?? "";
    const mengen = {};
    for (const p of art.positionen ?? []) mengen[p.key] = { menge: p.vorgabe ?? "" };
    return {
      schema: 1, id: neueId(), rev: 0, status: "entwurf", artId: art.id, artName: art.name, datum: heute, frist: plusTage(heute, art.fristTage || 30),
      aktenzeichen: art.aktenzeichen ?? "", kassenzeichen: art.kassenzeichen ?? "",
      empfaenger: { anrede: "", name: "", zusatz: "", strasse: "", plz: "", ort: "", email: "", briefanrede: "Sehr geehrte Damen und Herren," }, felder, mengen, verlauf: [],
    };
  }

  Object.assign(BW, { alsGanzzahl, zahl, euro, datumDe, isoLokal, plusTage, rechnePosition, rechne, satzText, kontext, ersetze, volltext, demaskiere, anschrift, pruefe, eml, neueId, dateiname, sha256, neuerBescheid });
})();
