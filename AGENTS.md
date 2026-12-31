# MindOS-Apps — Arbeitsplatz (Training, Küche, Journal, Küche neu, Creator, Steps, Finanzen)

Hubs aus dem Vault als Web-Apps fürs iPhone, je Hub ein Symbol auf dem Startbildschirm, kein App Store.
**Die Apps haben keinen eigenen Hub-Code.** Sie laden den Hub aus dem Vault-Repo auf GitHub und führen dessen
DataviewJS-Block aus. `app.js` bildet nur die Obsidian-Stellen nach, die die Hubs benutzen, und ist für alle
Apps **eine** Datei.

| | Training | Küche (alt) | Journal | Küche neu | Creator | Steps |
|---|---|---|---|---|---|---|
| Adresse | `/training/` | `/kitchen/` | `/journal/` | `/kueche/` | `/creator/` | `/steps/` |
| Hub | `02 Life OS/Training Hub.md` | `02 Life OS/Ernährung/Kitchen Hub.md` | `02 Life OS/Daily Journal.md` | `02 Life OS/Ernährung/Küche.md` (→ `dv.view`) | `03 Business OS/Creator/Creator.md` (→ `dv.view`, seit 18.12.) | `01 Action/Steps.md` (→ `dv.view`) |
| Welche Dateien | `window.HUB_APP` in `training/index.html` | `window.HUB_APP` in `kitchen/index.html` | `window.HUB_APP` in `journal/index.html` | `window.HUB_APP` in `kueche/index.html` | `window.HUB_APP` in `creator/index.html` | `window.HUB_APP` in `steps/index.html` |
| Handy-Layout | `training/mobil.css` | `kitchen/mobil.css` | `journal/mobil.css` | `kueche/mobil.css` | `creator/mobil.css` (Kopfzeile scrollt mit, deshalb nichts Festes oben) | `steps/mobil.css` (die Oberfläche zeichnet der Hub selbst: `steps-bau/handy.js`) |

**Creator (seit `apps-v79`):** Blätter `.crx .blatt.auf` wischen wie die der neuen Küche (in `BLATT`, `offenesBlatt`, `nachbauen` und `feldZeigen` eingetragen); geschlossen wird über den versteckten `[data-zu]` im Blatt. Speicherkürzel `cr-`. Symbol aus `werkzeug/icon-creator.html` (Chrome headless, 512 px, dann `sips`). **Online seit 26.12. (`apps-v83`).** Seitdem schreibt die App auch die Marken-Notizen (`vault.process`, geht als `ersetzen` mit sha-Prüfung in die Warteschlange); Angefangenes liegt unter `cr-entwurf` auf dem Gerät.

Gemeinsam: `app.js`, `basis.css` (Seite, Statusleiste, Einrichten, Leser), `sw.js` (eine Hülle für alle), `vendor/`,
`index.html` (Übersicht mit allen Apps). **Kopfknöpfe** (✕ ‹ ⌄ ✓ in Blatt- und Laufköpfen) sind in beiden Apps 40 px mit Zeichen 20 px, Form über `--kopf-r` in `basis.css` (abgerundet, seit 13.10.). **Blätter wegwischen** (`app.js`, Abschnitt „Blätter: wegwischen mit der ganzen Fläche“, seit `apps-v39`): an der ganzen Fläche von `#tr-dlg` (ohne `.lauf`), `#ml-prep-inner` und seit `apps-v43` dem Leser `#leser .le-blatt` (Rezept-Ansicht, Kochlauf; Wischen = ✕, der Kochlauf pausiert nur; der Leser trägt ebenfalls `.lauf`, ausgenommen ist deshalb ausdrücklich nur `#tr-dlg.lauf`) und seit `apps-v67` den Blättern der neuen Küche `.kue .blatt.auf` (Griff zeichnet der Hub selbst, der Kochlauf `.kue .lauf` ist Vollbild und wischt nicht; fehlte beim Umzug in Etappe C, Justin fand den Griff ohne Funktion), sobald der scrollbare Bereich unter dem Finger oben steht; sonst scrollt er. Solange ein Blatt offen ist, wird jedes `touchmove` am Hintergrund und am Scrollende im Blatt verhindert. Nach einem Zug wird der folgende Klick geschluckt, **vor dem eigenen Schließ-Klick wird die Sperre aufgehoben** (`apps-v40`: sonst schluckte sie das Schließen, das Blatt sprang zurück). **Entschieden wird beim ersten `touchmove`** (`apps-v41`): Safari legt dort fest, ob es scrollt, ein späterer Eingriff greift nicht mehr. Ohne scrollbaren Bereich unter dem Finger wird jede Bewegung im Blatt verhindert. Eingabefelder sind nur ausgenommen, solange in ihnen getippt wird (fokussiert), sonst sind sie Fläche. Klicks werden nur nach einem Zug über 10 px geschluckt. **Schließen nach Tempo beim Loslassen** (`apps-v42`, wie iOS): Tempo über die letzten 100 ms (`g.spur`), Pause vor dem Loslassen = 0. Zu bei > 0,5 px/ms nach unten (ab 20 px) oder über die halbe Blatthöhe; nach oben (< −0,1) nie. Prüfen mit nachgestellter Uhr (`Date.now` überschreiben), ein Hintergrund-Tab bremst echte Timer auf 1 s. Beim Prüfen mit echtem Zeitablauf ziehen (Pausen zwischen den Ereignissen), ein Zug in einem Rutsch verdeckte den Fehler. Ein neues Blatt bekommt das, wenn es in `BLATT` eingetragen wird. **Ausnahme neue Küche (seit `apps-v84`):** Sie zieht ihre Blätter `.kue .blatt` selbst, `app.js` hält nur den Hintergrund fest (`eigen`). Vorher liefen beide Wege gleichzeitig, und `app.js` klickte nach dem Schließen auf `.x`, das dort heute ••• ist. Mit nachgestellten Touch-Ereignissen in Chrome prüfbar (`new Touch`, `new TouchEvent`). Eine neue App = ein neuer Ordner mit `index.html`, `mobil.css`, Manifest, Symbolen
und ein Eintrag in `HUELLE` und in der Übersicht.
Der Schlüssel (`tr-konf`) gilt für beide, alles andere im Speicher trägt das Kürzel der App (`tr-`, `ki-`, `jo-`, `ku-`, `st-`).
**Der Stand aus GitHub liegt im Cache-Speicher** (`<kürzel>-daten`, seit `apps-v78`), gespiegelt in `standMem` (`standLies`/`standMerke`), nicht im localStorage: den teilen sich alle Apps einer Adresse, Safari erlaubt rund 5 MB, Text mit Umlauten zählt doppelt. Mit Steps (0,8 MB) riss die Grenze, das Speichern scheiterte, die App hielt das für „Offline · Stand unbekannt“ und fand ihren Hub nicht. Was noch als `<kürzel>-cache` im localStorage liegt, zieht beim ersten Start um. `sw.js` räumt beim Update nur die alten Hüllen `apps-…` ab, nie `-daten` oder `-bilder`. Scheitert das Laden an etwas anderem als am Netz, nennt die Statusleiste den Grund („Laden fehlgeschlagen: …“).

## Gegenstück im Denkraum

- `MindOS/05 Stack/Context/Decisions/Training-App am Handy führt den Hub-Code aus.md`: warum so, was
  am Handy geht und was nicht. **Entscheidungen zur App gehören dorthin.**
- `MindOS/02 Life OS/1. Agent — Life OS.md`, Abschnitt Training Hub: was der Hub-Code einhalten muss,
  damit er auch hier läuft. (Für den Kitchen Hub nachziehen, sobald die Küche ausgerollt ist.)

**Wie sich die Apps anfühlen sollen** (Schließen und Zurück, Gesten, Tastatur, ein Zeichen je Sache) steht in
`MindOS/05 Stack/MindOS/MindOS Design-Prinzipien für Apps.md`. Hier steht nur die Technik dahinter.

## Was beim Ändern zählt

- **Werkstatt-Teile markiert der Hub selbst** (seit 14.10., `apps-v54`): Klasse `nur-obsidian`, ausgeblendet von einer Regel in `basis.css`. Die `mobil.css` einer App blendet nur noch fürs Layout aus (Seitenleiste wird Leiste unten, Platz neben der Figur), nie Werkstatt nach Klassennamen. Grundsatz: `MindOS/05 Stack/MindOS/MindOS Design-Prinzipien für Apps.md`.
- **Benutzt der Hub eine neue Obsidian-Funktion, stürzt die App ab**, bis sie in `shim()` in `app.js`
  nachgebildet ist. Prüfen mit `grep -o "dv\.[a-zA-Z]*\|app\.[a-zA-Z.]*\|require([^)]*)"` auf den Hub.
- **Das Rad (Wdh × kg , Nachkomma) gehört nur der App** (`radOeffnen` in `app.js`): Es füllt die Felder `.tr-satz .g-w/.g-g`, die der
  Hub zeichnet, und meldet jede Änderung mit einem `input`-Ereignis. **Seit 12.10. Satz für Satz:** ✓ ruft `window.__th.fertig(u, s)`
  (Zeile über `data-u`/`data-s`), ↷ `aus`, der Papierkorb `zurueck`; **seit 14.10. geht das Rad danach zu** (`apps-v55`, Justin): Es öffnet sich nur per Tipp auf eine Zeile, nie von selbst, auch nicht beim nächsten Satz. Den nächsten Satz markiert nur der Hub.
  Drei Walzen: ganze kg 0–300 und `,00/,25/,50/,75`, Werte außerhalb kommen dazu. Kein Abdunkeln, `html.rad-auf` gibt dem Lauf unten Platz.
  Ohne `window.__th` (alter Hub-Stand) schließt ✓ nur. **Seit 13.10. (`apps-v27`):** Eine Zeile mit `data-extra` bekommt im Rad den Mülleimer `.rad-loeschen` (ruft `__th.loeschen`) statt ↷ bzw. Zurücknehmen; `#tr-verwerfen` schließt das Rad wie „Abschließen“. **Seit `apps-v28`:** Der Kreis `.nr` hakt im Hub ab; ein Satz ohne Werte öffnet das Rad, sonst geht es zu (seit `apps-v55` folgt es nicht mehr dem nächsten Satz). **Seit 13.10.:** Ein Tipp auf „Abschließen“ (`#tr-abschl`) schließt das Rad, weil der Hub dann einen Dialog über den Lauf legt. Benennt der Hub Klassen oder `__th` um, findet das Rad nichts mehr.
  Was der Hub dabei macht: Abschnitt Training Hub in `MindOS/02 Life OS/1. Agent — Life OS.md`.
- **Schreiben läuft immer über die Warteschlange, streng nacheinander** (`schreiben` → `einreihen` → `abarbeiten`).
  **Sofort anzeigen (seit 09.10.):** `schreiben` kehrt zurück, sobald der Eintrag eingereiht ist; gesendet wird im
  Hintergrund. Der Hub bekommt deshalb keine Fehler mehr zu sehen: Was scheitert, steht oben in der Leiste
  (mit Grund), die Fassung liegt unter `<kürzel>-nicht`, und die Ansicht springt auf den echten Stand zurück.
  `modify` hängt an, wenn der neue Text mit dem alten beginnt, sonst schreibt es um (`art:'ersetzen'`) — mit dem
  sha, auf dem die Änderung beruht. Lehnt GitHub ab (409/422), wird nichts überschrieben: Die Fassung landet unter
  `<kürzel>-nicht` und steht oben in der Leiste. Löschen (`trash`, `trashFile`) genauso, mit sha.
  **Neue Datei, die es schon gibt (422, seit `apps-v84`):** gleicher Inhalt gilt als gesendet, anderer
  Inhalt wird aufgehoben wie oben. Vorher blieb der Eintrag vorn in der Schlange und alles dahinter ging nie raus.
  `processFrontMatter` ändert **nur die betroffene Zeile** (kein Neuschreiben des YAML, sonst Format-Drift).
  Einfache Listen schreibt es seit 14.10. wie Obsidian (`  - wert`, leer `[]`, gebraucht für `habits_archiviert`),
  Verschachteltes verweigert es. Am Hub selbst wirft es: den aktiven Plan stellt nur der Mac um.
  **Schreiblogik geändert? Danach `node werkzeug/schreibtest.mjs`** (schnelle Haken, Funkloch, Mac hat inzwischen
  geändert, Anhängen, alte Einträge ohne id, echter Fehler). Läuft gegen ein nachgebautes GitHub, ohne Netz.
- **Kein Hover am iPhone (seit 15.10., `apps-v58`):** Safari hält `:hover` nach einem Tipp fest. `app.js` (Abschnitt „Kein Hover am iPhone“) schreibt deshalb bei `(hover: none)` in allen Stylesheets `:hover` zu `:active` um, sobald ein `<style>` dazukommt (MutationObserver, `queueMicrotask`; `requestAnimationFrame` lief im Hintergrund-Tab nicht). Dieselbe Rückmeldung, aber nur solange der Finger liegt. Ein leerer `touchstart`-Hörer ist Pflicht, sonst zeigt Safari `:active` nicht. *(`apps-v57` strich die Regeln ganz, Justin: dann fehlt jede Rückmeldung beim Tippen.)* Gilt für jede App ohne Zutun des Hubs. Prüfen am Mac mit `?ohnehover` im Testserver: danach 0 Regeln mit `:hover`.
- **Neuaufbau nach dem Schreiben wartet auf den Dialog (seit 11.10.):** `neuStarten` baut erst neu auf, wenn `APP.wartet()`
  nein sagt (Küche: `#ml-prep-modal` offen), höchstens nach 1,6 s. Vorher riss der Neuaufbau den Dialog nach 60 ms weg,
  die Meldung „… eingetragen“ war nie zu sehen. Eine App ohne `wartet` baut wie bisher nach 60 ms neu auf.
  **Seit `apps-v84`** wartet er außerdem, solange der Hub `window.__hubHaelt` bejaht (Küche: `fuss.js`,
  ein Blatt mit Auswahl oder Eingaben ist offen), auch beim Zurückkommen in die App (dieser Weg ist ungeprüft).
- **Direktlink (27.12., `apps-v84`, fürs Widget, mit JoBread):** `/kueche/?auf=eintragen` öffnet nach dem Start gleich „Essen eintragen“.
  `app.js` legt den Wunsch in `window.__hubAuf` und streicht ihn aus der Adresse, `fuss.js` erfüllt ihn. Prüfen mit
  `mindos-entwuerfe/kueche-bau/handytest/direktlink.mjs`. Ein neues Ziel braucht nur einen Zweig in `fuss.js`.
- **Safari-Eigenheiten am iPhone (seit 13.10., `apps-v29`):** **Kopfzeilen stehen fest (`fixed`), nicht angeheftet (`sticky`)** (`apps-v30`): Die neue Küche seit `apps-v68`: Ihr Hub heftet `.kopf` mit `sticky` an (Mac, Obsidian), `kueche/mobil.css` macht daraus `fixed` mit fester Höhe (eine Zeile, nichts zu messen). Bei `sticky` verlor Safari beim Scrollen nach und nach den Inhalt (erst die Flamme, dann den Chip, dann den Titel), auch mit der Unschärfe auf `::before`. Den Platz hält `--kopf-rest` frei (`apps-v37`): gemessen in `app.js` wird nur die Höhe **unter** dem oberen Polster, den Rand der Statusleiste rechnet das CSS dazu. **Das allein reichte nicht** (`apps-v38`): Beim Start zeichnete Safari den Inhalt trotzdem unter die Kopfzeile, ein Neuaufbau (z. B. Tag verschieben) reparierte es. Deshalb baut `nachbauen()` die Ansicht 0,7 und 2 s nach dem Start einmal neu auf, nur wenn kein Blatt, Lauf, Rad, Leser oder Eingabefeld offen ist. Vorher (`--kopf-h`, ganze Höhe) war die Messung beim Start zu klein, weil Safari den Rand erst später lieferte, der Inhalt steckte unter der Kopfzeile, bis ein Neuaufbau neu maß. **Jedes Kind der Kopfzeile bekommt `transform:translateZ(0)`** (`apps-v33`): Safari (iOS 26) verlor beim Scrollen den normal gezeichneten Inhalt, nur Teile mit eigener Zeichenebene blieben (beobachtet: Chip mit animierter Flamme blieb, Titel verschwand). Die Unschärfe liegt weiter auf `::before`, nie auf der Zeile selbst (Safari 26 färbt seine Leisten nach festen Elementen am Rand). Die Leiste unten: siehe „Kein Zoomen“ weiter unten (iOS-26-Fehler, `--app-h`).
- **Die Seite muss mindestens so hoch sein wie der Bildschirm (iOS 26, gemessen 14.10. Journal und 08.12. Küche, `apps-v65`):** Ist sie kürzer (beim Start 762 statt 812, etwa weil `#hub` fixed ist und nicht zählt), legt iOS unten einen Streifen über die Leiste, der beim Ziehen mitwandert. In der Küche fehlten so die Wörter der Leiste. Abhilfe: `body { min-height:var(--app-h) }` bzw. ein Element im Fluss mit dieser Höhe. Zuerst am 08.12. als Unschärfe-Fehler geraten, die Messanzeige zeigte die Ursache.
- **Schleier oben (seit Justins iOS-Update, gemeldet 13.12., `apps-v73`):** In allen Apps war die Kopfzeile unter der Statusleiste unscharf, auch in der Küche mit deckender Kopfzeile. Das ist die Kantenunschärfe von iOS 26/27 (etwa 38 pt ab dem Rand der Statusleiste), für Web-Apps nicht abschaltbar. Berichte anderer Projekte widersprechen sich: `black-translucent` entfernen half bei dozzle #5222 nicht, belegt ist nur, den Inhalt aus der Unschärfe zu rücken (folio #999). **Abhilfe:** `html.ios-app { --sa-o: env(safe-area-inset-top) + 16px }` in `basis.css`, alles Obere rückt mit. Gemessen am iPhone mit einem Umschalter (`apps-v71`/`v72`, wieder entfernt): 30 px scharf, 20 und 12 px verglichen, Justin wählte 16. **Neue Elemente oben an `--sa-o` hängen, nie direkt an `env(safe-area-inset-top)`**, sonst sitzen sie wieder im Schleier.
- **Tipps gingen nach Wischen eine Weile nicht (gemeldet 13.12., behoben `apps-v75`, Justin: „es klappt jetzt“):** Vor allem auf Seiten ohne Scrollweg (Heute der Küche), danach kein Reiter antippbar, „Abklingzeit“; auch nach Tippen mit drei Fingern. **Gemessen** mit einer Messanzeige (`apps-v74`, in `apps-v76` wieder entfernt; im Git-Verlauf von `app.js`, Abschnitt „Messanzeige“, zum Wiederverwenden bei Berührungsfehlern): je Geste Finger, Bewegungen, verhinderte `touchmove`, `touchcancel`, Scrollen von Seite und Bereichen, Klicks samt Ziel. **Befund (Screenshot Justin 13.12., Profil der Küche):** Die ganze Seite stand nach dem Wisch bei −36 px und schwang zurück (`↕ SEITE −36 … −18`), Tipps auf die Leiste kamen als touchstart/touchend ohne Bewegung an, aber **kein einziger click**: iOS wertet Tipps, solange die Seite schwingt, als Scroll-Stopp. Nicht die Blatt-Sperre. **Abhilfe (`apps-v75`):** `html { overscroll-behavior:none }` in `basis.css` (am `body` stand es schon, Safari liest es für die Seite am `html`). **Neue Apps erben das über `basis.css`.**
- **Kein Zoomen auch in Scrollbereichen (08.12., `apps-v66`):** `touch-action` wirkt nur bis zum nächsten Scrollbereich, das `pan-x pan-y` aus `basis.css` erreicht dessen Inhalt nicht. Jeder Hub mit eigenen Scrollbereichen setzt es dort noch einmal (Küche: `.scroll`, `.bi`, `.li`, Chip-Reihen in `kueche/mobil.css`).
- **Kein Zoomen (seit 13.10.):** `touch-action:pan-x pan-y` in `basis.css` und `gesturestart` abgefangen in `app.js`. **Kein `maximum-scale`/`user-scalable=no` im Viewport** (`apps-v31`): Damit rechnete Safari die Seite in der Startbildschirm-App um die Statusleiste zu kurz (`clientHeight` 762 statt 812), feste Leisten unten schwebten und Kopfzeilen rutschten weg. Der Viewport-Eintrag war es **nicht** (v31 ohne ihn, Fehler unverändert). **Ursache ist ein Fehler von iOS 26:** Eine Startbildschirm-App bekommt beim Start eine um die Statusleiste zu kurze Seite (`innerHeight` 763 statt 812), bis man scrollt. **Deshalb hängt seit `apps-v32` nichts mehr an `bottom:0`:** Leisten, Rad und Blätter stehen von oben mit `--app-h` (`basis.css`, in der App `min(100lvh, 100dvh + Sicherheitsrand oben)`, gesetzt über `html.ios-app`), verankert mit `top:var(--app-h); transform:translateY(-100%)`. **Neue feste Elemente unten genauso bauen.** **Und prüfen, woran sie hängen** (14.10.): `position:fixed` bezieht sich auf das nächste Elternelement mit `transform`, `filter`, `contain` oder `container-type`, nicht auf den Bildschirm. Das Daily Journal hat `container-type` auf `.ht`, Kopfzeile und Stempelleiste scrollten deshalb mit und rutschten beim Ziehen über die Leiste; `journal/mobil.css` schaltet es am Handy ab. Prüfen: in der Konsole die Eltern des Elements nach diesen vier Eigenschaften absuchen. *(Ein Ausgleich `--doc-versatz` = innerHeight − clientHeight war in `apps-v35` drin und falsch: Er erzeugte eine feste Lücke von genau diesem Betrag. Wieder entfernt in `apps-v36`. Die einmal beobachtete Überlappung des Inhalts unter der Kopfzeile ist ungeklärt.)* Quellen: GitHub-PRs AltanS/collie #355, Mereithhh/very-happy #479. **`background-attachment:local` wirkt in Safari am iPhone nicht** (14.10.): Ein Hintergrund in einem scrollenden Feld (Linien im Journal-Heft) bleibt stehen, während der Text scrollt. Der Hub schreibt deshalb die Scrollhöhe als `--ht-scroll`, `journal/mobil.css` verschiebt die Linien damit. **Ein leeres Datumsfeld zeigt Safari als leeren Kasten** (15.10., Chrome zeigt „tt.mm.jjjj“). Der Kitchen Hub legt deshalb „Kein Datum“ darüber (`.kk-datum[data-leer]`) und blendet den Text des Felds aus, solange es leer ist. **Tabellen im Leser brechen um** (15.10., `basis.css`): Mit `margin:-20px` liefen sie im Kochlauf (16 px Polster) über das Blatt hinaus, und das ganze Blatt ließ sich seitlich wischen. **Eingabefelder mindestens 16 px Schrift** (gemessen 14.10.): Darunter zoomt Safari beim Antippen hinein, `touch-action` verhindert das nicht. **Kein Markieren (seit 13.10.):** `user-select:none` auf `html` in `basis.css`, Eingabefelder ausgenommen.
- **Tastatur am iPhone (seit 11.10.):** Sie verkleinert nur den sichtbaren Ausschnitt, nicht die Seite. Ein Blatt, das unten
  klebt, schrumpft beim Filtern von oben, und das Suchfeld rutscht hinter die Tastatur. `app.js` setzt deshalb `--vv-h`, `--vv-o`
  und `html.tastatur`, die `mobil.css` setzt das Blatt damit fest (Küche: `#ml-prep-modal`). Solange ein Textfeld im Hub den Fokus
  hat, behält `#hub` seine Höhe (Suche in der Seite, sonst springt das Scrollen). **Neues Blatt mit Suchfeld → dieselbe Regel
  in dessen `mobil.css`.** Das Training hat sie seit 13.10. ebenso (Blatt `.tr-modal`, außer beim Lauf, und der Abschließen-Dialog `.tr-ldlg`). **Feld in den Blick (`apps-v44`):** `feldZeigen` in `app.js` scrollt ein fokussiertes Feld in Blättern (`#ml-prep-inner`, `#tr-dlg`, `#leser .le-blatt`) nach 80/350/700 ms in die Mitte seines scrollbaren Bereichs; das Blatt rückte sonst über die Tastatur, das Feld blieb aber unten verdeckt. Ohne iPhone nur nachzustellen: `html.tastatur` und `--vv-h:480px` von Hand setzen, dann tippen und messen. **Reihenfolge beim Nachstellen: erst Fokus, dann Tastatur** (am iPhone kommt der Fokus zuerst). Andersherum fällt nicht auf, dass das `min-height` auf `#hub` (oben) einen festen Rahmen bildschirmhoch hält: Die neue Küche hatte so am 10.12. Felder unten im Blatt hinter der Tastatur, `kueche/mobil.css` hebt es auf (`apps-v69`). **Eine App, deren Seite nie scrollt, braucht dieselbe Zeile.**
- **Prüfen ohne echte Daten:** `node werkzeug/testserver.mjs` liest aus dem Vault, Schreiben ist gesperrt. **Port 8787 kann belegt sein**, von einer parallelen Sitzung mit Vault-Kopie: Dann liefert er nicht den aktuellen Hub. Prüfen mit `ps` und eigenen Port nehmen (`PORT=8788 node werkzeug/testserver.mjs`).
  Schreibtests nur gegen eine Kopie: `SCHREIBEN=1 VAULT=/tmp/vault-kopie node werkzeug/testserver.mjs`,
  Funkloch dazu mit `OHNE_NETZ=1`. Bildschirmfoto in iPhone-Breite: `werkzeug/rahmen.html`
  (Testmodus: `?view=plan`, `?klick=Selektor|Selektor=>Wert`; die Küche mit `?app=kitchen`).
- **Laden beim Öffnen:** Ordner aus `ordner` und die Ordner der Einzeldateien werden aufgelistet (liefert den sha
  jeder Datei), geholt wird nur, was sich geändert hat. Über 1 MB liefert GitHub keinen Inhalt mit, dann roh nachgeholt.
  Die Küche lädt so auch den BLS (`99 System/Utility/Views/BLS/bls.json`, 481 KB) nur bei Änderung.
- **Barcode lesen (seit 09.10.):** Der Kitchen Hub liest Barcodes aus Fotos mit `BarcodeDetector`. Safari am iPhone hat das nicht,
  deshalb setzt `app.js` dort eine Klasse gleichen Namens, die beim ersten Foto `vendor/barcode-detector.js` (Ponyfill, MIT) und
  `vendor/zxing_reader.wasm` (rund 1 MB) lädt. **Bewusst nicht in `HUELLE`**: Ohne Netz kann Open Food Facts das Produkt ohnehin nicht
  nennen. **Die `.wasm` muss zur Version passen, die in der `.js` steht** (heute zxing-wasm 3.1.3): Beim Aktualisieren beide aus
  `npm pack barcode-detector` bzw. `npm pack zxing-wasm@<Version>` holen. Prüfen ohne Handy: `werkzeug/barcode-testfoto.py`
  zeichnet einen Strichcode als unscharfes, schräges „Foto“; im Testserver über `DataTransfer` ins Dateifeld `#ml-plan-scan` legen.
- **PDF lesen (seit 14.10., Training: Seca-Import):** `vendor/pdf.min.mjs` + `vendor/pdf.worker.min.mjs` (pdf.js 6.4.299, Mozilla, Apache-2.0,
  `vendor/pdfjs-LICENSE.txt`). **Der Hub lädt sie selbst** per `import()`, erst beim ersten PDF, am Handy über `../vendor/`, in Obsidian von
  `https://kuyajstn.github.io/mindos-apps/vendor/` (gemessen 14.10.: geht, Obsidian nimmt den Worker dann im Hauptfaden). **Nicht in `HUELLE`.**
  Beide Dateien müssen dieselbe Version haben. Aktualisieren: `npm pack pdfjs-dist@<Version>`, **aus `package/legacy/build/` kopieren, nicht aus `build/`**:
  Die moderne Fassung braucht `Map.prototype.getOrInsert`, `Math.sumPrecise` u. a., die Safari am iPhone (Okt. 2026) fehlen. Chrome und Obsidian haben sie,
  deshalb lief der erste Test am Mac und scheiterte am Handy. **Auch die Legacy-Fassung reicht nicht für `getTextContent`**: Es läuft mit `for await` über einen
  `ReadableStream`, das Safari nicht kann. Der Hub liest deshalb über `streamTextContent().getReader()`. Prüfen ohne Handy: in `node` diese Funktionen
  löschen (`Map.prototype.getOrInsert`, `Math.sumPrecise`, `ReadableStream.prototype[Symbol.asyncIterator]` …), dann ein PDF lesen. Der Testserver liefert
  seit 14.10. `.mjs` und `.pdf` mit passendem Typ (vorher scheiterte `import()` an `application/octet-stream`).
- **Texterkennung (seit 14.10., Training: „Aus Garmin“):** `vendor/tesseract/` (Tesseract.js 7.0.0 mit tesseract.js-core 7.0.0, Apache-2.0,
  Lizenzen daneben; Sprachdaten `deu.traineddata.gz` aus `@tesseract.js-data/deu`, Fassung `4.0.0_best_int`, 1,3 MB). **Der Hub lädt sie selbst**
  (`texterkennung` im Training Hub, Skript-Tag statt `import()`, weil `tesseract.min.js` kein Modul ist), am Handy über `../vendor/tesseract/`, in Obsidian
  von `https://kuyajstn.github.io/mindos-apps/vendor/tesseract/`. **Nicht in `HUELLE`**, ohne Netz gibt es beim ersten Bild keine Erkennung.
  **Drei Kerne liegen dort, weil Tesseract.js selbst wählt** (relaxed SIMD, SIMD, ohne), je nach Gerät. Fehlt der passende, scheitert das Laden still im Arbeiter.
  **Kern und Tesseract.js müssen zusammenpassen** (`tesseract.js` 7 verlangt `tesseract.js-core` ^7): Beim Aktualisieren `npm i tesseract.js@<Version>` und
  die Kerne aus `node_modules/tesseract.js-core/` nehmen, nicht `npm pack tesseract.js-core` (das lieferte am 14.10. die 6.1.2). Prüfen ohne Handy: im Testserver
  über `DataTransfer` ein Bild ins Feld `[data-garmin]` legen (Testbilder in `/tmp`, nie im Vault).
- **Journal (seit 14.10.):** Der Hub zeichnet am Handy selbst drei Reiter (`HANDY` im Hub = `app.isMobile` und `window.HUB_APP`,
  Obsidian am iPhone behält die Szene), `journal/mobil.css` macht daraus Kopfzeile, Karten, ganzseitiges Heft, Stempelleiste
  über der Tastatur (`--vv-h`/`--vv-o`) und Leiste unten. Das Heft ist am Handy immer beschreibbar: Safari öffnet die Tastatur nur
  bei einem echten Tipp ins Feld, ein `focus()` nach dem Neuaufbau reicht dort nicht. Für das Journal kamen in `shim()` dazu:
  `dv.date` (nur Tag, plus/minus Tage, `yyyy-MM-dd`, `weekday`), `file.size`, `vault.process`, `APP.bilder` (Heftblatt und
  Schrift stehen in keinem Frontmatter, auch eine `.ttf` geht diesen Weg). Gemessen am iPhone mit `werkzeug/stempeltest.html`:
  `mousedown` + `preventDefault` hält Tastatur und Markierung auch in Safari, die Farbspur liegt ohne Versatz unter dem Text.
- **Bilder** sucht die App im Frontmatter der geladenen Notizen (z. B. `banner:`), holt sie einmal und legt sie
  im Cache-Speicher des Browsers ab (nicht im localStorage, der hat nur wenige MB). Ein Bild, dessen Pfad nicht
  stimmt, fehlt am Handy genauso wie im Hub am Mac.
- **Nach Änderungen an der Hülle** in `sw.js` die Version `V` hochzählen. Am iPhone kommt eine Änderung
  beim **zweiten** Öffnen an (erst lädt die App die neue `sw.js`, dann damit die neuen Dateien). GitHub Pages
  lässt Dateien 10 Minuten zwischenspeichern; `sw.js` fragt deshalb mit `cache:'no-cache'` jedes Mal nach.
- **App-Symbole nur aus `icon-512.png` verkleinern** (`sips -z 180 180 training/icon-512.png --out training/icon-180.png`), nie direkt
  per Chrome-Screenshot erzeugen: Chrome öffnet kein Fenster unter ~500 px, kleine Symbole zeigen dann nur den
  linken Rand des Motivs (passiert am 08.10.). Nach neuem Symbol `?v=` in `index.html` und Manifest hochzählen,
  am iPhone das Symbol löschen und neu „Zum Home-Bildschirm“ — iOS übernimmt es nur beim Hinzufügen.
- Ausgeliefert über GitHub Pages (`kuyajstn/mindos-apps`, bis 09.10. `kuyajstn/Training`; öffentlich — der Code enthält keine Daten
  und keinen Schlüssel; der Schlüssel liegt nur im Browser des Handys).

## Küche: Reiter Profil (15.10., `apps-v56`)

Vierter Reiter, die Leiste unten hat seitdem vier Spalten (`kitchen/mobil.css`). Geladen werden dafür zusätzlich
`Ernährungsziele.md`, `Körperdaten.md`, `Körperanalyse Seca.md` und die Ordner `Training Logs/` (Training des Tages im
Kalorienziel) und `Ernährung/Nachkochen/` (Videos, die App legt dort neue an). Fehlt ein Ordner auf GitHub, liefert `gh` null,
die Liste bleibt leer. **Kopfzeile messen** (`app.js`, `--kopf-rest`): Seit es zwei `.kt-top` gibt (Tagebuch, Profil), wird
die **sichtbare** gemessen und auch auf `style`-Änderungen gehört; vorher maß die App die ausgeblendete (Höhe 0), und der
Inhalt rutschte im Profil unter die Kopfzeile. Hub-Seite: `MindOS/02 Life OS/1. Agent — Life OS.md`.

## Küche: Stand (09.10.)

Viermal so groß wie der Training Hub (324 KB) und mit Schreibwegen, die die App heute verweigert:
`processFrontMatter` (3×, u. a. `done`-Toggle am Meal Plan, `pause` an der Daily Note), `vault.modify` mit
Umschreiben statt Anhängen (5×, z. B. `Zutaten Check`, `Einkaufsliste`, `Reste Ablage`), `trash`/`trashFile`,
`metadataCache.getFileCache` (Überschriften von `Vorrat.md`), `getResourcePath` (Bilder), `executeCommandById`.
Liste neu erzeugen: `grep -o "dv\.[a-zA-Z]*\|app\.[a-zA-Z.]*\|require([^)]*)" "MindOS/02 Life OS/Ernährung/Kitchen Hub.md" | sort | uniq -c`.
Entschieden (Justin, 09.10.): **Umschreiben mit sha-Prüfung, auch aus der Warteschlange.** In `app.js` gebaut,
dazu der Spielstand jede Minute und eine Ansage, wenn das Zusammenführen scheitert.
**Ausgerollt am 09.10.** (`https://kuyajstn.github.io/mindos-apps/kitchen/`): alle Stellen nachgebildet, Handy-Layout (Leiste unten, Kopf
angeheftet, Dialog als Blatt; **seit 10.10.** ohne den Kopf „Kitchen“ mit Glocke, angeheftet ist die Tageszeile `.kt-top` des Tagebuchs), Symbol `kitchen/icon-*.png` (Quelle `werkzeug/icon-kitchen.html`, fotografiert mit
headless Chrome: `--headless=new --window-size=512,512 --screenshot=…`, das geht auch unter 500 px). Mit dem echten
Hub gegen eine Kopie geschrieben: anlegen, „gegessen“ umschalten, Favorit, entfernen.
**Leser** (`leserOeffnen` in `app.js`): Am Mac öffnet der Hub Notizen in Obsidian, am Handy zeigt die App sie selbst
als Blatt. Haken an Zutaten und Schritten nur zum Mitkochen (nicht gespeichert), Bildschirm bleibt an (Wake Lock). **Rezepte (`type: recipe`) als Kochansicht** (seit 10.10., `kochteile`): Abschnitte mit 🛒/🔥/📦 bzw. Zutaten, Zubereitung, Bausteine, Produkt oben, alles andere eingeklappt unter „Werte und Notizen“. `video:` am Rezept wird ein Knopf (YouTube, TikTok, Instagram). **Kochlauf** (seit 10.10., `kochlaufOeffnen`): Lesen → „Kochen starten“ → Wählen → Vorbereiten und Kochen mit zwei Balken → „Als gegessen eintragen“. Rechnung und Eintragen kommen vom Hub über `window.__kh` (fehlt es, zeigt der Leser die Kochansicht wie vorher), Stand unter `ki-lauf:<Pfad>`, verfällt nach 12 Stunden. ✕ pausiert, ‹ geht zurück, zurück zum Lesen beendet den Lauf (mit Haken erst beim zweiten Tipp). **Meal Prep** (seit 10.10.): „Gekocht für N“ bei Wählen, Mengen × N beim Vorbereiten (`mengenImTopf`), am Ende `__kh.eintragen(…, { rest })` oder `__kh.ablegen`. **Scrollposition je Reiter** (seit 10.10., `nachStart` in `kitchen/index.html`): Jeder Reiter merkt sich seine eigene, sonst übernahm Planen die des langen Tagebuchs. **Gezeichnet mit den Klassen des Hubs** (Blatt mit `.kh`, Symbole aus `window.__kh.ikon`), nie nachbauen: Eine nachgebaute Fassung lief am 10.10. sofort auseinander. Eigenes CSS in `kitchen/mobil.css` nur für Blatt, Balken und Fuß. Warum: `MindOS/05 Stack/Context/Decisions/Kochansicht statt ausgelagerter Notizen.md`.
**Vor dem Ausrollen prüfen:** Jede Datei aus `HUELLE` in `sw.js` muss existieren, sonst scheitert die Installation, und
auch das Training verliert seinen Offline-Stand.
Am Handy bewusst nicht: die offenen Tasks zum Hub (`01 Action` wird nicht geladen). **„Beschreiben“ geht seit 09.10.**: ohne Claudian, als
Eintrag, der auf Werte wartet (Kitchen Hub, Stufe 3). Dafür hat `shim()` `app.isMobile = true` (der Hub fragt danach) und
`vault.createBinary`: Das Foto liegt sofort im Bilder-Speicher und geht als `art:'bild'` (schon Base64, nicht im Text-Cache) durch die
Warteschlange, vor dem Eintrag, der darauf zeigt. Scheitert es, ist nur das Foto weg, nicht der Eintrag.
Entschieden (Justin, 09.10.): **Am Handy je Hub eine eigene App** mit eigenem Symbol, kein Umschalter. Der Nachbau von Obsidian (`shim()`) wird trotzdem geteilt, nicht kopiert.

## Küche: Rezept-Blatt im Leser (15.10., `apps-v60`)

Seit dem Umbau der Küche (`MindOS/05 Stack/Context/Decisions/Küche in Reihen nach Sorte.md`) tragen Karten keine Knöpfe mehr, ein Tipp öffnet den Leser.
**Jedes Rezept (`type: recipe`) geht in `kochlaufOeffnen`**, auch ohne passende Überschriften (dann steht der ganze Text oben). Die Lesen-Phase
hat einen Fuß aus Knöpfen des Hubs (`.kk-zweit`, `.kk-gross`): Favorit · Entfernen, darunter Eintragen und Kochen. Kochen nur, wenn der Text
eine Zubereitung hat und das Rezept nicht `kind: fertig` ist. Was die Knöpfe tun, macht der Hub über `window.__kh`: `blatt(path)`
(Favorit, archiviert, fertig), `favorit`, `zurueckholen`, `entfernen` (Rückfrage im Hub-Blatt), `eintragenBlatt` (‹ dort öffnet den Leser
wieder). Fehlt `__kh.blatt` (alter Hub), zeigt der Leser wie vorher „Kochen starten“. In `kitchen/mobil.css` dazu der Fuß und die Reihen bis an den Rand.

Seit `apps-v60` (15.10. abends) steht der Fuß in **einer** Reihe mit einer Höhe: Favorit und Entfernen als Symbol (`.kk-ik`), dann Eintragen und Kochen.

## Steps (18.12., `apps-v77`)

Der Action Hub `01 Action/Steps.md` als App unter `/steps/`, Kürzel `st`. Der Hub ist nur `dv.view`, `view.js` wird aus dem Entwurf gebaut (`mindos-entwuerfe/steps-bau/bauen.py`, nie von Hand ändern). **Am Handy zeichnet derselbe Code eine eigene, abgespeckte Oberfläche** (`steps-bau/handy.js`, aktiv sobald `window.HUB_APP` da ist): vier Reiter, Blätter von unten, Menü bei ••• und Gedrückthalten. Geschrieben wird über dieselben Wege wie am Mac. Entscheidungen und offene Fragen: `mindos-entwuerfe/steps-app-handoff.md`.
**Dafür kam in `app.js` dazu** (die anderen Apps merken davon nichts): `metadataCache.getFileCache(f).links` (`verweise()`, Wikilinks samt Zeile, ohne Einbettungen und Code; Steps liest daraus die Reihenfolge) und **`HUB_APP.bildOrdner`**: Bilder, die im Frontmatter nur als `[[Name.png]]` stehen (Cover der Vorhaben), sucht `bildKarte()` in diesem Ordner samt Unterordnern, gemerkt je Ordner mit seinem sha (`st-bildkarte`). Die Blätter `.steps-ebene .sh-blatt.auf` stehen in `BLATT`, `offenesBlatt`, `nachbauen` und `feldZeigen`. `APP.wartet` hält den Neuaufbau an, solange ein Finger eine Zeile zieht.
**Rahmen:** `#hub` fest auf `--app-h`, gescrollt wird nur `#sh-seite` und die Seiten eine Ebene tiefer (`.sh-push`). Blätter, Menüs und Meldungen liegen in der Ebene am `<body>` (`.steps.steps-ebene`), die bei offener Tastatur `--vv-o`/`--vv-h` folgt. Blätter ruhen ohne `transform` (das setzt `app.js` beim Wegwischen). Regeln für die Ebene brauchen `.steps.steps-ebene` vorn, sonst gewinnt das CSS aus `view.js`, das später im Dokument steht.
**Grenzen:** Kein Umbenennen (`renameFile` fehlt, Links rissen still ab), keine Google-Termine und kein Zeitstrahl (liest nur der Mac), kein Logbuch-Reiter.
**Geprüft am 18.12.** im Testserver (Chrome, 390 px, Sicherheitsabstände nachgestellt, Touch nachgestellt), gegen eine Teilkopie des Vaults geschrieben: holen, abhaken, Löschen mit Rückfrage, neuer Step und neue Erledigung, Step im Vorhaben, Vorhaben wechseln, Frosch, Timer samt Mini-Leiste, Umsortieren durch Gedrückthalten und Ziehen, Zurückwischen, Woche wischen. Desktop-Fassung mit derselben `view.js` unverändert. **Ungeprüft, nur am iPhone:** Gedrückthalten und Ziehen in Safari, Rad-Auswahl für Datum und Uhrzeit, Tastatur in echt.

## Training neu (28.12., `apps-v85`, ausgerollt)

Unter `/training-neu/`, Kürzel `tn`, neben der alten `training/`. Hub `02 Life OS/Training.md` (→ `dv.view`), Code aus `mindos-entwuerfe/training-neu-quelle/`, gebaut mit `training-bau/bauen.mjs`, `view.js` nie von Hand ändern. Bausteine der neuen Küche, deshalb in `app.js` überall neben `.kue` eingetragen (`.trn`: Blätter `eigen`, Rad `.pick`, `nachbauen`, `imBlatt`). Der Lauf wischt sich selbst weg.
**Ändert sich nur der Hub, reicht der Bau ins Vault**, die App holt `view.js` beim Öffnen. `V` in `sw.js` nur bei Änderungen hier im Ordner.
**Geprüft am 28.12.** in Chrome mit nachgestellten Fingern (CDP `Input.dispatchTouchEvent`) gegen Testkopien: Training bis Abschluss samt Notiz, Rad, Wischen, Neustart mitten im Training, Funkloch, freies Workout mit Tagestausch, Tag ziehen. **Ungeprüft:** iPhone.

**Mitteilung am Pausenende (31.12., `apps-v89`):** Der Hub meldet jede Änderung der Pause (`training-bau/fuss.js` → `training-neu/mitteilung.js`) an einen kleinen Dienst bei Cloudflare (`dienst/pause.mjs`, Worker „pause“ in Justins Konto, kostenlos). Der zählt mit und schickt die Mitteilung, auch wenn das iPhone gesperrt ist.
Adresse und Zugangscode stehen in `dienst.json` auf dem Zweig `mitteilung` im privaten Vault-Repo (**Zweig nie löschen**), nie hier, dieses Repo ist öffentlich. Kopie und privater Schlüssel am Mac: `~/.config/mindos-mitteilung/`.
Ausrollen: in `dienst/` `npx wrangler deploy` (angemeldet seit 31.12. mit nur drei Rechten: `wrangler login --scopes account:read user:read workers_scripts:write`, die Warnung über fehlende Rechte ist gewollt). Neuer Code: `wrangler secret put CODE`, dann `dienst.json` nachziehen, die App holt ihn bei 401 von selbst.
**Geprüft 31.12.** in Chrome mit echtem Dienst: Testen, Pause mit geschlossener App, zurückgenommener Satz. **Ungeprüft:** iPhone im Training.

## Finanzen (30.12., `apps-v88`)

Unter `/finanzen/`, Kürzel `fi`. Dieselbe Oberfläche wie in der Kommandozentrale (`mindos-entwuerfe/finanzen.html`, Schalter `HANDY`), gebaut mit `mindos-entwuerfe/finanzen-bau/bauen.mjs "<Vault>"` nach `99 System/Utility/Views/Finanzen/view.js`, nie von Hand ändern. **Nach jeder Änderung an `finanzen.html`, `reiter/guss.css`, `reiter/bausteine.css` oder `reiter/logos.js` neu bauen**, sonst driftet das iPhone.
**Ohne Obsidian-Notiz:** `HUB_APP.hub` darf seit `apps-v88` gleich eine `.js` sein. **Der Code bleibt im privaten Vault-Repo**, weil er Bank, Anbieter und Namen nennt; hier im öffentlichen Repo steht davon nichts.
**Neuaufbau:** `window.__fin` bleibt bestehen und zeichnet neu, nur eine neue Fassung (`STAND`) ersetzt es. Blätter `.fin .blatt.auf` stehen in `BLATT`, `offenesBlatt`, `nachbauen` und `imBlatt`.
**In `app.js` für alle Apps neu:** Kam beim Anhängen nur die Antwort nicht an, wird der Eintrag beim nächsten Versuch nicht doppelt angehängt (`op.da`). Dazu `vault.getMarkdownFiles`.
**Gleichzeitig am Mac und Handy gebucht:** `Buchungen/*.md` steht im Vault in `.gitattributes` (`merge=union`), auch die erste Buchung eines Monats von beiden Seiten geht zusammen (nachgestellt).
**Grenze:** Beide prüfen denselben Kontostand innerhalb derselben Minute → `Guthaben.md` klemmt beim Abgleich, der Mac sagt es an.
**Geprüft am 30.12.** im Testserver gegen eine Kopie (Chrome, 390 px, Abstände nachgestellt): buchen, zweimal dasselbe, Kategorie, löschen und zurück, Kontostand, Funkloch, verlorene Antwort, fremde Buchung dazwischen, Ablehnung bei veraltetem Stand, Wegwischen, Nachladen bei offenem Blatt, breite Ansicht. **Ungeprüft:** echtes iPhone.

## Küche neu (07.12., `apps-v62`, nicht ausgerollt)

Die neue Küche (`MindOS/05 Stack/MindOS/Küche — Aufbau.md`) als eigene App unter `/kueche/`, Kürzel `ku`. Die alte `kitchen/` bleibt unverändert, bis Justin umsteigt.
Der Hub ist nur `await dv.view("99 System/Utility/Views/Kueche")`, der Code (`view.js`) steht deshalb in `HUB_APP.dateien`. **Seit `apps-v82` (25.12.) lädt die App dafür `Views/Kueche Handy`** (`HUB_APP.ansicht`, Weiche in `dv.view`; liegt die Datei noch nicht im Speicher, kurz die alte), Obsidian behält `Views/Kueche`. Welche Dateien die Küche liest: `PFAD` in `mindos-entwuerfe/kueche-bau/daten.js`.
**Dafür kam in `shim()` dazu** (die anderen Apps merken davon nichts): `dv.view(pfad, input)` (`<pfad>.js` oder `<pfad>/view.js` + `view.css` aus den geladenen Dateien, ausgeführt mit `dv, input, app, require`), `dv.el(tag, text, { cls, attr, container })`, `vault.createFolder` (tut nichts, der Ordner entsteht mit der ersten Datei), `metadataCache.getFirstLinkpathDest`, `file.ctime`/`mtime`. **Nur mit `HUB_APP.nummeriert`:** `file.lists` auch mit nummerierten Einträgen („1. Schritt“, sonst fehlt die Zubereitung) und `parent` wie Dataview.
**Rahmen:** `hoehe()` der Küche findet hier keinen Obsidian-Tab. `kueche/mobil.css` stellt `#hub` fest auf `--app-h` (die Seite scrollt nie, nur `.scroll` im Rahmen), bei offener Tastatur auf `--vv-h`/`--vv-o` (Leiste und feste Knöpfe weg). Abstände oben und unten aus `--sa-o`/`--sa-u`, Leiste `--kue-lh`. `APP.wartet` hält den Neuaufbau an, solange die Meldung oben steht.
**Grenzen:** Umbenennen eines Rezepts geht nur am Mac (`renameFile` fehlt, die Küche sagt das selbst). `ctime`/`mtime` kommen aus dem Datum vorn im Dateinamen (GitHub nennt keine Zeiten), sonst 0: Einträge desselben Tags sortieren nach Namen statt nach Anlegen.
**Geprüft am 07.12.** im Testserver (Chrome, 390 px, Sicherheitsabstände nachgestellt): vier Reiter, Rezept, Kochlauf bis „Eintragen“, Blatt bei nachgestellter Tastatur. Gegen eine Teilkopie geschrieben: ✓ gegessen, Einplanen, Entfernen, Kochlauf eintragen, Festhalten mit Text und Foto, Einkauf abhaken/zurücknehmen (`Einkauf.md` neu angelegt), Nachkochen (neuer Ordner). **Ungeprüft, nur am iPhone:** Safe Areas und Tastatur in echt, Foto aus Kamera/Mediathek (HEIC), `navigator.clipboard`, Ziehen zum Umsortieren mit dem Finger.
**Rad der Küche (`#pick`, 20.12., noch nicht ausgerollt):** Es hängt am Rahmen `#ph` neben dem Blatt, nicht darin. Die Wisch-Sperre hielt es deshalb für Hintergrund und verhinderte jedes `touchmove`, am iPhone drehten sich die Walzen nicht (Obsidian unberührt). `touchstart` nimmt `.kue .pick` jetzt vorweg aus: Walzen frei, der Rest des Rads fest. Gemessen mit nachgestellten Touch-Ereignissen (`defaultPrevented` auf der Walze `false`, auf Kopf und Grund `true`).
`werkzeug/schreibtest.mjs` hat seit 07.12. ein `matchMedia` in der Attrappe (seit `apps-v58` brach der Test beim Laden ab).
