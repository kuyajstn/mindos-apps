// ═══════════════════════════════════════════════════════════════
//   HUB-APPS fürs Handy (Training, Küche)
//   Führt den ECHTEN Code eines Hubs aus, geladen aus dem Vault-Repo auf GitHub.
//   Diese Datei bildet nur die Stellen nach, an denen ein Hub Obsidian anspricht
//   (dv.*, app.vault.*, require('fs') …). Ändert sich der Hub, ändert sich die App
//   beim nächsten Öffnen mit. Welcher Hub, steht in window.HUB_APP der index.html.
//
//   Schreiben: neue Dateien (Gym-Logs) und Anhängen (Cardio, Körperdaten) direkt
//   per GitHub-API. Seit 09.10. auch Umschreiben (für den Kitchen Hub), aber nur, wenn
//   die Datei auf GitHub noch die ist, die die App geladen hat. Sonst wird nichts
//   überschrieben, und der Eintrag steht als „nicht übernommen“ oben in der Leiste.
//   Ohne Netz in eine Warteschlange, abgeschickt, sobald Netz da ist.
//   Am Mac holt der automatische Spielstand die Einträge jede Minute herunter.
//   Warum so: MindOS/05 Stack/Context/Decisions/Training-App am Handy führt den Hub-Code aus.md
// ═══════════════════════════════════════════════════════════════

// Jede App setzt window.HUB_APP in ihrer index.html (training/, kitchen/). Ohne Angabe die Training-App.
const APP = window.HUB_APP || {
  name:'Training', hub:'02 Life OS/Training Hub.md', praefix:'tr', rad:true,
  dateien:['02 Life OS/Körperdaten.md', '99 System/Utility/Templates/Training Log.md', '99 System/Utility/Views/Koerper/koerper.json'],
  ordner:['02 Life OS/Training Logs'],
};
const HUB     = APP.hub;
const HUB_NAME = HUB.endsWith('.js') ? APP.name : HUB.split('/').pop().replace(/\.md$/, '');
const DATEIEN = [HUB, ...APP.dateien];
const ORDNER  = APP.ordner;

const DEV = ['localhost', '127.0.0.1'].includes(location.hostname);
// Startbildschirm-App am iPhone: --app-h statt 100dvh (basis.css, iOS-26-Fehler mit zu kurzer Seite beim Start).
if (navigator.standalone) document.documentElement.classList.add('ios-app');
['kopf-test', 'messen'].forEach(k => localStorage.removeItem(k));   // Reste der Messungen vom 13.12. (Schleier oben, Tipps nach Wischen)
const API = DEV ? '/gh' : 'https://api.github.com';
// Der Schlüssel (tr-konf) gilt für alle Apps, der Rest ist je App getrennt.
const K_KONF = 'tr-konf', K_CACHE = `${APP.praefix}-cache`, K_WARTE = `${APP.praefix}-warte`,
      K_STAND = `${APP.praefix}-stand`, K_NICHT = `${APP.praefix}-nicht`;

const lies  = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const merke = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const konf  = () => DEV ? { repo:'dev/vault', branch:'main', token:'' } : lies(K_KONF);

// Kein Zoomen mit zwei Fingern (iOS kennt dafür eigene gesture-Ereignisse, touch-action allein reicht dort nicht).
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive:false }));

// ── Barcode lesen (Kitchen Hub, Stufe 2) ────────────────────────
// Der Hub liest Barcodes aus Fotos mit BarcodeDetector. Obsidian am Mac hat das eingebaut,
// Safari am iPhone nicht. Dann steht hier derselbe Name, und erst beim ersten Foto wird der
// Leser geladen (vendor/barcode-detector.js + zxing_reader.wasm, zusammen rund 1,1 MB, MIT).
// Bewusst nicht in HUELLE: Ohne Netz kann die Datenbank das Produkt ohnehin nicht nennen.
// Die Version der .wasm muss zur .js passen (heute zxing-wasm 3.1.3, steht in der .js).
if (!('BarcodeDetector' in window)) {
  // Pfad beim Start merken (currentScript gibt es nur jetzt), die Adresse erst beim Laden bilden.
  const skript = document.currentScript?.src;
  let leser = null;
  const laden = () => leser || (leser = new Promise((fertig, fehler) => {
    const VENDOR = new URL('vendor/', skript || location.href).href;
    const s = document.createElement('script');
    s.src = VENDOR + 'barcode-detector.js';
    s.onload = () => {
      const api = window.BarcodeDetectionAPI;
      api.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? VENDOR + p : pre + p } });
      fertig(api.BarcodeDetector);
    };
    s.onerror = () => { leser = null; fehler(new Error('Barcode-Leser nicht geladen — ohne Netz?')); };
    document.head.append(s);
  }));
  window.BarcodeDetector = class {
    constructor(o) { this.o = o; }
    async detect(bild) { const B = await laden(); return new B(this.o).detect(bild); }
    static async getSupportedFormats() { return (await laden()).getSupportedFormats(); }
  };
}

// ── GitHub ──────────────────────────────────────────────────────
const pfadUrl = p => p.split('/').map(encodeURIComponent).join('/');
const ausB64  = b => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\s/g, '')), c => c.charCodeAt(0)));
function zuB64(s) {
  const by = new TextEncoder().encode(s); let bin = '';
  for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode(...by.subarray(i, i + 0x8000));
  return btoa(bin);
}
class HttpFehler extends Error { constructor(status, text) { super(text); this.status = status; } }

async function gh(pfad, { methode = 'GET', body, roh = false } = {}) {
  const k = konf();
  const url = `${API}/repos/${k.repo}/contents/${pfadUrl(pfad)}${methode === 'GET' ? `?ref=${encodeURIComponent(k.branch)}` : ''}`;
  const r = await fetch(url, {
    method: methode, cache: 'no-store',
    headers: { 'Accept':roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28',
               ...(k.token ? { 'Authorization':`Bearer ${k.token}` } : {}),
               ...(body ? { 'Content-Type':'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 404 && (methode === 'GET' || methode === 'DELETE')) return null;
  if (!r.ok) { let m = ''; try { m = (await r.json()).message; } catch {} throw new HttpFehler(r.status, m || r.statusText); }
  return roh ? r.blob() : r.json();
}
// Höchstens n Abrufe gleichzeitig: Beim ersten Öffnen holt die Küche rund 180 Dateien.
async function jeweils(liste, n, fn) {
  const rest = [...liste];
  await Promise.all(Array.from({ length:Math.min(n, rest.length) }, async () => { while (rest.length) await fn(rest.shift()); }));
}
const dateiText = j => j.encoding === 'base64' ? ausB64(j.content) : String(j.content ?? '');

// ── Stand: was auf GitHub liegt (Cache) + was noch wartet ─────────
// Der Cache hält NUR den Stand von GitHub. Wartende Einträge werden bei jedem
// Aufbau darübergelegt, damit sie sofort zu sehen sind, auch ohne Netz.
let dateien = {};
// Wo der Stand liegt (18.12.): bis apps-v77 im localStorage. Den teilen sich alle Apps einer Adresse, Safari erlaubt rund 5 MB,
// und Text mit Umlauten zählt doppelt. Mit Steps riss die Grenze: Das Speichern scheiterte, die App hielt das für „offline“
// und fand ihren Hub nicht. Seitdem im Cache-Speicher des Browsers (wie die Bilder, viel größer), gespiegelt in `standMem`,
// weil Lesen synchron sein muss. Was noch im localStorage lag, zieht beim ersten Start um und gibt dort Platz frei.
const K_DATEN = `${APP.praefix}-daten`, STAND_URL = `./stand/${APP.praefix}.json`;
let standMem = null, standKette = Promise.resolve();
const standLies = () => standMem;
async function standSichern(v) {
  if (!('caches' in window)) return merke(K_CACHE, v);
  await (await caches.open(K_DATEN)).put(STAND_URL, new Response(JSON.stringify(v), { headers:{ 'Content-Type':'application/json' } }));
}
function standMerke(v) {
  standMem = v;
  standKette = standKette.then(() => standSichern(v)).catch(e => console.warn('Stand nicht gesichert', e));
}
async function standLaden() {
  try { if ('caches' in window) { const r = await (await caches.open(K_DATEN)).match(STAND_URL); if (r) standMem = await r.json(); } }
  catch (e) { console.warn('Stand nicht gelesen', e); }
  const alt = lies(K_CACHE);
  if (alt && !standMem) standMem = alt;
  if (alt && 'caches' in window) { try { await standSichern(standMem); localStorage.removeItem(K_CACHE); } catch (e) { console.warn('Umzug', e); } }
}
function zusammensetzen() {
  const basis = standLies() || {};
  const d = Object.fromEntries(Object.entries(basis).map(([p, v]) => [p, { ...v }]));
  for (const op of lies(K_WARTE) || []) {
    if (op.art === 'neu' && !d[op.pfad]) d[op.pfad] = { sha:null, text:op.text };
    if (op.art === 'anhang' && d[op.pfad]) d[op.pfad].text = d[op.pfad].text.replace(/\s*$/, '') + op.text;
    if (op.art === 'ersetzen') d[op.pfad] = { sha:d[op.pfad]?.sha ?? null, text:op.text };
    if (op.art === 'loeschen') delete d[op.pfad];
  }
  dateien = d;
}

async function aktualisieren() {
  const alt = standLies() || {}, neu = {};
  // Einzeldateien: erst ihre Ordner auflisten (je eine kleine Abfrage, liefert den sha jeder Datei),
  // dann nur holen, was sich geändert hat. Bis 09.10. kamen Hub (324 KB) und BLS (481 KB) bei
  // jedem Öffnen komplett neu.
  const shas = {};
  await jeweils([...new Set(DATEIEN.map(p => p.split('/').slice(0, -1).join('/')))], 4, async o => {
    for (const e of (await gh(o)) || []) if (e.type === 'file') shas[e.path] = e.sha;
  });
  await jeweils(DATEIEN.filter(p => p in shas), 6, async p => {
    if (alt[p]?.sha === shas[p]) { neu[p] = alt[p]; return; }
    const j = await gh(p);
    // Über 1 MB liefert GitHub den Inhalt nicht mit (encoding "none"), dann roh nachholen.
    if (j) neu[p] = { sha:j.sha, text:j.encoding === 'none' ? await (await gh(p, { roh:true })).text() : dateiText(j) };
  });
  for (const o of ORDNER) {
    const liste = await gh(o) || [];
    await jeweils(liste.filter(e => e.type === 'file' && e.name.endsWith('.md')), 6, async e => {
      if (alt[e.path]?.sha === e.sha) { neu[e.path] = alt[e.path]; return; }
      const j = await gh(e.path);
      if (j) neu[e.path] = { sha:j.sha, text:dateiText(j) };
    });
  }
  const geaendert = JSON.stringify(Object.keys(neu).sort().map(p => [p, neu[p].sha]))
                 !== JSON.stringify(Object.keys(alt).sort().map(p => [p, alt[p].sha]));
  standMerke(neu); merke(K_STAND, Date.now());
  return geaendert;
}

// ── Bilder ──────────────────────────────────────────────────────
// Welche Bilder gebraucht werden, steht im Frontmatter der geladenen Notizen (z. B.
// `banner:` der Rezepte). Einmal geholt, liegen sie im Cache-Speicher des Browsers, nicht im
// localStorage (der ist auf wenige MB begrenzt). getResourcePath ist synchron, deshalb werden
// sie vor dem Start des Hubs bereitgelegt.
const BILD = /\.(jpe?g|png|webp|gif|avif)$/i;
let bilder = {};
async function bilderBereitlegen(holen) {
  if (!('caches' in window)) return;
  const pfade = new Set();
  for (const d of Object.values(dateien)) {
    const m = d.text.match(/^---\n([\s\S]*?)\n---/);
    if (m) for (const z of m[1].matchAll(/^[^:\n]*:\s*["']?([^"'\n]+?\.(?:jpe?g|png|webp|gif|avif))["']?\s*$/gim)) pfade.add(z[1].trim());
  }
  // Was ein Hub fest einbindet (Heftblatt, Schrift des Journals), steht in keinem Frontmatter: APP.bilder.
  for (const p of APP.bilder || []) pfade.add(p);
  // Bilder als Wikilink ohne Ordner (Steps, 18.12.: cover: "[[Name.png]]" an Vorhaben): nur mit APP.bildOrdner. Der Name wird
  // in diesem Ordner samt Unterordnern gesucht (bildKarte), sonst bleibt das Bild weg wie in Obsidian bei einem kaputten Link.
  if (APP.bildOrdner) {
    const namen = new Set();
    for (const d of Object.values(dateien)) {
      const m = d.text.match(/^---\n([\s\S]*?)\n---/);
      if (m) for (const z of m[1].matchAll(/\[\[([^\]|#]+?\.(?:jpe?g|png|webp|gif|avif))(?:\|[^\]]*)?\]\]/gi)) namen.add(z[1].trim().split('/').pop());
    }
    if (namen.size) { const karte = await bildKarte(holen).catch(e => { console.warn('Bildordner', e); return lies(`${APP.praefix}-bildkarte`)?.karte || {}; });
      for (const n of namen) if (karte[n]) pfade.add(karte[n]); }
  }
  const speicher = await caches.open(`${APP.praefix}-bilder`);
  await jeweils([...pfade].filter(p => !bilder[p]), 4, async p => {
    const schluessel = `/bild/${pfadUrl(p)}`;
    let antwort = await speicher.match(schluessel);
    if (!antwort && holen) {
      try { const b = await gh(p, { roh:true }); if (b) { await speicher.put(schluessel, new Response(b)); antwort = await speicher.match(schluessel); } }
      catch (e) { console.warn('Bild', p, e); }
    }
    if (antwort) bilder[p] = URL.createObjectURL(await antwort.blob());
  });
}

// Name → Pfad aller Bilder in APP.bildOrdner (samt Unterordnern). Gemerkt je Ordner mit seinem sha: Neu aufgelistet wird nur,
// was sich geändert hat, beim Öffnen ohne Netz gilt die gemerkte Karte.
async function bildKarte(holen) {
  const K = `${APP.praefix}-bildkarte`, alt = lies(K) || { ordner:{}, karte:{} };
  if (!holen) return alt.karte;
  const neu = { ordner:{}, karte:{} };
  const gehen = async (o, sha) => {
    const bekannt = sha && alt.ordner[o]?.sha === sha ? alt.ordner[o] : null;
    const eintraege = bekannt ? bekannt.e : ((await gh(o)) || []).map(e => ({ n:e.name, p:e.path, d:e.type === 'dir', s:e.sha }));
    neu.ordner[o] = { sha, e:eintraege };
    for (const e of eintraege) if (e.d) await gehen(e.p, e.s); else if (BILD.test(e.n) && !neu.karte[e.n]) neu.karte[e.n] = e.p;
  };
  await gehen(APP.bildOrdner, null);
  merke(K, neu); return neu.karte;
}

// ── Schreiben ───────────────────────────────────────────────────
// Jeder Schreibvorgang kommt erst in die Warteschlange, und die wird streng der Reihe nach
// abgearbeitet. Sonst schickten zwei schnelle Haken bei langsamem Netz beide auf dem alten
// Stand los, und GitHub hielte den zweiten für eine fremde Änderung.
const nachricht = p => `${APP.commit || APP.name + '-App'}: ${p.split('/').pop().replace(/\.md$/, '')}`;
const dateiName = p => p.split('/').pop().replace(/\.md$/, '');

class Konflikt extends HttpFehler {
  constructor(op) { super(409, `${dateiName(op.pfad)} wurde inzwischen woanders geändert. Nicht übernommen.`); }
}

// Liefert, auf welchem sha die Änderung beruhte (vor) und welchen sie erzeugt hat (nach).
// `vor` ist nur gesetzt, wenn GitHub genau den Stand hatte, den die App kannte.
async function senden(op) {
  const k = konf(), cache = standLies() || {}, bekannt = cache[op.pfad]?.sha ?? null;
  let r;
  if (op.art === 'bild') {
    // Foto vom Essen (Kitchen Hub, Stufe 3): schon als Base64 eingereiht, kommt nicht in den
    // Text-Cache. Gibt es den Namen schon (422), wurde es bereits hochgeladen: nichts tun.
    try { await gh(op.pfad, { methode:'PUT', body:{ message:nachricht(op.pfad), content:op.b64, branch:k.branch } }); }
    catch (e) { if (!(e instanceof HttpFehler && e.status === 422)) throw e; }
    return { vor:undefined };
  }
  if (op.art === 'neu') {
    // 422 heißt: Die Datei gibt es schon. Meist hat das eigene Anlegen geklappt und die App war weg, bevor die Antwort kam.
    // Ohne diese Prüfung stand der Eintrag für immer vorn in der Schlange und alles dahinter wurde nie gesendet (26.12.).
    let sha;
    try { sha = (await gh(op.pfad, { methode:'PUT', body:{ message:nachricht(op.pfad), content:zuB64(op.text), branch:k.branch } })).content.sha; }
    catch (e) {
      if (!(e instanceof HttpFehler && e.status === 422)) throw e;
      const da = await gh(op.pfad); if (!da) throw e;
      if (dateiText(da) !== op.text) throw new Konflikt(op);   // eine andere Datei: nichts überschreiben, eigene Fassung aufheben
      sha = da.sha;
    }
    cache[op.pfad] = { sha, text:op.text }; r = { vor:null, nach:sha };
  } else if (op.art === 'loeschen') {
    // Wie Umschreiben: nur, wenn die Datei noch die ist, die die App kannte.
    try {
      await gh(op.pfad, { methode:'DELETE', body:{ message:nachricht(op.pfad) + ' (gelöscht)', sha:op.sha, branch:k.branch } });
    } catch (e) {
      if (e instanceof HttpFehler && (e.status === 409 || e.status === 422)) throw new Konflikt(op);
      throw e;
    }
    delete cache[op.pfad]; r = { vor:undefined };
  } else if (op.art === 'ersetzen') {
    // Mit dem sha, auf dem die Änderung beruht: Hat sich die Datei auf GitHub inzwischen
    // geändert, lehnt GitHub ab (409, ohne sha bei vorhandener Datei 422), nichts wird überschrieben.
    try {
      const body = { message:nachricht(op.pfad), content:zuB64(op.text), branch:k.branch, ...(op.sha ? { sha:op.sha } : {}) };
      const j = await gh(op.pfad, { methode:'PUT', body });
      cache[op.pfad] = { sha:j.content.sha, text:op.text }; r = { vor:op.sha, nach:j.content.sha };
    } catch (e) {
      if (e instanceof HttpFehler && (e.status === 409 || e.status === 422)) throw new Konflikt(op);
      throw e;
    }
  } else {
    // Anhängen an den Stand, der GERADE auf GitHub liegt — nicht an den eigenen Cache.
    // Hat der Mac inzwischen etwas angehängt, bleibt es so erhalten.
    for (let versuch = 0; ; versuch++) {
      const j = await gh(op.pfad);
      if (!j) throw new HttpFehler(404, `${op.pfad} gibt es auf GitHub nicht`);
      // Kam beim vorigen Versuch nur die Antwort nicht an (Funkloch), steht der Eintrag schon da: nicht noch einmal anhängen (30.12., Finanzen: doppelte Buchung).
      const da = dateiText(j).split(op.text.trim()).length - 1;
      if (op.da == null) { op.da = da; merke(K_WARTE, (lies(K_WARTE) || []).map(o => o.id === op.id ? { ...o, da } : o)); }
      else if (da > op.da) { cache[op.pfad] = { sha:j.sha, text:dateiText(j) }; r = { vor:undefined, nach:j.sha }; break; }
      const text = dateiText(j).replace(/\s*$/, '') + op.text;
      try {
        const n = await gh(op.pfad, { methode:'PUT', body:{ message:nachricht(op.pfad), content:zuB64(text), sha:j.sha, branch:k.branch } });
        cache[op.pfad] = { sha:n.content.sha, text };
        r = { vor:j.sha === bekannt ? bekannt : undefined, nach:n.content.sha }; break;
      } catch (e) { if (!(e instanceof HttpFehler && e.status === 409 && versuch < 2)) throw e; }
    }
  }
  standMerke(cache);
  return r;
}

// Nicht übernommene Fassungen bleiben auf dem Handy liegen (nichts geht still verloren)
// und stehen oben in der Leiste, bis man darauf tippt. `grund` steht dort mit dabei.
const nichtUebernommen = (op, grund = 'am Mac geändert') =>
  merke(K_NICHT, [...(lies(K_NICHT) || []), { id:op.id, pfad:op.pfad, text:op.text, grund, zeit:Date.now() }]);

// Eine neue Fassung enthält alles, was für diese Datei schon wartet: Sie ersetzt es, statt
// sich dahinter zu stellen. Ausnahme: eine noch nicht abgeschickte neue Datei bekommt einfach
// den neuen Text. Was gerade unterwegs ist, wird nie angefasst.
let imFlug = null;
function einreihen(op) {
  let w = lies(K_WARTE) || [];
  if (op.art === 'loeschen') {
    // Nie abgeschickt? Dann war die Datei auf GitHub nie da: beides fällt weg.
    const neu = w.find(o => o.pfad === op.pfad && o.art === 'neu' && o.id !== imFlug);
    w = w.filter(o => o.pfad !== op.pfad || o.id === imFlug);
    return merke(K_WARTE, neu ? w : [...w, op]);
  }
  if (op.art === 'ersetzen') {
    const neu = w.find(o => o.pfad === op.pfad && o.art === 'neu' && o.id !== imFlug);
    if (neu) { neu.text = op.text; return merke(K_WARTE, w); }
    w = w.filter(o => o.pfad !== op.pfad || o.id === imFlug);
  }
  merke(K_WARTE, [...w, op]);
}

let kette = Promise.resolve();
const warteschlangeAbarbeiten = () => (kette = kette.then(abarbeiten, abarbeiten));
async function abarbeiten() {
  // Einträge aus der Fassung vor dem 09.10. haben noch keine id.
  const alt = lies(K_WARTE) || [];
  if (alt.some(o => !o.id)) merke(K_WARTE, alt.map((o, i) => o.id ? o : { ...o, id:`alt-${Date.now()}-${i}` }));
  try {
    for (;;) {
      const op = (lies(K_WARTE) || [])[0];
      if (!op) break;
      imFlug = op.id;
      let r;
      try { r = await senden(op); offline = false; }
      catch (e) {
        if (e instanceof Konflikt) nichtUebernommen(op);        // raus aus der Schlange, aber aufgehoben
        else if (!(e instanceof HttpFehler)) { offline = true; break; }   // kein Netz: beim nächsten Mal
        else {                                                  // echter Fehler: bleibt stehen und hängt
          merke(K_WARTE, (lies(K_WARTE) || []).map(o => o.id === op.id ? { ...o, fehler:e.message, status:e.status } : o));
          break;
        }
      }
      // Was danach für dieselbe Datei wartet, beruht auf dieser eigenen Änderung: sha nachziehen.
      const rest = (lies(K_WARTE) || []).filter(o => o.id !== op.id);
      // Gilt auch fürs Löschen: Wurde eine Datei angelegt und gleich wieder gelöscht, während das
      // Anlegen unterwegs war, kennt das Löschen erst jetzt den sha, den GitHub dafür verlangt.
      if (r && r.vor !== undefined) rest.forEach(o => { if (o.pfad === op.pfad && (o.art === 'ersetzen' || o.art === 'loeschen') && (o.sha ?? null) === r.vor) o.sha = r.nach; });
      merke(K_WARTE, rest);
    }
  } finally { imFlug = null; zusammensetzen(); status(); }
}

// Sofort anzeigen, im Hintergrund senden (seit 09.10.). Der Eintrag steht in der Warteschlange
// und ist damit sofort in der App, ohne auf GitHub zu warten (vorher: eine Netzlaufzeit pro Tipp).
// Scheitert das Senden, steht es oben in der Leiste, die Fassung bleibt aufgehoben, und die
// Ansicht springt auf den echten Stand zurück. Der Hub selbst bekommt keinen Fehler mehr zu sehen.
async function schreiben(op) {
  op.id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  einreihen(op); zusammensetzen(); status(); neuStarten();
  warteschlangeAbarbeiten().then(() => {
    if ((lies(K_NICHT) || []).some(n => n.id === op.id)) {
      // Der Hub hat einen veralteten Stand im Kopf. Neu laden und neu aufbauen, sonst
      // überschriebe der nächste Tipp die fremde Änderung mit dem alten Stand.
      laden().then(() => neuStarten());
      return;
    }
    const haengt = (lies(K_WARTE) || []).find(o => o.id === op.id && o.fehler);
    if (haengt) {
      // Echter Fehler (z. B. Schlüssel ohne Recht): aufheben, aus der Schlange nehmen, damit
      // dahinter Wartendes weiterläuft, und die Ansicht auf den echten Stand zurücksetzen.
      nichtUebernommen(op, haengt.fehler);
      merke(K_WARTE, (lies(K_WARTE) || []).filter(o => o.id !== op.id));
      zusammensetzen(); status(); neuStarten();
      warteschlangeAbarbeiten();
    }
  });
}

// ── Obsidian nachbilden ─────────────────────────────────────────
// Frontmatter: nur die einfachen Formen, die im Vault vorkommen (Skalar, [a, b], - Liste).
const wert = s => {
  s = String(s).trim();
  if (/^\[.*\]$/.test(s)) return s.slice(1, -1).split(',').map(wert).filter(x => x !== '');
  if (/^".*"$|^'.*'$/.test(s)) return s.slice(1, -1);
  if (s === 'true' || s === 'false') return s === 'true';
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
};
function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  const o = {}; let key = null;
  if (!m) return { fm:o, body:text };
  for (const z of m[1].split('\n')) {
    const li = z.match(/^\s+-\s*(.*)$/);
    if (li && key) { if (!Array.isArray(o[key])) o[key] = []; o[key].push(wert(li[1])); continue; }
    const kv = z.match(/^([^\s:#][^:]*):\s*(.*)$/);
    if (kv) { key = kv[1].trim(); o[key] = kv[2] === '' ? null : wert(kv[2]); }
  }
  return { fm:o, body:text.slice(m[0].length) };
}
// Listeneinträge wie Dataviews file.lists — ohne Code-Blöcke und HTML-Kommentare.
// `position.start.line` zählt wie Obsidian ab Dateianfang (der Kitchen Hub grenzt damit
// den Grundstock in Vorrat.md unter seiner Überschrift ab).
function listen(body, ab = 0) {
  const out = []; let code = false, kommentar = false;
  // Küche (07.12., APP.nummeriert): wie Dataview auch nummerierte Einträge („1. Schritt“) und `parent`
  // (Zeile des übergeordneten Eintrags, oben ohne). Die älteren Apps bleiben ohne, ihre Hubs sind darauf eingestellt.
  const voll = !!APP.nummeriert, stapel = [];
  for (const [i, z] of body.split('\n').entries()) {
    if (/^\s*```/.test(z)) { code = !code; continue; }
    if (code) continue;
    if (kommentar) { if (z.includes('-->')) kommentar = false; continue; }
    if (z.includes('<!--') && !z.includes('-->')) { kommentar = true; continue; }
    if (!voll) {
      const m = z.match(/^\s*[-*+]\s+(?:\[.\]\s+)?(.*)$/);
      if (m) out.push({ text:m[1].trim(), position:{ start:{ line:ab + i } } });
      continue;
    }
    const m = z.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?(.*)$/);
    if (!m) { if (z.trim() && !/^\s/.test(z)) stapel.length = 0; continue; }   // Text am Rand beendet die Liste
    const einzug = m[1].replace(/\t/g, '    ').length;
    while (stapel.length && stapel[stapel.length - 1][0] >= einzug) stapel.pop();
    const li = { text:m[2].trim(), position:{ start:{ line:ab + i } } };
    if (stapel.length) li.parent = stapel[stapel.length - 1][1];
    stapel.push([einzug, ab + i]); out.push(li);
  }
  return out;
}
// Überschriften wie metadataCache.getFileCache(f).headings.
function ueberschriften(text) {
  const out = []; let code = false;
  text.split('\n').forEach((z, i) => {
    if (/^\s*```/.test(z)) { code = !code; return; }
    const m = !code && z.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m) out.push({ heading:m[2], level:m[1].length, position:{ start:{ line:i } } });
  });
  return out;
}
// Wikilinks wie metadataCache.getFileCache(f).links (Steps, 18.12.: Reihenfolge = Links unter Überschriften). Ohne Bilder-Einbettungen.
function verweise(text) {
  const out = []; let code = false;
  text.split('\n').forEach((z, i) => {
    if (/^\s*```/.test(z)) { code = !code; return; }
    if (code) return;
    for (const m of z.matchAll(/(!?)\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g)) if (!m[1])
      out.push({ link:m[2].trim(), original:m[0], displayText:m[3] ?? m[2].trim(), position:{ start:{ line:i, col:m.index } } });
  });
  return out;
}
// Ein Feld im Frontmatter setzen oder entfernen, Zeile für Zeile: Der Rest der Datei bleibt
// Byte für Byte, wie er war. Neu serialisieren hieße Format-Drift (Anführungszeichen,
// Listenform), und Drift scheitert in den Hubs still.
function yamlWert(v) {
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (v == null) return '';
  const t = String(v);
  return /^[\w\-. äöüÄÖÜß]*$/.test(t) && !/^(true|false|null|-?\d+(\.\d+)?)$/.test(t) && t.trim() === t ? t : JSON.stringify(t);
}
function frontmatterAendern(text, fn) {
  let m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) { text = `---\n---\n${text}`; m = text.match(/^---\n([\s\S]*?)\n?---\n?/); }
  const vorher = frontmatter(text).fm, nachher = JSON.parse(JSON.stringify(vorher));
  fn(nachher);
  let zeilen = m[1] ? m[1].split('\n') : [];
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const stelle = k => zeilen.findIndex(z => new RegExp(`^${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`).test(z));
  const ende = i => { let j = i + 1; while (j < zeilen.length && /^\s+-\s|^\s+\S/.test(zeilen[j])) j++; return j; };
  for (const k of new Set([...Object.keys(vorher), ...Object.keys(nachher)])) {
    if (gleich(vorher[k], nachher[k])) continue;
    // Einfache Listen (habits_archiviert) schreibt die App wie Obsidian: eingerückt mit „  - “, leer als [].
    // Verschachteltes (Listen von Objekten, Objekte) bleibt dem Mac vorbehalten.
    const liste = Array.isArray(nachher[k]);
    if ((liste && nachher[k].some(x => x && typeof x === 'object')) || (!liste && nachher[k] && typeof nachher[k] === 'object'))
      throw new Error(`Verschachteltes im Frontmatter (${k}) am Mac ändern`);
    const i = stelle(k);
    if (!(k in nachher)) { if (i >= 0) zeilen.splice(i, ende(i) - i); continue; }
    const z = !liste ? [`${k}: ${yamlWert(nachher[k])}`]
      : nachher[k].length ? [`${k}:`, ...nachher[k].map(x => `  - ${yamlWert(x)}`)] : [`${k}: []`];
    if (i >= 0) zeilen.splice(i, ende(i) - i, ...z); else zeilen.push(...z);
  }
  return `---\n${zeilen.join('\n')}${zeilen.length ? '\n' : ''}---\n` + text.slice(m[0].length);
}
// Wie Dataviews DataArray, soweit die Hubs es benutzen: where · sort(schlüssel, 'asc'|'desc') · array.
const datenArray = arr => ({ where:f => datenArray(arr.filter(f)), array:() => arr.slice(),
  sort:(key = x => x, dir = 'asc') => {
    const v = dir === 'desc' ? -1 : 1;
    return datenArray(arr.slice().sort((a, b) => { const x = key(a), y = key(b);
      return x == null && y == null ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -v : x > y ? v : 0; }));
  },
  map:f => datenArray(arr.map(f)), filter:f => datenArray(arr.filter(f)), forEach:f => arr.forEach(f),
  values:arr, length:arr.length, [Symbol.iterator]:() => arr[Symbol.iterator]() });

function datum(d) {
  const zwei = n => String(n).padStart(2, '0');
  const um = n => { const x = new Date(d); x.setDate(x.getDate() + n); return datum(x); };
  return { year:d.getFullYear(), month:d.getMonth() + 1, day:d.getDate(), weekday:(d.getDay() + 6) % 7 + 1,
    plus:o => um(o?.days || 0), minus:o => um(-(o?.days || 0)), toJSDate:() => new Date(d),
    toFormat:f => f.replace('yyyy', d.getFullYear()).replace('MM', zwei(d.getMonth() + 1)).replace('dd', zwei(d.getDate())),
    toString:() => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}` };
}
// „2026-12-07 1830 YouTube.md“ → Zeitpunkt in ms, „2026-12-07 Skyr.md“ → der Tag, sonst 0.
function zeitAusName(p) {
  const m = p.split('/').pop().match(/^(\d{4})-(\d\d)-(\d\d)(?: (\d\d)(\d\d)\b)?/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
}
function shim(root) {
  const seiten = {};
  const seite = p => {
    if (!dateien[p] || !p.endsWith('.md')) return null;
    if (!seiten[p]) {
      const { fm, body } = frontmatter(dateien[p].text);
      const ab = dateien[p].text.slice(0, dateien[p].text.length - body.length).split('\n').length - 1;
      seiten[p] = { ...fm, file:{ path:p, name:p.split('/').pop().replace(/\.md$/, ''),
        folder:p.split('/').slice(0, -1).join('/'), size:new TextEncoder().encode(dateien[p].text).length,
        // GitHub nennt keine Dateizeiten. Nur zum Sortieren (Küche): aus dem Datum vorn im Namen, sonst 0.
        ctime:zeitAusName(p), mtime:zeitAusName(p),
        lists:datenArray(listen(body, ab)) } };   // wie Dataview: .values ist das Array
    }
    return seiten[p];
  };
  const datei = p => (dateien[p] || bilder[p]) ? { path:p, name:p.split('/').pop(),
    basename:p.split('/').pop().replace(/\.[^.]+$/, ''), extension:p.split('.').pop() } : null;
  const loeschen = async f => {
    if (!dateien[f.path]) return;
    await schreiben({ art:'loeschen', pfad:f.path, sha:(standLies() || {})[f.path]?.sha ?? null });
  };
  const dv = {
    pages: src => { const o = String(src).replace(/^"|"$/g, '');
      return datenArray(Object.keys(dateien).filter(p => p.endsWith('.md') && p.startsWith(o + '/')).sort().map(seite)); },
    page: p => seite(p.endsWith('.md') ? p : p + '.md'),
    current: () => seite(HUB),
    // Nur was die Hubs von Luxon brauchen (Daily Journal: Tag, plus/minus Tage, yyyy-MM-dd, weekday).
    date: w => { const d = w === 'today' || w == null ? new Date() : new Date(w); d.setHours(12, 0, 0, 0); return datum(d); },
    // Dritte Angabe wie Dataview: { cls, attr, container } (Küche: dv.el('div', '', { cls:'kue' })).
    el: (tag, text, o = {}) => { const e = document.createElement(tag); if (text) e.textContent = text;
      if (o.cls) e.className = [].concat(o.cls).join(' ');
      for (const [k, v] of Object.entries(o.attr || {})) e.setAttribute(k, v);
      (o.container || root).appendChild(e); return e; },
    // Wie Dataviews dv.view (Küche, 07.12.): <pfad>.js oder <pfad>/view.js (+ view.css) aus den geladenen Dateien,
    // ausgeführt als async Funktion mit dv und input; app und require wie beim Hub-Block selbst.
    // Die Datei muss in HUB_APP.dateien stehen, sonst gibt es hier nichts zu laden.
    view: async (pfad, input) => {
      const q = String(pfad).replace(/^\/+|\/+$/g, ''), h = APP.ansicht?.[q],
        p = h && dateien[`${h}/view.js`] ? h : q;   // ansicht: eigene Fassung fürs Handy (Küche, 25.12.); beim ersten Start nach dem Update liegt sie noch nicht im Speicher, dann kurz die alte
      const js = [p, `${p}.js`, `${p}/view.js`].find(x => x.endsWith('.js') && dateien[x]);
      if (!js) throw new Error(`${p}: view.js nicht geladen (fehlt in HUB_APP.dateien)`);
      const css = js.endsWith('/view.js') && dateien[js.replace(/js$/, 'css')];
      if (css) { const st = document.createElement('style'); st.textContent = css.text; root.appendChild(st); }
      await new AsyncFunction('dv', 'input', 'app', 'require', dateien[js].text)(dv, input, app, require);
    },
  };
  const app = {
    vault: {
      getAbstractFileByPath: datei,
      getMarkdownFiles: () => Object.keys(dateien).filter(p => p.endsWith('.md')).map(datei),
      read: async f => dateien[f.path]?.text ?? '',
      cachedRead: async f => dateien[f.path]?.text ?? '',
      create: async (p, text) => {
        if (dateien[p]) throw new Error(`${p} gibt es schon`);
        await schreiben({ art:'neu', pfad:p, text }); return datei(p);
      },
      // Fotos (Kitchen Hub, Stufe 3): sofort im Bilder-Speicher, damit der Hub sie gleich zeigt,
      // dann über die Warteschlange zu GitHub — vor dem Eintrag, der auf sie zeigt.
      createBinary: async (p, puffer) => {
        if (bilder[p]) throw new Error(`${p} gibt es schon`);
        const blob = new Blob([puffer], { type: /\.png$/i.test(p) ? 'image/png' : 'image/jpeg' });
        if ('caches' in window) await (await caches.open(`${APP.praefix}-bilder`)).put(`/bild/${pfadUrl(p)}`, new Response(blob));
        bilder[p] = URL.createObjectURL(blob);
        const by = new Uint8Array(puffer); let bin = '';
        for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode(...by.subarray(i, i + 0x8000));
        await schreiben({ art:'bild', pfad:p, b64:btoa(bin) }); return datei(p);
      },
      // Beginnt der neue Text mit dem alten, wird nur angehängt (Cardio, Wiegen): Das verträgt
      // sich mit allem, was der Mac inzwischen angehängt hat. Sonst Umschreiben mit Prüfung.
      modify: async (f, text) => {
        const basis = (dateien[f.path]?.text ?? '').replace(/\s*$/, '');
        if (text.replace(/\s*$/, '') === basis) return;            // nichts geändert, nichts senden
        if (text.startsWith(basis)) return schreiben({ art:'anhang', pfad:f.path, text:text.slice(basis.length) });
        await schreiben({ art:'ersetzen', pfad:f.path, text, sha:(standLies() || {})[f.path]?.sha ?? null });
      },
      process: async (f, fn) => { const neu = fn(dateien[f.path]?.text ?? ''); await app.vault.modify(f, neu); return neu; },
      // GitHub kennt keine leeren Ordner: Der Ordner entsteht mit der ersten Datei darin (Küche: Nachkochen/).
      createFolder: async p => ({ path:p, name:p.split('/').pop(), children:[] }),
      // Papierkorb: Auf GitHub gelöscht ist zurückholbar (die Geschichte bleibt), wie Obsidians .trash.
      trash: loeschen, delete: loeschen,
      getResourcePath: f => bilder[f.path] || '',
      adapter: { getFullPath: p => p },
    },
    fileManager: {
      // Den aktiven Plan stellt nur der Mac um: Er steht im Frontmatter des Hubs selbst.
      processFrontMatter: async (f, fn) => {
        if (f.path === HUB) throw new Error('Plan am Mac umstellen');
        await app.vault.modify(f, frontmatterAendern(dateien[f.path]?.text ?? '', fn));
      },
      trashFile: loeschen,
    },
    metadataCache: {
      getFileCache: f => dateien[f?.path] ? { headings:ueberschriften(dateien[f.path].text), frontmatter:frontmatter(dateien[f.path].text).fm, links:verweise(dateien[f.path].text) } : null,
      // Link → Datei (Küche: Bildpfade ohne Ordner). Erst der genaue Pfad, dann derselbe Dateiname irgendwo.
      getFirstLinkpathDest: link => {
        const n = String(link || '').split('|')[0].replace(/#.*$/, '').trim(); if (!n) return null;
        const alle = [...Object.keys(dateien), ...Object.keys(bilder)];
        const p = [n, `${n}.md`].find(x => alle.includes(x)) || alle.find(x => x.endsWith(`/${n}`) || x.endsWith(`/${n}.md`));
        return p ? datei(p) : null;
      },
    },
    // Am Handy gibt es kein Obsidian: Notizen zeigt der Leser, Befehle laufen ins Leere.
    workspace: {
      getLeaf: () => ({ openFile: f => f && leserOeffnen(f.path) }),
      openLinkText: (link, quelle) => {
        const n = String(link).split('|')[0].replace(/#.*$/, '');
        const p = [n, `${n}.md`, String(quelle || '').replace(/[^/]*$/, '') + `${n}.md`].find(x => dateien[x])
          || Object.keys(dateien).find(x => x.endsWith(`/${n}.md`) || x === `${n}.md`);
        if (p) leserOeffnen(p);
      },
    },
    commands: { executeCommandById: () => false },
    // Wie Obsidian am Handy: Der Kitchen Hub bietet dann statt Claudian die Warteschlange an.
    isMobile: true,
  };
  const require = name => {
    if (name !== 'fs') throw new Error(`Modul ${name} gibt es hier nicht`);
    return { readFileSync: p => { if (dateien[p]) return dateien[p].text; throw new Error(`${p} nicht geladen`); } };
  };
  return { dv, app, require };
}


// ── Leser: Notiz öffnen ─────────────────────────────────────────
// Am Mac öffnet ein Hub Notizen in Obsidian (Rezept antippen → die Rezeptnotiz). Am Handy
// gibt es kein Obsidian, deshalb zeigt die App die Notiz selbst, als Blatt über dem Hub.
// Nur lesen: Die Haken an Zutaten und Schritten sind zum Mitkochen und werden nicht gespeichert.
// Solange das Blatt offen ist, bleibt der Bildschirm an (Wake Lock), sonst geht er beim Kochen aus.
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function bildZu(name) {
  const n = String(name).split('|')[0].trim();
  if (bilder[n]) return bilder[n];
  const k = Object.keys(bilder).find(p => p.split('/').pop() === n.split('/').pop());
  return k ? bilder[k] : null;
}
function zeile(t) {
  return esc(t)
    .replace(/!\[\[([^\]]+)\]\]/g, (m, n) => { const u = bildZu(n.replace(/&amp;/g, '&')); return u ? `<img src="${u}" alt="">` : ''; })
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, (m, n) => n.split('/').pop().replace(/#.*$/, ''))
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/==([^=]+)==/g, '<mark>$1</mark>');
}
function markdown(text) {
  const body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const out = []; let liste = null, tabelle = null, code = null, absatz = [];
  const schliessen = () => {
    if (absatz.length) { out.push(`<p>${absatz.map(zeile).join('<br>')}</p>`); absatz = []; }
    if (liste) { out.push(`</${liste}>`); liste = null; }
    if (tabelle) { out.push(`<div class="le-tab"><table>${tabelle.join('')}</table></div>`); tabelle = null; }
  };
  for (const z of body.split('\n')) {
    if (code !== null) { if (/^\s*```/.test(z)) { out.push(`<pre>${esc(code)}</pre>`); code = null; } else code += z + '\n'; continue; }
    if (/^\s*```/.test(z)) { schliessen(); code = ''; continue; }
    if (/^\s*%%/.test(z) || /^\s*<!--.*-->\s*$/.test(z)) continue;
    let m;
    if (!z.trim()) { schliessen(); continue; }
    if ((m = z.match(/^(#{1,6})\s+(.*)$/))) { schliessen(); const h = Math.min(4, Math.max(2, m[1].length)); out.push(`<h${h}>${zeile(m[2])}</h${h}>`); continue; }
    if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(z)) { schliessen(); out.push('<hr>'); continue; }
    if (/^\s*\|/.test(z)) {
      if (!tabelle) { schliessen(); tabelle = []; }
      if (/^\s*\|?\s*:?-{2,}/.test(z)) continue;
      const zellen = z.trim().replace(/^\||\|$/g, '').split('|').map(c => `<td>${zeile(c.trim())}</td>`);
      tabelle.push(`<tr>${zellen.join('')}</tr>`); continue;
    }
    if ((m = z.match(/^\s*>\s?(.*)$/))) { schliessen(); const c = m[1].replace(/^\[![^\]]+\][-+]?\s*/, ''); if (c) out.push(`<blockquote>${zeile(c)}</blockquote>`); continue; }
    if ((m = z.match(/^(\s*)([-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/))) {
      const art = /\d/.test(m[2]) ? 'ol' : 'ul';
      if (absatz.length || tabelle) { const l = liste; liste = null; schliessen(); liste = l; }
      if (liste !== art) { if (liste) out.push(`</${liste}>`); out.push(`<${art}>`); liste = art; }
      const haken = m[3] !== undefined || art === 'ol';
      out.push(`<li class="${haken ? 'le-hak' : ''}${m[3] && m[3] !== ' ' ? ' an' : ''}" style="margin-left:${Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)) * 16}px">${zeile(m[4])}</li>`);
      continue;
    }
    if (liste || tabelle) schliessen();
    absatz.push(z.trim());
  }
  schliessen(); if (code !== null) out.push(`<pre>${esc(code)}</pre>`);
  return out.join('');
}
// Rezepte (type: recipe) als Kochansicht (10.10.): Zutaten und Zubereitung oben, alles andere
// (Werte, Notizen, Wiegeliste, Info-Kästen) eingeklappt am Ende. Sortiert wird nach Überschrift,
// die Notiz bleibt unverändert. Ohne passende Überschrift zeigt der Leser alles wie bisher.
const KOCHEN = /🛒|🔥|📦|zutaten|zubereitung|bausteine|produkt/i;
function kochteile(text) {
  const body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const teile = []; let akt = { kopf:null, zeilen:[] }, imCode = false;
  for (const z of body.split('\n')) {
    if (/^\s*```/.test(z)) imCode = !imCode;
    if (!imCode && /^#{1,6}\s/.test(z)) { teile.push(akt); akt = { kopf:z, zeilen:[z] }; continue; }
    akt.zeilen.push(z);
  }
  teile.push(akt);
  const koch = teile.filter(t => t.kopf && KOCHEN.test(t.kopf));
  if (!koch.length) return null;
  const rest = teile.filter(t => !koch.includes(t) && !/^#\s/.test(t.kopf || '') && t.zeilen.some(z => z.trim() && !/^#\s/.test(z)));
  const text_ = l => l.map(t => t.zeilen.join('\n')).join('\n\n');
  return { koch:text_(koch), rest:rest.length ? text_(rest) : '' };
}
// `video:` an der Rezeptnotiz (Adresse oder Liste): ein Knopf, der YouTube, TikTok oder Instagram öffnet.
function videoKnoepfe(v) {
  const liste = (Array.isArray(v) ? v : [v]).filter(u => typeof u === 'string' && /^https?:\/\//.test(u.trim()));
  const name = u => /youtu/.test(u) ? 'YouTube' : /tiktok/.test(u) ? 'TikTok' : /instagram/.test(u) ? 'Instagram' : 'Video';
  return liste.length ? `<div class="le-videos">${liste.map(u => `<a class="le-video" href="${esc(u.trim())}" target="_blank" rel="noopener">▶ ${name(u)}</a>`).join('')}</div>` : '';
}
// ── Kochlauf (seit 10.10.) ───────────────────────────────────────────────────
// Rezepte öffnen erst zum Lesen; „Kochen starten“ führt durch Wählen · Vorbereiten · Kochen.
// Die Rechnung (Bausteine, Summen, letzte Wahl) liefert der Hub über window.__kh, die App
// zeichnet nur. Der Stand liegt im Speicher des Handys, nie in der Notiz: Er übersteht den
// Wechsel zu TikTok und verfällt nach „Fertig“ + Schließen oder nach 12 Stunden.
// Warum: MindOS/05 Stack/Context/Decisions/Kochlauf statt statischer Rezeptnotiz.md
const LAUF_DAUER = 12 * 3600 * 1000;
const laufKey = pfad => `${APP.praefix}-lauf:${pfad}`;
function laufLesen(pfad) {
  const l = lies(laufKey(pfad));
  if (!l || Date.now() - l.zeit > LAUF_DAUER) { localStorage.removeItem(laufKey(pfad)); return null; }
  return l;
}
const VORBEREITEN = /🛒|📦|zutaten|bausteine|produkt/i;
const normLauf = t => String(t).toLowerCase().replace(/[-–—]/g, ' ');
// Zeilen, die eine NICHT gewählte Option nennen, fallen aus dem Lauf. Bleibt von einer Liste
// nichts übrig, fällt auch ihre Zwischenüberschrift („**Dazu**“).
function nurGewaehltes(text, gruppen, wahl) {
  const alle = gruppen.flatMap(g => g.optionen), liste = z => /^\s*([-*+]|\d+[.)])\s/.test(z);
  return text.split(/\n\s*\n/).map(block => {
    const zeilen = block.split('\n');
    const rest = zeilen.filter(z => {
      if (!liste(z)) return true;
      const genannt = alle.filter(o => normLauf(z).includes(normLauf(o)));
      return !genannt.length || genannt.some(o => wahl.includes(o));
    });
    return zeilen.some(liste) && !rest.some(liste) && !rest.some(z => /^#{1,6}\s/.test(z)) ? null : rest.join('\n');
  }).filter(b => b !== null).join('\n\n');
}
// Gezeichnet wird mit den Klassen und Symbolen des Hubs (.ep-hero, .ep-makros, .ep-abw, .tg-bst …),
// das Blatt trägt dafür die Klasse .kh. Kein Nachbau: Ändert sich der Dialog, ändert sich der Lauf mit.
function laufMakros(s) {
  const z = (v, g) => s && v != null ? Math.round(v) + (g ? '<small> g</small>' : '') : '–';
  return `<div class="ep-makros${s && s.kcal != null ? '' : ' is-leer'}"><div><b>${z(s && s.kcal)}</b><span>kcal</span></div><div><b>${z(s && s.carbs, 1)}</b><span>Kohlenhydrate</span></div><div class="is-eiw"><b>${z(s && s.protein, 1)}</b><span>Eiweiß</span></div><div><b>${z(s && s.fat, 1)}</b><span>Fett</span></div></div>`;
}
function laufBild(r, bild, wahl, ik) {
  const w = r.klasse === 'Baukasten' ? wahl.filter(Boolean).join(' + ') : '';
  return `<div class="ep-hero${bild ? '' : ' ohne'}"${bild ? ` style="background-image:url('${bild}')"` : ''}><div class="ep-hero-t"><div class="ep-name">${esc(r.name)}</div><div class="kh-card-meta"><span class="ep-klasse">${esc(r.klasse)}</span>${r.dauer ? `<span>${ik.zeit}${esc(r.dauer)} Min</span>` : ''}${w ? `<span class="lauf-wahl">${esc(w)}</span>` : ''}</div></div></div>`;
}
// Beim Kochen zählt die Menge im Topf (Justin, 10.10.): Steht vorn eine Zahl („50 g Haferflocken“),
// wird sie mit den Portionen malgenommen. Steht keine da (Baukasten-Zeilen), kommt die Menge des
// Bausteins dazu („Chicken Stripes … · 600 g“). Makros und Bestandteile bleiben pro Portion.
const zahlDe = x => String(Math.round(x * 100) / 100).replace('.', ',');
function mengenImTopf(text, teile, p) {
  return text.split('\n').map(z => {
    const m = z.match(/^(\s*[-*+]\s+(?:\[[ xX]\]\s+)?)(.*)$/); if (!m) return z;
    const vorn = m[2].match(/^(\d+(?:[.,]\d+)?)(\s*)(.*)$/);
    if (vorn) return p === 1 ? z : m[1] + zahlDe(Number(vorn[1].replace(',', '.')) * p) + vorn[2] + vorn[3];
    const b = teile.find(x => x.n != null && normLauf(m[2]).includes(normLauf(x.name)));
    if (!b) return z;
    return z + ' · ' + (b.schritt ? `${zahlDe(b.n * b.schritt.g * p)} ${b.schritt.e}` : `${zahlDe(b.n * p)}×`);
  }).join('\n');
}
function kochlaufOeffnen(pfad, text, fm, bild, zu) {
  const r = window.__kh.rezept(pfad), ik = window.__kh.ikon || { zeit:'', plus:'+', minus:'−', pfeil:'' };
  const el = document.getElementById('leser');
  let L = laufLesen(pfad);   // { phase, wahl, mengen, haken, offen, zeit }
  let phase = L ? L.phase : 'lesen';
  const speichern = () => { L.zeit = Date.now(); merke(laufKey(pfad), L); };
  const zeichnen = () => {
    const alt = el.querySelector('.le-inhalt'), y = alt ? alt.scrollTop : 0;
    const wahl = L ? L.wahl : r.wahl, mengen = L ? L.mengen : r.mengen;
    let inhalt = laufBild(r, bild, wahl, ik) + laufMakros(r.summe(wahl, mengen)) + videoKnoepfe(fm.video);
    if (phase === 'lesen') {
      const t = kochteile(text) || { koch: text.replace(/^---\n[\s\S]*?\n---\n?/, ''), rest: '' };
      // Rezept-Blatt (15.10.): oben Favorit · Entfernen, darunter groß Eintragen und Kochen. Kochen nur bei Rezepten
      // mit Zubereitung, nie bei Fertig. Was die Knöpfe tun, macht der Hub (window.__kh), die App zeichnet nur.
      const b = window.__kh.blatt?.(pfad);
      const kochbar = !b || (!b.fertig && /🔥|zubereitung/i.test(t.koch));
      inhalt += markdown(t.koch) + (t.rest ? `<details class="le-mehr"><summary>Werte und Notizen</summary>${markdown(t.rest)}</details>` : '')
        + (!b ? '<div class="lf"><button class="kh-dlg-btn kh-prim ep-cta is-voll" data-los>Kochen starten</button></div>'
          // Eine Reihe, eine Höhe (15.10. abends): Favorit und Entfernen als Symbol, dann die Wege mit Wort.
          : `<div class="lf le-fuss"><div class="kk-fz"><button class="kk-ik${b.favorit ? ' is-on' : ''}" data-fav aria-label="Favorit">${(b.favorit ? ik.sternAn : ik.sternAus) || '☆'}</button>`
            + `<button class="kk-ik" data-weg aria-label="${b.archiviert ? 'Zurückholen' : 'Entfernen'}">${(b.archiviert ? ik.archiv : ik.weg) || '✕'}</button>`
            + `${kochbar ? '<button class="kk-zweit" data-ein>Eintragen</button><button class="kk-gross" data-los>Kochen</button>' : '<button class="kk-gross" data-ein>Eintragen</button>'}</div></div>`);
    } else if (phase === 'waehlen') {
      inhalt += r.gruppen.map((g, gi) => {
        const auf = L.offen === gi || (L.offen == null && gi === 0 && !L.wahl.some(Boolean));
        return `<div class="ep-abw${auf ? ' is-auf' : ''}" data-reihe="${gi}" role="button"><span class="l">${esc(g.name)}</span><span class="w${L.wahl[gi] ? '' : ' leer'}">${esc(L.wahl[gi] || 'keine')}</span>${ik.pfeil}</div>`
          + (auf ? `<div class="ep-chips">${g.optionen.map(o => `<div class="ml-pp-opt${L.wahl[gi] === o ? ' is-sel' : ''}" data-g="${gi}" data-o="${esc(o)}" role="button">${esc(o)}</div>`).join('')}</div>` : '');
      }).join('');
      const tl = r.teile(L.wahl, L.mengen);
      if (Array.isArray(tl) && tl.length) inhalt += '<div class="kh-pp-lbl" style="margin:18px 0 6px 2px">Bestandteile</div><div class="tg-bst">' + tl.map(b => {
        const sch = b.schritt, menge = b.n == null ? (sch ? `? ${sch.e}` : '?') : (sch ? `${Math.round(b.n * sch.g * 100) / 100} ${sch.e}` : b.n);
        return `<div class="tg-bst-z${b.n == null ? ' is-offen' : ''}"><div class="tg-bst-n">${esc(b.name)}</div><div class="ep-step"><span data-m="${esc(b.name)}" data-d="-1" role="button" aria-label="Weniger">${ik.minus}</span><span class="z">${esc(menge)}</span><span data-m="${esc(b.name)}" data-d="1" role="button" aria-label="Mehr">${ik.plus}</span></div><div class="tg-bst-k">${b.n == null ? 'Menge?' : b.kcal == null ? '' : Math.round(b.kcal * b.n) + ' kcal'}</div></div>`;
      }).join('') + '</div>';
      // Meal Prep (10.10.): Wie viele Portionen entstehen? Eine wird gegessen, der Rest geht nach „Zuerst“.
      const p = L.portionen || 1;
      inhalt += `<div class="kh-pp-lbl lauf-port-l">Gekocht für</div><div class="ep-port"><div class="ep-step lauf-port"><span data-port="-1" role="button" aria-label="Weniger">${ik.minus}</span><span class="z">${p}</span><span data-port="1" role="button" aria-label="Mehr">${ik.plus}</span></div><span class="lauf-port-w">${p === 1 ? 'Portion' : 'Portionen'}</span></div>`;
      inhalt += '<div class="lf"><button class="kh-dlg-btn kh-prim ep-cta is-voll" data-weiter>Weiter</button></div>';
    } else {
      const t = kochteile(nurGewaehltes(text, r.gruppen, L.wahl));
      const tl = r.teile(L.wahl, L.mengen), p = L.portionen || 1;
      let n = 0;
      inhalt += t.koch.split(/\n(?=#{1,6}\s)/).map(a => {
        const art = VORBEREITEN.test(a.split('\n')[0]) ? 'v' : 'k';
        if (art === 'v') a = mengenImTopf(a, Array.isArray(tl) ? tl : [], p);
        return markdown(a).replace(/<li class="le-hak/g, () => `<li data-n="${n++}" data-art="${art}" class="le-hak`);
      }).join('') + '<div id="lf"></div>';
    }
    // ‹ = einen Schritt zurück (Kochen → Wählen → Lesen); zurück beim Lesen beendet den Lauf.
    // ✕ = nur pausieren: Der Lauf bleibt, bis er fertig, abgebrochen oder 12 Stunden alt ist.
    const zurueck = phase === 'lesen' ? '' : `<button class="kh-close" data-zurueck aria-label="Zurück">${ik.zurueck || '‹'}</button>`;
    el.innerHTML = `<div class="le-blatt kh lauf" role="dialog" aria-modal="true"><div class="ep-kopf lauf-kopf">${zurueck}${phase === 'lesen' ? '<span style="flex:1"></span>' : '<div class="kf"></div>'}<button class="kh-close" data-zu aria-label="Schließen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div><div class="le-inhalt">${inhalt}</div></div>`;
    el.querySelector('.le-inhalt').scrollTop = y;
    el.querySelector('[data-zu]').onclick = schliessen;
    if (phase === 'kochen') { el.querySelectorAll('li[data-n]').forEach(li => li.classList.toggle('an', L.haken.includes(li.dataset.n))); balken(false); }
    else if (phase === 'waehlen') balken(false, true);
  };
  // Zwei Balken neben dem ✕. Wird einer voll, leuchtet er kurz auf; der nächste offene Schritt steht groß.
  let voll = { v:false, k:false };
  const balken = (lebendig, leer) => {
    const alle = [...el.querySelectorAll('li[data-n]')];
    const zahl = art => { const l = alle.filter(li => li.dataset.art === art); return { n: leer ? 0 : l.filter(li => L.haken.includes(li.dataset.n)).length, von: leer ? 1 : l.length }; };
    const v = zahl('v'), k = zahl('k'), vV = !leer && v.n === v.von, kV = !leer && k.n === k.von;
    const bV = lebendig && vV && !voll.v, bK = lebendig && kV && !voll.k;
    voll = { v:vV, k:kV };
    el.querySelector('.kf').innerHTML = [['Vorbereiten', v, vV, bV], ['Kochen', k, kV, bK]].filter(x => x[1].von).map(([l, x, ok, b]) =>
      `<div class="kf-teil${ok ? ' voll' : ''}${b ? ' blitz' : ''}"><div class="kf-l">${l}${ok ? ' ✓' : ''}</div><div class="kf-spur"><div class="kf-fuell" style="width:${x.n / x.von * 100}%"></div></div></div>`).join('');
    if (leer) return;
    alle.forEach(li => li.classList.remove('jetzt'));
    if (vV) alle.find(li => li.dataset.art === 'k' && !L.haken.includes(li.dataset.n))?.classList.add('jetzt');
    const fertig = vV && kV, fuss = el.querySelector('#lf');
    const p = (L && L.portionen) || 1;
    fuss.className = fertig ? 'lf' : '';
    fuss.innerHTML = !fertig ? '' : p > 1
      ? `<button class="kh-dlg-btn kh-prim ep-cta is-voll" data-eintragen>1 gegessen · ${p - 1} in Zuerst</button><button class="kh-dlg-btn kh-prim ep-cta lauf-zweit" data-ablegen>Alle ${p} in Zuerst</button>`
      : '<button class="kh-dlg-btn kh-prim ep-cta is-voll" data-eintragen>Als gegessen eintragen</button>';
    if (L) { L.fertig = fertig; speichern(); }
  };
  // Nach „Fertig“ ist der Lauf vorbei: Schließen räumt ihn ab.
  const schliessen = () => { if (L && L.fertig) localStorage.removeItem(laufKey(pfad)); zu(); };
  el.onclick = e => {
    if (e.target === el) return schliessen();
    const t = e.target.closest('[data-los],[data-weiter],[data-zurueck],[data-reihe],[data-g],[data-m],[data-port],[data-eintragen],[data-ablegen],[data-fav],[data-weg],[data-ein],li[data-n]'); if (!t) return;
    // Fuß des Rezept-Blatts (15.10.)
    if (t.dataset.fav != null) {
      if (t.dataset.busy) return; t.dataset.busy = '1';
      const an = !t.classList.contains('is-on'), zeig = x => { t.classList.toggle('is-on', x); t.innerHTML = x ? ik.sternAn : ik.sternAus; };
      zeig(an);
      return window.__kh.favorit(pfad).catch(err => { console.error('Favorit:', err); zeig(!an); }).finally(() => { delete t.dataset.busy; });
    }
    if (t.dataset.weg != null) {
      if (!window.__kh.blatt?.(pfad)?.archiviert) { zu(); return window.__kh.entfernen(pfad); }
      if (t.dataset.busy) return; t.dataset.busy = '1';
      return window.__kh.zurueckholen(pfad).then(() => { t.innerHTML = ik.weg || '✕'; t.setAttribute('aria-label', 'Entfernen'); }).catch(err => console.error('Zurückholen:', err)).finally(() => { delete t.dataset.busy; });
    }
    if (t.dataset.ein != null) { zu(); return window.__kh.eintragenBlatt(pfad); }
    if (t.dataset.port != null) { const n = (L.portionen || 1) + Number(t.dataset.port); if (n >= 1 && n <= 12) L.portionen = n; speichern(); return zeichnen(); }
    if (t.dataset.zurueck != null) {
      if (phase === 'kochen') { phase = L.phase = 'waehlen'; speichern(); el.querySelector('.le-inhalt').scrollTop = 0; return zeichnen(); }
      // Zurück zum Lesen beendet den Lauf. Sind schon Haken gesetzt, erst beim zweiten Tipp (wie „Eingekauft“).
      if (L.haken.length && !t.classList.contains('scharf')) {
        t.classList.add('scharf'); t.textContent = 'Abbrechen';
        setTimeout(() => { if (t.isConnected) { t.classList.remove('scharf'); t.innerHTML = ik.zurueck || '‹'; } }, 3000);
        return;
      }
      localStorage.removeItem(laufKey(pfad)); L = null; phase = 'lesen';
      el.querySelector('.le-inhalt').scrollTop = 0; return zeichnen();
    }
    if (t.dataset.los != null) {
      L = { phase:'waehlen', wahl:[...r.wahl], mengen:{ ...r.mengen }, haken:[], offen:null };
      phase = L.phase = 'waehlen'; L.portionen = r.portionen || 1; speichern();
      el.querySelector('.le-inhalt').scrollTop = 0; return zeichnen();
    }
    if (t.dataset.weiter != null) { phase = L.phase = 'kochen'; speichern(); el.querySelector('.le-inhalt').scrollTop = 0; return zeichnen(); }
    if (t.dataset.reihe != null) { const gi = +t.dataset.reihe; L.offen = L.offen === gi ? null : gi; speichern(); return zeichnen(); }
    if (t.dataset.g != null) { const gi = +t.dataset.g; L.wahl[gi] = L.wahl[gi] === t.dataset.o ? null : t.dataset.o; L.offen = null; speichern(); return zeichnen(); }
    if (t.dataset.m != null) {
      const b = (r.teile(L.wahl, L.mengen) || []).find(x => x.name === t.dataset.m); if (!b) return;
      const n = (b.n == null ? 0 : b.n) + Number(t.dataset.d);
      if (n >= 0) L.mengen[b.name] = n; speichern(); return zeichnen();
    }
    if (t.dataset.ablegen != null) {
      const { wahl, mengen } = L, n = L.portionen || 1;
      localStorage.removeItem(laufKey(pfad)); L = null; zu();
      return window.__kh.ablegen(pfad, wahl, mengen, n);
    }
    if (t.dataset.eintragen != null) {
      const L0 = L, { wahl, mengen } = L;
      localStorage.removeItem(laufKey(pfad)); L = null; zu();
      return window.__kh.eintragen(pfad, wahl, mengen, { rest: (L0.portionen || 1) - 1 });
    }
    const k = t.dataset.n, i = L.haken.indexOf(k);
    i < 0 ? L.haken.push(k) : L.haken.splice(i, 1);
    t.classList.toggle('an', i < 0); balken(true);
  };
  zeichnen();
  if (phase === 'kochen') voll = { v:false, k:false }, balken(false);
}

let wachSperre = null;
async function leserOeffnen(pfad) {
  const d = dateien[pfad]; if (!d) return;
  document.getElementById('leser')?.remove();
  const { fm } = frontmatter(d.text);
  const titelbild = typeof fm.banner === 'string' ? bilder[fm.banner] : null;
  const teile = fm.type === 'recipe' ? kochteile(d.text) : null;
  const inhalt = (fm.type === 'recipe' ? videoKnoepfe(fm.video) : '') + (teile
    ? markdown(teile.koch) + (teile.rest ? `<details class="le-mehr"><summary>Werte und Notizen</summary>${markdown(teile.rest)}</details>` : '')
    : markdown(d.text));
  const el = document.createElement('div'); el.id = 'leser';
  el.innerHTML = `<div class="le-blatt" role="dialog" aria-modal="true">
    <div class="le-kopf"><b>${esc(pfad.split('/').pop().replace(/\.md$/, ''))}</b><button class="le-zu" aria-label="Schließen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>
    <div class="le-inhalt">${titelbild ? `<img class="le-banner" src="${titelbild}" alt="">` : ''}${inhalt}</div></div>`;
  document.body.appendChild(el); document.body.classList.add('le-offen');
  const zu = () => { el.remove(); document.body.classList.remove('le-offen'); wachSperre?.release().catch(() => {}); wachSperre = null; };
  // Rezepte mit Zutaten oder Zubereitung laufen als Kochlauf, sobald der Hub seine Rechnung anbietet.
  // Seit 15.10. jedes Rezept (auch ohne passende Überschriften): Der Leser ist das Rezept-Blatt mit Favorit, Entfernen, Eintragen.
  if (fm.type === 'recipe' && window.__kh?.rezept(pfad)) kochlaufOeffnen(pfad, d.text, fm, titelbild, zu);
  else {
    el.querySelector('.le-zu').onclick = zu;
    el.addEventListener('click', e => { if (e.target === el) zu(); const li = e.target.closest('.le-hak'); if (li) li.classList.toggle('an'); });
  }
  try { wachSperre = await navigator.wakeLock?.request('screen'); } catch {}
}
// Kommt die App zurück in den Vordergrund, gibt iOS die Sperre frei: neu anfordern, solange das Blatt offen ist.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !document.getElementById('leser')) return;
  try { wachSperre = await navigator.wakeLock?.request('screen'); } catch {}
});

// ── Hub ausführen ───────────────────────────────────────────────
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const hubEl = document.getElementById('hub');
let laeuft = false, nochmal = false, zeitplan = null;

async function hubStarten() {
  if (laeuft) { nochmal = true; return; }
  laeuft = true;
  try {
    // Eine App ohne Obsidian-Notiz (Finanzen, 30.12.) nennt als Hub gleich ihre Code-Datei.
    const code = HUB.endsWith('.js') ? dateien[HUB]?.text : (dateien[HUB]?.text.match(/^```dataviewjs[^\n]*\n([\s\S]*?)^```\s*$/m) || [])[1];
    if (!code) { hubEl.innerHTML = `<div class="ta-fehler">${HUB_NAME} nicht gefunden.</div>`; return; }
    const root = document.createElement('div');
    hubEl.style.minHeight = '';   // Sperre der Suche (s. tastatur) fällt mit dem alten Feld weg
    hubEl.replaceChildren(root);
    const { dv, app, require } = shim(root);
    try { await new AsyncFunction('dv', 'app', 'require', code)(dv, app, require); }
    catch (e) { console.error(e); root.insertAdjacentHTML('beforeend', `<div class="ta-fehler">Der Hub-Code ist abgestürzt: ${String(e.message || e).replace(/</g, '&lt;')}</div>`); }
    if (APP.rad) zahlenfelder(root);
    // Was eine App am fertigen Hub fürs Handy umstellt (z. B. Symbol über Wort in der Leiste).
    try { APP.nachStart?.(root); } catch (e) { console.warn('nachStart', e); }
  } finally {
    laeuft = false;
    if (nochmal) { nochmal = false; hubStarten(); }
  }
}
// Wie Obsidian: Nach einem Schreibvorgang baut sich der Block kurz danach neu auf.
// Steht noch ein Dialog mit seiner Meldung offen („… eingetragen“), wartet der Neuaufbau, bis er
// zu ist, höchstens 1,6 s (11.10.). Vorher riss er den Dialog nach 60 ms weg, die Meldung war nie
// zu sehen, und das Eintragen wirkte wie ein Abbruch. Welcher Dialog zählt, sagt APP.wartet.
// Küche (26.12.): Liegt inzwischen ein Blatt offen, das der Hub nach dem Neuaufbau nicht wieder öffnet (Eintragen, Einplanen, Bearbeiten …), wartet der Neuaufbau,
// bis es zu ist. Vorher riss er es samt Auswahl und Text weg: gut eine Sekunde nach jedem Speichern und beim Zurückkommen in die App. Welches zählt, sagt der Hub selbst.
const neuStarten = () => {
  clearTimeout(zeitplan);
  const bis = Date.now() + 1600;
  const versuch = () => { if ((APP.wartet?.() && Date.now() < bis) || window.__hubHaelt?.()) zeitplan = setTimeout(versuch, 100); else hubStarten(); };
  zeitplan = setTimeout(versuch, 60);
};

// ── Tastatur am iPhone (11.10.) ─────────────────────────────────
// Die Tastatur verkleinert nur den sichtbaren Ausschnitt, nicht die Seite. Zwei Folgen beim Suchen:
// 1. Ein Blatt, das unten klebt (Dialog), schrumpft beim Filtern von oben, das Suchfeld rutscht
//    hinter die Tastatur. Dagegen: Höhe und Lage des sichtbaren Ausschnitts als --vv-h/--vv-o
//    und die Klasse `tastatur`; die mobil.css einer App setzt das Blatt damit fest.
// 2. Wird die Seite beim Filtern kürzer, springt das Scrollen zurück und das Feld wandert mit.
//    Dagegen: Solange ein Textfeld im Hub den Fokus hat, behält der Hub seine Höhe.
if (window.visualViewport) {
  const vv = window.visualViewport, wurzel = document.documentElement;
  const messen = () => {
    wurzel.style.setProperty('--vv-h', `${vv.height}px`);
    wurzel.style.setProperty('--vv-o', `${vv.offsetTop}px`);
    const war = wurzel.classList.contains('tastatur'), ist = wurzel.clientHeight - vv.height > 120;
    wurzel.classList.toggle('tastatur', ist);
    // Tastatur zu: Safari ließ die Seite dort stehen, wohin es sie fürs Tippen geschoben hatte, auch über ihr Ende
    // hinaus (Journal, gemessen 14.10.: y 152 bei einer Seite ohne Scrollweg). Dann zurück an den Rand der Seite.
    if (war && !ist) setTimeout(() => { const max = Math.max(0, wurzel.scrollHeight - innerHeight); if (scrollY > max) scrollTo(0, max); }, 120);
  };
  vv.addEventListener('resize', messen); vv.addEventListener('scroll', messen); messen();
}
const textfeld = t => t?.matches?.('input:not([type]), input[type=text], input[type=search], textarea');
// Feld im Blatt über die Tastatur holen (13.10., Justin: Portionen-Feld lag hinter der Tastatur). Das Blatt rückt zwar über
// die Tastatur (html.tastatur), scrollt aber nicht von selbst zum Feld. Deshalb nach dem Aufgehen der Tastatur das Feld
// in die Mitte seines scrollbaren Bereichs holen, ohne die Seite dahinter zu bewegen.
// Bei mehrzeiligen Feldern zählt die Zeile mit dem Cursor, nicht das ganze Feld (26.12., Küche: wuchs ein Schritt über den sichtbaren Teil hinaus, lag die getippte Zeile
// hinter der Tastatur). Safari sagt nicht, wo der Cursor steht, deshalb misst eine unsichtbare Kopie des Texts mit denselben Maßen.
const tippStelle = el => {
  const r = el.getBoundingClientRect(); if (el.tagName !== 'TEXTAREA') return r;
  const c = getComputedStyle(el), k = document.createElement('div'), p = document.createElement('span');
  ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'textIndent', 'textTransform'].forEach(x => { k.style[x] = c[x]; });
  Object.assign(k.style, { position:'fixed', left:'0', top:'0', visibility:'hidden', boxSizing:'border-box', width:`${el.offsetWidth}px`, whiteSpace:'pre-wrap', overflowWrap:'break-word' });
  k.textContent = el.value.slice(0, el.selectionEnd); p.textContent = '\u200b'; k.append(p); document.body.append(k);
  const a = p.getBoundingClientRect(), b = k.getBoundingClientRect(), top = r.top + a.top - b.top - el.scrollTop; k.remove();
  return { top, bottom:top + a.height, height:a.height };
};
const feldZeigen = el => {
  if (!el?.isConnected || document.activeElement !== el) return;
  let sc = el.parentElement;
  while (sc && !(['auto', 'scroll'].includes(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)) sc = sc.parentElement;
  if (!sc || sc === document.documentElement || sc === document.body) return;
  const r = tippStelle(el), b = sc.getBoundingClientRect(), sichtbarUnten = Math.min(b.bottom, (window.visualViewport?.offsetTop || 0) + (window.visualViewport?.height || innerHeight));
  if (r.top >= b.top + 8 && r.bottom <= sichtbarUnten - 8) return;
  sc.scrollTop += r.top - b.top - ((sichtbarUnten - b.top) / 2 - r.height / 2);
};
const imBlatt = el => el.matches?.('input, textarea') && el.closest('#ml-prep-inner, #tr-dlg, #leser .le-blatt, .kue .blatt, .kue .lauf, .trn .blatt, .trn .lauf, .crx .blatt, .steps-ebene .sh-blatt, .fin .blatt');
document.addEventListener('focusin', e => { const el = e.target; if (imBlatt(el)) [80, 350, 700].forEach(ms => setTimeout(() => feldZeigen(el), ms)); });
document.addEventListener('input', e => { const el = e.target; if (imBlatt(el)) requestAnimationFrame(() => feldZeigen(el)); });
hubEl.addEventListener('focusin', e => { if (textfeld(e.target)) hubEl.style.minHeight = `${hubEl.offsetHeight}px`; });
// Losgelassen wird verzögert: Verliert das Feld den Fokus, weil ein Treffer angetippt wird, darf die
// Seite nicht unter dem Finger springen, sonst landet der Tipp daneben.
hubEl.addEventListener('focusout', e => {
  if (textfeld(e.target)) setTimeout(() => { if (!textfeld(document.activeElement)) hubEl.style.minHeight = ''; }, 500);
});

// Am Handy keine Tastatur für die Sätze, sondern das Rad (Wdh × kg). Die Felder bleiben die des Hubs,
// das Rad füllt sie nur. Sonst (Notiz, Cardio, Wiegen) die Zahlentastatur statt der vollen.
function zahlenfelder(root) {
  const setzen = () => {
    root.querySelectorAll('.tr-satz .tr-in').forEach(i => { i.readOnly = true; i.inputMode = 'none'; });
    root.querySelectorAll('.g-g:not([readonly])').forEach(i => { i.inputMode = 'decimal'; });
  };
  setzen(); new MutationObserver(setzen).observe(root, { childList:true, subtree:true });
}

// ── Rad ─────────────────────────────────────────────────────────
// Drei Walzen, die beim Scrollen einrasten: Wdh × ganze kg , Nachkomma (,00 ,25 ,50 ,75 — seit 12.10.,
// vorher eine Walze im 1,25er-Raster). Das Scrollen macht das iPhone selbst, deshalb fühlen sich Schwung
// und Einrasten an wie in einer echten App. Kein Ticken: Web-Apps dürfen den Vibrationsmotor nicht ansprechen.
// Satz für Satz (seit 12.10.): ✓ hakt den Satz im Hub ab (window.__th), danach steht das Rad auf dem
// nächsten offenen Satz. Kein Abdunkeln, kein Schließen beim Danebentippen: Die Zeile darüber läuft beim
// Drehen mit, und ein anderer Satz lässt sich direkt antippen.
const ZEILE = 44;
const WDH = ['', ...Array.from({ length:40 }, (_, i) => String(i + 1))];
const KG_GANZ = ['', ...Array.from({ length:301 }, (_, i) => String(i))];   // 0 … 300 kg
const KG_REST = ['00', '25', '50', '75'];
const RAD_IC = {
  zu:   '<path d="M6 9l6 6 6-6"/>',
  skip: '<path d="M4 15a8 8 0 0 1 15-3.5"/><path d="M20 6v6h-6"/><circle cx="12" cy="17" r="1.4"/>',
  // Mülleimer seit 13.10. mit Deckelgriff und rundem Korb, dünner gezeichnet (mobil.css): Der alte wirkte wie ein Klotz.
  weg:  '<path d="M3.5 6.5h17"/><path d="M8.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h4.4c.7 0 1.3.6 1.3 1.3v1.7"/><path d="M5.8 6.5l.9 12.6c.1 1 .9 1.9 2 1.9h6.6c1.1 0 1.9-.9 2-1.9l.9-12.6"/><path d="M10 10.5v6.5M14 10.5v6.5"/>',
  ok:   '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const radIc = n => `<svg viewBox="0 0 24 24">${RAD_IC[n]}</svg>`;
let rad = null;

function radSchliessen() { rad?.el.remove(); rad = null; document.documentElement.classList.remove('rad-auf'); }

function radOeffnen(zeile) {
  radSchliessen();
  if (!zeile) return;
  const u = zeile.dataset.u, s = zeile.dataset.s, th = window.__th;
  const sel = `#tr-dlg .tr-satz[data-u="${u}"][data-s="${s}"]`;
  const finde = () => (u != null ? document.querySelector(sel) : null) || (zeile.isConnected ? zeile : null);
  if (th && u != null) th.waehle(+u, +s);
  const z0 = finde(); if (!z0) return;
  const wIn = z0.querySelector('.g-w'), gIn = z0.querySelector('.g-g');
  const gJetzt = gIn.value.trim().replace(',', '.');
  const g = gJetzt === '' || isNaN(+gJetzt) ? null : +gJetzt;
  const ganz = g == null ? '' : String(Math.floor(g));
  const rest = g == null ? '00' : String(Math.round((g - Math.floor(g)) * 100)).padStart(2, '0');
  // Werte außerhalb des Rasters (Maschine mit 84,5 kg, über 300 kg) bleiben wählbar: Sie kommen dazu.
  const ganze = ganz === '' || KG_GANZ.includes(ganz) ? KG_GANZ : [...KG_GANZ, ganz].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a - b));
  const reste = KG_REST.includes(rest) ? KG_REST : [...KG_REST, rest].sort();
  const fertig = z0.classList.contains('fertig'), extra = z0.dataset.extra === '1' && th?.loeschen;
  const nr = u != null ? +s + 1 : [...z0.parentElement.querySelectorAll('.tr-satz')].indexOf(z0) + 1;
  const name = z0.dataset.name || z0.closest('.tr-ue')?.querySelector('.tr-ue-kopf b')?.textContent || '';
  const el = document.createElement('div');
  el.id = 'rad';
  el.innerHTML = `<div class="rad-blatt">
    <div class="rad-kopf"><button class="rad-knopf rad-zu" aria-label="Schließen">${radIc('zu')}</button>
      <div><b>Satz ${nr}${fertig ? ' bearbeiten' : ''}</b><span>${name}</span></div>
      ${extra ? `<button class="rad-knopf rad-loeschen" aria-label="Satz löschen">${radIc('weg')}</button>`
        : th ? (fertig ? `<button class="rad-knopf rad-weg" aria-label="Zurücknehmen">${radIc('weg')}</button>`
        : `<button class="rad-knopf rad-skip" aria-label="Überspringen">${radIc('skip')}</button>`) : ''}
      <button class="rad-ok" aria-label="Fertig">${radIc('ok')}</button></div>
    <div class="rad-walzen"><div class="rad-band"></div>
      <div class="rad-walze" data-f="w">${WDH.map(v => `<div>${v || '–'}</div>`).join('')}</div>
      <div class="rad-mal">×</div>
      <div class="rad-walze kg" data-f="ganz">${ganze.map(v => `<div>${v || '–'}</div>`).join('')}</div>
      <div class="rad-komma">,</div>
      <div class="rad-walze rest" data-f="rest">${reste.map(v => `<div>${v}</div>`).join('')}</div>
      <div class="rad-einheit">kg</div></div></div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('rad-auf');
  rad = { el, finde };
  const walzen = { w:[WDH, wIn.value.trim()], ganz:[ganze, ganz], rest:[reste, rest] };
  const wert = f => { const walze = el.querySelector(`[data-f="${f}"]`), werte = walzen[f][0];
    return werte[Math.min(werte.length - 1, Math.max(0, Math.round(walze.scrollTop / ZEILE)))]; };
  // Schreibt in die Felder des Hubs und meldet es ihm („input“), damit sein Stand mitläuft.
  const uebernehmen = () => {
    const z = finde(); if (!z) return;
    const wv = wert('w'), gv = wert('ganz'), rv = wert('rest');
    z.querySelector('.g-w').value = wv;
    z.querySelector('.g-g').value = gv === '' ? '' : String(+`${gv}.${rv}`).replace('.', ',');
    z.querySelector('.g-w').dispatchEvent(new Event('input', { bubbles:true }));
  };
  for (const [f, [werte, jetzt]] of Object.entries(walzen)) {
    const walze = el.querySelector(`[data-f="${f}"]`);
    walze.scrollTop = Math.max(0, werte.indexOf(jetzt)) * ZEILE;
    let t = null;
    walze.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(uebernehmen, 90); }, { passive:true });
  }
  // Seit 14.10. (Justin): Das Rad geht nach jedem Satz zu und öffnet sich nur per Tipp auf eine Zeile, nie von selbst.
  // Den nächsten Satz markiert der Hub, er öffnet ihn nicht.
  el.querySelector('.rad-zu').onclick = radSchliessen;
  el.querySelector('.rad-ok').onclick = () => {
    uebernehmen();
    if (th && u != null) th.fertig(+u, +s);
    radSchliessen();
  };
  el.querySelector('.rad-skip')?.addEventListener('click', () => { th.aus(+u, +s); radSchliessen(); });
  el.querySelector('.rad-weg')?.addEventListener('click', () => { th.zurueck(+u, +s); radSchliessen(); });
  el.querySelector('.rad-loeschen')?.addEventListener('click', () => { th.loeschen(+u, +s); radSchliessen(); });
  // Den Satz über das Blatt holen, falls es ihn verdeckt.
  requestAnimationFrame(() => {
    const z = finde(), dlg = document.getElementById('tr-dlg'); if (!z || !dlg) return;
    const unten = z.getBoundingClientRect().bottom, kante = el.querySelector('.rad-blatt').getBoundingClientRect().top;
    if (unten > kante - 12) dlg.scrollBy({ top:unten - kante + 28, behavior:'smooth' });
  });
}
hubEl.addEventListener('click', e => {
  if (!APP.rad) return;
  // Abschließen öffnet im Hub einen Dialog über dem Lauf (seit 13.10.): Das Rad geht dafür zu.
  if (e.target.closest('#tr-abschl, #tr-verwerfen, [data-abschl]')) return radSchliessen();
  const z = e.target.closest('.tr-satz');
  // Der Kreis hakt im Hub ab (seit 13.10.). Das Rad folgt nicht (seit 14.10.), nur ein Satz ohne Werte öffnet es, weil dort nichts abzuhaken ist.
  if (z && e.target.closest('.nr')) {
    const u = z.dataset.u, s = z.dataset.s;
    setTimeout(() => {
      const a = document.querySelector('#tr-dlg .tr-satz.aktiv'); if (!a) return radSchliessen();
      const leer = !a.querySelector('.g-w')?.value && !a.querySelector('.g-g')?.value, selbe = a.dataset.u === u && a.dataset.s === s;
      if (leer && selbe && !a.classList.contains('fertig')) radOeffnen(a); else radSchliessen();
    });
    return;
  }
  if (z && !e.target.closest('.ok, .weg')) return radOeffnen(z);
  // Hat der Hub neu gezeichnet (Seite, Auslassen, Abschließen) und gibt es den Satz nicht mehr, geht das Rad zu.
  setTimeout(() => { if (rad && (!rad.finde() || rad.finde().classList.contains('aus'))) radSchliessen(); });
});

// ── Statuszeile: nur, wenn es etwas zu sagen gibt ───────────────
const statusEl = document.getElementById('status');
let offline = false, ladeFehler = '';
function status() {
  const w = lies(K_WARTE) || [], fehler = w.find(o => o.fehler), nicht = lies(K_NICHT) || [];
  const stand = lies(K_STAND);
  const letzter = nicht[nicht.length - 1];
  const text = nicht.length ? `Nicht übernommen: ${[...new Set(nicht.map(n => dateiName(n.pfad)))].join(', ')} — ${letzter.grund || 'am Mac geändert'}. Tippen zum Ausblenden.`
    : fehler ? `Eintrag hängt: ${fehler.fehler}`
    : w.length && offline ? `${w.length} ${w.length === 1 ? 'Eintrag wartet' : 'Einträge warten'} auf Netz`
    : offline && ladeFehler ? `Laden fehlgeschlagen: ${ladeFehler}`
    : offline ? `Offline · Stand ${stand ? new Date(stand).toLocaleString('de-DE', { weekday:'short', hour:'2-digit', minute:'2-digit' }) : 'unbekannt'}`
    : '';
  statusEl.textContent = text;
  statusEl.className = text ? 'an' + (fehler || nicht.length ? ' fehler' : '') : '';
}
// Ausblenden heißt nicht löschen: Die Fassungen bleiben unter <praefix>-nicht-alt liegen.
statusEl.addEventListener('click', () => {
  const nicht = lies(K_NICHT) || []; if (!nicht.length) return;
  merke(K_NICHT + '-alt', [...(lies(K_NICHT + '-alt') || []), ...nicht].slice(-20));
  localStorage.removeItem(K_NICHT); status();
});

// ── Einrichten: einmal den Schlüssel eintragen ──────────────────
function einrichten(meldung = '') {
  const k = lies(K_KONF) || { repo:'kuyajstn/MindOS', branch:'main', token:'' };
  document.getElementById('einrichten').hidden = false;
  hubEl.hidden = true;
  const f = document.getElementById('ein-form');
  f.repo.value = k.repo; f.token.value = '';
  document.getElementById('ein-meldung').textContent = meldung;
  f.onsubmit = async e => {
    e.preventDefault();
    const neu = { repo:f.repo.value.trim(), branch:'main', token:f.token.value.trim() };
    const knopf = f.querySelector('button'); knopf.disabled = true; knopf.textContent = 'Prüfe …';
    merke(K_KONF, neu);
    try {
      if (!await gh(HUB)) throw new Error(`${HUB_NAME} im Repo nicht gefunden`);
      document.getElementById('einrichten').hidden = true; hubEl.hidden = false;
      await start();
    } catch (err) {
      localStorage.removeItem(K_KONF);
      document.getElementById('ein-meldung').textContent =
        err.status === 401 ? 'Der Schlüssel stimmt nicht.' : err.status === 404 || err.status === 403
        ? 'Kein Zugriff aufs Repo. Hat der Schlüssel „Contents: Read and write“ für MindOS?' : (err.message || 'Kein Netz?');
    } finally { knopf.disabled = false; knopf.textContent = 'Verbinden'; }
  };
}

// ── Start ───────────────────────────────────────────────────────
async function laden() {
  try {
    offline = false; ladeFehler = '';
    const geaendert = await aktualisieren();
    await warteschlangeAbarbeiten();
    zusammensetzen();
    const n = Object.keys(bilder).length;
    await bilderBereitlegen(true);
    return geaendert || Object.keys(bilder).length !== n;
  } catch (e) {
    if (e instanceof HttpFehler && e.status === 401) { einrichten('Der Schlüssel ist abgelaufen oder wurde zurückgezogen.'); return false; }
    // Kein Netz meldet fetch als TypeError, alles andere ist ein echter Fehler und wird genannt (18.12.: „offline“ verdeckte einen vollen Speicher).
    offline = true; ladeFehler = e instanceof TypeError ? '' : e instanceof HttpFehler ? `GitHub ${e.status} ${e.message}` : (e.name === 'QuotaExceededError' ? 'Speicher voll' : e.message || String(e));
    console.warn(e); return false;
  } finally { status(); }
}

async function start() {
  await standLaden();
  zusammensetzen();
  await bilderBereitlegen(false).catch(() => {});
  if (dateien[HUB]) hubStarten();             // sofort aus dem Cache, auch ohne Netz
  // Liegt schon ein Blatt offen (Direktlink ?auf=, schneller Tipp), wartet der Neuaufbau, bis es zu ist (27.12.).
  if (await laden() || !hubEl.firstChild) (hubEl.firstChild && window.__hubHaelt?.() ? neuStarten : hubStarten)();
  if (DEV) testKlick();
  nachbauen();
}

// iOS 26, Startbildschirm-App (13.10.): Nach dem Start zeichnet Safari den Inhalt manchmal zu weit oben, unter die feste
// Kopfzeile, und korrigiert das erst bei einem Neuaufbau (beobachtet: Verschieben eines Tages repariert es).
// Deshalb einmal kurz nach dem Start neu aufbauen, nur wenn nichts offen ist, das dabei verloren ginge.
function nachbauen() {
  if (!navigator.standalone) return;
  const offen = () => document.querySelector('#tr-modal.auf, #rad, #leser, #ml-prep-modal[style*="flex"], #ml-prep-modal.auf, .kt-blatt, .kue .blatt.auf, .kue .lauf.auf, .trn .blatt.auf, .trn .lauf.auf, .trn .pick, .crx .blatt.auf, .steps-ebene .sh-blatt.auf, .fin .blatt.auf')
    || document.activeElement?.matches?.('input, textarea');
  [700, 2000].forEach(ms => setTimeout(() => { if (!offen()) hubStarten(); }, ms));
}
window.addEventListener('pageshow', e => { if (e.persisted) nachbauen(); });

// Höhe der festen Kopfzeile als --kopf-rest (13.10.): Die Kopfzeile steht fest (fixed) statt angeheftet,
// der Inhalt darunter braucht ihren Platz frei. Gemessen statt geschätzt, weil sie je Ansicht anders hoch ist.
(() => {
  let kopf = null, geplant = false;
  const messen = () => { geplant = false; // Die sichtbare: Seit dem Reiter Profil (15.10.) hat die Küche zwei Kopfzeilen, die erste im DOM kann ausgeblendet sein
    // (Höhe 0, der Inhalt rutschte unter die Kopfzeile). Ein Reiterwechsel ändert nur style, deshalb auch Attribute beobachten.
    const k = [...document.querySelectorAll('#hub .tr-top, #hub .kt-top, #hub .ht-handy .ht-kopf')].find(x => x.getClientRects().length) || null;
    if (k !== kopf) { kopf && ro.unobserve(kopf); kopf = k; k && ro.observe(k); }
    // Nur die Höhe unterhalb des oberen Polsters: Das Polster enthält den Rand der Statusleiste, den das CSS selbst
    // dazurechnet. So stimmt der Abstand auch, wenn Safari den Rand erst nach der Messung liefert (iOS 26, 13.10.).
    if (k) document.documentElement.style.setProperty('--kopf-rest', `${k.offsetHeight - parseFloat(getComputedStyle(k).paddingTop)}px`); };
  const ro = new ResizeObserver(() => messen());
  new MutationObserver(() => { if (!geplant) { geplant = true; requestAnimationFrame(messen); } }).observe(hubEl, { childList:true, subtree:true, attributes:true, attributeFilter:['style'] });
})();

// Nur im Testmodus: Ansicht und Klick per Adresse, für Bildschirmfotos ohne Schreiben.
function testKlick() {
  // Mehrere Schritte mit | getrennt; „Selektor=Wert" füllt ein Feld statt zu klicken.
  const q = new URLSearchParams(location.search).get('klick');
  (q ? q.split('|') : []).forEach((s, i) => setTimeout(() => {
    const [sel, val] = s.split('=>'); const e = document.querySelector(sel);
    if (!e) return; if (val != null) e.value = val; else e.click();
  }, 300 + i * 400));
}
if (DEV) {
  const q = new URLSearchParams(location.search);
  window.__trUI = { view:q.get('view') || 'heute', tag:q.get('tag') || null };
}

window.addEventListener('online', () => laden().then(g => g && neuStarten()));
// Zurück in die App: neu laden. Neu aufgebaut wird nur, wenn sich etwas geändert hat oder
// ein neuer Tag ist — sonst wären halb ausgefüllte Dialoge weg, wenn man kurz in GymBook schaut.
const tagHeute = () => new Date().toDateString();
let tagGestartet = tagHeute();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !konf()) return;
  laden().then(g => { if (g || tagGestartet !== tagHeute()) { tagGestartet = tagHeute(); neuStarten(); } });
});

if (!DEV && 'serviceWorker' in navigator) navigator.serviceWorker.register(APP.sw || './sw.js');
// Direktlink (27.12., fürs Widget): `/kueche/?auf=eintragen` öffnet nach dem Start gleich das Eintragen-Blatt. Was es gibt, weiß der Hub (Küche: fuss.js),
// er löscht den Wunsch, sobald er ihn erfüllt hat. Aus der Adresse fliegt er sofort raus, sonst ginge das Blatt bei jedem Neuladen des Tabs wieder auf.
{
  const q = new URLSearchParams(location.search), auf = q.get('auf');
  if (auf) { window.__hubAuf = auf; q.delete('auf'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash); }
}
if (konf()) start(); else einrichten();


// ── Blätter: wegwischen mit der ganzen Fläche, Hintergrund steht still (seit 13.10. abends) ──
// Wie bei iOS (Justin, 13.10.: nicht nur am Griff zielen müssen): Nach unten ziehen nimmt das Blatt mit, sobald sein
// Inhalt ganz oben steht; sonst scrollt erst der Inhalt. Seitliche Bewegungen, Eingabefelder und der Lauf (Vollbild)
// bleiben außen vor. Solange ein Blatt offen ist, scrollt der Hintergrund nie mit, weder bei Tipps aufs Blatt noch daneben.
(() => {
  // Training: Dialog-Blatt (nicht der Lauf). Küche: das Blatt #ml-prep-inner (Einplanen, Eintrag, Rest, Neues Rezept)
  // und seit 13.10. der Leser (Rezept-Ansicht, Kochlauf: Wischen = ✕, der Kochlauf wird dabei nur pausiert).
  // Neue Küche (08.12.): ihre Blätter `.kue .blatt` zeichnet der Hub samt Griff selbst; ihr Kochlauf ist ein Vollbild und wischt nicht.
  // Creator (18.12.): seine Blätter `.crx .blatt` ebenso, Griff vom Hub, Schließen über den versteckten [data-zu].
  // Steps (18.12.): Blätter `.sh-blatt` in der Ebene am body, Griff zeichnet der Hub, geschlossen wird über sein [data-zu].
  // Neues Training (28.12.): Bausteine der neuen Küche, zieht und schließt seine Blätter ebenso selbst; sein Lauf ist ein Vollbild mit eigenem Wischen.
  const BLATT = '#tr-dlg, #ml-prep-inner, #leser .le-blatt, .kue .blatt.auf, .trn .blatt.auf, .crx .blatt.auf, .steps-ebene .sh-blatt.auf, .fin .blatt.auf';
  const sichtbar = el => el && el.getClientRects().length > 0;
  const offenesBlatt = () => {
    const t = document.querySelector('#tr-modal.auf #tr-dlg:not(.lauf)'); if (t && t.firstElementChild) return t;
    const l = document.querySelector('#leser .le-blatt'); if (sichtbar(l)) return l;
    const n = document.querySelector('.kue .blatt.auf, .trn .blatt.auf'); if (n) return n;
    const c = document.querySelector('.crx .blatt.auf'); if (c) return c;
    const st = document.querySelector('.steps-ebene .sh-blatt.auf, .fin .blatt.auf'); if (st) return st;
    const k = document.querySelector('#ml-prep-inner'); return sichtbar(k) ? k : null;
  };
  const griffSetzen = () => {
    const d = document.querySelector('#tr-modal.auf #tr-dlg');
    if (d && d.firstElementChild && !d.classList.contains('lauf') && !d.querySelector(':scope > .griff')) d.insertAdjacentHTML('afterbegin', '<div class="griff" aria-hidden="true"></div>');
    const k = document.querySelector('#ml-prep-inner');
    if (k && k.firstElementChild && !k.querySelector(':scope > .griff')) k.insertAdjacentHTML('afterbegin', '<div class="griff" aria-hidden="true"></div>');
    const l = document.querySelector('#leser .le-blatt');
    if (l && !l.querySelector(':scope > .griff')) l.insertAdjacentHTML('afterbegin', '<div class="griff" aria-hidden="true"></div>');
  };
  // Der Leser hängt am body, nicht im Hub: deshalb den ganzen body beobachten.
  new MutationObserver(griffSetzen).observe(document.body, { childList:true, subtree:true });
  // Der scrollbare Bereich unter dem Finger, innerhalb des Blatts (das Blatt selbst eingeschlossen).
  const scrollerIn = (el, blatt) => {
    for (let n = el; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n;
      if (n === blatt) return null;
    }
    return null;
  };
  let g = null, klickSperre = 0;
  document.addEventListener('touchstart', e => {
    // Das Rad der neuen Küche (#pick) liegt neben dem Blatt, nicht darin, und galt deshalb als Hintergrund: jede Bewegung
    // wurde verhindert, die Walzen drehten sich nicht (20.12.). Die Walzen scrollen selbst, der Rest des Rads bleibt fest.
    const rad = e.target.closest('.kue .pick, .trn .pick');
    if (rad) { g = scrollerIn(e.target, rad) ? { modus:'frei' } : { aussen:true }; return; }
    const d = e.target.closest(BLATT);
    // Ausgenommen ist nur der Trainingslauf (Vollbild). Leser und Kochlauf tragen ebenfalls .lauf, sind aber Blätter.
    if (!d || d.matches('#tr-dlg.lauf')) { g = !d && offenesBlatt() ? { aussen:true } : null; return; }
    // Nur ein Feld, in dem gerade getippt wird, bleibt frei (Cursor, Markieren). Ein nicht fokussiertes Feld ist Fläche wie jede andere:
    // Im Körper-Blatt besteht fast alles aus Feldern, dort scrollte sonst der Hintergrund (13.10.).
    const feld = e.target.closest('input, textarea, select, [contenteditable]');
    if (feld && (feld === document.activeElement || feld.matches('textarea'))) { g = { modus:'frei' }; return; }
    const t = e.touches[0];
    // Die neue Küche zieht und schließt ihre Blätter selbst (26.12.: beide zogen, und das Drücken von `.x` unten öffnete ihr •••-Menü).
    // Hier bleibt für sie nur, was der Rahmen besser kann: der Hintergrund steht still.
    g = { d, eigen:d.matches('.kue .blatt, .trn .blatt'), x0:t.clientX, y0:t.clientY, y:t.clientY, t:Date.now(), modus:null, sc:scrollerIn(e.target, d), dy:0 };
  }, { passive:true });
  document.addEventListener('touchmove', e => {
    if (!g) return;
    if (g.aussen) { e.preventDefault(); return; }
    if (g.modus === 'frei' || g.modus === 'quer') return;
    const t = e.touches[0], schritt = t.clientY - g.y; g.y = t.clientY;
    // Entschieden wird bei der ersten Bewegung, nicht erst nach ein paar Pixeln: Safari legt beim ersten touchmove fest,
    // ob es scrollt, und lässt sich danach nicht mehr aufhalten (13.10.: Hintergrund scrollte „manchmal“).
    if (!g.modus) {
      const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
      if (!dx && !dy) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.5) { g.modus = 'quer'; return; }
      if (dy > 0 && (!g.sc || g.sc.scrollTop <= 0)) { g.modus = 'zug'; g.y0 = t.clientY; if (!g.eigen) g.d.style.transition = 'none'; }
      else g.modus = g.sc ? 'scroll' : 'fest';
    }
    if (g.modus === 'fest') { e.preventDefault(); return; }
    if (g.modus === 'zug') {
      e.preventDefault();
      g.dy = Math.max(0, t.clientY - g.y0);
      if (g.eigen) return;
      g.d.style.transform = `translateY(${g.dy}px)`;
      (g.spur ??= []).push({ t:Date.now(), y:t.clientY }); if (g.spur.length > 20) g.spur.shift();
      return;
    }
    // Im Blatt scrollen, aber am Anfang oder Ende nie an den Hintergrund weiterreichen.
    if (!g.sc) { e.preventDefault(); return; }
    const amAnfang = g.sc.scrollTop <= 0 && schritt > 0;
    const amEnde = g.sc.scrollTop + g.sc.clientHeight >= g.sc.scrollHeight - 1 && schritt < 0;
    if (amAnfang || amEnde) e.preventDefault();
  }, { passive:false });
  const ende = () => {
    if (!g || g.modus !== 'zug') { g = null; return; }
    // Ein Tipp mit etwas Zittern ist kein Zug: Klicks nur nach einem echten Zug schlucken, sonst gingen Felder und Knöpfe nicht mehr.
    const z = g; g = null; if (z.eigen) return; if (z.dy > 10) klickSperre = Date.now();
    // Wie bei iOS (Justin, 13.10.): Es zählt die Bewegung beim Loslassen, nicht der zurückgelegte Weg.
    // Tempo über die letzten 100 ms; wer vor dem Loslassen anhält, hat Tempo 0. Schneller Wisch nach unten → zu.
    // Angehalten → zu nur, wenn das Blatt schon über die Hälfte aus dem Bild ist. Finger zurück nach oben → nie zu.
    const jetzt = Date.now(), spur = z.spur || [], letzte = spur[spur.length - 1];
    const ab = spur.find(p => p.t >= jetzt - 100);
    const v = !letzte || jetzt - letzte.t > 100 || !ab || ab === letzte ? 0 : (letzte.y - ab.y) / Math.max(1, letzte.t - ab.t);
    const weg = v < -0.1 ? false : (v > 0.5 && z.dy > 20) || z.dy > z.d.offsetHeight / 2;
    z.d.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
    if (!weg) { z.d.style.transform = ''; return; }
    z.d.style.transform = `translateY(${z.d.offsetHeight}px)`;
    setTimeout(() => { z.d.style.transition = ''; z.d.style.transform = '';
      // Die Klicksperre gilt dem Daumen, nicht diesem Schließen: vorher aufheben, sonst schluckt sie es (13.10.: Blatt sprang zurück).
      klickSperre = 0;
      (z.d.querySelector('.tr-lkopf [data-zu], .tr-dlgkopf [data-zu], #ml-plan-close, #tg-zu, #ml-rest-close, .kh-x, .le-zu') || z.d.querySelector('[data-zu]'))?.click(); }, 200);
  };
  document.addEventListener('touchend', ende);
  document.addEventListener('touchcancel', ende);
  // Wer ein Blatt gezogen hat, hat keinen Knopf darauf gemeint.
  document.addEventListener('click', e => { if (Date.now() - klickSperre < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
})();


// ── Kein Hover am iPhone (15.10.) ───────────────────────────────
// Safari hält :hover nach einem Tipp fest, bis man woanders hintippt: Knöpfe, Zeilen und Felder blieben eingefärbt
// stehen. Die Apps machen deshalb aus jeder Hover-Regel eine :active-Regel, sobald ein Hub (oder der Leser) ein <style>
// zeichnet: dieselbe Rückmeldung, aber nur solange der Finger liegt (Justin, 15.10.: ganz streichen nahm jede Rückmeldung).
// Gilt für jede App, auch künftige. Was nur beim Drüberfahren erscheint, braucht im Hub weiterhin seine Regel für
// (hover:none). Testmodus: ?ohnehover am Mac.
(() => {
  const AN = matchMedia('(hover: none)').matches || (DEV && new URLSearchParams(location.search).has('ohnehover'));
  if (!AN) return;
  // Safari zeigt :active nur, wenn die Seite auf Berührungen hört.
  document.addEventListener('touchstart', () => {}, { passive:true });
  const umschreiben = regeln => {
    for (const r of regeln) {
      if (!r.selectorText) { if (r.cssRules) umschreiben(r.cssRules); continue; }   // @media, @supports …
      if (r.selectorText.includes(':hover')) r.selectorText = r.selectorText.replace(/:hover\b/g, ':active');
    }
  };
  const alle = () => { geplant = false; for (const sh of document.styleSheets) { let r; try { r = sh.cssRules; } catch (e) { continue; } umschreiben(r); } };
  let geplant = false;
  // Gleich nach dem Zeichnen, nicht im nächsten Bild: requestAnimationFrame läuft in einem Tab im Hintergrund nicht.
  const planen = () => { if (!geplant) { geplant = true; queueMicrotask(alle); } };
  const istStyle = n => n.nodeName === 'STYLE' || n.nodeName === 'LINK' || (n.querySelector && n.querySelector('style, link[rel="stylesheet"]'));
  new MutationObserver(ms => { if (ms.some(m => m.target.nodeName === 'STYLE' || [...m.addedNodes].some(istStyle))) planen(); })
    .observe(document.documentElement, { childList:true, subtree:true, characterData:true });
  document.addEventListener('load', e => { if (e.target.nodeName === 'LINK') planen(); }, true);
  window.HUB_OHNE_HOVER = alle;   // nur zum Prüfen in der Konsole
  planen();
})();
