// Web Push nach RFC 8291/8292, ohne Fremdpaket, nur WebCrypto: läuft im Dienst (pause.mjs) und am Mac (werkzeug/mitteilung.mjs) gleich.
const S = crypto.subtle, b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), txt = s => new TextEncoder().encode(s);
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
