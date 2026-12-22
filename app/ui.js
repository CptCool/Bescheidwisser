(() => {
  const BW = globalThis.BW, wurzel = document.getElementById("app");
  const merke = { lies: k => { try { return localStorage.getItem("bw-" + k); } catch { return null; } }, setze: (k, v) => { try { localStorage.setItem("bw-" + k, v); } catch { /* Speicher gesperrt */ } } };
  let sitzung = sessionStorage.getItem("bw-sitzung");
  if (!sitzung) sessionStorage.setItem("bw-sitzung", sitzung = BW.neueId());

  const Z = { ablage: null, arten: [], koepfe: [], personen: [], entwuerfe: [], bescheide: [], auffaellig: [], artId: merke.lies("art") ?? "", ich: merke.lies("ich") ?? "", suche: "", offen: null, ungespeichert: false };
  const person = () => Z.personen.find(p => p.id === Z.ich);

  // ---------- Bausteine ----------
  function h(tag, attr, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr ?? {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (["value", "checked", "disabled", "selected"].includes(k)) e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...kinder.flat(3).filter(x => x !== null && x !== undefined && x !== false));
    return e;
  }
  const knopf = (text, onclick, klasse, mehr) => h("button", { type: "button", class: klasse, onclick: e => tun(() => onclick(e)), ...mehr }, text);
  function meldung(text, fehler) {
    document.querySelectorAll(".meldung").forEach(m => m.remove());
    const m = h("div", { class: "meldung" + (fehler ? " fehler" : ""), role: fehler ? "alert" : "status" }, text);
    document.body.append(m);
    setTimeout(() => m.remove(), fehler ? 9000 : 3500);
  }
  async function tun(f) {
    try { return await f(); } catch (e) {
      if (e.name === "AbortError") return;
      console.error(e);
      meldung(e.name === "NotAllowedError" ? "Der Browser hat keinen Zugriff auf den Ordner. Bitte die Seite neu laden und den Zugriff erlauben." : e.message, true);
    }
  }
  function frage(titel, inhalt, ja, { gefahr, eingabe } = {}) {
    return new Promise(ok => {
      const feld = eingabe && h("input", { "aria-label": eingabe });
      const d = h("dialog", { onclose: () => { d.remove(); ok(d.returnValue === "ja" ? (feld ? feld.value.trim() || true : true) : false); } },
        h("h2", {}, titel), inhalt, feld && h("label", {}, h("span", {}, eingabe), feld),
        h("div", { class: "kopf" }, h("button", { type: "button", onclick: () => d.close("") }, "Abbrechen"), h("button", { type: "button", class: gefahr ? "gefahr" : "haupt", onclick: () => d.close("ja") }, ja)));
      document.body.append(d);
      d.showModal();
    });
  }
  // Eingabefeld, gebunden an objekt[schluessel]
  function feld(label, o, k, { typ = "text", klasse, optionen, hilfe, aus, danach, ...rest } = {}) {
    const setze = v => { o[k] = v; Z.ungespeichert = true; danach?.(v); };
    let e;
    if (typ === "haken") return h("label", { class: `haken ${klasse ?? ""}` }, h("input", { type: "checkbox", checked: !!o[k], disabled: aus, onchange: ev => setze(ev.target.checked) }), h("span", {}, label));
    if (optionen) {
      e = h("select", { disabled: aus, onchange: ev => setze(ev.target.value) }, optionen.map(([w, t]) => h("option", { value: w }, t)));
      if (!optionen.some(([w]) => w === (o[k] ?? ""))) e.prepend(h("option", { value: o[k] ?? "" }, o[k] ? `${o[k]} (fehlt)` : "Bitte wählen"));
      e.value = o[k] ?? "";
    } else if (typ === "lang" || typ === "text+") e = h("textarea", { class: typ === "text+" ? "text" : null, disabled: aus, oninput: ev => setze(ev.target.value), ...rest });
    else e = h("input", { type: { datum: "date", email: "email" }[typ] ?? "text", inputmode: typ === "zahl" ? "decimal" : null, disabled: aus, oninput: ev => setze(ev.target.value), ...rest });
    if (!optionen) e.value = o[k] ?? "";
    return h("label", { class: klasse }, h("span", {}, label), e, hilfe && h("small", {}, hilfe));
  }
  const blatt = (titel, ...k) => h("section", { class: "feld" }, titel && h("h2", {}, titel), ...k);
  const hinweis = (kopf, liste, fehler) => liste.length ? h("div", { class: "hinweis" + (fehler ? " fehler" : "") }, h("strong", {}, kopf), h("ul", {}, liste.map(t => h("li", {}, t)))) : null;

  // ---------- Rahmen und Wechsel ----------
  function zeige(bereich, inhalt, breit) {
    const nav = (id, t, f) => h("button", { type: "button", "aria-current": id === bereich ? "page" : null, onclick: () => tun(async () => { if (await verlassen()) await f(); }) }, t);
    wurzel.replaceChildren(
      h("header", { class: "oben" }, h("span", { class: "marke" }, "Bescheidwisser"),
        h("nav", { "aria-label": "Hauptmenü" }, nav("liste", "Bescheide", liste), nav("arten", "Bescheidarten", () => verwalte("bescheidarten")), nav("koepfe", "Briefköpfe", () => verwalte("briefkoepfe")), nav("personen", "Personen", () => verwalte("personen")), nav("hilfe", "Hilfe", hilfe)),
        h("div", { class: "rechts" }, Z.demo && h("strong", {}, "Demo"), h("label", { for: "ich" }, "Ich bin"), (() => {
          const s = h("select", { id: "ich", onchange: e => { Z.ich = e.target.value; merke.setze("ich", Z.ich); Z.neuPruefen?.(); } }, h("option", { value: "" }, "Bitte wählen"), Z.personen.map(p => h("option", { value: p.id }, p.name)));
          s.value = person() ? Z.ich : "";
          return s;
        })())),
      h("main", { class: breit ? "breit" : null }, inhalt));
    scrollTo(0, 0);
  }
  async function verlassen() {
    if (Z.ungespeichert && !await frage("Änderungen verwerfen?", h("p", {}, "Es gibt ungespeicherte Änderungen. Sie gehen verloren, wenn du weitergehst."), "Verwerfen", { gefahr: true })) return false;
    Z.ungespeichert = false;
    Z.neuPruefen = null;
    if (Z.offen) { await Z.ablage.entsperre(Z.offen).catch(() => {}); Z.offen = null; }
    return true;
  }
  addEventListener("beforeunload", e => { if (Z.ungespeichert) e.preventDefault(); });
  addEventListener("pagehide", () => { if (Z.offen) Z.ablage.entsperre(Z.offen).catch(() => {}); });

  async function lade() {
    const a = Z.ablage, [arten, koepfe, personen, entw, besch] = await Promise.all([a.liste("bescheidarten"), a.liste("briefkoepfe"), a.liste("personen"), a.liste("entwuerfe"), a.bescheide()]);
    const nachName = (x, y) => (x.name ?? "").localeCompare(y.name ?? "", "de"), fest = new Set(besch.gut.map(b => b.id));
    Object.assign(Z, { arten: arten.gut.sort(nachName), koepfe: koepfe.gut.sort(nachName), personen: personen.gut.sort(nachName), entwuerfe: entw.gut.filter(e => !fest.has(e.id)), bescheide: besch.gut, auffaellig: [arten, koepfe, personen, entw, besch].flatMap(x => x.auffaellig) });
    if (Z.artId && !Z.arten.some(x => x.id === Z.artId)) Z.artId = "";
  }

  // Sperrt einen Datensatz. Ist er belegt, wird nachgefragt; false heißt: nur lesen.
  async function belege(bereich, id) {
    const k = `${bereich}-${id}`;
    let s = await Z.ablage.sperre(k);
    if (!s.ok && await frage("Gerade in Bearbeitung", h("p", {}, `Der Datensatz ist seit ${new Date(s.seit).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr von ${s.wer} geöffnet. Du kannst ihn ansehen oder die Bearbeitung übernehmen. Übernimm nur, wenn dort niemand mehr daran arbeitet.`), "Bearbeitung übernehmen", { gefahr: true })) s = await Z.ablage.sperre(k, { erzwingen: true });
    if (s.ok) Z.offen = k;
    return s.ok;
  }

  // ---------- Logo in Bildpunkte wandeln ----------
  const logos = new Map();
  async function logoVon(kopf) {
    if (!kopf?.logo) return null;
    if (logos.has(kopf.logo)) return logos.get(kopf.logo);
    const bild = new Image();
    bild.src = kopf.logo;
    await bild.decode().catch(() => { throw new Error("Das Logo im Briefkopf lässt sich nicht lesen. Bitte ein PNG, JPG oder SVG verwenden."); });
    let b = bild.naturalWidth || 600, ho = bild.naturalHeight || 200;
    const f = Math.min(1400 / b, 1400 / ho, kopf.logo.startsWith("data:image/svg") ? 9 : 1);
    b = Math.round(b * f); ho = Math.round(ho * f);
    const c = h("canvas", { width: b, height: ho }), x = c.getContext("2d");
    x.drawImage(bild, 0, 0, b, ho);
    const p = x.getImageData(0, 0, b, ho).data, rgb = new Uint8Array(b * ho * 3), alpha = new Uint8Array(b * ho);
    for (let i = 0; i < alpha.length; i++) { rgb.set(p.subarray(i * 4, i * 4 + 3), i * 3); alpha[i] = p[i * 4 + 3]; }
    const erg = { b, h: ho, rgb, alpha: alpha.some(v => v < 255) ? alpha : null };
    logos.set(kopf.logo, erg);
    return erg;
  }
  const paket = async (bescheid, art) => { const kopf = Z.koepfe.find(k => k.id === art.briefkopfId); return { bescheid, art, kopf, person: person(), logo: await logoVon(kopf) }; };
  const pdfRahmen = titel => h("iframe", { title: titel, class: "pdf" });
  function setzePdf(rahmen, bytes) {
    if (rahmen.dataset.url) URL.revokeObjectURL(rahmen.dataset.url);
    rahmen.src = (rahmen.dataset.url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }))) + "#view=FitH&navpanes=0";
  }
  function herunterladen(name, typ, daten) {
    const url = URL.createObjectURL(new Blob([daten], { type: typ })), a = h("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60e3);
  }

  // ---------- Übersicht ----------
  async function liste() {
    await lade();
    const rumpf = h("tbody"), zaehler = h("p", { class: "leise" });
    const fuelle = () => {
      const s = Z.suche.toLowerCase();
      const alle = [...Z.entwuerfe, ...Z.bescheide].filter(b => (!Z.artId || b.artId === Z.artId) && (!s || [b.nummer, b.empfaenger?.name, b.empfaenger?.ort, b.kassenzeichen, b.aktenzeichen, ...Object.values(b.felder ?? {})].join(" ").toLowerCase().includes(s)))
        .sort((x, y) => (x.status === "entwurf") !== (y.status === "entwurf") ? (x.status === "entwurf" ? -1 : 1) : (y.datum + (y.nummer ?? "")).localeCompare(x.datum + (x.nummer ?? "")));
      rumpf.replaceChildren(...alle.map(b => {
        const art = Z.arten.find(a => a.id === b.artId), cent = b.summeCent ?? (art ? BW.rechne(art, b).summe : 0), auf = () => tun(() => b.status === "entwurf" ? bearbeite(b) : ansicht(b));
        return h("tr", { onclick: auf }, h("td", {}, h("button", { type: "button", class: "klein", onclick: e => { e.stopPropagation(); auf(); } }, b.nummer || "Entwurf")), h("td", {}, b.empfaenger?.name || "(noch ohne Namen)"), h("td", {}, b.artName), h("td", {}, BW.datumDe(b.datum)), h("td", {}, h("span", { class: "status " + b.status }, b.status === "festgesetzt" && b.versendetAm ? "versendet" : b.status)), h("td", { class: "zahl" }, BW.euro(cent)));
      }));
      if (!alle.length) rumpf.append(h("tr", {}, h("td", { colspan: 6 }, s ? "Nichts gefunden." : "Noch keine Bescheide. Das Amt schläft nie, es wartet nur.")));
      zaehler.textContent = `${alle.length} ${alle.length === 1 ? "Eintrag" : "Einträge"}`;
    };
    const arten = h("div", { class: "arten", role: "group", "aria-label": "Bescheidart" });
    const fuelleArten = () => arten.replaceChildren(...[["", "Alle"], ...Z.arten.map(a => [a.id, a.name])].map(([id, t]) => h("button", { type: "button", "aria-pressed": String(Z.artId === id), onclick: () => { Z.artId = id; merke.setze("art", id); fuelleArten(); fuelle(); } }, t)));
    fuelleArten(); fuelle();
    const doppelt = Z.bescheide.map(b => b.nummer).filter((n, i, a) => a.indexOf(n) !== i);
    zeige("liste", [
      h("div", { class: "kopf" }, h("h1", {}, "Bescheide"), h("div", { class: "rechts" }, knopf("Aktualisieren", liste), knopf("Neuer Bescheid", neu, "haupt"))),
      !person() && h("div", { class: "hinweis" }, "Bitte oben rechts auswählen, wer du bist. Der Name erscheint im Bescheid und in den Sperren."),
      hinweis("Unerwartete Dateien im Datenordner, vermutlich Konfliktkopien der Synchronisation:", Z.auffaellig, true),
      hinweis("Diese Nummern wurden doppelt vergeben, weil zwei Rechner noch nicht synchronisiert waren:", [...new Set(doppelt)], true),
      arten, h("p", {}, h("input", { type: "search", placeholder: "Suchen nach Name, Nummer, Kassenzeichen …", "aria-label": "Suchen", value: Z.suche, oninput: e => { Z.suche = e.target.value; fuelle(); } })),
      h("div", { class: "liste" }, h("table", {}, h("thead", {}, h("tr", {}, ["Nummer", "Empfänger", "Bescheidart", "Datum", "Status"].map(t => h("th", {}, t)), h("th", { class: "zahl" }, "Betrag"))), rumpf)), zaehler]);
  }
  async function neu() {
    let art = Z.arten.find(a => a.id === Z.artId);
    if (!Z.arten.length) throw new Error("Es gibt noch keine Bescheidart.");
    if (!art) {
      const o = { id: Z.arten[0].id };
      if (!await frage("Welche Bescheidart?", feld("Bescheidart", o, "id", { optionen: Z.arten.map(a => [a.id, a.name]) }), "Weiter")) { Z.ungespeichert = false; return; }
      art = Z.arten.find(a => a.id === o.id);
    }
    Z.ungespeichert = false;
    await bearbeite(BW.neuerBescheid(art));
  }

  // ---------- Entwurf bearbeiten ----------
  async function bearbeite(b) {
    const art = Z.arten.find(a => a.id === b.artId);
    if (!art) throw new Error(`Die Bescheidart „${b.artName}“ gibt es nicht mehr.`);
    const darf = await belege("entwuerfe", b.id), aus = !darf;
    if (b.rev) b = await Z.ablage.lies("entwuerfe", `${b.id}.json`) ?? b;
    const pruef = h("div"), pos = h("div"), rahmen = pdfRahmen("Vorschau"), summe = h("span");
    const pruefe = () => {
      const p = BW.pruefe({ bescheid: b, art, kopf: Z.koepfe.find(k => k.id === art.briefkopfId), person: person() });
      pruef.replaceChildren(...[hinweis("Das fehlt noch zum Festsetzen:", p.fehler), hinweis("Bitte beachten:", p.hinweise)].filter(Boolean));
      return p;
    };
    let lauf = 0;
    const vorschau = () => tun(async () => {
      const n = ++lauf, d = await paket(b, art);
      if (!d.kopf) return;
      const pdf = await BW.bescheidPdf(d, { entwurf: true });
      if (n === lauf) setzePdf(rahmen, pdf);
    });
    const betraege = [];
    const rechne = () => { const r = BW.rechne(art, b); r.zeilen.forEach((z, i) => { betraege[i].textContent = z.fehler ? "ungültig" : BW.euro(z.cent); }); summe.textContent = BW.euro(r.summe); };
    const danach = () => { rechne(); pruefe(); };
    (art.positionen ?? []).forEach((p, i) => {
      const m = (b.mengen[p.key] ??= { menge: "" }), w = { wahl: m.takt ?? "" };
      betraege[i] = h("div", { class: "zahl" });
      const takte = [...new Set(["0", p.satzMenge, p.takt, "15", "30", "60", m.takt].filter(t => t !== undefined && t !== "" && (["0", p.satzMenge, p.takt, m.takt].includes(t) || p.einheit === "Min.")))];
      const name = t => Number(BW.alsGanzzahl(t, 2)) ? `je angefangene ${t} ${p.einheit}` : "genau";
      pos.append(h("div", { class: "position" },
        h("div", {}, h("strong", {}, p.bezeichnung), h("br"), h("small", {}, BW.satzText(p, 0))),
        h("label", {}, h("span", {}, `Menge in ${p.einheit}`), feld("", m, "menge", { typ: "zahl", aus, danach, "aria-label": `${p.bezeichnung}, Menge in ${p.einheit}` }).querySelector("input")),
        feld("Abrechnung", w, "wahl", { aus, optionen: [["", `Standard (${name(p.takt || "0")})`], ...takte.map(t => [t, name(t)])], danach: v => { if (v === "") delete m.takt; else m.takt = v; danach(); } }),
        betraege[i]));
    });
    const speichere = async () => { b = Object.assign(b, await Z.ablage.speichere("entwuerfe", b)); Z.ungespeichert = false; };
    const e = b.empfaenger, f = (l, o, k, x) => feld(l, o, k, { aus, danach: pruefe, ...x });
    const formular = h("div", { onchange: vorschau },
      blatt("Empfänger", h("div", { class: "raster" }, f("Anrede", e, "anrede", { klasse: "s3", placeholder: "Herrn, Frau, Firma" }), f("Name", e, "name", { klasse: "s8" }), f("Zusatz", e, "zusatz", { klasse: "s12" }), f("Straße und Hausnummer", e, "strasse", { klasse: "s12" }), f("PLZ", e, "plz", { klasse: "s3" }), f("Ort", e, "ort", { klasse: "s8" }), f("E-Mail", e, "email", { typ: "email" }), f("Briefanrede", e, "briefanrede"))),
      blatt("Angaben zum Bescheid", h("div", { class: "raster" },
        f("Bescheiddatum", b, "datum", { typ: "datum", danach: v => { if (v) { b.frist = BW.plusTage(v, art.fristTage || 30); frist.querySelector("input").value = b.frist; } pruefe(); } }),
        ...(() => { frist = f("Zahlbar bis", b, "frist", { typ: "datum" }); return [frist]; })(),
        f("Aktenzeichen", b, "aktenzeichen"), f("Kassenzeichen", b, "kassenzeichen"),
        (art.felder ?? []).map(x => f(x.label + (x.pflicht ? "" : " (optional)"), b.felder, x.key, { typ: x.typ === "mehrzeilig" ? "lang" : x.typ, optionen: x.typ === "auswahl" ? (x.optionen ?? "").split(",").map(t => [t.trim(), t.trim()]) : undefined })))),
      blatt("Gebühren", pos, h("div", { class: "summe" }, h("span", {}, "Gesamt"), summe)));
    Z.neuPruefen = () => { pruefe(); vorschau(); };
    zeige("liste", [
      h("div", { class: "kopf" }, h("h1", {}, b.rev ? "Entwurf" : "Neuer Bescheid"), h("span", { class: "leise" }, art.name),
        h("div", { class: "rechts" }, b.rev && darf ? knopf("Löschen", async () => {
          if (!await frage("Entwurf löschen?", h("p", {}, "Der Entwurf wird endgültig gelöscht."), "Löschen", { gefahr: true })) return;
          await Z.ablage.loesche("entwuerfe", `${b.id}.json`); Z.ungespeichert = false; await verlassen(); await liste();
        }, "gefahr") : null,
        knopf("Speichern", async () => { await speichere(); meldung("Entwurf gespeichert."); }, "", { disabled: aus }),
        knopf("Festsetzen …", async () => {
          const p = pruefe();
          if (p.fehler.length) { pruef.scrollIntoView({ block: "center" }); throw new Error("Der Bescheid ist noch nicht vollständig."); }
          if (!await frage("Bescheid festsetzen?", h("div", {}, h("p", {}, `${art.name} an ${e.name} über ${BW.euro(BW.rechne(art, b).summe)}, zahlbar bis ${BW.datumDe(b.frist)}.`), hinweis("Bitte beachten:", p.hinweise), h("p", {}, "Der Bescheid bekommt eine Nummer und das PDF wird gespeichert. Danach lässt er sich nicht mehr ändern, nur noch aufheben.")), "Festsetzen")) return;
          await speichere();
          const fertig = await Z.ablage.festsetzen(await paket(b, art), d => BW.bescheidPdf(d));
          await verlassen(); await ansicht(fertig); meldung(`Bescheid ${fertig.nummer} festgesetzt.`);
        }, "haupt", { disabled: aus }))),
      aus && h("div", { class: "hinweis" }, "Nur Ansicht: Der Entwurf wird gerade an anderer Stelle bearbeitet."),
      h("div", { class: "zwei" }, h("div", {}, pruef, formular), h("div", { class: "vorschau" }, rahmen))], true);
    rechne(); pruefe(); vorschau();
  }
  let frist;

  // ---------- Festgesetzter Bescheid ----------
  async function ansicht(b) {
    const datei = await Z.ablage.liesDatei(b.pfad, b.pdf);
    if (!datei) throw new Error("Das PDF fehlt im Datenordner. Vielleicht ist die Synchronisation noch nicht fertig.");
    const bytes = new Uint8Array(await datei.arrayBuffer()), heil = await BW.sha256(bytes) === b.sha256, rahmen = pdfRahmen("Bescheid");
    const vermerk = async (was, x) => ansicht(await Z.ablage.vermerke(b, was, x));
    const art = b.stand.art, werte = BW.kontext({ bescheid: b, ...b.stand });
    zeige("liste", [
      h("div", { class: "kopf" }, h("h1", {}, `Bescheid ${b.nummer}`), h("span", { class: "status " + b.status }, b.status), h("div", { class: "rechts" },
        knopf("Als neuen Entwurf kopieren", async () => {
          const a = Z.arten.find(x => x.id === b.artId);
          if (!a) throw new Error("Die Bescheidart gibt es nicht mehr.");
          const n = BW.neuerBescheid(a);
          Object.assign(n, { empfaenger: structuredClone(b.empfaenger), aktenzeichen: b.aktenzeichen, kassenzeichen: b.kassenzeichen });
          for (const k of Object.keys(n.felder)) n.felder[k] = b.felder[k] ?? n.felder[k];
          for (const k of Object.keys(n.mengen)) n.mengen[k] = structuredClone(b.mengen[k] ?? n.mengen[k]);
          await bearbeite(n); Z.ungespeichert = true;
        }),
        knopf("PDF speichern unter", () => herunterladen(b.pdf, "application/pdf", bytes)))),
      !heil && h("div", { class: "hinweis fehler" }, h("strong", {}, "Achtung: "), "Das PDF wurde seit dem Festsetzen verändert. Bitte eine Sicherung prüfen."),
      h("div", { class: "zwei" }, h("div", {},
        blatt("Übersicht", h("p", {}, b.empfaenger.name, h("br"), `${b.artName}, ${BW.euro(b.summeCent)}`, h("br"), `Zahlbar bis ${BW.datumDe(b.frist)}, Kassenzeichen ${b.kassenzeichen || "keines"}`), h("small", {}, `Ablage: daten/${b.pfad}`), heil && h("p", {}, h("small", {}, "PDF unverändert seit der Festsetzung."))),
        b.status !== "aufgehoben" && blatt("Versand", h("p", {}, "Die Mail wird als Datei erzeugt. Beim Öffnen erscheint sie im Mailprogramm als fertiger Entwurf mit PDF im Anhang. Gesendet wird sie erst dort."),
          h("div", { class: "arten" }, (art.mails ?? []).map(m => knopf(`E-Mail: ${m.name}`, async () => {
            const s = t => BW.ersetze(t, werte, { roh: true });
            if (!heil) throw new Error("Das PDF wurde verändert und wird deshalb nicht verschickt.");
            herunterladen(BW.dateiname(`Mail ${b.nummer} ${m.name}`) + ".eml", "message/rfc822", BW.eml({ an: s(m.an), cc: s(m.cc), betreff: s(m.betreff), text: s(m.text), datei: b.pdf, pdf: bytes }));
            await vermerk(`E-Mail erzeugt: ${m.name}`);
            meldung(s(m.an) ? "Mail-Datei liegt in den Downloads. Zum Öffnen anklicken." : "Mail-Datei liegt in den Downloads. Der Empfänger ist leer, bitte im Mailprogramm eintragen.");
          }, "haupt"))),
          b.versendetAm ? h("p", {}, `Als versendet markiert am ${BW.datumDe(b.versendetAm)}.`) : knopf("Als versendet markieren", () => vermerk("Als versendet markiert", { versendetAm: BW.isoLokal() }))),
        blatt("Verlauf", h("ul", {}, (b.verlauf ?? []).map(v => h("li", {}, `${new Date(v.zeit).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}: ${v.was} (${v.wer || "unbekannt"})`))),
          b.status !== "aufgehoben" && knopf("Als aufgehoben markieren …", async () => {
            const g = await frage("Bescheid als aufgehoben markieren?", h("p", {}, "Das ist nur ein Vermerk in der Übersicht. Ein Aufhebungsbescheid an den Empfänger wird nicht erzeugt."), "Markieren", { gefahr: true, eingabe: "Grund" });
            if (g) await vermerk(`Aufgehoben${typeof g === "string" ? ": " + g : ""}`, { status: "aufgehoben" });
          }, "gefahr"))),
      h("div", { class: "vorschau" }, rahmen))], true);
    setzePdf(rahmen, bytes);
  }

  // ---------- Einstellungen ----------
  const BEREICHE = {
    bescheidarten: { nav: "arten", titel: "Bescheidarten", eins: "Bescheidart", maske: artMaske, neu: () => ({ name: "Neue Bescheidart", briefkopfId: Z.koepfe[0]?.id ?? "", nummernformat: "{{jahr}}-{{lfd}}", fristTage: "28", schriftgrad: "10.5", aktenzeichen: "", kassenzeichen: "", felder: [], positionen: [], mails: [], rechtsbehelf: "", rechtsbehelfGeprueft: "", text: "# Gebührenbescheid\n\n{{briefanrede}}\n\n{{gebuehrentabelle}}\n\nDie Gebühr beträgt **{{summe}}** und ist bis zum **{{frist}}** zu zahlen.\n\n## Rechtsbehelfsbelehrung\n\n{{rechtsbehelf}}\n\nMit freundlichen Grüßen\nIm Auftrag\n\n\n\n{{bearbeiter}}" }) },
    briefkoepfe: { nav: "koepfe", titel: "Briefköpfe", eins: "Briefkopf", maske: kopfMaske, neu: () => ({ name: "Neuer Briefkopf", behoerde: "", ort: "", absenderzeile: "", kopftext: "", logo: "", logoHoehe: "24", logoPosition: "rechts", infoblock: "Aktenzeichen: {{aktenzeichen}}\nAuskunft erteilt: {{bearbeiter}}\nTelefon: {{bearbeiter_durchwahl}}\nE-Mail: {{bearbeiter_email}}", fusszeile: "" }) },
    personen: { nav: "personen", titel: "Personen", eins: "Person", maske: personMaske, neu: () => ({ name: "", zimmer: "", durchwahl: "", email: "" }) },
  };
  const LISTE = { bescheidarten: "arten", briefkoepfe: "koepfe", personen: "personen" };

  async function verwalte(bereich) {
    await lade();
    const B = BEREICHE[bereich], alle = Z[LISTE[bereich]];
    zeige(B.nav, [
      h("div", { class: "kopf" }, h("h1", {}, B.titel), h("div", { class: "rechts" }, knopf(`${B.eins} anlegen`, () => einstellen(bereich, { schema: 1, rev: 0, id: BW.neueId(), ...B.neu() }), "haupt"))),
      h("div", { class: "liste" }, h("table", {}, h("tbody", {}, alle.map(o => h("tr", { onclick: () => tun(() => einstellen(bereich, o)) }, h("td", {}, h("strong", {}, o.name)), h("td", { class: "zahl" }, h("button", { type: "button", class: "klein", onclick: e => { e.stopPropagation(); tun(() => einstellen(bereich, o)); } }, "Bearbeiten"), " ", h("button", { type: "button", class: "klein", onclick: e => { e.stopPropagation(); tun(() => { const k = structuredClone(o); Object.assign(k, { id: BW.neueId(), rev: 0, name: o.name + " (Kopie)" }); if ("rechtsbehelfGeprueft" in k) k.rechtsbehelfGeprueft = ""; return einstellen(bereich, k); }); } }, "Kopieren")))), !alle.length && h("tr", {}, h("td", {}, "Noch nichts angelegt.")))))]);
  }
  async function einstellen(bereich, o) {
    const B = BEREICHE[bereich], darf = await belege(bereich, o.id);
    if (o.rev) o = await Z.ablage.lies(bereich, `${o.id}.json`) ?? o; else o = structuredClone(o);
    const inhalt = h("div");
    const male = () => inhalt.replaceChildren(...[B.maske(o, male, !darf)].flat().filter(Boolean));
    male();
    if (!darf) inhalt.inert = true;
    zeige(B.nav, [
      h("div", { class: "kopf" }, h("h1", {}, o.name || B.eins), h("div", { class: "rechts" },
        o.rev && darf ? knopf("Löschen", async () => {
          const genutzt = bereich === "briefkoepfe" ? Z.arten.filter(a => a.briefkopfId === o.id).map(a => a.name) : bereich === "bescheidarten" ? Z.entwuerfe.filter(x => x.artId === o.id).map(x => `Entwurf ${x.empfaenger.name || x.id}`) : [];
          if (genutzt.length) throw new Error(`Wird noch verwendet von: ${genutzt.join(", ")}`);
          if (!await frage(`${B.eins} löschen?`, h("p", {}, "Festgesetzte Bescheide bleiben unverändert erhalten."), "Löschen", { gefahr: true })) return;
          await Z.ablage.loesche(bereich, `${o.id}.json`); Z.ungespeichert = false; await verlassen(); await verwalte(bereich);
        }, "gefahr") : null,
        bereich !== "personen" && knopf("Vorschau", async () => {
          const art = bereich === "bescheidarten" ? o : Z.arten.find(a => a.briefkopfId === o.id) ?? Z.arten[0], kopf = bereich === "briefkoepfe" ? o : Z.koepfe.find(k => k.id === o.briefkopfId);
          if (!art || !kopf) throw new Error("Für die Vorschau werden eine Bescheidart und ein Briefkopf gebraucht.");
          const b = BW.neuerBescheid(art), heute = BW.isoLokal();
          Object.assign(b.empfaenger, { anrede: "Herrn", name: "Max Mustermann", strasse: "Musterstraße 1", plz: "00000", ort: "Musterhausen" });
          b.aktenzeichen ||= "Az. 1"; b.kassenzeichen ||= "0000/0000";
          for (const f of art.felder) b.felder[f.key] ||= f.typ === "datum" ? heute : f.label;
          for (const p of art.positionen) b.mengen[p.key].menge ||= p.satzMenge;
          const r = pdfRahmen("Vorschau"), d = h("dialog", { style: "width:min(900px,92vw);max-width:none", onclose: () => d.remove() }, r, h("div", { class: "kopf" }, h("button", { type: "button", onclick: () => d.close() }, "Schließen")));
          const pdf = await BW.bescheidPdf({ bescheid: b, art, kopf, person: person(), logo: await logoVon(kopf) }, { entwurf: true });
          r.style.height = "75vh"; document.body.append(d); d.showModal(); setzePdf(r, pdf);
        }),
        knopf("Speichern", async () => {
          if (!o.name?.trim()) throw new Error("Bitte einen Namen eintragen.");
          const doppelt = (o.felder ?? []).map(f => f.key).filter((k, i, a) => !/^[\p{L}\p{N}_]+$/u.test(k) || a.indexOf(k) !== i);
          if (doppelt.length) throw new Error(`Platzhalternamen müssen eindeutig sein und dürfen nur Buchstaben, Ziffern und _ enthalten: ${doppelt.join(", ") || "(leer)"}`);
          const reserviert = (o.felder ?? []).map(f => f.key).filter(k => STANDARD.includes(k));
          if (reserviert.length) throw new Error(`Diese Platzhalternamen sind schon vergeben: ${reserviert.join(", ")}`);
          for (const p of o.positionen ?? []) if (BW.rechnePosition(p, { menge: "1" }).fehler) throw new Error(`Position „${p.bezeichnung}“: Satz, Menge oder Takt ist keine gültige Zahl.`);
          o = Object.assign(o, await Z.ablage.speichere(bereich, o)); Z.ungespeichert = false;
          if (bereich === "personen" && !person()) { Z.ich = o.id; merke.setze("ich", o.id); }
          await verlassen(); await verwalte(bereich); meldung("Gespeichert.");
        }, "haupt", { disabled: !darf }))),
      !darf && h("div", { class: "hinweis" }, "Nur Ansicht: Wird gerade an anderer Stelle bearbeitet."), inhalt]);
  }
  const STANDARD = ["nummer", "datum", "frist", "jahr", "summe", "aktenzeichen", "kassenzeichen", "briefanrede", "empfaenger_name", "empfaenger_anschrift", "empfaenger_email", "behoerde", "ort", "bescheidart", "bearbeiter", "bearbeiter_zimmer", "bearbeiter_durchwahl", "bearbeiter_email", "gebuehrentabelle", "rechtsbehelf", "seitenumbruch"];
  const platzhalterHilfe = o => h("details", {}, h("summary", {}, "Platzhalter und Formatierung"),
    h("p", {}, [...STANDARD, ...(o.felder ?? []).map(f => f.key)].map(k => [h("code", {}, `{{${k}}}`), " "])),
    h("p", {}, h("code", {}, "# Überschrift"), " ", h("code", {}, "## Zwischenüberschrift"), " ", h("code", {}, "> zentriert"), " ", h("code", {}, "**fett**"), " Eine Leerzeile trennt Absätze, weitere Leerzeilen schaffen Abstand."));

  // Liste mit Hinzufügen, Verschieben und Löschen
  function reihe(titel, liste, neu, name, zeile, male) {
    const aendere = f => () => { f(); Z.ungespeichert = true; male(); };
    return blatt(titel, liste.map((x, i) => h("div", { class: "eintrag" }, h("header", {}, h("h3", {}, name(x) || "(ohne Namen)"),
      i > 0 && knopf("Nach oben", aendere(() => liste.splice(i - 1, 0, liste.splice(i, 1)[0])), "klein"), knopf("Entfernen", aendere(() => liste.splice(i, 1)), "klein gefahr")), h("div", { class: "raster" }, zeile(x)))),
      knopf("Hinzufügen", aendere(() => liste.push(neu()))));
  }
  function artMaske(o, male) {
    const geprueft = { ja: !!o.rechtsbehelfGeprueft };
    return [
      blatt("Allgemein", h("div", { class: "raster" }, feld("Name", o, "name"), feld("Briefkopf", o, "briefkopfId", { optionen: Z.koepfe.map(k => [k.id, k.name]) }),
        feld("Zahlungsfrist in Tagen", o, "fristTage", { typ: "zahl", klasse: "s3" }), feld("Schriftgröße", o, "schriftgrad", { klasse: "s3", optionen: ["9", "9.5", "10", "10.5", "11", "12"].map(x => [x, x.replace(".", ",") + " pt"]) }), feld("Nummernformat", o, "nummernformat", { hilfe: "{{jahr}} und {{lfd}}, zum Beispiel BVS-{{jahr}}-{{lfd}}" }),
        feld("Aktenzeichen, Vorgabe", o, "aktenzeichen"), feld("Kassenzeichen, Vorgabe", o, "kassenzeichen"), feld("Auch Positionen mit 0 € im Bescheid zeigen", o, "nullzeilen", { typ: "haken", klasse: "s12" }))),
      reihe("Gebühren", o.positionen, () => ({ key: BW.neueId(), gruppe: "", rechtsgrundlage: "", bezeichnung: "", satz: "", satzMenge: "1", einheit: "Stück", takt: "0", vorgabe: "" }), p => p.bezeichnung, p => [
        feld("Bezeichnung", p, "bezeichnung", { klasse: "s12" }), feld("Gruppe (Zwischenüberschrift)", p, "gruppe"), feld("Rechtsgrundlage", p, "rechtsgrundlage"),
        feld("Satz in €", p, "satz", { typ: "zahl", klasse: "s2" }), feld("je Menge", p, "satzMenge", { typ: "zahl", klasse: "s2" }), feld("Einheit", p, "einheit", { klasse: "s2" }), feld("Vorgabe Menge", p, "vorgabe", { typ: "zahl", klasse: "s2" }),
        feld("Aufrunden je angefangene", p, "takt", { typ: "zahl", klasse: "s4", hilfe: "0 rechnet genau. 30 rundet auf volle 30 Einheiten auf." })], male),
      reihe("Eigene Felder", o.felder, () => ({ key: "", label: "", typ: "text", pflicht: true, standard: "" }), f => f.label, f => [
        feld("Beschriftung", f, "label", { klasse: "s4" }), feld("Platzhaltername", f, "key", { klasse: "s4", hilfe: "im Text als {{name}}" }), feld("Art", f, "typ", { klasse: "s4", optionen: [["text", "Text"], ["mehrzeilig", "Mehrzeilig"], ["datum", "Datum"], ["zahl", "Zahl"], ["auswahl", "Auswahl"]], danach: male }),
        f.typ === "auswahl" && feld("Auswahl, mit Komma getrennt", f, "optionen", { klasse: "s8" }), feld("Vorgabe", f, "standard", { klasse: "s4", typ: f.typ === "datum" ? "datum" : "text" }), feld("Pflichtfeld", f, "pflicht", { typ: "haken", klasse: "s4" })], male),
      blatt("Bescheidtext", platzhalterHilfe(o), feld("Text", o, "text", { typ: "text+" })),
      blatt("Rechtsbehelfsbelehrung", feld("Text, wird bei {{rechtsbehelf}} eingesetzt", o, "rechtsbehelf", { typ: "lang", rows: 10, danach: () => { if (o.rechtsbehelfGeprueft) { o.rechtsbehelfGeprueft = ""; haken.querySelector("input").checked = false; } } }),
        (haken = feld("Rechtlich geprüft. Eine Änderung am Text setzt das Häkchen zurück.", geprueft, "ja", { typ: "haken", danach: v => { o.rechtsbehelfGeprueft = v ? `${BW.isoLokal()} ${person()?.name ?? ""}`.trim() : ""; } }))),
      reihe("E-Mail-Vorlagen", o.mails, () => ({ name: "", an: "", cc: "", betreff: "", text: "" }), m => m.name, m => [feld("Name der Vorlage", m, "name", { klasse: "s4" }), feld("An", m, "an", { klasse: "s4" }), feld("Kopie", m, "cc", { klasse: "s4" }), feld("Betreff", m, "betreff", { klasse: "s12" }), feld("Text", m, "text", { typ: "lang", klasse: "s12", rows: 7 })], male),
    ];
  }
  let haken;
  function kopfMaske(o, male) {
    return [
      blatt("Behörde", h("div", { class: "raster" }, feld("Name des Briefkopfs", o, "name"), feld("Behörde", o, "behoerde"), feld("Ort (vor dem Datum)", o, "ort"), feld("Absenderzeile über der Anschrift", o, "absenderzeile"))),
      blatt("Logo", o.logo && h("img", { class: "logo", src: o.logo, alt: "Logo" }), h("div", { class: "raster" },
        h("label", {}, h("span", {}, "Datei (PNG, JPG oder SVG)"), h("input", { type: "file", accept: "image/png,image/jpeg,image/svg+xml", onchange: e => tun(async () => {
          const f = e.target.files[0];
          if (!f) return;
          if (f.size > 2e6) throw new Error("Das Logo ist größer als 2 MB. Bitte verkleinern.");
          const url = await new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => nein(r.error); r.readAsDataURL(f); });
          await logoVon({ logo: url });
          o.logo = url; Z.ungespeichert = true; male();
        }) })), feld("Höhe in mm", o, "logoHoehe", { typ: "zahl", klasse: "s3" }), feld("Position", o, "logoPosition", { klasse: "s3", optionen: [["links", "links"], ["mitte", "mitte"], ["rechts", "rechts"]] }), feld("Text im Kopf (erste Zeile groß)", o, "kopftext", { typ: "lang", klasse: "s12" })),
        o.logo && knopf("Logo entfernen", () => { o.logo = ""; Z.ungespeichert = true; male(); }, "klein gefahr")),
      blatt("Infoblock und Fußzeile", platzhalterHilfe({}), h("div", { class: "raster" }, feld("Infoblock, je Zeile „Beschriftung: Wert“", o, "infoblock", { typ: "lang", klasse: "s12", rows: 9, hilfe: "Zeilen ohne Wert werden weggelassen." }), feld("Fußzeile, Spalten mit | trennen", o, "fusszeile", { typ: "lang", klasse: "s12", rows: 4 }))),
    ];
  }
  function personMaske(o) { return blatt("", h("div", { class: "raster" }, feld("Name, wie er im Bescheid steht", o, "name"), feld("E-Mail", o, "email", { typ: "email" }), feld("Zimmer", o, "zimmer"), feld("Durchwahl", o, "durchwahl"))); }

  function hilfe() {
    zeige("hilfe", [h("div", { class: "kopf" }, h("h1", {}, "Hilfe")),
      blatt("So entsteht ein Bescheid", h("ol", {}, ["Bescheidart wählen und „Neuer Bescheid“ klicken.", "Empfänger, Angaben und Mengen eintragen. Die Vorschau zeigt das fertige PDF.", "„Festsetzen“ vergibt die Nummer und speichert das PDF unveränderlich.", "Mail-Datei erzeugen, öffnen, prüfen und senden."].map(t => h("li", {}, t)))),
      blatt("Mehrere Personen", h("p", {}, "Ein geöffneter Datensatz ist für andere gesperrt. Bei Synchronisation über WebDAV kommt die Sperre verspätet an. Deshalb wird vor jedem Speichern geprüft, ob jemand anderes schneller war. Bitte vor dem Arbeiten die Synchronisation abwarten.")),
      blatt("Datenschutz", h("p", {}, "Alles bleibt im gewählten Ordner. Das Tool kann technisch keine Verbindung ins Internet aufbauen. Erzeugte Mail-Dateien liegen im Download-Ordner und sollten nach dem Versand gelöscht werden.")),
      blatt("Einrichtung und Unterstützung", h("p", {}, "Bescheidwisser ist kostenlos und quelloffen (MIT-Lizenz). Florian hilft Verwaltungen gern bei Einrichtung, Briefköpfen und Vorlagen. Kontakt: github.com/CptCool/Bescheidwisser")),
      !Z.demo && blatt("Datenordner", h("p", {}, `Geöffnet: ${Z.ablage.wurzel.name}`), knopf("Anderen Ordner wählen", async () => { await merkeOrdner(null); location.reload(); }))]);
  }

  // ---------- Start ----------
  function db(modus, f) {
    return new Promise((ok, nein) => {
      const r = indexedDB.open("bescheidwisser", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("o");
      r.onerror = () => nein(r.error);
      r.onsuccess = () => { const t = r.result.transaction("o", modus), q = f(t.objectStore("o")); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = () => nein(t.error); };
    });
  }
  const merkeOrdner = x => db("readwrite", s => x ? s.put(x, "ordner") : s.delete("ordner")).catch(() => {});

  async function oeffne(ordner, demo) {
    Z.demo = demo;
    Z.ablage = new BW.Ablage(ordner, { sitzung, wer: () => person()?.name ?? "" });
    Z.ablage.verloren = (_, wer) => meldung(`${wer || "Jemand"} hat die Bearbeitung übernommen. Deine Änderungen lassen sich eventuell nicht mehr speichern.`, true);
    if (await Z.ablage.leer()) {
      if (!demo && !await frage("Neuen Datenordner anlegen?", h("p", {}, `Im Ordner „${ordner.name}“ gibt es noch keine Daten. Soll ich dort den Unterordner „daten“ mit fiktiven Musterdaten anlegen? Du kannst sie danach anpassen oder löschen. Falls hier schon Daten sein sollten, brich ab und warte auf die Synchronisation.`), "Anlegen")) return start();
      const m = BW.muster();
      for (const b of ["briefkoepfe", "personen", "bescheidarten"]) for (const o of m[b]) await Z.ablage.speichere(b, o);
      if (demo) Z.ich = m.personen[0].id;
    }
    await liste();
  }
  async function start() {
    const kann = "showDirectoryPicker" in window, alt = kann ? await db("readonly", s => s.get("ordner")).catch(() => null) : null;
    if (alt && await alt.queryPermission({ mode: "readwrite" }) === "granted") {
      try { await alt.entries().next(); return await oeffne(alt); } catch { /* Ordner nicht erreichbar, unten neu wählen */ }
    }
    const waehle = async () => { const o = await showDirectoryPicker({ id: "bescheidwisser", mode: "readwrite" }); await merkeOrdner(o); await oeffne(o); };
    wurzel.replaceChildren(h("div", { class: "start" }, h("h1", {}, "Bescheidwisser"), h("p", { class: "gross" }, "Gebührenbescheide, die wissen, was sie kosten."),
      !kann ? h("div", { class: "hinweis fehler" }, "Dieser Browser kann nicht in Ordner speichern. Bitte die Datei Bescheidwisser.html mit Microsoft Edge oder Google Chrome öffnen.") : [
        alt && knopf(`Ordner „${alt.name}“ öffnen`, async () => { if (await alt.requestPermission({ mode: "readwrite" }) !== "granted") throw new Error("Ohne Zugriff auf den Ordner geht es leider nicht."); await oeffne(alt); }, "haupt"),
        knopf(alt ? "Anderen Ordner wählen" : "Ordner wählen", waehle, alt ? "" : "haupt")],
      knopf("Demo ansehen", () => oeffne(BW.speicherOrdner(), true)),
      h("p", { class: "leise" }, "Wähle den Ordner, in dem Bescheidwisser.html liegt. Alle Daten landen dort im Unterordner „daten“. Die Demo speichert nichts, beim Schließen ist alles weg.")));
  }
  BW.Z = Z;
  tun(start);
})();
