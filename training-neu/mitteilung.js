// Mitteilung am Pausenende (29.12.). Der Hub sieht nur window.MITTEILUNG (training-bau/fuss.js). Gezählt wird im Dienst (../dienst/pause.mjs),
// weil das iPhone eine gesperrte Web-App anhält. Adresse und Code des Dienstes liegen in dienst.json auf dem Zweig „mitteilung“ im Vault-Repo
// (privat, nie auf main, nie ins Vault), denn dieses Repo ist öffentlich. Benutzt konf, API, lies, merke und dateiText aus ../app.js.
(() => {
  const SCHLUESSEL = 'BL2LhKyvbJxiXZZViaYROqWD9dILrIvboZDKeuV5BjjzuFaAXsSlTTug9DtYP9RLiaPNt7a3p0cY1sgev_K05E0';   // öffentlicher Teil, der private liegt nur im Dienst und am Mac
  const K_DIENST = 'tn-dienst', K_BIS = 'tn-pause-bis';
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const geht = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  const erlaubt = () => geht() && Notification.permission === 'granted';
  let bis = lies(K_BIS) || 0, unterwegs = false, warten = 0;   // bis = Pausenende, das der Dienst kennt (0 = keins)

  async function dienst(neu) {
    if (!neu) { const d = lies(K_DIENST); if (d) return d; }
    const k = konf(), r = await fetch(`${API}/repos/${k.repo}/contents/dienst.json?ref=mitteilung`, { cache:'no-store', headers:{ Accept:'application/vnd.github+json', Authorization:`Bearer ${k.token}` } });
    if (!r.ok) throw new Error(r.status === 404 ? 'Dienst fehlt noch' : `GitHub ${r.status}`);
    const d = JSON.parse(dateiText(await r.json())); merke(K_DIENST, d); return d;
  }
  async function abo() {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription() || reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:bytes(SCHLUESSEL) });
  }
  // ende = Zeitpunkt oder 0. Der Rest wird erst beim Abschicken gerechnet. keepalive: geht auch noch raus, wenn das Handy direkt danach gesperrt wird.
  async function melden(ende, art) {
    const a = await abo(), zeit = Date.now();
    const los = d => fetch(d.url, { method:'POST', keepalive:true, headers:{ Authorization:`Bearer ${d.code}`, 'Content-Type':'application/json' },
      body:JSON.stringify({ abo:a, rest:ende ? Math.max(1, ende - Date.now()) : 0, zeit, art }) });
    let r = await los(await dienst()); if (r.status === 401 || r.status === 404) r = await los(await dienst(true));   // Adresse oder Code gewechselt
    if (!r.ok) throw new Error(`Dienst ${r.status}`);
  }
  window.MITTEILUNG = {
    // 'fehlt' = Browser-Tab am iPhone (Apple erlaubt es nur vom Home-Bildschirm) · 'offen' · 'an' · 'gesperrt'
    stand: () => !geht() ? 'fehlt' : ({ granted:'an', denied:'gesperrt' })[Notification.permission] || 'offen',
    async anfordern() {
      // Zuerst die Erlaubnis, ohne ein await davor: iOS verlangt sie direkt aus dem Tipp heraus.
      if (await Notification.requestPermission() !== 'granted') return 'gesperrt';
      await melden(Date.now() + 15e3, 'test'); return 'an';
    },
    // Der Hub ruft das ständig mit dem Stand der Uhr auf, geschickt wird nur eine Änderung. Kein Netz: alle 5 s noch einmal.
    async pause(soll) {
      const jetzt = Date.now();
      if (bis && bis <= jetzt) { bis = 0; merke(K_BIS, 0); }          // abgelaufen, die Mitteilung ist raus
      if (soll && soll <= jetzt) soll = 0;
      if (soll === bis || unterwegs || jetzt < warten || !erlaubt()) return;
      unterwegs = true;
      try { await melden(soll); bis = soll; merke(K_BIS, bis); }
      catch (e) { warten = Date.now() + 5000; console.warn('Pause nicht gemeldet', e); }
      unterwegs = false;
    },
  };
})();
