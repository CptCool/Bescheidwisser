// Bedient das Tool im echten Chrome oder Edge: Ordner anlegen, jeden Bescheidtyp eintragen, festsetzen, neu laden, E-Mail erzeugen.
// Statt des Auswahldialogs bekommt die Seite den privaten Ordner des Browsers (OPFS), sonst läuft alles wie bei der Nutzung.
// Der Browser startet unsichtbar mit eigenem, leerem Profil und wird danach gelöscht. Pfad notfalls über BROWSER=... angeben.
const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http"), { spawn } = require("node:child_process"), { pathToFileURL } = require("node:url"), { test, before, after } = require("node:test");
const { BW } = require("./hilfe.js"), { TYPEN, art: baue } = require("./bescheidtypen.js"), WURZEL = path.join(__dirname, "..");

const programm = [process.env.BROWSER, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/google-chrome", "/usr/bin/microsoft-edge", "/usr/bin/chromium",
  ...["PROGRAMFILES", "PROGRAMFILES(X86)"].flatMap(v => process.env[v] ? [path.join(process.env[v], "Google/Chrome/Application/chrome.exe"), path.join(process.env[v], "Microsoft/Edge/Application/msedge.exe")] : [])].find(p => p && fs.existsSync(p));
// Auf dem Prüfserver ist ein fehlender Browser ein Fehler, lokal wird der Teil übersprungen.
const skip = !programm && !process.env.CI ? "kein Chrome oder Edge gefunden" : false;
const warte = ms => new Promise(r => setTimeout(r, ms));
let kind, ws, server, profil, downloads, nr = 0;
const offen = new Map(), hoerer = new Set();
const sende = (method, params = {}, sessionId) => new Promise((ok, nein) => { offen.set(++nr, { ok, nein }); ws.send(JSON.stringify({ id: nr, method, params, sessionId })); });

before(async () => {
  if (skip) return;
  assert.ok(programm, "Kein Chrome oder Edge gefunden");
  profil = fs.mkdtempSync(path.join(os.tmpdir(), "bescheidwisser-")); downloads = path.join(profil, "downloads"); fs.mkdirSync(downloads);
  server = http.createServer((q, a) => {
    const name = q.url.slice(1);
    if (!/^(Bescheidwisser\.html|app\/\w+\.(js|css))$/.test(name) || !fs.existsSync(path.join(WURZEL, name))) { a.writeHead(404).end(); return; }
    a.writeHead(200, { "Content-Type": { html: "text/html", js: "text/javascript", css: "text/css" }[name.split(".").pop()] }).end(fs.readFileSync(path.join(WURZEL, name)));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  kind = spawn(programm, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check", "--use-mock-keychain", "--password-store=basic", ...(process.env.CI ? ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let ausgabe = "";
  kind.stderr.on("data", d => { ausgabe = (ausgabe + d).slice(-2000); });
  const port = path.join(profil, "DevToolsActivePort");
  for (let i = 0; i < 600 && kind.exitCode === null && !(fs.existsSync(port) && fs.readFileSync(port, "utf8").includes("\n")); i++) await warte(100);
  assert.ok(fs.existsSync(port), `Der Browser startet nicht (${programm}, Ende: ${kind.exitCode}):\n${ausgabe}`);
  const [p, pfad] = fs.readFileSync(port, "utf8").trim().split("\n");
  ws = new WebSocket(`ws://127.0.0.1:${p}${pfad}`);
  await new Promise((ok, nein) => { ws.onopen = ok; ws.onerror = nein; });
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const o = offen.get(d.id); offen.delete(d.id); d.error ? o.nein(new Error(d.error.message)) : o.ok(d.result); } else hoerer.forEach(f => f(d));
  };
  await sende("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
});
after(async () => {
  if (!kind) { server?.close(); return; }
  const ende = new Promise(r => kind.once("exit", r));
  await Promise.race([sende("Browser.close").catch(() => {}), warte(2000)]);
  await Promise.race([ende, warte(5000).then(() => kind.kill())]);
  ws?.close(); server?.close(); server?.closeAllConnections();
  fs.rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// Öffnet eine Seite und sammelt Fehler und Netzwerkzugriffe
async function seite(url, vorab) {
  const { targetId } = await sende("Target.createTarget", { url: "about:blank" }), { sessionId } = await sende("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => sende(m, p, sessionId), fehler = [], anfragen = [];
  const hoere = d => {
    if (d.sessionId !== sessionId) return;
    if (d.method === "Runtime.exceptionThrown") fehler.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") fehler.push(d.params.args.map(a => a.description ?? a.value).join(" "));
    if (d.method === "Log.entryAdded" && d.params.entry.level === "error") fehler.push(d.params.entry.text);
    if (d.method === "Network.requestWillBeSent") anfragen.push(d.params.request.url);
  };
  hoerer.add(hoere);
  for (const m of ["Runtime", "Log", "Network", "Page"]) await s(m + ".enable");
  if (vorab) await s("Page.addScriptToEvaluateOnNewDocument", { source: vorab });
  const js = async (f, ...a) => {
    const r = await s("Runtime.evaluate", { expression: `(${f})(${a.map(x => JSON.stringify(x)).join(",")})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  // Klickt den ersten Knopf mit dieser Beschriftung, bei offenem Dialog dort; bis = Text, der danach erscheinen muss
  const sichtbar = async (text, wo = "body") => {
    for (let i = 0; i < 100; i++) { if (await js((t, w) => document.querySelector(w)?.innerText.includes(t), text, wo).catch(() => false)) return; await warte(50); }
    throw new Error(`„${text}“ erscheint nicht. Zu sehen ist: ${(await js(() => document.body.innerText)).slice(0, 600)}\nFehler: ${fehler.join("\n")}`);
  };
  const klick = async (text, bis, wo) => {
    await js(t => {
      const k = [...(document.querySelector("dialog[open]") ?? document).querySelectorAll("button")].find(b => b.textContent.trim() === t);
      if (!k) throw new Error("Knopf fehlt: " + t);
      k.click();
    }, text);
    if (bis) await sichtbar(bis, wo);
  };
  const setze = (label, wert) => js((l, w) => {
    const e = document.querySelector(`[aria-label="${l}"]`) ?? [...document.querySelectorAll("main label")].find(x => x.querySelector("span")?.textContent === l)?.querySelector("input,textarea,select");
    if (!e) throw new Error("Feld fehlt: " + l);
    e.value = w;
    for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true }));
  }, label, wert);
  await s("Page.navigate", { url });
  return { s, js, klick, sichtbar, setze, fehler, anfragen, zu: async () => { hoerer.delete(hoere); await sende("Target.closeTarget", { targetId }); } };
}

test("Die Datei startet per Doppelklick (file://) und zeigt die Demo ohne Netzzugriff", { skip, timeout: 60e3 }, async () => {
  const p = await seite(pathToFileURL(path.join(WURZEL, "Bescheidwisser.html")).href);
  await p.sichtbar("Demo ansehen");
  assert.ok(await p.js(() => "showDirectoryPicker" in window), "Ordnerauswahl fehlt");
  await p.klick("Demo ansehen", "Neuer Bescheid");
  await p.klick("Brandverhütungsschau");
  await p.klick("Neuer Bescheid", "Das fehlt noch zum Festsetzen");
  await warte(500); // Vorschau
  assert.ok(await p.js(() => document.querySelector("iframe.pdf").src.startsWith("blob:")), "Vorschau fehlt");
  assert.deepEqual(p.fehler, []);
  assert.deepEqual(p.anfragen.filter(u => !/^(file|blob|data|chrome-extension|chrome):/.test(u)), []);
  await p.zu();
});

test("Bedienung mit echtem Ordnerzugriff, alle Bescheidtypen", { skip, timeout: 180e3 }, async t => {
  const p = await seite(`http://127.0.0.1:${server.address().port}/Bescheidwisser.html`, `window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("Testamt", { create: true });`);
  await p.sichtbar("Ordner wählen");
  await p.klick("Ordner wählen", "Neuen Datenordner anlegen?");
  await p.klick("Anlegen", "Neuer Bescheid");
  await p.js(async arten => {
    const a = new BW.Ablage(await showDirectoryPicker(), { sitzung: "test" });
    for (const x of arten) await a.speichere("bescheidarten", x);
  }, TYPEN.map(x => ({ ...baue(x, BW.muster().bescheidarten[0]), rev: 0 })));
  await p.js(() => { const s = document.getElementById("ich"); s.value = "amtsmann"; s.dispatchEvent(new Event("change")); });
  await p.klick("Aktualisieren", TYPEN[0].name);

  let n = 0;
  const faelle = TYPEN.flatMap(typ => typ.faelle.map((fall, i) => ({ typ, fall, i })));
  for (const { typ, fall, i } of faelle) await t.test(`${typ.name}, Fall ${i + 1}`, async () => {
    const betrag = BW.euro(fall.zeilen.reduce((a, b) => a + b, 0)), nummer = `2026-${String(++n).padStart(4, "0")}`;
    await p.klick(typ.name);
    await p.klick("Neuer Bescheid", "Angaben zum Bescheid");
    for (const [l, w] of [["Name", "Erika Mustermann"], ["Straße und Hausnummer", "Musterstraße 1"], ["PLZ", "00000"], ["Ort", "Musterhausen"], ["Bescheiddatum", "2026-03-02"], ["Kassenzeichen", "4711/0815"]]) await p.setze(l, w);
    for (const f of typ.felder ?? []) await p.setze(f.label, fall.felder[f.key]);
    for (const [k, q] of typ.positionen.entries()) {
      const m = fall.mengen[q.key] ?? "";
      await p.setze(`${q.bezeichnung}, Menge in ${q.einheit}`, m.menge ?? m);
      if (m.takt) await p.js((nr, takt) => { const w = document.querySelectorAll(".position")[nr].querySelector("select"); w.value = takt; w.dispatchEvent(new Event("change", { bubbles: true })); }, k, m.takt);
    }
    assert.equal(await p.js(() => document.querySelector(".summe").lastChild.textContent), betrag);
    await p.klick("Speichern", "Entwurf gespeichert.");
    await p.klick("Festsetzen …", `über ${betrag}, zahlbar bis 30.03.2026`);
    await p.klick("Festsetzen", `Bescheid ${nummer}`, "h1");
    await p.sichtbar("PDF unverändert seit der Festsetzung.");
    await p.klick("Bescheide", "Neuer Bescheid");
  });

  await t.test("Nach dem Neuladen ist alles da", async () => {
    await p.js(() => { window.vorher = true; });
    await p.s("Page.reload");
    for (let i = 0; i < 100 && await p.js(() => window.vorher ?? false).catch(() => true); i++) await warte(50); // erst die neue Seite prüfen, nicht die alte
    await p.sichtbar("Neuer Bescheid");
    await p.klick("Alle", `${faelle.length} Einträge`);
    assert.equal(await p.js(() => document.querySelectorAll(".hinweis.fehler").length), 0);
  });

  await t.test("Die E-Mail-Datei enthält genau das abgelegte PDF", async () => {
    await p.klick("2026-0001", "E-Mail: An die Buchhaltung");
    await p.klick("E-Mail: An die Buchhaltung", "Mail-Datei liegt in den Downloads");
    let datei;
    for (let i = 0; i < 100 && !(datei = fs.readdirSync(downloads).find(x => x.endsWith(".eml"))); i++) await warte(50);
    assert.ok(datei, "keine .eml in den Downloads");
    const mail = fs.readFileSync(path.join(downloads, datei), "utf8"), anhang = Buffer.from(mail.split("Content-Disposition: attachment")[1].split("\r\n\r\n")[1].split("\r\n--")[0], "base64");
    const b = await p.js(async () => { const a = new BW.Ablage(await showDirectoryPicker(), { sitzung: "test" }); return (await a.bescheide()).gut.find(x => x.nummer === "2026-0001"); });
    assert.equal(await BW.sha256(anhang), b.sha256);
    assert.match(mail, /^To: buchhaltung@musterhausen\.example\r$/m);
  });
  assert.deepEqual(p.fehler, []);
  await p.zu();
});
