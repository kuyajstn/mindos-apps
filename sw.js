// Hülle der App offline verfügbar halten. Netz zuerst, damit Änderungen sofort
// ankommen; ohne Netz die zuletzt geladene Fassung. GitHub-Anfragen gehen nie hier durch.
const V = 'apps-v89';
// Eine Hülle für alle Apps: je App ein Ordner (training/, kitchen/, journal/, kueche/, creator/, steps/, training-neu/, finanzen/), gemeinsam app.js und basis.css.
const HUELLE = ['./', './index.html', './app.js', './basis.css', './vendor/moment.min.js',
                './training/', './training/index.html', './training/mobil.css', './training/manifest.webmanifest',
                './training/icon-180.png', './training/icon-192.png', './training/icon-512.png',
                './kitchen/', './kitchen/index.html', './kitchen/mobil.css', './kitchen/manifest.webmanifest',
                './kitchen/icon-180.png', './kitchen/icon-192.png', './kitchen/icon-512.png',
                './journal/', './journal/index.html', './journal/mobil.css', './journal/manifest.webmanifest',
                './journal/icon-180.png', './journal/icon-192.png', './journal/icon-512.png',
                './kueche/', './kueche/index.html', './kueche/mobil.css', './kueche/manifest.webmanifest',
                './kueche/icon-180.png', './kueche/icon-192.png', './kueche/icon-512.png',
                './creator/', './creator/index.html', './creator/mobil.css', './creator/manifest.webmanifest',
                './creator/icon-180.png', './creator/icon-192.png', './creator/icon-512.png',
                './steps/', './steps/index.html', './steps/mobil.css', './steps/manifest.webmanifest',
                './steps/icon-180.png', './steps/icon-192.png', './steps/icon-512.png',
                './training-neu/', './training-neu/index.html', './training-neu/mobil.css', './training-neu/mitteilung.js', './training-neu/manifest.webmanifest',
                './training-neu/icon-180.png', './training-neu/icon-192.png', './training-neu/icon-512.png',
                './finanzen/', './finanzen/index.html', './finanzen/mobil.css', './finanzen/manifest.webmanifest',
                './finanzen/icon-180.png', './finanzen/icon-192.png', './finanzen/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(HUELLE))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  // Nur alte Hüllen (apps-…) weg. Stand und Bilder der Apps (<kürzel>-daten, <kürzel>-bilder) bleiben, sonst wären sie nach jedem Update leer.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('apps-') && k !== V).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // no-cache: bei jedem Öffnen mit Netz kurz bei GitHub nachfragen (sonst hält das iPhone
  // Dateien bis zu 10 Minuten im eigenen Zwischenspeicher, und Änderungen kommen nicht an).
  e.respondWith(fetch(e.request, { cache:'no-cache' })
    .then(r => { const kopie = r.clone(); caches.open(V).then(c => c.put(e.request, kopie)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch:true })));
});

// Mitteilungen (29.12.): Der Absender schickt { titel, text, ziel }. Bei jeder Nachricht muss etwas erscheinen, sonst entzieht iOS die Erlaubnis.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data?.json() || {}; } catch {}
  const tag = d.tag || 'pause', zeig = t => self.registration.showNotification(d.titel || 'Training', { body:d.text || '', tag:t, icon:'./training-neu/icon-192.png', data:{ ziel:d.ziel || './training-neu/' } });
  // mal: Ton so oft direkt hintereinander (Justin, 29.12.: ein Ton ist zu kurz, eigene Töne erlaubt Apple Web-Apps nicht). Jedes Mal eine neue Mitteilung, die vorige geht weg.
  e.waitUntil((async () => {
    const mal = Math.min(3, Math.max(1, d.mal || 1));
    for (let i = 1; i <= mal; i++) {
      if (i > 1) await new Promise(r => setTimeout(r, d.abstand || 1200));
      await zeig(i === mal ? tag : `${tag}-${i}`);
    }
    for (const n of await self.registration.getNotifications()) if (n.tag.startsWith(`${tag}-`)) n.close();
  })());
});
// Antippen holt die offene App nach vorn, ohne sie neu zu laden (ein laufendes Training bleibt, wie es ist).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = new URL(e.notification.data?.ziel || './training-neu/', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(cs => { const c = cs.find(x => x.url.startsWith(ziel)); return c ? c.focus() : self.clients.openWindow(ziel); }));
});
