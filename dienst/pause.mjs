// Pausen-Dienst bei Cloudflare (29.12.): zählt die Satzpause der Trainings-App mit und schickt am Ende eine Mitteilung, auch wenn das iPhone gesperrt ist.
// POST { abo, rest, zeit, art } → Mitteilung in `rest` Millisekunden, rest 0 = absagen. Je Gerät (und `art`) zählt eine Uhr, die neuere Meldung ersetzt die ältere.
// `rest` statt Uhrzeit, damit eine falsch gehende Uhr am Handy nichts verschiebt. Geheim (wrangler secret, nie hier, dieses Repo ist öffentlich): CODE, SCHLUESSEL.
import { schicken, erlaubt } from './push.mjs';
const APP = 'https://kuyajstn.github.io', HOECHSTENS = 15 * 60e3, ZU_SPAET = 60e3;
const KOPF = { 'Access-Control-Allow-Origin':APP, 'Access-Control-Allow-Headers':'Authorization, Content-Type', 'Access-Control-Allow-Methods':'POST', 'Access-Control-Max-Age':'86400', 'Vary':'Origin' };
const sag = (status, text) => new Response(text, { status, headers:KOPF });

export default {
  async fetch(anfrage, env) {
    if (anfrage.method === 'OPTIONS') return new Response(null, { status:204, headers:KOPF });
    if (anfrage.method !== 'POST') return sag(405, 'nur POST');
    if (!env.CODE || anfrage.headers.get('Authorization') !== `Bearer ${env.CODE}`) return sag(401, 'Code falsch');
    const text = await anfrage.text(); if (text.length > 4000) return sag(413, 'zu lang');
    let d; try { d = JSON.parse(text); } catch { return sag(400, 'kein JSON'); }
    if (!erlaubt(d?.abo?.endpoint) || typeof d.abo.keys?.p256dh !== 'string' || typeof d.abo.keys?.auth !== 'string') return sag(400, 'Adresse unbekannt');
    if (![d.rest, d.zeit].every(Number.isFinite) || d.rest < 0 || d.rest > HOECHSTENS) return sag(400, 'Zeit ungültig');
    const uhr = env.UHR.get(env.UHR.idFromName(`${d.art === 'test' ? 'test' : 'pause'} ${d.abo.endpoint}`));
    await uhr.fetch('https://uhr/', { method:'POST', body:JSON.stringify({ abo:d.abo, rest:d.rest, zeit:d.zeit }) });
    return sag(200, 'ok');
  },
};

export class Uhr {
  constructor(ctx, env) { this.sp = ctx.storage; this.env = env; }
  async fetch(anfrage) {
    const { abo, rest, zeit } = await anfrage.json(), alt = await this.sp.get('stand');
    if (alt && zeit < alt.zeit) return new Response('überholt');   // Meldungen können sich im Funknetz überholen
    if (!rest) { await this.sp.put('stand', { zeit }); await this.sp.deleteAlarm(); return new Response('abgesagt'); }
    const bis = Date.now() + rest; await this.sp.put('stand', { zeit, abo, bis }); await this.sp.setAlarm(bis);
    return new Response('zählt');
  }
  async alarm() {
    const s = await this.sp.get('stand'); if (!s?.abo) return;
    if (Date.now() - s.bis < ZU_SPAET) {
      const r = await schicken(s.abo, { titel:'Pause vorbei', text:'Weiter mit dem nächsten Satz.', tag:'pause', mal:2 }, JSON.parse(this.env.SCHLUESSEL));
      if (r.status === 429 || r.status >= 500) throw new Error(`Push-Dienst ${r.status}`);   // Cloudflare versucht es dann von selbst noch einmal
      if (r.status >= 400) console.error('Mitteilung abgelehnt', r.status, r.text);
    }
    await this.sp.put('stand', { zeit:s.zeit });   // die Adresse bleibt nur, solange eine Pause läuft
  }
}
