// Mitteilungen aufs iPhone vom Mac aus (29.12., Testlauf). Das Verschlüsseln und Schicken steht in dienst/push.mjs.
//   node werkzeug/mitteilung.mjs schluessel            Schlüsselpaar anlegen (nur, wenn keins da ist), zeigt den öffentlichen Teil
//   node werkzeug/mitteilung.mjs warten [Stunden] [s]  wartet auf Anfragen der App (Zweig „mitteilung“) und schickt je eine, s Sekunden nach dem Tipp (60)
// Der private Schlüssel liegt nur in ~/.config/mindos-mitteilung/, nie hier: Dieses Repo ist öffentlich.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const ORT = path.join(os.homedir(), '.config/mindos-mitteilung'), DATEI = path.join(ORT, 'schluessel.json'), VAULT = '/Users/justin.k/00 Master/MindOS';
import { neuerSchluessel, schicken, erlaubt } from '../dienst/push.mjs';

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
