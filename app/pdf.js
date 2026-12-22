// Kleiner PDF-Erzeuger ohne Fremdbibliotheken: Text, Linien, Flächen, Bilder, eingebettete Schrift.
// Alle Maße in Millimetern, Ursprung oben links.
(() => {
  const BW = (globalThis.BW ??= {});
  const MM = 72 / 25.4, H = 297;
  const n = x => (Math.round(x * 1000) / 1000).toString();
  const enc = s => new TextEncoder().encode(s);
  const hex4 = v => v.toString(16).padStart(4, "0").toUpperCase();
  const b64bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  const pdfText = s => "<FEFF" + [...Array(s.length).keys()].map(i => hex4(s.charCodeAt(i))).join("") + ">";

  async function packen(bytes) {
    const strom = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Uint8Array(await new Response(strom).arrayBuffer());
  }

  class Schrift {
    constructor(bytes) {
      this.b = bytes;
      this.d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const d = this.d;
      this.t = {};
      for (let i = 0, z = d.getUint16(4); i < z; i++) {
        const p = 12 + i * 16;
        this.t[String.fromCharCode(...bytes.subarray(p, p + 4))] = { off: d.getUint32(p + 8), len: d.getUint32(p + 12) };
      }
      const { head, hhea, maxp } = this.t;
      this.em = d.getUint16(head.off + 18);
      this.bbox = [36, 38, 40, 42].map(o => this.k(d.getInt16(head.off + o)));
      this.locaLang = d.getInt16(head.off + 50) === 1;
      this.auf = this.k(d.getInt16(hhea.off + 4));
      this.ab = this.k(d.getInt16(hhea.off + 6));
      this.nMetrik = d.getUint16(hhea.off + 34);
      this.nGlyphen = d.getUint16(maxp.off + 4);
      this.zuGlyph = this.liesCmap();
    }
    k(v) { return Math.round(v * 1000 / this.em); }
    liesCmap() {
      const d = this.d, o = this.t.cmap.off, karte = new Map();
      let sub = 0;
      for (let i = 0, z = d.getUint16(o + 2); i < z; i++) {
        const p = o + 4 + i * 8;
        if (d.getUint16(p) === 3 && d.getUint16(p + 2) === 1) sub = o + d.getUint32(p + 4);
      }
      if (!sub || d.getUint16(sub) !== 4) throw new Error("Schrift ohne passende Zeichentabelle");
      const seg = d.getUint16(sub + 6) / 2, ende = sub + 14, start = ende + seg * 2 + 2, delta = start + seg * 2, ro = delta + seg * 2;
      for (let s = 0; s < seg; s++) {
        const a = d.getUint16(start + s * 2), e = d.getUint16(ende + s * 2), dl = d.getUint16(delta + s * 2), r = d.getUint16(ro + s * 2);
        for (let c = a; c <= e && c < 0xffff; c++) {
          let g = r ? d.getUint16(ro + s * 2 + r + (c - a) * 2) : c;
          if (g || !r) g = (g + dl) & 0xffff;
          if (g) karte.set(c, g);
        }
      }
      return karte;
    }
    glyph(c) { return this.zuGlyph.get(c) ?? 0; }
    breiteGlyph(g) { return this.d.getUint16(this.t.hmtx.off + Math.min(g, this.nMetrik - 1) * 4) * 1000 / this.em; }
    // Breite in mm bei Schriftgrad pt
    breite(text, pt) {
      let w = 0;
      for (const z of text) w += this.breiteGlyph(this.glyph(z.codePointAt(0)));
      return w * pt / 1000 / MM;
    }
    fehlende(text) { return [...text].filter(z => !/\s/.test(z) && !this.glyph(z.codePointAt(0))); }
    // Nur benutzte Glyphen übernehmen, Glyphennummern bleiben gleich.
    teilmenge(benutzt) {
      const d = this.d, gl = this.t.glyf.off, lo = this.t.loca.off;
      const pos = g => this.locaLang ? d.getUint32(lo + g * 4) : d.getUint16(lo + g * 2) * 2;
      const alle = new Set([0]), offen = [0, ...benutzt];
      while (offen.length) {
        const g = offen.pop();
        alle.add(g);
        const a = pos(g), e = pos(g + 1);
        if (e <= a || d.getInt16(gl + a) >= 0) continue;
        for (let p = gl + a + 10, f = 0x20; f & 0x20;) {
          f = d.getUint16(p);
          const teil = d.getUint16(p + 2);
          if (!alle.has(teil)) offen.push(teil);
          p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 0x40 ? 4 : f & 0x80 ? 8 : 0);
        }
      }
      const teile = [], loca = new DataView(new ArrayBuffer((this.nGlyphen + 1) * 4));
      let len = 0;
      for (let g = 0; g < this.nGlyphen; g++) {
        loca.setUint32(g * 4, len);
        if (!alle.has(g)) continue;
        const st = this.b.subarray(gl + pos(g), gl + pos(g + 1));
        teile.push([len, st]);
        len += (st.length + 3) & ~3;
      }
      loca.setUint32(this.nGlyphen * 4, len);
      const glyf = new Uint8Array(len);
      for (const [o, st] of teile) glyf.set(st, o);
      const tab = {};
      for (const name of ["cvt ", "fpgm", "head", "hhea", "hmtx", "maxp", "prep"])
        if (this.t[name]) tab[name] = this.b.slice(this.t[name].off, this.t[name].off + this.t[name].len);
      new DataView(tab.head.buffer).setInt16(50, 1);
      tab.glyf = glyf;
      tab.loca = new Uint8Array(loca.buffer);
      const namen = Object.keys(tab).sort();
      let o = 12 + namen.length * 16;
      const ges = o + namen.reduce((s, k) => s + ((tab[k].length + 3) & ~3), 0);
      const aus = new Uint8Array(ges), v = new DataView(aus.buffer);
      v.setUint32(0, 0x00010000);
      v.setUint16(4, namen.length);
      const lg = Math.floor(Math.log2(namen.length));
      v.setUint16(6, 16 << lg); v.setUint16(8, lg); v.setUint16(10, namen.length * 16 - (16 << lg));
      namen.forEach((k, i) => {
        const p = 12 + i * 16;
        aus.set(enc(k), p);
        aus.set(tab[k], o);
        let sum = 0;
        for (let q = o; q < o + ((tab[k].length + 3) & ~3); q += 4) sum = (sum + v.getUint32(q)) >>> 0;
        v.setUint32(p + 4, sum); v.setUint32(p + 8, o); v.setUint32(p + 12, tab[k].length);
        o += (tab[k].length + 3) & ~3;
      });
      return aus;
    }
  }

  const geladen = {};
  const schrift = fett => (geladen[fett ? "fett" : "normal"] ??= new Schrift(b64bytes(BW.schriften[fett ? "fett" : "normal"])));

  class Pdf {
    constructor(info = {}) { this.info = info; this.seiten = []; this.bilder = []; this.benutzt = [new Map(), new Map()]; this.neueSeite(); }
    neueSeite() { this.seiten.push([]); this.s = this.seiten.length - 1; }
    op(t) { this.seiten[this.s].push(t); }
    breite(t, pt, fett) { return schrift(fett).breite(t, pt); }
    hex(t, fett) {
      const f = schrift(fett), m = this.benutzt[fett ? 1 : 0];
      let aus = "";
      for (const z of t) {
        const g = f.glyph(z.codePointAt(0));
        if (!m.has(g)) m.set(g, z);
        aus += hex4(g);
      }
      return aus;
    }
    text(t, x, y, { pt = 11, fett = false, rechts = false, mitte = false, grau = 0, dehnung = 0 } = {}) {
      if (!t) return;
      const w = this.breite(t, pt, fett);
      if (rechts) x -= w;
      if (mitte) x -= w / 2;
      // Blocksatz: Wortabstände über TJ, weil Tw bei 2-Byte-Schriften nicht wirkt
      const inhalt = dehnung
        ? "[" + t.split(/(?<= )/).map(w => `<${this.hex(w, fett)}>${w.endsWith(" ") ? n(-dehnung * MM * 1000 / pt) : ""}`).join(" ") + "] TJ"
        : `<${this.hex(t, fett)}> Tj`;
      this.op(`BT ${n(grau)} g /F${fett ? 2 : 1} ${n(pt)} Tf ${n(x * MM)} ${n((H - y) * MM)} Td ${inhalt} ET`);
    }
    wasserzeichen(t) {
      const c = Math.SQRT1_2, pt = 90, w = this.breite(t, pt, true) / 2;
      const x = 105 - w * c, y = 150 + w * c;
      this.op(`BT 0.88 g /F2 ${pt} Tf ${n(c)} ${n(c)} ${n(-c)} ${n(c)} ${n(x * MM)} ${n((H - y) * MM)} Tm <${this.hex(t, true)}> Tj ET`);
    }
    linie(x1, y1, x2, y2, staerke = 0.2, grau = 0) {
      this.op(`${n(grau)} G ${n(staerke * MM)} w ${n(x1 * MM)} ${n((H - y1) * MM)} m ${n(x2 * MM)} ${n((H - y2) * MM)} l S`);
    }
    flaeche(x, y, b, h, grau) { this.op(`${n(grau)} g ${n(x * MM)} ${n((H - y - h) * MM)} ${n(b * MM)} ${n(h * MM)} re f`); }
    // bild: { b, h, rgb: Uint8Array, alpha?: Uint8Array }
    bild(bild, x, y, breite, hoehe) {
      let i = this.bilder.indexOf(bild);
      if (i < 0) i = this.bilder.push(bild) - 1;
      this.op(`q ${n(breite * MM)} 0 0 ${n(hoehe * MM)} ${n(x * MM)} ${n((H - y - hoehe) * MM)} cm /B${i} Do Q`);
    }
    async fertig() {
      const obj = [], neu = () => obj.push(null);
      const strom = async (dict, bytes, roh = 0) => {
        const p = await packen(bytes);
        return [`<< ${dict} /Filter /FlateDecode /Length ${p.length}${roh ? ` /Length1 ${roh}` : ""} >>\nstream\n`, p, "\nendstream"];
      };
      const kat = neu(), baum = neu(), info = neu();
      const fonts = [];
      for (const [i, m] of this.benutzt.entries()) {
        if (!m.size) continue;
        const f = schrift(i === 1), ids = [...m.keys()].sort((a, b) => a - b), name = `BWABC${"AB"[i]}+LiberationSans${i ? "-Bold" : ""}`;
        const datei = neu(), desc = neu(), cid = neu(), uni = neu(), font = neu();
        const ttf = f.teilmenge(ids);
        obj[datei - 1] = await strom("", ttf, ttf.length);
        obj[desc - 1] = [`<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [${f.bbox.join(" ")}] /ItalicAngle 0 /Ascent ${f.auf} /Descent ${f.ab} /CapHeight 729 /StemV ${i ? 140 : 80} /FontFile2 ${datei} 0 R >>`];
        obj[cid - 1] = [`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /DW 0 /W [${ids.map(g => `${g} [${n(f.breiteGlyph(g))}]`).join(" ")}] >>`];
        let cm = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
        for (let a = 0; a < ids.length; a += 100) {
          const t = ids.slice(a, a + 100);
          cm += `${t.length} beginbfchar\n${t.map(g => `<${hex4(g)}> <${[...Array(m.get(g).length).keys()].map(k => hex4(m.get(g).charCodeAt(k))).join("")}>`).join("\n")}\nendbfchar\n`;
        }
        obj[uni - 1] = await strom("", enc(cm + "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend"));
        obj[font - 1] = [`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`];
        fonts.push(`/F${i + 1} ${font} 0 R`);
      }
      const xobj = [];
      for (const [i, b] of this.bilder.entries()) {
        const kopf = `/Type /XObject /Subtype /Image /Width ${b.b} /Height ${b.h} /BitsPerComponent 8`;
        let maske = 0;
        if (b.alpha) { maske = neu(); obj[maske - 1] = await strom(`${kopf} /ColorSpace /DeviceGray`, b.alpha); }
        const id = neu();
        obj[id - 1] = await strom(`${kopf} /ColorSpace /DeviceRGB${maske ? ` /SMask ${maske} 0 R` : ""}`, b.rgb);
        xobj.push(`/B${i} ${id} 0 R`);
      }
      const kinder = [];
      for (const s of this.seiten) {
        const inh = neu(), seite = neu();
        obj[inh - 1] = await strom("", enc(s.join("\n")));
        obj[seite - 1] = [`<< /Type /Page /Parent ${baum} 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << ${fonts.join(" ")} >> /XObject << ${xobj.join(" ")} >> >> /Contents ${inh} 0 R >>`];
        kinder.push(`${seite} 0 R`);
      }
      const jetzt = new Date(), z = v => String(v).padStart(2, "0");
      const zeit = `${jetzt.getUTCFullYear()}${z(jetzt.getUTCMonth() + 1)}${z(jetzt.getUTCDate())}${z(jetzt.getUTCHours())}${z(jetzt.getUTCMinutes())}${z(jetzt.getUTCSeconds())}Z`;
      obj[kat - 1] = [`<< /Type /Catalog /Pages ${baum} 0 R /Lang (de-DE) /ViewerPreferences << /DisplayDocTitle true >> >>`];
      obj[baum - 1] = [`<< /Type /Pages /Kids [${kinder.join(" ")}] /Count ${kinder.length} >>`];
      obj[info - 1] = [`<< /Title ${pdfText(this.info.titel ?? "")} /Author ${pdfText(this.info.autor ?? "")} /Producer ${pdfText("Bescheidwisser")} /CreationDate (D:${zeit}) >>`];
      const teile = [], pos = [];
      let len = 0;
      const dazu = t => { const b = typeof t === "string" ? enc(t) : t; teile.push(b); len += b.length; };
      dazu("%PDF-1.7\n"); dazu(new Uint8Array([37, 226, 227, 207, 211, 10]));
      obj.forEach((o, i) => { pos.push(len); dazu(`${i + 1} 0 obj\n`); o.forEach(dazu); dazu("\nendobj\n"); });
      const xref = len;
      dazu(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${obj.length + 1} /Root ${kat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
      const aus = new Uint8Array(len);
      let o = 0;
      for (const t of teile) { aus.set(t, o); o += t.length; }
      return aus;
    }
  }
  Object.assign(BW, { Pdf, Schrift, schrift });
})();
