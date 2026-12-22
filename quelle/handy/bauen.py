"""Baut aus den Quelldateien die Handy-Version für GitHub Pages. Aufruf: python3 bauen.py <Zielordner>"""
import hashlib, pathlib, re, shutil, sys, json
hier = pathlib.Path(__file__).resolve().parent; quelle = hier.parent; ziel = pathlib.Path(sys.argv[1]); ziel.mkdir(parents=True, exist_ok=True)
for f in ["app.js", "lektionen.js", "zusatz.js", "markt.js"]: shutil.copy(quelle / f, ziel / f)
for f in ["schriften", "symbole"]: shutil.copytree(hier / f, ziel / f, dirs_exist_ok=True)
(ziel / "stil.css").write_text((hier / "schriften.css").read_text() + (quelle / "stil.css").read_text())
h = (quelle / "index.html").read_text()
h = re.sub(r'<meta name="claude:search".*?>\n', '<meta name="description" content="Aktien und Börse verstehen, ganz von vorn: kurze Lektionen, Quizfragen und ein erfundener Übungsmarkt.">\n', h)
h = re.sub(r'<link rel="stylesheet" href="https://fonts.*?>\n', '', h).replace("  <claude-share></claude-share>\n", "")
h = h.replace("initial-scale=1", "initial-scale=1, viewport-fit=cover")
h = h.replace("</head>", '''<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="symbole/192.png">
<link rel="apple-touch-icon" href="symbole/180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Auf Kurs">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b2029" media="(prefers-color-scheme: dark)">
</head>''')
h = h.replace("</body>", '''<script>
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
navigator.storage?.persist?.().catch(() => {});
</script>
</body>''')
assert "claude" not in h and "googleapis" not in h
(ziel / "index.html").write_text(h)
(ziel / "manifest.webmanifest").write_text(json.dumps({"name": "Auf Kurs", "short_name": "Auf Kurs", "description": "Aktien und Börse verstehen, ganz von vorn", "lang": "de", "id": "./", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#ffffff", "theme_color": "#0d5c75", "icons": [{"src": f"symbole/{n}.png", "sizes": f"{n}x{n}", "type": "image/png", "purpose": p} for n in (192, 512) for p in ("any", "maskable")]}, ensure_ascii=False, indent=2))
(ziel / ".nojekyll").write_text("")
shutil.copy(hier / "README.md", ziel / "README.md")
dateien = sorted(str(p.relative_to(ziel)) for p in ziel.rglob("*") if p.is_file() and ".git/" not in str(p) + "/" and p.suffix in {".html", ".css", ".js", ".woff2", ".png", ".webmanifest"} and p.name != "sw.js")
stand = hashlib.sha256(b"".join((ziel / d).read_bytes() for d in dateien)).hexdigest()[:12]
(ziel / "sw.js").write_text(f'''// Von bauen.py erzeugt. Macht die App offline nutzbar; ein neuer Stand ersetzt den alten beim nächsten Öffnen.
const LAGER = "aufkurs-{stand}", DATEIEN = {json.dumps(["./"] + dateien)};
self.addEventListener("install", e => e.waitUntil(caches.open(LAGER).then(c => c.addAll(DATEIEN.map(d => new Request(d, {{ cache: "reload" }})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("aufkurs-") && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {{ if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(LAGER).then(c => c.match(e.request, {{ ignoreSearch: true }})).then(r => r || fetch(e.request))); }});
''')
print("gebaut", stand, len(dateien), "Dateien")
