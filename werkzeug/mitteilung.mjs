// Mitteilungen aufs iPhone vom Mac aus (29.12., Testlauf). Web Push nach RFC 8291/8292, ohne Fremdpaket, nur WebCrypto: läuft später genauso in einem Dienst.
//   node werkzeug/mitteilung.mjs schluessel            Schlüsselpaar anlegen (nur, wenn keins da ist), zeigt den öffentlichen Teil
//   node werkzeug/mitteilung.mjs warten [Stunden] [s]  wartet auf Anfragen der App (Zweig „mitteilung“) und schickt je eine, s Sekunden nach dem Tipp (60)
// Der private Schlüssel liegt nur in ~/.config/mindos-mitteilung/, nie hier: Dieses Repo ist öffentlich.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const ORT = path.join(os.homedir(), '.config/mindos-mitteilung'), DATEI = path.join(ORT, 'schluessel.json'), VAULT = '/Users/justin.k/00 Master/MindOS';
const S = crypto.subtle, b64 = b => Buffer.from(b).toString('base64url'), un = s => new Uint8Array(Buffer.from(s, 'base64url')), txt = s => new TextEncoder().encode(s);
const EC = { name:'ECDSA', namedCurve:'P-256' }, DH = { name:'ECDH', namedCurve:'P-256' }, kette = (...t) => Uint8Array.from(t.flatMap(x => [...x]));
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await S.deriveBits({ name:'HKDF', hash:'SHA-256', salt, info }, await S.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

export async function neuerSchluessel() { const k = await S.generateKey(EC, true, ['sign', 'verify']);
  return { oeffentlich:b64(await S.exportKey('raw', k.publicKey)), privat:await S.exportKey('jwk', k.privateKey) }; }
// `fest` nur für die Prüfung gegen das Beispiel aus RFC 8291
export async function verschluesseln(text, { p256dh, auth }, fest) {
  const paar = fest?.paar || await S.generateKey(DH, true, ['deriveBits']), salt = fest?.salt || crypto.getRandomValues(new Uint8Array(16));
  const ihr = un(p256dh), mein = new Uint8Array(await S.exportKey('raw', paar.publicKey));
  const geheim = new Uint8Array(await S.deriveBits({ name:'ECDH', public:await S.importKey('raw', ihr, DH, false, []) }, paar.privateKey, 256));
  const ikm = await hkdf(un(auth), geheim, kette(txt('WebPush: info\0'), ihr, mein), 32);
  const cek = await hkdf(salt, ikm, txt('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, txt('Content-Encoding: nonce\0'), 12);
  const c = await S.encrypt({ name:'AES-GCM', iv:nonce }, await S.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), kette(txt(text), [2]));
  return kette(salt, [0, 0, 16, 0], [mein.length], mein, new Uint8Array(c));
}
export async function ausweis(endpoint, k) {
  const kopf = b64(txt(JSON.stringify({ typ:'JWT', alg:'ES256' }))), inhalt = b64(txt(JSON.stringify({ aud:new URL(endpoint).origin, exp:Math.floor(Date.now() / 1000) + 3600, sub:'mailto:push@example.com' })));
  const sig = await S.sign({ name:'ECDSA', hash:'SHA-256' }, await S.importKey('jwk', k.privat, EC, false, ['sign']), txt(`${kopf}.${inhalt}`));
  return `vapid t=${kopf}.${inhalt}.${b64(sig)}, k=${k.oeffentlich}`;
}
export async function schicken(abo, daten, k) {
  const r = await fetch(abo.endpoint, { method:'POST', headers:{ Authorization:await ausweis(abo.endpoint, k), 'Content-Encoding':'aes128gcm', 'Content-Type':'application/octet-stream', TTL:'120', Urgency:'high' },
    body:await verschluesseln(JSON.stringify(daten), abo.keys) });
  return { status:r.status, text:await r.text() };
}
// Nur die Push-Dienste der Browser, damit eine fremde Datei auf dem Zweig den Mac nirgendwohin schicken kann
export const erlaubt = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)$/.test(x.hostname); } catch { return false; } };

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [befehl, stunden = '3', nach = '60'] = process.argv.slice(2);
  if (befehl === 'schluessel') {
    if (!fs.existsSync(DATEI)) { fs.mkdirSync(ORT, { recursive:true, mode:0o700 }); fs.writeFileSync(DATEI, JSON.stringify(await neuerSchluessel()), { mode:0o600 }); }
    console.log(JSON.parse(fs.readFileSync(DATEI)).oeffentlich);
  } else if (befehl === 'warten') {
    const k = JSON.parse(fs.readFileSync(DATEI)), ende = Date.now() + stunden * 36e5, start = Date.now(), git = (...a) => execFileSync('git', ['-C', VAULT, ...a], { encoding:'utf8', stdio:['ignore', 'pipe', 'pipe'], timeout:20000 });
    const fertig = new Set(), sag = (...x) => console.log(new Date().toLocaleTimeString('de-DE'), ...x); let zuletzt = '';
    sag('wartet auf eine Anfrage vom Handy');
    while (Date.now() < ende) {
      try {
        const kopf = git('ls-remote', 'origin', 'refs/heads/mitteilung').split('\t')[0];
        if (kopf && kopf !== zuletzt) {
          git('fetch', '-q', 'origin', 'refs/heads/mitteilung'); const namen = git('ls-tree', '--name-only', kopf).split('\n').filter(n => /^anfrage-\d+\.json$/.test(n));
          for (const n of namen) { if (fertig.has(n)) continue; fertig.add(n); const a = JSON.parse(git('show', `${kopf}:${n}`));
            if (a.zeit < start - 6e5) continue;   // alte Anfragen nicht nachholen
            if (!erlaubt(a.abo?.endpoint)) { sag('übersprungen, unbekannte Adresse'); continue; }
            const rest = Math.max(0, a.zeit + nach * 1000 - Date.now()); sag(`Anfrage von ${new Date(a.zeit).toLocaleTimeString('de-DE')}, schickt in ${Math.round(rest / 1000)} s`);
            setTimeout(async () => { try { const r = await schicken(a.abo, { titel:'Pause vorbei', text:'Weiter mit dem nächsten Satz.', tag:'pause', mal:2 }, k); sag('GESCHICKT', new URL(a.abo.endpoint).hostname, r.status, r.text); } catch (e) { sag('FEHLER beim Schicken', e.message); } }, rest); }
          zuletzt = kopf;
        }
      } catch (e) { sag('Abruf', String(e.stderr || e.message).trim().slice(0, 160)); }
      await new Promise(r => setTimeout(r, 15000));
    }
    sag('Ende, keine weiteren Anfragen');
  } else console.log('schluessel | warten [Stunden] [Sekunden]');
}
