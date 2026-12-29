// Mitteilungen aufs iPhone (29.12., Testlauf vor einem eigenen Dienst). Der Hub sieht nur window.MITTEILUNG (training-bau/fuss.js, Zeile im Profil).
// Ein Tipp: erlauben, Adresse des Geräts holen, Anfrage auf den Zweig „mitteilung“ im Vault-Repo legen (nie auf main, nie ins Vault).
// Am Mac wartet werkzeug/mitteilung.mjs darauf und schickt die Mitteilung. Benutzt gh, zuB64 und konf aus ../app.js.
(() => {
  const SCHLUESSEL = 'BL2LhKyvbJxiXZZViaYROqWD9dILrIvboZDKeuV5BjjzuFaAXsSlTTug9DtYP9RLiaPNt7a3p0cY1sgev_K05E0';   // öffentlicher Teil, der private liegt nur am Mac
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const geht = () => 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  window.MITTEILUNG = {
    // 'fehlt' = Browser-Tab am iPhone (Apple erlaubt es nur vom Home-Bildschirm) · 'offen' · 'an' · 'gesperrt'
    stand: () => !geht() ? 'fehlt' : ({ granted:'an', denied:'gesperrt' })[Notification.permission] || 'offen',
    async anfordern() {
      // Zuerst die Erlaubnis, ohne ein await davor: iOS verlangt sie direkt aus dem Tipp heraus.
      if (await Notification.requestPermission() !== 'granted') return 'gesperrt';
      const reg = await navigator.serviceWorker.ready;
      const abo = await reg.pushManager.getSubscription()
        || await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:bytes(SCHLUESSEL) });
      const zeit = Date.now();
      await gh(`anfrage-${zeit}.json`, { methode:'PUT', body:{ message:'Testmitteilung angefordert', branch:'mitteilung', content:zuB64(JSON.stringify({ zeit, abo })) } });
      return 'an';
    },
  };
})();
