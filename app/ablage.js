// Ablage im gewählten Ordner. Je Datensatz eine JSON-Datei, damit Synchronisation selten kollidiert.
//   daten/bescheidarten|briefkoepfe|personen|entwuerfe/<id>.json
//   daten/bescheide/<jahr>/<nummer name id>/bescheid.json + Bescheid *.pdf
//   daten/sperren/<bereich>-<id>.json
(() => {
  const BW = (globalThis.BW ??= {});
  const FRISCH = 10 * 60e3, HERZ = 2 * 60e3;

  class Konflikt extends Error {}

  class Ablage {
    constructor(wurzel, { sitzung, wer = () => "" } = {}) { this.wurzel = wurzel; this.sitzung = sitzung; this.wer = wer; this.gehalten = new Map(); }
    async ordner(pfad, anlegen = false) {
      let d = this.wurzel;
      for (const t of ["daten", ...pfad.split("/").filter(Boolean)]) d = await d.getDirectoryHandle(t, { create: anlegen });
      return d;
    }
    async leer() { try { await this.ordner(""); return false; } catch (e) { if (e.name === "NotFoundError") return true; throw e; } }
    async liesDatei(pfad, name) {
      try { return await (await (await this.ordner(pfad)).getFileHandle(name)).getFile(); }
      catch (e) { if (e.name === "NotFoundError") return null; throw e; }
    }
    async lies(pfad, name) { const f = await this.liesDatei(pfad, name); return f && JSON.parse(await f.text()); }
    async schreib(pfad, name, inhalt) {
      const h = await (await this.ordner(pfad, true)).getFileHandle(name, { create: true }), s = await h.createWritable();
      try { await s.write(inhalt); } catch (e) { await s.abort().catch(() => {}); throw e; }
      await s.close();
    }
    async loesche(pfad, name) {
      try { await (await this.ordner(pfad)).removeEntry(name); } catch (e) { if (e.name !== "NotFoundError") throw e; }
    }
    async eintraege(pfad) {
      const aus = [];
      try { for await (const [name, h] of (await this.ordner(pfad)).entries()) aus.push([name, h]); }
      catch (e) { if (e.name !== "NotFoundError") throw e; }
      return aus;
    }

    // Liest alle Datensätze eines Bereichs. Unerwartete Dateinamen sind meist Konfliktkopien des Sync-Programms.
    async liste(bereich) {
      const gut = [], auffaellig = [];
      for (const [name, h] of await this.eintraege(bereich)) {
        if (h.kind !== "file" || !name.endsWith(".json")) continue;
        try {
          const o = JSON.parse(await (await h.getFile()).text());
          if (`${o.id}.json` === name) gut.push(o); else auffaellig.push(`${bereich}/${name}`);
        } catch { auffaellig.push(`${bereich}/${name}`); }
      }
      return { gut, auffaellig };
    }
    // Speichert nur, wenn seit dem Laden niemand anderes gespeichert hat.
    async speichere(bereich, o) {
      const name = `${o.id}.json`, alt = await this.lies(bereich, name);
      if ((alt?.rev ?? 0) !== (o.rev ?? 0)) throw new Konflikt(alt ? `Der Datensatz wurde inzwischen von ${alt.geaendertVon || "jemand anderem"} geändert.` : "Der Datensatz wurde inzwischen gelöscht oder festgesetzt.");
      const neu = { ...o, rev: (o.rev ?? 0) + 1, geaendertAm: new Date().toISOString(), geaendertVon: this.wer() };
      await this.schreib(bereich, name, JSON.stringify(neu, null, 2));
      return neu;
    }

    // ---------- Sperren ----------
    // Über WebDAV kommen Sperren verzögert an. Deshalb zusätzlich die Revisionsprüfung beim Speichern.
    async sperre(schluessel, { erzwingen = false } = {}) {
      const name = `${schluessel}.json`, alt = await this.lies("sperren", name).catch(() => null);
      if (alt && alt.sitzung !== this.sitzung && Date.now() - Date.parse(alt.zeit) < FRISCH && !erzwingen) return { ok: false, wer: alt.wer || "einer anderen Sitzung", seit: alt.zeit };
      const setze = () => this.schreib("sperren", name, JSON.stringify({ wer: this.wer(), sitzung: this.sitzung, zeit: new Date().toISOString() }));
      await setze();
      await new Promise(r => setTimeout(r, 150));
      const neu = await this.lies("sperren", name).catch(() => null);
      if (neu?.sitzung !== this.sitzung) return { ok: false, wer: neu?.wer || "einer anderen Sitzung", seit: neu?.zeit };
      clearInterval(this.gehalten.get(schluessel));
      this.gehalten.set(schluessel, setInterval(async () => {
        const s = await this.lies("sperren", name).catch(() => null);
        if (s && s.sitzung !== this.sitzung) { clearInterval(this.gehalten.get(schluessel)); this.gehalten.delete(schluessel); this.verloren?.(schluessel, s.wer); }
        else setze().catch(() => {});
      }, HERZ));
      return { ok: true };
    }
    async entsperre(schluessel) {
      if (!this.gehalten.has(schluessel)) return;
      clearInterval(this.gehalten.get(schluessel));
      this.gehalten.delete(schluessel);
      const s = await this.lies("sperren", `${schluessel}.json`).catch(() => null);
      if (s?.sitzung === this.sitzung) await this.loesche("sperren", `${schluessel}.json`);
    }

    // ---------- Festgesetzte Bescheide ----------
    async bescheide() {
      const gut = [], auffaellig = [];
      for (const [jahr, jh] of await this.eintraege("bescheide")) {
        if (jh.kind !== "directory") continue;
        for (const [name, h] of await this.eintraege(`bescheide/${jahr}`)) {
          if (h.kind !== "directory") continue;
          const pfad = `bescheide/${jahr}/${name}`, o = await this.lies(pfad, "bescheid.json").catch(() => null);
          if (o?.id) gut.push({ ...o, pfad }); else auffaellig.push(pfad);
        }
      }
      return { gut, auffaellig };
    }
    async festsetzen(d, macheP) {
      const s = await this.sperre("nummernvergabe");
      if (!s.ok) throw new Error(`Gerade vergibt ${s.wer} eine Nummer. Bitte gleich noch einmal versuchen.`);
      try {
        const b = structuredClone(d.bescheid), alt = await this.lies("entwuerfe", `${b.id}.json`);
        if (!alt || alt.rev !== b.rev) throw new Konflikt("Der Entwurf wurde inzwischen geändert oder schon festgesetzt.");
        const { gut } = await this.bescheide(), jahr = b.datum.slice(0, 4);
        if (gut.some(x => x.id === b.id)) throw new Konflikt("Dieser Entwurf wurde bereits festgesetzt.");
        b.lfd = Math.max(0, ...gut.filter(x => x.datum?.slice(0, 4) === jahr).map(x => x.lfd ?? 0)) + 1;
        b.nummer = (d.art.nummernformat || "{{jahr}}-{{lfd}}").replace(/\{\{\s*jahr\s*\}\}/g, jahr).replace(/\{\{\s*lfd\s*\}\}/g, String(b.lfd).padStart(4, "0"));
        const pdf = await macheP({ ...d, bescheid: b });
        const pfad = `bescheide/${jahr}/${BW.dateiname(`${b.nummer} ${b.empfaenger.name}`)} ${b.id}`;
        const { logo, ...kopf } = d.kopf;
        Object.assign(b, {
          status: "festgesetzt", summeCent: BW.rechne(d.art, b).summe, pdf: BW.dateiname(`Bescheid ${b.nummer}`) + ".pdf", sha256: await BW.sha256(pdf),
          stand: { art: d.art, kopf, person: d.person }, verlauf: [...(b.verlauf ?? []), { zeit: new Date().toISOString(), wer: this.wer(), was: "Festgesetzt" }],
        });
        await this.schreib(pfad, b.pdf, pdf);
        const probe = await this.liesDatei(pfad, b.pdf);
        if (await BW.sha256(await probe.arrayBuffer()) !== b.sha256) throw new Error("Das PDF wurde nicht korrekt gespeichert.");
        await this.schreib(pfad, "bescheid.json", JSON.stringify(b, null, 2)); // zuletzt: erst damit gilt der Bescheid als festgesetzt
        await this.loesche("entwuerfe", `${b.id}.json`);
        return { ...b, pfad };
      } finally { await this.entsperre("nummernvergabe"); }
    }
    // Ergänzt nur Status und Verlauf; Bescheid und PDF bleiben unangetastet.
    async vermerke(b, was, aenderung = {}) {
      const { pfad } = b, akt = await this.lies(pfad, "bescheid.json");
      const neu = { ...akt, ...aenderung, verlauf: [...(akt.verlauf ?? []), { zeit: new Date().toISOString(), wer: this.wer(), was }] };
      await this.schreib(pfad, "bescheid.json", JSON.stringify(neu, null, 2));
      return { ...neu, pfad };
    }
  }
  // Ordner im Arbeitsspeicher mit derselben Schnittstelle, für Demo und Tests
  const fehlt = () => Object.assign(new Error("Nicht gefunden"), { name: "NotFoundError" });
  function speicherOrdner() {
    const m = new Map();
    const hol = (n, create, neu) => { if (!m.has(n)) { if (!create) throw fehlt(); m.set(n, neu()); } return m.get(n); };
    return {
      kind: "directory", name: "Demo", m,
      getDirectoryHandle: async (n, { create } = {}) => hol(n, create, speicherOrdner),
      getFileHandle: async (n, { create } = {}) => hol(n, create, () => {
        let inhalt = new Blob([]);
        return { kind: "file", getFile: async () => inhalt, createWritable: async () => { const t = []; return { write: async x => { t.push(x); }, close: async () => { inhalt = new Blob(t); }, abort: async () => {} }; } };
      }),
      removeEntry: async n => { if (!m.delete(n)) throw fehlt(); },
      async *entries() { yield* [...m]; },
    };
  }
  Object.assign(BW, { Ablage, Konflikt, speicherOrdner });
})();
