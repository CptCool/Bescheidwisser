// Setzt einen Bescheid als PDF, angelehnt an DIN 5008 Form B (Fensterumschlag).
(() => {
  const BW = (globalThis.BW ??= {});
  const L = 25, R = 190, B = R - L, PTMM = 25.4 / 72;

  // "Text mit **fett**" in Wörter aus Fragmenten zerlegen
  function woerter(text, immerFett) {
    const liste = [[]];
    text.split("**").forEach((teil, i) => {
      const fett = immerFett || i % 2 === 1;
      BW.demaskiere(teil).split(/([ \t]+)/).forEach(s => {
        if (!s) return;
        if (/^[ \t]+$/.test(s)) liste.push([]);
        else liste.at(-1).push({ t: s, fett });
      });
    });
    return liste.filter(w => w.length);
  }
  function umbrechen(pdf, text, breite, pt, immerFett) {
    const mass = w => w.reduce((s, f) => s + pdf.breite(f.t, pt, f.fett), 0), leer = pdf.breite(" ", pt);
    const zeilen = [];
    let z = [], w = 0;
    const fertig = ende => { zeilen.push({ w: z, breite: w, ende }); z = []; w = 0; };
    for (let wort of woerter(text, immerFett)) {
      let m = mass(wort);
      if (z.length && w + leer + m > breite) fertig(false);
      while (m > breite) { // überlanges Wort hart trennen
        const alle = wort.flatMap(f => [...f.t].map(t => ({ t, fett: f.fett })));
        let k = 1;
        while (k < alle.length && mass(alle.slice(0, k + 1)) <= breite) k++;
        z = [alle.slice(0, k)]; w = mass(z[0]); fertig(false);
        wort = alle.slice(k); m = mass(wort);
      }
      if (!wort.length) continue;
      w += (z.length ? leer : 0) + m;
      z.push(wort);
    }
    fertig(true);
    return zeilen;
  }
  function zeichneZeile(pdf, z, x, y, breite, pt, art) {
    const extra = art === "block" && !z.ende && z.w.length > 1 ? (breite - z.breite) / (z.w.length - 1) : 0;
    let cx = art === "mitte" ? x + (breite - z.breite) / 2 : art === "rechts" ? x + breite - z.breite : x;
    // zusammenhängende Läufe gleicher Stärke gemeinsam setzen, damit Kopieren aus dem PDF sauber bleibt
    let lauf = "", fett = false, start = cx;
    const weg = () => { pdf.text(lauf, start, y, { pt, fett, dehnung: extra }); lauf = ""; };
    z.w.forEach((wort, i) => {
      if (i) { lauf += " "; cx += pdf.breite(" ", pt, fett) + extra; }
      for (const f of wort) {
        if (f.fett !== fett) { if (lauf) weg(); fett = f.fett; }
        if (!lauf) start = cx;
        lauf += f.t;
        cx += pdf.breite(f.t, pt, f.fett);
      }
    });
    if (lauf) weg();
  }

  async function bescheidPdf(d, { entwurf = false } = {}) {
    const { bescheid: b, art, kopf, person, logo } = d, werte = BW.kontext(d), pt = Number(art.schriftgrad) || 10.5, zh = pt * PTMM * 1.22;
    const setze = t => BW.ersetze(t, werte);
    const klar = t => BW.demaskiere(setze(t));
    const pdf = new BW.Pdf({ titel: `${art.name}${b.nummer ? " " + b.nummer : ""}`, autor: kopf.behoerde });
    const fuss = (kopf.fusszeile ?? "").split("\n").map(klar), fussH = fuss.length * 3.4, unten = 297 - 21 - fussH;
    let y;

    const rahmen = () => {
      if (entwurf) pdf.wasserzeichen("ENTWURF");
      const fy = 297 - 10 - fussH;
      if (fuss.some(Boolean)) {
        pdf.linie(L, fy - 3, R, fy - 3, 0.15, 0.5);
        const spalten = Math.max(...fuss.map(z => z.split("|").length));
        fuss.forEach((z, i) => z.split("|").forEach((s, k) => pdf.text(s.trim(), L + k * B / spalten, fy + 1 + i * 3.4, { pt: 7.5 })));
      }
    };
    const neueSeite = () => { pdf.neueSeite(); rahmen(); y = 30; };
    const platz = h => { if (y + h > unten) neueSeite(); };

    // ---------- Briefkopf ----------
    rahmen();
    if (logo) {
      let h = Number(kopf.logoHoehe) || 22, w = h * logo.b / logo.h;
      if (w > B) { h *= B / w; w = B; }
      pdf.bild(logo, { links: L, mitte: 105 - w / 2 }[kopf.logoPosition] ?? R - w, 12, w, h);
    }
    (kopf.kopftext ?? "").split("\n").forEach((z, i) => pdf.text(klar(z), kopf.logoPosition === "links" ? R : L, 19 + i * 5.5, { pt: i ? 10 : 14, fett: !i, rechts: kopf.logoPosition === "links" }));
    for (const f of [105, 210]) pdf.linie(4, f, 8, f, 0.1, 0.5);
    pdf.linie(4, 148.5, 10, 148.5, 0.1, 0.5);
    let absPt = 7;
    const abs = klar(kopf.absenderzeile);
    while (absPt > 5 && pdf.breite(abs, absPt) > 80) absPt -= 0.25;
    pdf.text(abs, L, 60, { pt: absPt });
    pdf.linie(L, 61.2, L + 80, 61.2, 0.1, 0.4);
    BW.anschrift(b.empfaenger).flatMap(z => umbrechen(pdf, z.replaceAll("*", "\uE000"), 80, 11)).forEach((z, i) => zeichneZeile(pdf, z, L, 66.5 + i * 4.7, 80, 11, "links"));
    let iy = 50;
    for (const zeile of (kopf.infoblock ?? "").split("\n")) {
      const [l, ...rest] = zeile.split(":"), v = klar(rest.join(":")).trim();
      if (!v) continue;
      pdf.text(l.trim() + ":", 118, iy, { pt: 8 });
      for (const z of umbrechen(pdf, v.replaceAll("*", "\uE000"), R - 142, 8)) { zeichneZeile(pdf, z, 142, iy, R - 142, 8, "links"); iy += 4.1; }
    }
    y = Math.max(98, iy + 4);
    pdf.text(`${klar(kopf.ort)}, den ${werte.datum}`, R, y, { pt, rechts: true });
    y += 12;

    // ---------- Gebührentabelle ----------
    const tabelle = () => {
      const r = BW.rechne(art, b), tp = Math.min(pt, 9), th = tp * PTMM * 1.25;
      const sp = [[L, 60, "links"], [L + 60, 50, "links"], [L + 110, 32, "rechts"], [L + 142, 23, "rechts"]];
      const reihe = (zellen, { fett, grau, mehr = 0 } = {}) => {
        const um = zellen.map((t, i) => t.split("\n").flatMap(s => umbrechen(pdf, s.replaceAll("*", "\uE000"), sp[i][1] - 3, tp, fett)));
        const h = Math.max(...um.map(u => u.length)) * th + 2.4;
        if (y + h + mehr > unten) { neueSeite(); if (!fett) kopfzeile(); }
        if (grau) pdf.flaeche(L, y, B, h, grau);
        um.forEach((u, i) => u.forEach((z, k) => zeichneZeile(pdf, z, sp[i][0] + 1.5, y + 1.2 + th * (k + 0.8), sp[i][1] - 3, tp, sp[i][2])));
        y += h;
        pdf.linie(L, y, R, y, 0.15, 0.4);
      };
      const kopfzeile = () => { pdf.linie(L, y, R, y, 0.3); reihe(["Gebühr", "Satz", "Menge", "Betrag"], { fett: true, grau: 0.86, mehr: 14 }); };
      kopfzeile();
      let gruppe = "";
      const sicht = r.zeilen.filter(z => z.cent || art.nullzeilen);
      sicht.forEach((z, i) => {
        const p = z.pos, g = [p.gruppe, p.rechtsgrundlage].filter(Boolean).join("\n");
        if (g && g !== gruppe) {
          const teil = (t, fett) => t ? umbrechen(pdf, t.replaceAll("*", "\uE000"), B - 3, tp, fett) : [];
          const gz = [...teil(p.gruppe, true), ...teil(p.rechtsgrundlage, false)], h = gz.length * th + 2.4;
          if (y + h + 10 > unten) { neueSeite(); kopfzeile(); }
          pdf.flaeche(L, y, B, h, 0.95);
          gz.forEach((s, k) => zeichneZeile(pdf, s, L + 1.5, y + 1.2 + th * (k + 0.8), B - 3, tp, "links"));
          y += h;
          pdf.linie(L, y, R, y, 0.15, 0.4);
        }
        gruppe = g;
        const menge = `${BW.zahl(z.menge)} ${p.einheit}${z.berechnet !== z.menge ? `\nberechnet: ${BW.zahl(z.berechnet)} ${p.einheit}` : ""}`;
        reihe([p.bezeichnung, BW.satzText(p, z.takt), menge, BW.euro(z.cent)], { mehr: i === sicht.length - 1 ? 8 : 0 });
      });
      reihe(["Gesamt", "", "", BW.euro(r.summe)], { fett: true, grau: 0.86 });
      y += 7;
    };

    // ---------- Text ----------
    // Eine Leerzeile trennt Absätze, jede weitere schafft zusätzlichen Platz (etwa für die Unterschrift).
    const teile = setze(BW.volltext(art)).replace(/\r/g, "").trim().split(/(\n[ \t]*\n\s*)/);
    for (const [i, absatz] of teile.entries()) {
      if (i % 2) { y += Math.max(0, absatz.split("\n").length - 3) * zh; continue; }
      const befehl = /^\{\{\s*(\w+)\s*\}\}$/.exec(absatz)?.[1];
      if (befehl === "gebuehrentabelle") { tabelle(); continue; }
      if (befehl === "seitenumbruch") { neueSeite(); continue; }
      for (const zeile of absatz.split("\n")) {
        const m = /^(##|#|>)\s+(.*)$/.exec(zeile), t = m ? m[2] : zeile;
        const stil = { "#": ["mitte", pt + 3, true], "##": ["links", pt, true], ">": ["mitte", pt, false] }[m?.[1]] ?? ["block", pt, false];
        const h = stil[1] * PTMM * 1.22, um = umbrechen(pdf, t, B, stil[1], stil[2]);
        platz(m && m[1] !== ">" ? h + 3 * zh : Math.min(um.length, 2) * h); // Überschrift nicht allein, keine einzelne Zeile unten
        um.forEach((z, i) => {
          platz(um.length > 2 && i === um.length - 2 ? 2 * h : h);
          zeichneZeile(pdf, z, L, y, B, stil[1], stil[0]);
          y += h;
        });
      }
      y += zh * 0.75;
    }

    // ---------- Seitenzahlen ----------
    const anz = pdf.seiten.length;
    for (let i = 0; i < anz; i++) {
      pdf.s = i;
      if (anz > 1) pdf.text(`Seite ${i + 1} von ${anz}`, R, 297 - 15.5 - fussH, { pt: 8, rechts: true });
      if (i) pdf.text([kopf.behoerde, werte.aktenzeichen && `Az. ${werte.aktenzeichen}`, werte.datum].filter(Boolean).join(" · "), L, 18, { pt: 8, grau: 0.3 });
    }
    return pdf.fertig();
  }
  Object.assign(BW, { bescheidPdf });
})();
