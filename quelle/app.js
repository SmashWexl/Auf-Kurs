{
const $ = s => document.querySelector(s), app = $("#app"), lek = $("#lektion"), fen = $("#fenster");
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const f2 = x => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f0 = x => Math.round(x).toLocaleString("de-DE");
const f1 = x => x.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const pz = x => `<span class="zahl ${x > .0005 ? "auf" : x < -.0005 ? "ab" : ""}">${x > .0005 ? "▲ +" : x < -.0005 ? "▼ −" : ""}${f1(Math.abs(x * 100))} %</span>`;
const pm = x => `<span class="zahl ${x > .004 ? "auf" : x < -.004 ? "ab" : ""}">${x > .004 ? "+" : x < -.004 ? "−" : ""}${f2(Math.abs(x))}</span>`;
const cent = x => Math.round(x * 100) / 100;
const mische = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const heute = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const ALLE = KAPITEL.flatMap(k => k.l), LEK = Object.fromEntries(ALLE.map(l => [l.id, l]));
const RANG = ["Landratte", "An Bord", "Deckhand", "Seefest", "Ausguck", "Sturmerprobt", "Steuerhand", "Navigation", "Kapitänspatent"];
const FREI = { "1.4": "Der Handel im Übungsmarkt ist offen, dazu gibt es 500 Taler Startkapital.", "2.4": "Im Übungsmarkt kannst du jetzt Limit-Orders aufgeben.", "4.3": "Im Übungsmarkt wartet eine KGV-Aufgabe auf dich.", "6.2": "Im Übungsmarkt kannst du jetzt den Sieben-Meere-ETF kaufen." };
const GEB = 2;

/* ---------- Spielstand ---------- */
const neu = () => ({ v: 1, n: 0, seed: Math.floor(Math.random() * 1e9), T: 0, w: 4, cash: 0, done: {}, ex: {}, rev: {}, pos: {}, ord: [], log: [], sh: 0, ein: 0, aus: 0, auf: {}, chk: {}, tag: 0, st: 0, set: {}, fg: 0 });
let S = neu(), L = null, offen = false, tk = null, breite = 52, dbDoc = null, bereit = false, schreibt = false, nochmal = false, uhr = 0, banner = "", R = { an: false, t: "", e: null };
try { const j = localStorage.getItem("aufkurs"); if (j) S = { ...S, ...JSON.parse(j) }; } catch { }
function sichern() {
  S.n++;
  try { localStorage.setItem("aufkurs", JSON.stringify(S)); } catch { }
  clearTimeout(uhr); uhr = setTimeout(hoch, 700);
}
async function hoch() {
  if (!dbDoc || !bereit) return;
  if (schreibt) { nochmal = true; return; }
  schreibt = true;
  try { await dbDoc.set({ n: S.n, j: JSON.stringify(S) }); } catch { }
  schreibt = false; if (nochmal) { nochmal = false; hoch(); }
}
function tagesbonus() { if (S.tag === heute()) return; const alt = S.tag; S.tag = heute(); if (alt) { S.w += 2; sichern(); } }
async function verbinden() {
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const id = db && user && await user.id(); if (!id) return;
    dbDoc = db.doc("data/users/" + id + "/stand");
    dbDoc.onSnapshot(s => {
      if (s.metadata?.fromCache && !s.exists) return;
      if (s.exists && s.data().n > S.n) { try { S = { ...neu(), ...JSON.parse(s.data().j) }; localStorage.setItem("aufkurs", s.data().j); } catch { } tagesbonus(); if (!offen) zeige(); }
      if (!s.metadata?.fromCache && !bereit) { bereit = true; if (S.n > (s.exists ? s.data().n : 0)) hoch(); }
    }, () => { });
  } catch { }
}
function melde(t) { const d = document.createElement("div"); d.textContent = t; const m = $("#meldung"); (fen.open ? fen : document.body).append(m); m.append(d); setTimeout(() => d.remove(), 5000); }

/* ---------- Lernlogik ---------- */
const fertig = id => !!S.done[id];
const fragen = l => l.s.map((x, i) => x.k === "c" ? null : l.id + "/" + i).filter(Boolean);
// "1.1/4" ist ein Schritt der Lektion, "1.1/4+0" eine Zusatzkarte davor
const schritt = q => { const [a, z] = q.split("+"), [l, i] = a.split("/"); return z === undefined ? LEK[l].s[i] : ZUSATZ[a][z]; };
const ablauf = id => LEK[id].s.flatMap((_, i) => { const q = id + "/" + i; return [...(ZUSATZ[q] || []).map((_, j) => q + "+" + j), q]; });
const naechste = () => ALLE.find(l => !fertig(l.id));
const offenL = l => { const i = ALLE.indexOf(l); return fertig(l.id) || i === 0 || fertig(ALLE[i - 1].id); };
const faellig = () => Object.keys(S.rev).filter(q => S.rev[q][1] <= heute() && LEK[q.split("/")[0]]?.s[q.split("/")[1]]);
const ABST = [1, 3, 7, 16, 35];
function merke(q, ok) { const b = S.rev[q] ? (ok ? Math.min(4, S.rev[q][0] + 1) : 0) : ok ? 1 : 0; S.rev[q] = [b, heute() + ABST[b]]; }
function starte(m, id) {
  if (L && L.m === m && L.id === id && !L.ende) { offen = true; zeigeL(); return; }
  let s;
  if (m === "l") s = ablauf(id);
  if (m === "e") { const k = KAPITEL.find(k => k.id === id), je = k.l.map(l => mische(fragen(l))); s = je.map(x => x[0]); s.push(...mische(je.flatMap(x => x.slice(1))).slice(0, 6 - s.length)); s = mische(s); }
  if (m === "r") s = mische(faellig()).slice(0, 8);
  if (m === "f") s = mische(ALLE.filter(l => fertig(l.id)).flatMap(fragen)).slice(0, 6);
  if (!s.length) return;
  L = { m, id, s, i: 0, first: {}, geld: 0, soll: s.length }; offen = true; bereite(); zeigeL();
}
function bereite() {
  R.an = false;
  const x = schritt(L.s[L.i]); L.a = null; L.z = {};
  L.p = x.k === "m" ? mische(x.o.map((_, i) => i)) : x.k === "o" ? mische(x.o.map((_, i) => i)) : x.k === "b" ? mische(x.o.map((_, i) => i)) : [];
  if (x.k === "o" && L.p.every((v, i) => v === i)) L.p.reverse();
  if (x.k === "o") L.z.r = []; if (x.k === "b") L.z.w = {};
}
function zahlAus(t) { t = t.replace(/[\s€%]/g, "").replace("−", "-"); if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, ""); t = t.replace(",", "."); return t === "" ? NaN : Number(t); }
function pruefe(ok) {
  const q = L.s[L.i]; L.a = { ok };
  if (!(q in L.first)) {
    L.first[q] = ok;
    if (ok && (L.m === "l" && !fertig(L.id) || L.m === "r")) { const g = L.m === "l" ? 10 : 5; S.cash += g; L.geld += g; }
    if (L.m === "r" || L.m === "e" || !S.rev[q]) merke(q, ok);
    sichern();
  }
  if (!ok && L.m !== "e") L.s.push(q);
  zeigeL();
}
function weiter() {
  L.i++;
  if (L.i < L.s.length) { bereite(); zeigeL(); return; }
  L.ende = true; L.neu = []; const war11 = fertig("1.4");
  const F = Object.values(L.first); L.ok = F.filter(Boolean).length; L.von = F.length;
  if (L.m === "l") { if (!fertig(L.id)) { S.done[L.id] = 1; S.cash += 30; L.geld += 30; S.w += 4; L.w = 4; if (FREI[L.id]) L.neu.push(FREI[L.id]); } }
  if (L.m === "e") {
    L.best = L.ok >= 5;
    if (L.best && !S.ex[L.id]) {
      S.ex[L.id] = 1; S.cash += 100; L.geld += 100; S.w += 6; L.w = 6;
      KAPITEL.find(k => k.id === L.id).l.forEach(l => { if (!fertig(l.id)) { S.done[l.id] = 2; if (FREI[l.id]) L.neu.push(FREI[l.id]); } });
    }
  }
  if (L.m === "r") { S.w += 2; L.w = 2; } if (L.m === "f") { S.w += 1; L.w = 1; }
  if (!war11 && fertig("1.4")) S.cash += 500;
  sichern(); zeigeL();
}

/* ---------- Markt ---------- */
let simK = "", simV;
const sim = () => { const k = S.seed + "/" + S.T; if (k !== simK) { simK = k; simV = simuliere(S.seed, S.T); } return simV; };
const kurs = (id, zur = 0) => cent(sim().P[id][sim().n - zur]);
const geld = id => cent(kurs(id) * (1 - spanne(id))), brief = id => cent(Math.max(kurs(id) * (1 + spanne(id)), geld(id) + .01));
const frei = () => cent(S.cash - S.ord.filter(o => o.k).reduce((a, o) => a + o.lim * o.q + GEB, 0));
const freiSt = id => (S.pos[id]?.q || 0) - S.ord.filter(o => !o.k && o.id === id).reduce((a, o) => a + o.q, 0);
const wert = () => Object.entries(S.pos).reduce((a, [id, p]) => a + p.q * kurs(id), 0);
function ausfuehren(id, k, q, p, art, warum) {
  const n = papier(id).n;
  if (k) {
    const c = cent(p * q + GEB); S.cash = cent(S.cash - c); S.ein += c; S.sh += c / kurs("MEER");
    const P = S.pos[id] = S.pos[id] || { q: 0, c: 0, t: S.T }; P.q += q; P.c = cent(P.c + c);
    S.log.unshift({ t: S.T, id, x: `Gekauft: ${q} × ${n} zu ${f2(p)}`, w: warum || "" });
  } else {
    const e = cent(p * q - GEB), P = S.pos[id], c = cent(P.c * q / P.q); S.cash = cent(S.cash + e); S.aus += e; S.sh -= e / kurs("MEER");
    P.q -= q; P.c = cent(P.c - c); if (!P.q) delete S.pos[id]; S.st = 0;
    S.log.unshift({ t: S.T, id, x: `Verkauft: ${q} × ${n} zu ${f2(p)}`, g: cent(e - c) });
  }
  S.log.length = Math.min(S.log.length, 80); if (art === "limit") S.auf.limitOk = 1;
}
function rueckgang() { const e = sim().P.MEER, a = e.slice(-60); return e.at(-1) / Math.max(...a) - 1; }
function vor(n) {
  n = Math.min(n, S.w); if (!n) return;
  const alt = wert() + S.cash; let dvs = 0; const erl = [];
  for (let i = 0; i < n; i++) {
    S.w--; S.T++; const s = sim(), d = s.div[s.n] || {};
    for (const id in d) if (S.pos[id]) { const b = cent(d[id] * S.pos[id].q); S.cash = cent(S.cash + b); S.aus += b; S.sh -= b / kurs("MEER"); dvs += b; S.auf.divOk = 1; S.log.unshift({ t: S.T, id, x: "Dividende: " + papier(id).n, g: b }); }
    S.ord = S.ord.filter(o => { const p = o.k ? brief(o.id) : geld(o.id); if (o.k ? p > o.lim : p < o.lim) return true; ausfuehren(o.id, o.k, o.q, p, "limit", o.w); erl.push(papier(o.id).n); return false; });
    if (Object.keys(S.pos).length) { const r = rueckgang(); if (r <= -.15 && !S.st) S.st = 1; if (S.st && r > -.08) { S.auf.sturmOk = 1; S.st = 0; } }
  }
  const diff = wert() + S.cash - alt;
  banner = `${n === 1 ? "Eine Woche" : n + " Wochen"} vergangen.` + (Object.keys(S.pos).length || dvs || erl.length ? ` Dein Vermögen hat sich um ${pm(diff)} Taler verändert.` : "") + (dvs ? ` Dividende erhalten: ${f2(dvs)} Taler.` : "") + (erl.length ? ` Limit-Order ausgeführt: ${erl.join(", ")}.` : "");
  aufgabenPruefen(); sichern(); zeige();
}
const niedrigKGV = () => FIRMEN.filter(f => gje(f.id) > 0).sort((a, b) => kurs(a.id) / gje(a.id) - kurs(b.id) / gje(b.id))[0].id;
const gje = id => cent(sim().E[id][sim().n]);
const AUFGABEN = [
  { id: "erste", l: "1.4", t: "Erster Kauf", d: "Kauf eine beliebige Aktie im Übungsmarkt und gib einen Grund an.", ok: () => S.log.some(x => x.x.startsWith("Gekauft")) },
  { id: "div", l: "1.3", t: "Dividende kassieren", d: "Halte eine Aktie, während sie ihre Dividende zahlt. Welche Firmen zahlen, steht auf ihrer Seite.", ok: () => S.auf.divOk },
  { id: "limit", l: "2.4", t: "Zu meinem Preis", d: "Gib eine Limit-Order auf, die erst später ausgeführt wird.", ok: () => S.auf.limitOk },
  { id: "kgv", l: "4.3", t: "KGV-Detektiv", d: "Welche Firma im Übungsmarkt hat gerade das niedrigste KGV? Kurs und Gewinn je Aktie stehen auf ihrer Seite. Rechne selbst. Verlustfirmen zählen nicht.", ok: () => 0, frage: 1 },
  { id: "streu", l: "5.2", t: "Viele Boote", d: "Halte Aktien aus mindestens vier Branchen, keine davon mit mehr als 40 % Anteil.", ok: () => { const k = Object.keys(S.pos).filter(i => i !== "MEER"), w = k.map(i => S.pos[i].q * kurs(i)), s = w.reduce((a, b) => a + b, 0); return new Set(k.map(i => papier(i).s)).size >= 4 && Math.max(...w) / s <= .4; } },
  { id: "halten", l: "5.3", t: "Langer Atem", d: "Behalte eine Position mindestens 26 Wochen lang.", ok: () => Object.values(S.pos).some(p => S.T - p.t >= 26) },
  { id: "sturm", l: "5.4", t: "Sturm überstanden", d: "Bleib investiert, wenn der Markt um 15 % oder mehr fällt, und verkauf nichts, bis er sich weitgehend erholt hat.", ok: () => S.auf.sturmOk },
  { id: "etf", l: "6.2", t: "Der ganze Korb", d: "Kauf einen Anteil am Sieben-Meere-ETF.", ok: () => !!S.pos.MEER },
];
function belohne(a) { S.auf[a.id] = 1; S.cash = cent(S.cash + 50); melde(`Aufgabe geschafft: ${a.t}. Plus 50 Taler.`); }
function aufgabenPruefen() { AUFGABEN.forEach(a => { if (!S.auf[a.id] && fertig(a.l) && a.ok()) belohne(a); }); }

const GRUND = {
  verst: ["Ich verstehe, womit die Firma Geld verdient", "Ein guter Anfang. Notier dir auch, was gegen die Firma spricht."],
  wert: ["Sie wirkt günstig im Verhältnis zum Gewinn", "Gut, dass du auf Zahlen schaust. Frag dich noch, warum andere weniger bezahlen wollen."],
  streu: ["Ich will breiter streuen", "Sehr vernünftig. Streuung ist der einfachste Schutz vor dem Pech einzelner Firmen."],
  div: ["Sie zahlt Dividende", "Denk daran: Am Zahltag sinkt der Kurs etwa um die Dividende. Es zählt die Gesamtrendite."],
  fall: ["Sie ist stark gefallen", "Vorsicht: Gefallen heißt nicht günstig. Schau in den Nachrichten nach, ob der Grund noch besteht."],
  alle: ["Alle reden darüber", "Das ist FOMO, eine der häufigsten Denkfallen. Der Hype steckt meist schon im Preis."],
  bauch: ["Bauchgefühl", "Ehrlich! Zum Üben ist das in Ordnung. Schau später im Logbuch, wie oft dein Bauch recht hatte."],
};

/* ---------- Bilder ---------- */
const TAL = `<i class="taler" role="img" aria-label="Taler"></i>`;
const IC = {
  lernen: `<path d="M3 5c4-1 7 0 9 2 2-2 5-3 9-2v13c-4-1-7 0-9 2-2-2-5-3-9-2zM12 7v13"/>`, markt: `<path d="M3 17l5-6 4 3 8-9M15 5h5v5"/>`, depot: `<path d="M4 8h16v11H4zM8 8V5h8v3M4 13h16"/>`, lexikon: `<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>`,
  ok: `<path d="M5 13l5 5 9-11"/>`, rechner: `<path d="M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>`, funk: `<path d="M4 9v6h4l8 4V5L8 9zM19 9c1.300 2 1.300 4 0 6"/>`, flagge: `<path d="M6 21V3l13 5-13 5"/>`,
};
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
// Fiete, die Möwe. froh: Flügel hoch, sonst nachdenklich
const fiete = froh => `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#e88a12" stroke-width="4" stroke-linecap="round"><path d="M44 80v13h-7M57 80v13h-7"/></g>
<path d="M14 66c10 2 12-22 24-30 12-7 30-2 32 18 2 20-12 30-28 29C28 82 20 76 14 66z" fill="#fff" stroke="#23404b" stroke-width="2.5"/>
<path d="${froh ? "M46 60C36 50 26 34 8 30c4 18 12 34 32 40z" : "M58 54C46 50 34 56 16 68c14 8 34 8 42-14z"}" fill="#8fa9b3" stroke="#23404b" stroke-width="2.5"/>
<circle cx="60" cy="32" r="18" fill="#fff" stroke="#23404b" stroke-width="2.5"/><path d="M76 29l19 6-19 7z" fill="#f6b91a" stroke="#23404b" stroke-width="2.5" stroke-linejoin="round"/>
${froh ? `<path d="M61 31c2-4 6-4 8 0" fill="none" stroke="#23404b" stroke-width="3" stroke-linecap="round"/>` : `<circle cx="66" cy="31" r="3" fill="#23404b"/><path d="M61 24l8-1" stroke="#23404b" stroke-width="2.5" stroke-linecap="round"/>`}
<path d="M44 18c4-13 27-15 32-3z" fill="#cf3126" stroke="#23404b" stroke-width="2.5"/><path d="M42 20c10 1 24 0 36-6" stroke="#23404b" stroke-width="5" stroke-linecap="round"/></svg>`;
const sagt = (t, froh) => `<div class="fiete">${fiete(froh)}<p>${t}</p></div>`;
const wer = (t, w, max, txt, k = "") => `<div class="balk"><div><span>${t}</span><b class="zahl">${txt}</b></div><span class="b"><i class="${k}" style="width:${Math.max(0, Math.min(100, w / max * 100))}%"></i></span></div>`;

function maleHeld() {
  const h = $(".held"), v = h?.querySelector("svg"); if (!v) return;
  const W = h.clientWidth, H = h.clientHeight, d = sim().P.MEER.slice(-53), lo = Math.min(...d), hi = Math.max(...d), g = W > 760;
  const y0 = H - 40, sp = g ? 95 : 70, Y = x => y0 - 25 - (x - lo) / (hi - lo || 1) * sp, X = i => i / (d.length - 1) * W;
  const pt = d.map((x, i) => X(i).toFixed(1) + "," + Y(x).toFixed(1)).join(" ");
  const si = Math.round((g ? .74 : .62) * (d.length - 1)), sx = X(si), sy = Math.min(Y(d[si - 1]), Y(d[si]), Y(d[si + 1])), k = g ? 1.55 : 1.12;
  v.setAttribute("viewBox", `0 0 ${W} ${H}`);
  v.innerHTML = `<circle cx="${W * .87}" cy="${g ? 105 : H - 285}" r="${g ? 58 : 34}" fill="var(--sonne)"/>
<g fill="var(--sonne)" opacity=".75"><path d="M${W * .5} ${g ? 118 : H - 250}h90a16 16 0 0 0-22-20 26 26 0 0 0-48 2 14 14 0 0 0-20 18z"/></g>
<path d="M0 ${H - 92}C${W * .08} ${H - 180} ${W * .16} ${H - 172} ${W * .25} ${H - 120}S${W * .4} ${H - 118} ${W * .46} ${H - 70}V${H}H0z" fill="light-dark(#e79c86,#234a59)"/>
<path d="M${W * .78} ${H - 70}c${W * .06}-70 ${W * .16}-80 ${W * .23}-40v110H${W * .78}z" fill="light-dark(#eeac91,#1f4452)"/>
<g transform="translate(${sx} ${sy + 9}) scale(${k})"><g id="schiff"><path d="M-3 0V-104" stroke="#5b3320" stroke-width="5"/><path d="M-3-104l20 6-20 7z" fill="#f6b91a"/>
<path d="M1-92C36-78 50-50 46-22 30-16 14-15 1-17z" fill="#fff"/><path d="M1-92C20-74 24-42 15-16L1-17z" fill="#dfe9ea"/><path d="M-8-84C-22-60-38-38-50-21c14 5 28 5 42 3z" fill="#fff"/><path d="M-8-84c-4 24-10 46-22 65 8 1 14 1 22-1z" fill="#dfe9ea"/>
<path d="M8-34l8-10 7 5 11-17" fill="none" stroke="#cf3126" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M-56-13H60C56 6 44 18 28 20H-32C-46 16-54 4-56-13z" fill="#cf3126"/><path d="M-52 2C-48 12-42 18-32 20H28C40 18 48 12 54 2z" fill="#9c1f18"/><path d="M-58-16H62v6H-57z" fill="#5b3320"/>
<g fill="#ffe7c9"><circle cx="-26" cy="-2" r="4"/><circle cx="0" cy="-2" r="4"/><circle cx="26" cy="-2" r="4"/></g></g></g>
<polygon points="0,${H} ${pt} ${W},${H}" fill="var(--meer)"/><polyline points="${pt}" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
<text x="16" y="${H - 12}" fill="#fff" font-size="14" font-family="Nunito Sans,sans-serif">Die Wasserlinie zeigt ein Jahr Übungsmarkt</text>`;
}

function zeichne(box, d, o = {}) {
  if (!box) return; const W = box.clientWidth, H = box.clientHeight; if (!W) return;
  const re = 54, un = 24, alle = o.lin ? [...d, o.lin] : d; let lo = Math.min(...alle), hi = Math.max(...alle); const pad = (hi - lo || 1) * .1; lo -= pad; hi += pad;
  const X = i => i / (d.length - 1) * (W - re), Y = v => 8 + (hi - v) / (hi - lo) * (H - un - 8), dez = hi - lo < 8 ? f2 : f0;
  const pt = d.map((v, i) => X(i).toFixed(1) + "," + Y(v).toFixed(1)).join(" "), gy = [.12, .5, .88].map(k => lo + (hi - lo) * k);
  box.innerHTML = `<svg role="img" aria-label="Kursverlauf von ${f2(d[0])} bis ${f2(d.at(-1))}">${gy.map(v => `<line x1="0" x2="${W - re}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linie)"/><text x="${W - re + 7}" y="${Y(v) + 4}">${dez(v)}</text>`).join("")}
<polygon points="0,${H - un} ${pt} ${W - re},${H - un}" fill="var(--taste)" opacity=".12"/><polyline points="${pt}" fill="none" stroke="var(--taste)" stroke-width="2.5" stroke-linejoin="round"/>
${o.lin ? `<line x1="0" x2="${W - re}" y1="${Y(o.lin)}" y2="${Y(o.lin)}" stroke="var(--rot)" stroke-width="2" stroke-dasharray="6 5"/><text x="4" y="${Y(o.lin) - 6}">Dein Kaufpreis</text>` : ""}
<text x="0" y="${H - 4}">${o.l}</text><text x="${W - re}" y="${H - 4}" text-anchor="end">${o.r}</text><g class="z" visibility="hidden"><line y1="8" y2="${H - un}" stroke="var(--leise)"/><circle r="5" fill="var(--taste)" stroke="var(--bg)" stroke-width="2"/></g></svg><div class="tip" hidden></div>`;
  const z = box.querySelector(".z"), tip = box.querySelector(".tip");
  box.onpointermove = e => { const i = Math.max(0, Math.min(d.length - 1, Math.round((e.clientX - box.getBoundingClientRect().left) / (W - re) * (d.length - 1)))); z.setAttribute("visibility", "visible"); z.children[0].setAttribute("x1", X(i)); z.children[0].setAttribute("x2", X(i)); z.children[1].setAttribute("cx", X(i)); z.children[1].setAttribute("cy", Y(d[i])); tip.hidden = false; tip.textContent = `${o.f ? o.f(d.length - 1 - i) + ": " : ""}${f2(d[i])}`; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X(i) - tip.offsetWidth / 2)) + "px"; };
  box.onpointerleave = () => { z.setAttribute("visibility", "hidden"); tip.hidden = true; };
}
const vorW = n => n === 0 ? "Jetzt" : n === 1 ? "vor 1 Woche" : `vor ${n} Wochen`;
function maleKurs() { const b = $("#kurs"); if (!b) return; const id = b.dataset.id, d = sim().P[id].slice(-(breite + 1)), p = S.pos[id]; zeichne(b, d, { l: vorW(d.length - 1), r: "Jetzt", f: vorW, lin: p && b.dataset.p ? p.c / p.q : 0 }); }

/* ---------- Mitmach-Elemente: Regler [Schlüssel, Name, min, max, Schritt, Start, Anzeige] ---------- */
const eu = x => f0(x) + " €", pr = x => f1(x) + " %";
const wachse = (k, r, j) => k * (1 + r / 100) ** j;
const WIDGETS = {
  anteil: { i: [["n", "Deine Aktien", 0, 100, 1, 5, x => x + " Stück"]], f: v => `<div class="gross">Dir gehören ${v.n} %</div><div class="feld100" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => `<i class="${i < v.n ? "an" : ""}"></i>`).join("")}</div><p>Verteilt die Firma 10.000 € Gewinn an alle, bekommst du <b>${eu(v.n * 100)}</b>.${v.n > 50 ? " Mit mehr als der Hälfte der Stimmen bestimmst du meistens allein." : ""}</p>` },
  gewinnrechner: { i: [["a", "Kaufpreis", 1, 100, 1, 30, x => x + " €"], ["b", "Verkaufspreis", 1, 100, 1, 36, x => x + " €"], ["q", "Anzahl Aktien", 1, 50, 1, 20, x => x]], f: v => { const d = v.b - v.a; return `<p>Pro Aktie: ${v.b} − ${v.a} = <b>${d} €</b><br>Gesamt: ${d < 0 ? `(${d})` : d} × ${v.q} = <b>${f0(d * v.q)} €</b></p><div class="gross">${d > 0 ? "Gewinn: " + eu(d * v.q) : d < 0 ? "Verlust: " + eu(-d * v.q) : "Weder Gewinn noch Verlust"}</div>`; } },
  prozent: { i: [["a", "Alter Preis", 10, 100, 1, 40, x => x + " €"], ["b", "Neuer Preis", 10, 100, 1, 46, x => x + " €"]], f: v => { const d = v.b - v.a; return `<p>${v.b} − ${v.a} = ${d}<br>${d} ÷ ${v.a} = ${(d / v.a).toLocaleString("de-DE", { maximumFractionDigits: 3 })}</p><div class="gross">${d > 0 ? "+" : d < 0 ? "−" : ""}${pr(Math.abs(d / v.a * 100))}</div>`; } },
  spread: { i: [["p", "Kurs in der Mitte", 10, 200, 5, 50, eu], ["s", "Spread", .1, 4, .1, 1, pr], ["q", "Stückzahl", 1, 100, 1, 10, x => x]], f: v => { const s = v.p * v.s / 100; return `<div class="werte"><div>Du verkaufst zu<div class="gross">${f2(v.p - s / 2)} €</div></div><div>Du kaufst zu<div class="gross">${f2(v.p + s / 2)} €</div></div></div><p>Kaufen und sofort wieder verkaufen kostet dich <b>${f2(s * v.q)} €</b>.</p>`; } },
  erwartung: { i: [["e", "Erwarteter Gewinnzuwachs", -20, 40, 1, 20, pr], ["t", "Gemeldeter Gewinnzuwachs", -20, 40, 1, 10, pr]], f: v => { const d = v.t - v.e; return `<div class="gross">${d > 1 ? "Der Kurs steigt eher" : d < -1 ? "Der Kurs fällt eher" : "Es passiert wenig"}</div><p>${d > 1 ? "Die Meldung ist besser als erwartet." : d < -1 ? "Die Meldung ist schlechter als erwartet" + (v.t > 0 ? ", obwohl der Gewinn gewachsen ist." : ".") : "Alle hatten das schon erwartet. Es war eingepreist."}</p>`; } },
  gewinn: { i: [["z", "Zutaten und Flaschen", 10000, 70000, 1000, 40000, eu], ["l", "Löhne, Miete, Strom", 10000, 60000, 1000, 45000, eu]], f: v => { const g = 100000 - v.z - v.l; return wer("Umsatz", 100, 100, "100.000 €") + wer("Zutaten und Flaschen", v.z, 1e5, "−" + eu(v.z), "r") + wer("Löhne, Miete, Strom", v.l, 1e5, "−" + eu(v.l), "r") + wer(g >= 0 ? "Gewinn vor Steuern" : "Verlust", Math.abs(g), 1e5, (g < 0 ? "−" : "") + eu(Math.abs(g)), g >= 0 ? "g" : "r"); } },
  marktkap: { i: [["k", "Kurs", 1, 500, 1, 10, eu], ["a", "Anzahl Aktien in Mio.", 1, 1000, 1, 600, f0]], f: v => `<div>Börsenwert der ganzen Firma</div><div class="gross">${v.k * v.a >= 1000 ? f1(v.k * v.a / 1000) + " Mrd. €" : f0(v.k * v.a) + " Mio. €"}</div><p>Zum Vergleich: Eine Aktie zu 500 € mit 10 Mio. Stück ergibt 5 Mrd. €.</p>` },
  kgv: { i: [["k", "Kurs", 5, 200, 1, 60, eu], ["g", "Gewinn je Aktie im Jahr", .5, 15, .5, 4, x => f2(x) + " €"]], f: v => `<div class="gross">KGV ${f1(v.k / v.g)}</div><p>Bleibt der Gewinn gleich, hat die Firma deinen Kaufpreis nach rund <b>${f0(v.k / v.g)} Jahren</b> verdient.</p>` },
  divfalle: { i: [["k", "Kurs", 10, 60, 1, 50, eu]], f: v => `<div class="gross">${pr(200 / v.k)} Dividendenrendite</div><p>Die letzte Dividende war 2 €. ${v.k < 30 ? "Die Rendite sieht super aus, aber nur, weil der Kurs abgestürzt ist." : "Schieb den Kurs nach unten und beobachte die Rendite."}</p>` },
  verlust: { i: [["v", "Verlust", 5, 90, 5, 20, pr]], f: v => { const a = 100 / (1 - v.v / 100) - 100; return wer("So viel hast du verloren", v.v, 900, pr(v.v), "r") + wer("So viel musst du aufholen", a, 900, pr(a)) + `<p>Aus 100 € wurden ${f0(100 - v.v)} €.</p>`; } },
  streuung: { i: [["n", "Anzahl Firmen im Depot", 1, 40, 1, 1, x => x]], f: v => `<div class="feld100" style="grid-template-columns:repeat(10,1fr);max-width:320px" aria-hidden="true">${Array.from({ length: v.n }, (_, i) => `<i class="${i ? "an" : "weg"}"></i>`).join("")}</div><div class="gross">Eine Pleite kostet dich ${pr(100 / v.n)}</div><p>${v.n < 5 ? "Ein einziges Unglück trifft dich hart." : v.n < 15 ? "Schon viel besser. Tut weh, wirft dich aber nicht um." : "Kaum zu spüren. Mehr Firmen bringen jetzt nur noch wenig zusätzlichen Schutz."}</p>` },
  kosten: { i: [["t", "Kosten im Jahr", 0, 2.5, .1, 1.5, pr], ["j", "Jahre", 5, 40, 1, 30, x => x]], f: v => { const a = wachse(1e4, 6, v.j), b = wachse(1e4, 6 - v.t, v.j); return wer("Ohne Kosten", a, a, eu(a)) + wer("Nach Kosten", b, a, eu(b), "g") + `<p>Die Kosten nehmen dir <b>${eu(a - b)}</b>. Annahme: 10.000 € Einsatz, 6 % Ertrag im Jahr.</p>`; } },
  sparplan: { i: [["m", "Pro Monat", 25, 500, 25, 50, eu], ["j", "Jahre", 5, 45, 1, 30, x => x], ["r", "Ertrag im Jahr (Annahme)", 0, 10, .5, 7, pr]], f: v => { const q = v.r / 1200, n = v.j * 12, e = q ? v.m * ((1 + q) ** n - 1) / q : v.m * n; return `<div class="gross">${eu(e)}</div>` + wer("Selbst eingezahlt", v.m * n, e, eu(v.m * n)) + wer("Durch Erträge dazugekommen", e - v.m * n, e, eu(e - v.m * n), "g") + `<p class="klein">Ohne Steuern, Kosten und Inflation. Keine Vorhersage.</p>`; } },
  hebel: { i: [["h", "Hebel", 1, 20, 1, 10, x => x + "-fach"], ["k", "Der Kurs ändert sich um", -20, 20, 1, -5, pr]], f: v => { const e = Math.max(0, 100 + v.h * v.k); return `<div class="gross">Aus 100 € ${e ? "werden " + eu(e) : "wird nichts"}</div>` + wer("Dein Geld danach", e, 500, eu(e), e >= 100 ? "g" : "r") + (e ? "" : "<p>Totalverlust. Auch wenn der Kurs morgen wieder steigt, bist du nicht mehr dabei.</p>"); } },
};
function widget(n) {
  if (n === "orderbuch") return `<div class="mit" id="ob"></div>`;
  if (n === "zeitraum") return `<div class="mit"><div class="seg" id="zr">${["1 Woche", "1 Jahr", "10 Jahre"].map((t, i) => `<button data-z="${i}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div><div class="chart" id="zc"></div><p id="zt"></p></div>`;
  if (n === "checkliste") return `<div class="mit">${["Ich habe einen Notgroschen auf dem Konto.", "Ich habe keine teuren Schulden, etwa im Dispo.", "Ich lege nur Geld an, das ich 10 Jahre oder länger nicht brauche.", "Ich kann erklären, was ich kaufe.", "Ich streue über viele Firmen, Branchen und Länder.", "Ich kenne alle Kosten.", "Ich habe den Anbieter bei der Finanzaufsicht geprüft.", "Ich weiß, was ich bei minus 30 % tue."].map((t, i) => `<label class="haken"><input type="checkbox" id="chk${i}" data-chk="${i}" ${S.chk[i] ? "checked" : ""}>${t}</label>`).join("")}</div>`;
  const w = WIDGETS[n];
  return `<div class="mit" data-w="${n}">${w.i.map(([k, t, a, b, s, v, f]) => `<label><span>${t}<b class="zahl">${f(v)}</b></span><input type="range" id="w-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`).join("")}<div class="aus" aria-live="polite">${w.f(Object.fromEntries(w.i.map(x => [x[0], x[5]])))}</div></div>`;
}
let ob;
function maleOb(t) {
  const z = (o, v) => `<div><span class="zahl">${f2(o.p)} €</span><span class="zahl">${o.q} St.</span><i class="${v ? "v" : ""}" style="width:${o.q * 9}%"></i></div>`;
  $("#ob").innerHTML = `<div class="buch"><b>Verkäufer verlangen</b>${[...ob.a].reverse().map(o => z(o, 1)).join("")}<div class="kurs">Letzter Kurs: ${f2(ob.k)} €</div><b>Käufer bieten</b>${ob.b.map(o => z(o)).join("")}</div><div class="reihe"><button class="knopf" data-ob="1">12 sofort kaufen</button><button class="knopf rot" data-ob="0">12 sofort verkaufen</button></div><p aria-live="polite">${t}</p>`;
}
function handel(kauf) {
  let r = 12; const s = kauf ? ob.a : ob.b, alt = ob.k;
  while (r > 0) { const o = s[0], n = Math.min(r, o.q); o.q -= n; r -= n; ob.k = o.p; if (!o.q) { s.shift(); s.push({ p: s.at(-1).p + (kauf ? .5 : -.5), q: 4 + Math.floor(Math.random() * 6) }); } }
  const g = kauf ? ob.b : ob.a, ziel = ob.k + (kauf ? -.5 : .5); while (kauf ? g[0].p < ziel : g[0].p > ziel) { g.unshift({ p: g[0].p + (kauf ? .5 : -.5), q: 4 + Math.floor(Math.random() * 5) }); g.pop(); }
  if (ob.k < 5) ob = neuOb();
  maleOb(kauf ? `Die Käufer haben die billigsten Angebote weggekauft und mussten bis ${f2(ob.k)} € gehen. ${ob.k > alt ? "Der Kurs steigt." : "Der Kurs hält sich noch."}` : `Die Verkäufer haben die besten Gebote bedient und mussten bis ${f2(ob.k)} € runter. ${ob.k < alt ? "Der Kurs fällt." : "Der Kurs hält sich noch."}`);
}
const neuOb = () => ({ k: 50, a: [[50.5, 5], [51, 8], [51.5, 6], [52, 9]].map(([p, q]) => ({ p, q })), b: [[49.5, 6], [49, 7], [48.5, 9], [48, 5]].map(([p, q]) => ({ p, q })) });
const ZR = (() => { const r = zufall(11), d = []; for (let i = 0; i < 520; i++) { const u = i / 520; d.push(20 + 40 * u + 6 * Math.sin(u * 15) + .7 * r.n()); } const w = [1, .995, .955, .96, .92].map(k => d[519] * k); d.push(w[4]); return [w, d.slice(-53), d]; })();
function maleZr(i) { const d = ZR[i]; zeichne($("#zc"), d, { l: ["Montag", "vor 1 Jahr", "vor 10 Jahren"][i], r: ["Freitag", "heute", "heute"][i] }); $("#zt").innerHTML = `Veränderung: ${pz(d.at(-1) / d[0] - 1)}. ${["Sieht nach Absturz aus.", "Auf ein Jahr gesehen wirkt dieselbe Aktie ganz anders.", "Über zehn Jahre ist die schlechte Woche kaum zu sehen."][i]}`; }

/* ---------- Taschenrechner ---------- */
// Rechnet + − × ÷ und Klammern mit Punkt vor Strich, ohne eval. null: nicht berechenbar
function rechneAus(t) {
  const z = t.replace(/\s/g, "").replace(/−/g, "-").replace(/[×x]/g, "*").replace(/[÷:]/g, "/").replace(/\.(?=\d{3}(\D|$))/g, "").replace(/,/g, ".");
  let i = 0;
  const summe = () => { let v = mal(); while (z[i] === "+" || z[i] === "-") v = z[i++] === "+" ? v + mal() : v - mal(); return v; };
  const mal = () => { let v = wert1(); while (z[i] === "*" || z[i] === "/") v = z[i++] === "*" ? v * wert1() : v / wert1(); return v; };
  const wert1 = () => { if (z[i] === "-") { i++; return -wert1(); } if (z[i] === "(") { i++; const v = summe(); if (z[i++] !== ")") return NaN; return v; } const m = /^\d*\.?\d+|^\d+\.?/.exec(z.slice(i)); if (!m) return NaN; i += m[0].length; return Number(m[0]); };
  const v = summe(); return z && i === z.length && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
}
const alsText = v => v.toLocaleString("de-DE", { maximumFractionDigits: 6, useGrouping: false }).replace("-", "−");
const TASTEN = ["C", "(", ")", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ",", "⌫", "="];
const NAMEN = { C: "Alles löschen", "÷": "geteilt durch", "×": "mal", "−": "minus", "+": "plus", "⌫": "Letztes Zeichen löschen", "=": "ist gleich", ",": "Komma", "(": "Klammer auf", ")": "Klammer zu" };
const rechnerKnopf = () => `<button type="button" class="knopf zweit" data-a="rechner" aria-expanded="${R.an}">${ic("rechner")}${R.an ? "Taschenrechner schließen" : "Taschenrechner"}</button>`;
const rechner = nimm => R.an ? `<div class="rechner" role="group" aria-label="Taschenrechner"><input class="rein" id="${nimm ? "rl" : "rs"}" type="text" inputmode="none" autocomplete="off" aria-label="Rechnung" placeholder="0" value="${esc(R.t)}"><output class="raus" aria-live="polite">${rAus()}</output><div class="tasten">${TASTEN.map(t => `<button type="button" data-a="taste" data-i="${t}" class="${/\d|,/.test(t) ? "" : t === "=" ? "gleich" : "op"}" ${NAMEN[t] ? `aria-label="${NAMEN[t]}"` : ""}>${t}</button>`).join("")}</div>${nimm ? `<button type="button" class="knopf zweit" data-a="nimm">Ergebnis als Antwort einsetzen</button>` : ""}</div>` : "";
const rAus = () => R.e !== null ? "= " + alsText(R.e) : R.f ? "Diese Rechnung geht nicht auf" : "";
function maleR() { document.querySelectorAll(".rechner").forEach(b => { b.querySelector(".rein").value = R.t; b.querySelector(".raus").textContent = rAus(); }); }
function taste(t) {
  R.f = false;
  if (t === "C") { R.t = ""; R.e = null; }
  else if (t === "⌫") { R.t = R.t.slice(0, -1); R.e = null; }
  else if (t === "=") { R.e = rechneAus(R.t); R.f = R.e === null && !!R.t; }
  else { if (R.e !== null) R.t = /[÷×−+]/.test(t) ? alsText(R.e) : ""; R.e = null; R.t += t; }
  maleR();
}

/* ---------- Fenster: Hafenfunk und Einstellungen ---------- */
let sicher = "";
function fenster(titel, h) { document.body.append($("#meldung")); fen.innerHTML = `<div class="fkopf"><h2>${titel}</h2><button data-a="fzu" aria-label="Schließen">×</button></div><div class="fin">${h}</div>`; if (!fen.open) { sicher = ""; fen.showModal(); } }
const neueNews = () => { const s = sim(); return s.news.filter(x => x.t > Math.max(S.fg, s.n - 8)).length; };
function funk(id) {
  const s = sim();
  fenster(id ? "Nachrichten: " + papier(id).n : "Hafenfunk", (id ? "" : `<p class="leise">Was in den letzten acht Wochen passiert ist und warum es die Kurse bewegt hat.</p>`) + neues(id ? x => x.id === id : x => x.t > s.n - 8, id ? 10 : 20, id ? "Zu dieser Firma gibt es noch keine Nachrichten." : "In den letzten acht Wochen war es ruhig.") + (id ? `<button class="knopf zweit" data-a="funk">Alle Nachrichten ansehen</button>` : ""));
  fen.querySelector(".fin").scrollTop = 0;
  if (!id && S.fg !== s.n) { S.fg = s.n; sichern(); }
}
function anwenden() { const d = document.documentElement, e = S.set || (S.set = {}); d.dataset.farbe = e.farbe || "auto"; d.dataset.schrift = e.schrift || "normal"; d.dataset.ruhig = e.ruhig ? 1 : 0; }
/* Lernstand übertragen: Code = "AK1." + gzip + base64 */
let code = "", fund = null;
async function packe() { const b = new Uint8Array(await new Response(new Blob([JSON.stringify(S)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); return "AK1." + btoa(Array.from(b, x => String.fromCharCode(x)).join("")); }
async function entpacke(t) {
  t = t.replace(/\s/g, ""); if (!t.startsWith("AK1.") || t.length > 2e5) throw 0;
  const b = Uint8Array.from(atob(t.slice(4)), c => c.charCodeAt(0));
  return saubern(JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text()));
}
// Ein Code kann von Fremden kommen: nur bekannte Felder mit passenden Werten übernehmen
function saubern(d) {
  if (!d || d.v !== 1 || typeof d.done !== "object") throw 0;
  const z = (x, a = 0, b = 1e9) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : a, g = (x, a, b) => Math.floor(z(x, a, b)), txt = x => String(x ?? "").replace(/[<>]/g, "").slice(0, 200);
  const nur = (o, ok, f) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ok(k)).map(([k, v]) => [k, f(v)])), P = id => id === "MEER" || FIRMEN.some(f => f.id === id), O = o => Array.isArray(o) ? o : [], T = g(d.T, 0, 5000);
  const frageOk = q => { const m = /^(\d\.\d)\/(\d+)$/.exec(q); return !!m && !!LEK[m[1]]?.s[m[2]] && LEK[m[1]].s[m[2]].k !== "c"; };
  return { ...neu(), seed: g(d.seed), T, w: g(d.w, 0, 5000), cash: z(d.cash), sh: z(d.sh, -1e9), ein: z(d.ein), aus: z(d.aus), st: d.st ? 1 : 0, tag: g(d.tag, 0, heute()), fg: g(d.fg, 0, 6000), n: g(d.n),
    done: nur(d.done, k => k in LEK, v => v === 2 ? 2 : 1), ex: nur(d.ex, k => KAPITEL.some(x => x.id === k), () => 1), rev: nur(d.rev, frageOk, v => [g(v?.[0], 0, 4), g(v?.[1], 0, 1e6)]),
    pos: nur(d.pos, P, v => ({ q: g(v?.q, 1), c: z(v?.c), t: g(v?.t, 0, T) })), ord: O(d.ord).filter(o => P(o?.id)).slice(0, 50).map(o => ({ id: o.id, k: o.k ? 1 : 0, q: g(o.q, 1), lim: z(o.lim, .01), w: txt(o.w) })),
    log: O(d.log).filter(o => P(o?.id)).slice(0, 80).map(o => ({ t: g(o.t, 0, T), id: o.id, x: txt(o.x), ...(o.w ? { w: txt(o.w) } : {}), ...(Number.isFinite(o.g) ? { g: o.g } : {}) })),
    auf: nur(d.auf, k => AUFGABEN.some(a => a.id === k) || ["limitOk", "divOk", "sturmOk"].includes(k), () => 1), chk: nur(d.chk, k => /^[0-7]$/.test(k), v => v ? 1 : 0),
    set: { farbe: ["hell", "dunkel"].includes(d.set?.farbe) ? d.set.farbe : "auto", schrift: ["gross", "riesig"].includes(d.set?.schrift) ? d.set.schrift : "normal", rechner: d.set?.rechner ? 1 : 0, ruhig: d.set?.ruhig ? 1 : 0 } };
}
const HANDY = !!$("link[rel=manifest]"), INSTALLIERT = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const wahl = (k, akt, o) => `<div class="seg">${o.map(([w, t]) => `<button data-a="set" data-k="${k}" data-i="${w}" aria-pressed="${akt === w}">${t}</button>`).join("")}</div>`;
const loesch = (k, t, d, ja) => `<div class="los"><b>${t}</b><p class="klein">${d}</p>${sicher === k ? `<div class="reihe" role="alert"><b class="ab">Wirklich? Das lässt sich nicht rückgängig machen.</b><button class="knopf rot" data-a="${k}">${ja}</button><button class="knopf zweit" data-a="frag" data-i="">Abbrechen</button></div>` : `<button class="knopf zweit" data-a="frag" data-i="${k}">${t}</button>`}</div>`;
function einstellungen() {
  const e = S.set;
  fenster("Einstellungen", `<p>${Object.keys(S.done).length} von ${ALLE.length} Lektionen geschafft, Rang ${RANG[Object.keys(S.ex).length]}, ${f0(S.cash)} Taler frei.</p>
<div class="los"><b>Farben</b>${wahl("farbe", e.farbe || "auto", [["auto", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]])}</div>
<div class="los"><b>Schriftgröße</b>${wahl("schrift", e.schrift || "normal", [["normal", "Normal"], ["gross", "Groß"], ["riesig", "Sehr groß"]])}</div>
<label class="haken"><input type="checkbox" id="set-rechner" data-set="rechner" ${e.rechner ? "checked" : ""}>Taschenrechner bei Rechenaufgaben gleich öffnen</label>
<label class="haken"><input type="checkbox" id="set-ruhig" data-set="ruhig" ${e.ruhig ? "checked" : ""}>Bewegungen ausschalten</label>
${HANDY && !INSTALLIERT ? `<div class="los"><b>Als App aufs Handy</b><p class="klein">iPhone: in Safari auf „Teilen“, dann „Zum Home-Bildschirm“. Android: in Chrome auf das Menü mit den drei Punkten, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p></div>` : ""}
<h3>Lernstand übertragen</h3>
<div class="los"><b>Von diesem Gerät mitnehmen</b><p class="klein">Kopiere den Code, schick ihn dir selbst und füge ihn auf dem anderen Gerät unten ein. Danach laufen beide Stände getrennt weiter.</p><button class="knopf zweit" data-a="kopier">Code kopieren</button><textarea id="codeaus" readonly rows="3" aria-label="Dein Code" hidden></textarea></div>
<div class="los"><label for="codeein"><b>Auf dieses Gerät holen</b></label><textarea id="codeein" rows="3" placeholder="Code hier einfügen" autocomplete="off" spellcheck="false"></textarea>${fund ? `<div class="reihe" role="alert"><b>Gefunden: ${Object.keys(fund.done).length} Lektionen und ${f0(fund.cash)} Taler. Das ersetzt den Stand auf diesem Gerät.</b><button class="knopf rot" data-a="holen">Stand ersetzen</button><button class="knopf zweit" data-a="holnicht">Abbrechen</button></div>` : `<button class="knopf zweit" data-a="lies">Code prüfen</button>`}</div>
<h3>Zurücksetzen</h3>
${loesch("marktneu", "Nur den Übungsmarkt neu starten", "Deine Papiere und das Logbuch werden gelöscht und es beginnt ein neuer Markt. Lektionen, Aufgaben und alle verdienten Taler behältst du. Handelsgewinne und -verluste sind weg.", "Ja, Markt neu starten")}
${loesch("allesneu", "Alles zurücksetzen", "Löscht deinen gesamten Stand: Lektionen, Prüfungen, Taler, Papiere und Aufgaben. Du fängst ganz von vorn an.", "Ja, alles löschen")}`);
}

/* ---------- Lektion anzeigen ---------- */
const nachlesen = q => { const id = q.split("/")[0], a = ablauf(id), k = a.slice(0, a.indexOf(q)).map(schritt).filter(x => x.k === "c").reverse(); return k.length ? `<details class="nach"><summary>Noch einmal nachlesen</summary>${k.map((c, i) => `<details ${i ? "" : "open"}><summary>${c.h}</summary><p>${c.p}</p></details>`).join("")}</details>` : ""; };
function zeigeL() {
  lek.hidden = !offen; document.body.style.overflow = offen ? "hidden" : ""; ["#kopf", "#app", "footer"].forEach(s => $(s).inert = offen);
  if (!offen) { lek.innerHTML = ""; return; }
  if (L.ende) return zeigeEnde();
  const q = L.s[L.i], x = schritt(q), a = L.a; let h, fuss = "", titel = x.h || x.q;
  if (x.k === "c") { h = `<p class="t">${x.p}</p>${x.w ? widget(x.w) : ""}`; fuss = `<div class="rueck"><button class="knopf" data-a="weiter">Weiter</button></div>`; }
  if (x.k === "m") h = `<div class="wahl">${L.p.map(i => `<button data-a="m" data-i="${i}" ${a ? "disabled" : ""} class="${a ? (i === 0 ? "ja" : i === L.z.i ? "nein" : "") : ""}">${esc(x.o[i])}</button>`).join("")}</div>`;
  if (x.k === "t") h = `<p class="leise">Stimmt das?</p><div class="wahl">${[1, 0].map(i => `<button data-a="t" data-i="${i}" ${a ? "disabled" : ""} class="${a ? (!!i === x.a ? "ja" : i === L.z.i ? "nein" : "") : ""}">${i ? "Stimmt" : "Stimmt nicht"}</button>`).join("")}</div>`;
  if (x.k === "n" && !a && S.set.rechner && lek.dataset.s !== L.i + "/" + q) R.an = true;
  if (x.k === "n") h = `<form data-a="n" class="reihe"><label for="zahl" style="flex:1 1 180px">Deine Antwort${x.u ? " in " + x.u : ""}<input id="zahl" type="text" inputmode="decimal" autocomplete="off" value="${esc(L.z.t || "")}" ${a ? "disabled" : ""}></label>${a ? "" : `<button class="knopf" style="align-self:end">Prüfen</button>`}</form>`;
  if (x.k === "o") { const r = L.z.r; h = `<p class="leise">Tippe die Schritte der Reihe nach an.</p><div class="wahl">${L.p.map(i => { const n = r.indexOf(i); return `<button data-a="o" data-i="${i}" ${a ? "disabled" : ""} class="${n >= 0 ? "an" : ""} ${a ? (n === i ? "ja" : "nein") : ""}"><b class="nr">${a ? i + 1 : n >= 0 ? n + 1 : ""}</b>${esc(x.o[i])}</button>`; }).join("")}</div>${a ? (a.ok ? "" : `<p class="klein">Die Zahlen zeigen jetzt die richtige Reihenfolge.</p>`) : `<button class="knopf" data-a="po" ${r.length < x.o.length ? "disabled" : ""}>Prüfen</button>`}`; }
  if (x.k === "b") { const w = L.z.w; h = `<div>${L.p.map(i => `<div class="zu"><span>${x.o[i][0]}${a ? (w[i] === x.o[i][1] ? ` <span class="auf">Richtig</span>` : ` <span class="ab">Richtig wäre: ${x.b[x.o[i][1]]}</span>`) : ""}</span><div class="seg">${x.b.map((t, j) => `<button data-a="b" data-i="${i}" data-j="${j}" aria-pressed="${w[i] === j}" ${a ? "disabled" : ""}>${t}</button>`).join("")}</div></div>`).join("")}</div>${a ? "" : `<button class="knopf" data-a="pb" ${Object.keys(w).length < x.o.length ? "disabled" : ""}>Prüfen</button>`}`; }
  if (a) fuss = `<div class="rueck ${a.ok ? "ja" : "nein"}" role="status">${sagt(`<b>${a.ok ? "Richtig." : x.k === "n" ? `Nicht ganz. Richtig ist ${f1(x.a)}${x.u ? " " + x.u : ""}.` : "Nicht ganz."}</b> ${x.e}${!a.ok && L.m !== "e" ? " Die Frage kommt gleich noch einmal." : ""}`, a.ok)}<button class="knopf" data-a="weiter">Weiter</button></div>`;
  if (x.k !== "c" && !a) h += (x.k === "n" ? `<div>${rechnerKnopf()}</div>` : "") + rechner(x.k === "n") + (L.m !== "e" ? nachlesen(q) : "");
  const name = L.m === "l" ? LEK[L.id].t : L.m === "e" ? "Prüfung: " + KAPITEL.find(k => k.id === L.id).t : "Wiederholung";
  const neuS = lek.dataset.s !== L.i + "/" + q; lek.dataset.s = L.i + "/" + q;
  lek.innerHTML = `<div class="lk" role="dialog" aria-label="${name}"><div class="lkopf"><button data-a="zu" aria-label="Lektion schließen">×</button><div class="fort" role="progressbar" aria-valuenow="${L.i + 1}" aria-valuemax="${L.s.length}" aria-label="Fortschritt"><i style="width:${(L.i + (a ? 1 : .3)) / L.s.length * 100}%"></i></div>${x.k !== "c" && !a ? `<button data-a="rechner" class="rk" aria-label="Taschenrechner" aria-expanded="${R.an}">${ic("rechner")}</button>` : ""}</div><div class="inhalt"><div class="leise klein">${name}</div><h2 tabindex="-1">${titel}</h2>${h}</div>${fuss}</div>`;
  if (x.w === "orderbuch") { ob = neuOb(); maleOb("Schick Käufer oder Verkäufer los."); } if (x.w === "zeitraum") maleZr(0);
  if (neuS) { lek.scrollTop = 0; (x.k === "n" ? $("#zahl") : lek.querySelector("h2")).focus({ preventScroll: true }); } else if (a) lek.querySelector(".rueck .knopf").focus({ preventScroll: true });
}
function zeigeEnde() {
  const e = L.m === "e", n = naechste(), k = KAPITEL.find(k => k.id === (e ? L.id : L.id?.split(".")[0])), gut = !e || L.best;
  const kapFertig = L.m === "l" && k.l.every(l => fertig(l.id)) && !S.ex[k.id];
  lek.dataset.s = "ende";
  const fehl = e && !L.best ? [...new Set(Object.keys(L.first).filter(q => !L.first[q]).map(q => q.split("/")[0]))] : [];
  lek.innerHTML = `<div class="lk" role="dialog" aria-label="Ergebnis"><div class="lkopf"><button data-a="zu" aria-label="Schließen">×</button></div><div class="inhalt"><h1 tabindex="-1">${e ? (L.best ? "Prüfung bestanden" : "Noch nicht bestanden") : L.m === "l" ? "Lektion geschafft" : "Wiederholung geschafft"}</h1>
${sagt(`${L.ok} von ${L.von} Fragen beim ersten Versuch richtig. ${e && !L.best ? "Du brauchst 5 von 6. Schau dir die Lektionen unten noch einmal an und versuch es dann erneut, so oft du willst." : L.ok === L.von ? "Stark, das sitzt." : "Was noch nicht saß, legen wir dir in den nächsten Tagen wieder vor."}`, gut)}
${L.geld || L.w ? `<dl class="werte">${L.geld ? `<div><dt>Verdient</dt><dd>${TAL} ${L.geld} Taler</dd></div>` : ""}${L.w ? `<div><dt>Zeit für den Übungsmarkt</dt><dd>+${L.w} ${L.w === 1 ? "Woche" : "Wochen"}</dd></div>` : ""}</dl>` : ""}
${L.neu.map(t => `<div class="mit"><b>Neu freigeschaltet</b><span>${t}</span></div>`).join("")}${fehl.map(i => `<button class="link" data-a="lek" data-i="${i}">Lektion ${i}: ${LEK[i].t}</button>`).join("")}</div>
<div class="rueck reihe">${kapFertig ? `<button class="knopf" data-a="ex" data-i="${k.id}">Zur Kapitelprüfung</button>` : L.m === "l" && n ? `<button class="knopf" data-a="lek" data-i="${n.id}">Nächste Lektion</button>` : e && !L.best ? `<button class="knopf" data-a="ex" data-i="${L.id}">Prüfung wiederholen</button>` : ""}${L.neu.length ? `<button class="knopf zweit" data-a="zumarkt">Zum Übungsmarkt</button>` : ""}<button class="knopf zweit" data-a="zu">Zur Übersicht</button></div></div>`;
  lek.scrollTop = 0; lek.querySelector("h1").focus({ preventScroll: true });
}

/* ---------- Seiten ---------- */
const lektLink = i => `<button class="link klein" data-a="lek" data-i="${i}" ${offenL(LEK[i]) ? "" : "hidden"}>Dazu passt Lektion ${i}: ${LEK[i].t}</button>`;
function sLernen() {
  const n = naechste(), nf = Object.keys(S.done).length, ne = Object.keys(S.ex).length, fa = faellig().length;
  return `<section class="held"><svg aria-hidden="true"></svg><div class="text"><h1>${nf ? (n ? "Weiter auf Kurs" : "Du hast alle Häfen erreicht") : "Aktien verstehen, ganz von vorn"}</h1>
<p>${nf ? `${nf} von ${ALLE.length} Lektionen geschafft. Dein Rang: <b>${RANG[ne]}</b>.` : "Kurze Lektionen, kleine Aufgaben, kein Vorwissen nötig. Für richtige Antworten bekommst du Taler und legst sie im Übungsmarkt an."}</p>
${n ? `<button class="knopf rot" data-a="lek" data-i="${n.id}">${nf ? "Weiter mit: " + n.t : "Erste Lektion starten"}</button>` : `<a class="knopf rot" href="#markt">Zum Übungsmarkt</a>`}</div></section>
<div class="see"><div class="innen">${nf ? `<div class="wdh"><div><h3>${fa ? "Zeit zum Auffrischen" : "Nichts vergessen"}</h3><p class="leise">${fa ? `${fa} ${fa === 1 ? "Frage ist" : "Fragen sind"} heute fällig. Wiederholen bringt Taler und 2 Wochen Marktzeit.` : "Heute ist keine Wiederholung fällig. Freies Üben bringt 1 Woche Marktzeit."}</p></div><button class="knopf" data-a="${fa ? "rev" : "ueben"}">${fa ? "Auffrischen" : "Frei üben"}</button></div>` : ""}
<div class="kap">${KAPITEL.map(k => `<section><h2>${k.t}</h2><p class="leise">${k.d}</p><ol class="route">${k.l.map(l => { const o = offenL(l), f = fertig(l.id); return `<li><button data-a="lek" data-i="${l.id}" ${o ? "" : "disabled"} class="${f ? "fertig" : l === n ? "jetzt" : ""}"><span class="boje">${f ? ic("ok") : l.id}</span><span>${l.t}${f ? `<span hidden> (geschafft)</span>` : ""}</span></button></li>`; }).join("")}
<li><button data-a="ex" data-i="${k.id}" class="${S.ex[k.id] ? "fertig" : ""}"><span class="boje">${ic("flagge")}</span><span>${S.ex[k.id] ? "Prüfung bestanden" : k.l.every(l => fertig(l.id)) ? "Kapitelprüfung, 100 Taler" : "Schon Vorwissen? Direkt zur Prüfung"}</span></button></li></ol></section>`).join("")}</div></div></div>`;
}
const zeit = () => `<div class="zeit"><div class="innen"><div><h2>Woche ${S.T + 1}</h2><p class="leise">${banner || (S.w ? `Du kannst noch ${S.w} ${S.w === 1 ? "Woche" : "Wochen"} vorspulen. Neue Zeit gibt es fürs Lernen.` : "Deine Marktzeit ist aufgebraucht. Jede Lektion bringt 4 Wochen, Auffrischen 2, jeder neue Tag 2.")}</p></div>${S.w ? `<div class="reihe"><button class="knopf" data-a="vor" data-i="1">1 Woche weiter</button>${S.w >= 4 ? `<button class="knopf" data-a="vor" data-i="4">4 Wochen weiter</button>` : ""}</div>` : `<a class="knopf" href="#lernen">Weiterlernen</a>`}</div></div>`;
const neues = (f, max, leer) => { const s = sim(), n = s.news.filter(f).reverse().slice(0, max); return n.length ? `<ul class="nr">${n.map(x => { const e = x.id && s.P[x.id][x.t] / s.P[x.id][x.t - 1] - 1, m = s.P.MEER[x.t] / s.P.MEER[x.t - 1] - 1; return `<li><b>${x.h}</b><p>${x.w}</p><div class="reihe klein"><span class="leise">${s.n === x.t ? "Diese Woche" : vorW(s.n - x.t)}</span><span>${x.id ? x.id : "Gesamtmarkt"} ${pz(x.id ? e : m)}</span></div>${lektLink(x.l)}</li>`; }).join("")}</ul>` : `<p class="leise">${leer}</p>`; };
const bereich = () => `<div class="seg">${[[13, "3 Monate"], [52, "1 Jahr"], [9999, "Alles"]].map(([b, t]) => `<button data-a="br" data-i="${b}" aria-pressed="${breite === b}">${t}</button>`).join("")}</div>`;
const zu = () => fertig("1.4") ? "" : `<div class="schein">${sagt("Schau dich ruhig um. Handeln kannst du, sobald du das erste Kapitel geschafft hast. Dann bekommst du 500 Taler Startkapital.", true)}<a class="knopf" href="#lernen">Zu den Lektionen</a></div>`;
const zeile = f => { const p = S.pos[f.id]; return `<a href="#aktie-${f.id}"><span><b>${f.n}</b><br><small>${f.s}${p ? `, du hast ${p.q} Stück` : ""}</small></span><span class="re"><b class="zahl">${f2(kurs(f.id))}</b><br>${pz(kurs(f.id) / kurs(f.id, 1) - 1)}</span></a>`; };
function sMarkt() {
  const e = sim().P.MEER, ab = Math.min(breite, e.length - 1);
  const nn = neueNews();
  return zeit() + `<div class="innen stapel">${zu()}<button class="funk" data-a="funk">${ic("funk")}<span><b>Hafenfunk lesen</b><br><span class="klein">${nn ? `${nn} neue ${nn === 1 ? "Meldung" : "Meldungen"}` : "Keine neuen Meldungen, ältere nachlesen"}</span></span></button><div class="zwei gleich"><div class="stapel"><div><h2>So läuft der ganze Markt</h2><p class="leise">Der Sieben-Meere-ETF bündelt alle zehn Firmen. Im gezeigten Zeitraum: ${pz(e.at(-1) / e.at(-1 - ab) - 1)}</p></div>${bereich()}<div class="chart hoch" id="kurs" data-id="MEER"></div></div>
<div class="stapel"><div><h2>Alle Papiere</h2><p class="leise klein">Tippe auf eine Firma, um sie anzusehen und zu handeln. Kurs in Talern, darunter die Veränderung zur Vorwoche.</p></div><div class="liste">${zeile(ETF)}${FIRMEN.map(zeile).join("")}</div></div></div></div>`;
}
function sAktie(id) {
  const f = papier(id), E = id === "MEER", p = S.pos[id], g = E ? 0 : gje(id), k = kurs(id);
  return zeit() + `<div class="innen stapel"><a class="link" href="#markt">Zurück zu allen Papieren</a><div><h1>${f.n}</h1><p class="leise">${f.s}. ${f.t}</p></div><div class="zwei"><div class="stapel"><div class="reihe"><span class="gross zahl">${f2(k)} Taler</span>${pz(k / kurs(id, 1) - 1)}<span class="leise klein">zur Vorwoche</span></div>${bereich()}<div class="chart hoch" id="kurs" data-id="${id}" data-p="1"></div>
<dl class="werte">${E ? `<div><dt>Enthaltene Firmen</dt><dd>10</dd></div><div><dt>Laufende Kosten</dt><dd>0,2 %</dd></div>` : `<div><dt>Gewinn je Aktie</dt><dd class="zahl">${f2(g)}</dd></div><div><dt>KGV</dt><dd>${!fertig("4.3") ? `<span class="klein leise">ab Lektion 4.3</span>` : g <= 0 ? "keines, Verlust" : S.auf.kgv ? f1(k / g) : `<span class="klein leise">rechne selbst</span>`}</dd></div><div><dt>Letzte Dividende</dt><dd class="zahl">${f.d ? f2(letzteDiv(id)) : "keine"}</dd></div><div><dt>Börsenwert</dt><dd class="zahl">${f1(k * f.m / 1000)} Mrd.</dd></div>`}${p ? `<div><dt>Dein Bestand</dt><dd>${p.q} Stück</dd></div><div><dt>Dein Gewinn</dt><dd>${pm(p.q * k - p.c)}</dd></div>` : ""}</dl>
<div class="reihe"><button class="knopf zweit" data-a="funk" data-i="${E ? "" : id}">${ic("funk")}${E ? "Hafenfunk lesen" : "Nachrichten zur Firma"}</button>${rechnerKnopf()}</div>${rechner()}</div><aside>${fertig("1.4") ? E && !fertig("6.2") ? `<div class="schein">${sagt("Was ein ETF ist, lernst du in Lektion 6.2. Danach kannst du ihn hier kaufen.", true)}</div>` : schein(id) : zu()}</aside></div></div>`;
}
const letzteDiv = id => { const s = sim(); for (let t = s.n; t > 0; t--) if (s.div[t]?.[id]) return s.div[t][id]; return papier(id).d; };
function schein(id) {
  if (!tk || tk.id !== id) tk = { id, k: 1, q: "", art: "market", lim: "", w: "" };
  const lo = fertig("2.4"), op = tk.k;
  return `<form class="schein" data-a="order"><h2>Order aufgeben</h2>${tk.tipp ? sagt(tk.tipp, true) : ""}<div class="seg"><button type="button" data-a="tk" data-i="1" aria-pressed="${!!op}">Kaufen</button><button type="button" data-a="tk" data-i="0" aria-pressed="${!op}">Verkaufen</button></div>
<label for="o-q">Stückzahl<input id="o-q" type="number" inputmode="numeric" min="1" step="1" value="${esc(tk.q)}"></label>
<label for="o-art">Art der Order<select id="o-art"><option value="market">Market, sofort zum Marktpreis</option><option value="limit" ${lo ? "" : "disabled"} ${tk.art === "limit" ? "selected" : ""}>Limit, nur zu meinem Preis${lo ? "" : " (ab Lektion 2.4)"}</option></select></label>
<label for="o-lim" id="o-limz" ${tk.art === "limit" ? "" : "hidden"}>${op ? "Höchstpreis" : "Mindestpreis"} je Stück<input id="o-lim" type="text" inputmode="decimal" autocomplete="off" value="${esc(tk.lim)}"></label>
${op ? `<label for="o-w">Warum kaufst du?<select id="o-w"><option value="">Bitte wählen</option>${Object.entries(GRUND).map(([k, v]) => `<option value="${k}" ${tk.w === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>` : ""}<div id="o-aus" class="stapel">${rechne()}</div></form>`;
}
function rechnung() {
  const q = Number(tk.q), lim = cent(zahlAus(tk.lim)), b = tk.k ? brief(tk.id) : geld(tk.id), p = tk.art === "limit" ? lim : b, ok = Number.isInteger(q) && q > 0 && (tk.art === "market" || lim > 0);
  const sum = ok ? cent(p * q + (tk.k ? GEB : -GEB)) : 0; let f = "";
  if (!ok) f = tk.art === "limit" && q > 0 ? "Gib deinen Preis je Stück ein." : "Gib eine ganze Stückzahl ein."; else if (tk.k && sum > frei()) f = `Dafür fehlen dir ${f2(sum - frei())} Taler.`; else if (!tk.k && q > freiSt(tk.id)) f = `Du kannst höchstens ${freiSt(tk.id)} Stück verkaufen.`; else if (tk.k && !tk.w) f = "Wähl noch einen Grund aus.";
  return { q, lim, b, p, sum, f, ok };
}
function rechne() {
  const r = rechnung();
  return `<div class="summe klein"><div><span>${tk.k ? "Briefkurs, zu dem du kaufst" : "Geldkurs, zu dem du verkaufst"}</span><b class="zahl">${f2(r.b)}</b></div><div><span>Ordergebühr</span><b class="zahl">${f2(GEB)}</b></div><div><span>${tk.k ? "Kosten gesamt" : "Du bekommst"}${tk.art === "limit" ? tk.k ? ", höchstens" : ", mindestens" : ""}</span><b class="zahl">${r.ok ? f2(r.sum) : "–"}</b></div><div><span>${tk.k ? "Frei verfügbar" : "Dein Bestand"}</span><b class="zahl">${tk.k ? f2(frei()) : freiSt(tk.id) + " Stück"}</b></div></div><button class="knopf" ${r.f ? "disabled" : ""}>${tk.k ? "Kaufen" : "Verkaufen"}</button><p class="klein leise" role="status">${r.f}</p>`;
}
function order() {
  const r = rechnung(); if (r.f) return; const { id, k, w } = tk, n = papier(id).n; let t;
  if (tk.art === "market" || (k ? r.b <= r.lim : r.b >= r.lim)) {
    ausfuehren(id, k, r.q, r.b, "market", k ? GRUND[w][0] : ""); melde(`${r.q} × ${n} ${k ? "gekauft" : "verkauft"} zu ${f2(r.b)}`);
    if (k) { t = GRUND[w][1]; const a = S.pos[id].q * kurs(id) / (wert() + S.cash); if (id !== "MEER" && a > .5) t += ` Übrigens: ${f0(a * 100)} % deines Vermögens stecken jetzt in dieser einen Firma.`; }
    else t = rueckgang() < -.12 ? "Der Markt ist gerade stark gefallen. War das dein Plan oder Panik? Beides kommt vor, wichtig ist, dass du es merkst." : "Verkauft. Vergleich im Logbuch, ob dein Grund für den Kauf gestimmt hat.";
  } else { S.ord.push({ id, k, q: r.q, lim: r.lim, w: k ? GRUND[w][0] : "" }); melde("Limit-Order aufgegeben"); t = `Deine Order wartet. Sie wird ausgeführt, sobald der ${k ? "Briefkurs auf " + f2(r.lim) + " oder darunter" : "Geldkurs auf " + f2(r.lim) + " oder darüber"} liegt.`; }
  tk = { id, k, q: "", art: tk.art, lim: "", w: "", tipp: t }; aufgabenPruefen(); sichern(); zeige();
}
function tipp() {
  const e = Object.entries(S.pos), w = wert(); if (!e.length) return "Noch ist dein Depot leer. Such dir im Markt eine Firma aus, deren Geschäft du verstehst.";
  const [id, p] = e.sort((a, b) => b[1].q * kurs(b[0]) - a[1].q * kurs(a[0]))[0], a = p.q * kurs(id) / w;
  if (rueckgang() < -.12) return "Der ganze Markt ist gerade deutlich gefallen. Stimmen deine Kaufgründe noch? Dann ist Abwarten oft besser als Verkaufen.";
  if (id !== "MEER" && a > .5) return `${f0(a * 100)} % deiner Papiere sind ${papier(id).n}. Geht es dieser einen Firma schlecht, trifft es dich hart.`;
  const br = new Set(e.map(x => papier(x[0]).s)); if (!S.pos.MEER && br.size < 3) return "Deine Firmen kommen aus wenigen Branchen. Mehr Vielfalt würde Schwankungen dämpfen.";
  return "Ordentlich verteilt. Jetzt kommt der schwierigste Teil: Geduld.";
}
function sDepot() {
  const w = wert(), erg = w + S.aus - S.ein, sch = S.sh * kurs("MEER") + S.aus - S.ein, mx = Math.max(Math.abs(erg), Math.abs(sch), 1), e = Object.entries(S.pos);
  return zeit() + `<div class="innen stapel"><div><p class="leise">Dein Vermögen im Übungsmarkt</p><h1 class="zahl">${f2(w + S.cash)} Taler</h1></div>${zu()}<dl class="werte"><div><dt>Frei verfügbar</dt><dd class="zahl">${f2(frei())}</dd></div><div><dt>In Papieren</dt><dd class="zahl">${f2(w)}</dd></div><div><dt>Gewinn mit Anlagen</dt><dd>${pm(erg)}</dd></div></dl>
<div class="zwei"><div class="stapel">${fertig("1.4") ? sagt(tipp(), true) : ""}<h2>Deine Papiere</h2>${e.length ? `<div class="liste">${e.map(([id, p]) => { const k = kurs(id); return `<a href="#aktie-${id}"><span><b>${papier(id).n}</b><br><small>${p.q} Stück, Kaufpreis ${f2(p.c / p.q)} mit Gebühr, ${f0(p.q * k / w * 100)} % der Papiere</small></span><span class="re"><b class="zahl">${f2(p.q * k)}</b><br>${pz(p.q * k / p.c - 1)}</span></a>`; }).join("")}</div>` : `<p class="leise">Noch keine Papiere. <a href="#markt">Zum Markt</a></p>`}
${S.ord.length ? `<h2>Offene Limit-Orders</h2><div class="liste">${S.ord.map((o, i) => `<div><span><b>${o.k ? "Kauf" : "Verkauf"}: ${o.q} × ${papier(o.id).n}</b><br><small>Limit ${f2(o.lim)}</small></span><button class="link" data-a="storno" data-i="${i}">Löschen</button></div>`).join("")}</div>` : ""}
${S.ein ? `<div><h2>Du gegen den ETF</h2><p class="leise">Was wäre, wenn du jedes Mal stattdessen den Sieben-Meere-ETF gekauft hättest?</p></div>${wer("Deine Auswahl", Math.abs(erg), mx, pm(erg), erg < 0 ? "r" : "")}${wer("Alles im ETF", Math.abs(sch), mx, pm(sch), sch < 0 ? "r" : "g")}` : ""}
<h2>Logbuch</h2>${S.log.length ? `<div class="liste">${S.log.slice(0, 25).map(x => `<div><span><b>${x.x}</b><br><small>Woche ${x.t + 1}${x.w ? `, Grund: ${x.w}` : ""}</small></span><span class="re">${x.g !== undefined ? pm(x.g) : ""}</span></div>`).join("")}</div>` : `<p class="leise">Hier steht später jeder Kauf mit deinem Grund. So siehst du, welche Überlegungen gut waren.</p>`}</div>
<aside><h2>Aufgaben</h2><p class="leise klein">Je 50 Taler</p>${AUFGABEN.map(a => { const o = fertig(a.l), g = S.auf[a.id]; return `<div class="auf-l ${g ? "ok" : ""}"><b>${a.t}${g ? " (geschafft)" : ""}</b><span class="klein ${o ? "" : "leise"}">${o ? a.d : `Ab Lektion ${a.l}`}</span>${a.frage && o && !g ? `<form class="reihe" data-a="kgv"><select id="kgvwahl" aria-label="Firma" style="flex:1 1 150px;width:auto">${FIRMEN.map(f => `<option value="${f.id}">${f.n}</option>`).join("")}</select><button class="knopf">Prüfen</button></form><div>${rechnerKnopf()}</div>${rechner()}` : ""}</div>`; }).join("")}</aside></div></div>`;
}
const sLexikon = () => `<div class="innen stapel"><h1>Lexikon</h1><label for="such" class="leise">Begriff suchen<input id="such" type="search" autocomplete="off"></label><dl class="lex">${LEXIKON.map(([b, t, l]) => `<div data-b="${(b + " " + t).toLowerCase()}"><dt>${b}</dt><dd>${t} ${lektLink(l)}</dd></div>`).join("")}</dl><p id="nix" hidden>Dazu gibt es keinen Eintrag. Versuch es mit einem kürzeren Wort.</p></div>`;

let route = "";
function zeige() {
  anwenden();
  const h = location.hash.slice(1) || "lernen", a = h.startsWith("aktie-") && papier(h.slice(6)) ? h.slice(6) : null, r = a ? "markt" : ["markt", "depot", "lexikon"].includes(h) ? h : "lernen";
  $("#nav").innerHTML = [["lernen", "Lernen"], ["markt", "Markt"], ["depot", "Depot"], ["lexikon", "Lexikon"]].map(([i, t]) => `<a href="#${i}" ${r === i ? 'aria-current="page"' : ""}>${ic(i)}${t}</a>`).join("");
  $("#stand").innerHTML = `<span title="Deine Taler">${TAL}${f0(S.cash)}</span>`;
  app.innerHTML = a ? sAktie(a) : { lernen: sLernen, markt: sMarkt, depot: sDepot, lexikon: sLexikon }[r]();
  if (route && route !== h) { scrollTo(0, 0); app.focus({ preventScroll: true }); } route = h; male();
}
function male() { maleHeld(); maleKurs(); if (offen && $("#zc")) maleZr(+lek.querySelector("[data-z][aria-pressed=true]").dataset.z); }

/* ---------- Ereignisse ---------- */
const TUN = {
  lek: i => starte("l", i), ex: i => starte("e", i), rev: () => starte("r"), ueben: () => starte("f"), weiter,
  zu: () => { offen = R.an = false; if (L?.ende) L = null; zeigeL(); zeige(); }, zumarkt: () => { offen = false; L = null; zeigeL(); location.hash = "markt"; zeige(); },
  m: i => { L.z.i = +i; pruefe(+i === 0); }, t: i => { L.z.i = +i; pruefe(!!+i === schritt(L.s[L.i]).a); },
  o: i => { const r = L.z.r, n = r.indexOf(+i); n >= 0 ? r.splice(n) : r.push(+i); zeigeL(); lek.querySelector(`[data-a=o][data-i="${i}"]`).focus({ preventScroll: true }); }, po: () => pruefe(L.z.r.every((v, i) => v === i)),
  b: (i, e) => { L.z.w[i] = +e.dataset.j; const j = e.dataset.j; zeigeL(); lek.querySelector(`[data-a=b][data-i="${i}"][data-j="${j}"]`).focus({ preventScroll: true }); }, pb: () => { const x = schritt(L.s[L.i]); pruefe(x.o.every((o, i) => L.z.w[i] === o[1])); },
  vor: i => vor(+i), br: i => { breite = +i; zeige(); }, tk: i => { tk.k = +i; tk.tipp = ""; zeige(); }, storno: i => { S.ord.splice(i, 1); sichern(); zeige(); },
  rechner: () => { R.an = !R.an; if (offen) { zeigeL(); if (R.an) lek.querySelector(".rechner").scrollIntoView({ block: "nearest" }); } else { zeige(); } },
  taste, nimm: () => { if (R.e === null) taste("="); if (R.e === null) return melde("Gib zuerst eine Rechnung ein."); const z = $("#zahl"); z.value = L.z.t = alsText(R.e); z.focus(); },
  funk: i => funk(i), fzu: () => fen.close(), einst: () => { sicher = ""; fund = null; code = ""; einstellungen(); packe().then(c => code = c, () => { }); },
  // Der Code ist schon fertig, weil Safari nur direkt beim Tippen kopieren lässt
  kopier: async () => { if (!code) return melde("Dieser Browser ist zu alt für die Übertragung."); const f = $("#codeaus"); f.value = code; f.hidden = false; try { await navigator.clipboard.writeText(code); melde("Code kopiert."); } catch { f.focus(); f.select(); melde("Markiere den Code und kopiere ihn von Hand."); } },
  lies: async () => { try { fund = await entpacke($("#codeein").value); einstellungen(); fen.querySelector("[data-a=holen]").focus(); } catch { melde("Dieser Code ist nicht vollständig. Kopiere ihn noch einmal ganz."); } },
  holnicht: () => { fund = null; einstellungen(); },
  holen: () => { const n = Math.max(S.n, fund.n); S = fund; S.n = n; fund = null; L = tk = null; banner = ""; tagesbonus(); sichern(); fen.close(); location.hash = "lernen"; zeige(); melde("Dein Stand ist übertragen."); }, frag: i => { sicher = i; einstellungen(); (fen.querySelector("[role=alert] .rot") || fen.querySelector(".fkopf button")).focus(); },
  set: (i, e) => { S.set[e.dataset.k] = i; const k = e.dataset.k; anwenden(); sichern(); einstellungen(); fen.querySelector(`[data-k="${k}"][data-i="${i}"]`).focus(); },
  // Verdiente Taler = Bestand ohne alle Käufe, Verkäufe und Dividenden. Verbrauchte Wochen gibt es zurück.
  marktneu: () => { S.cash = cent(S.cash + S.ein - S.aus); S.w += S.T; Object.assign(S, { seed: neu().seed, T: 0, pos: {}, ord: [], log: [], sh: 0, ein: 0, aus: 0, st: 0, fg: 0 }); tk = null; banner = ""; sichern(); fen.close(); zeige(); melde("Der Übungsmarkt beginnt von vorn."); },
  allesneu: () => { S = { ...neu(), n: S.n, set: S.set, tag: heute() }; L = tk = null; banner = ""; R = { an: false, t: "", e: null }; sichern(); fen.close(); location.hash = "lernen"; zeige(); melde("Alles zurückgesetzt."); },
};
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  if (b.dataset.ob) return handel(+b.dataset.ob);
  if (b.dataset.z) { lek.querySelectorAll("[data-z]").forEach(x => x.setAttribute("aria-pressed", x === b)); return maleZr(+b.dataset.z); }
  const a = b.dataset.a; if (a && TUN[a]) { if (a !== "vor" && !["funk", "rechner", "taste"].includes(a)) banner = ""; if (fen.open && a === "lek") fen.close(); TUN[a](b.dataset.i, b); }
});
document.addEventListener("submit", e => {
  e.preventDefault(); const a = e.target.dataset.a;
  if (a === "n") { const t = $("#zahl").value, z = zahlAus(t), x = schritt(L.s[L.i]); if (Number.isNaN(z)) { $("#zahl").focus(); return melde("Gib eine Zahl ein, zum Beispiel 12,5."); } L.z.t = t; pruefe(Math.abs(z - x.a) <= x.tol + 1e-9); }
  if (a === "order") order();
  if (a === "kgv") { const ok = $("#kgvwahl").value === niedrigKGV(); if (ok) { belohne(AUFGABEN.find(x => x.id === "kgv")); sichern(); zeige(); } else melde("Das ist sie nicht. Teile bei jeder Firma den Kurs durch den Gewinn je Aktie."); }
});
document.addEventListener("input", e => {
  const t = e.target, w = t.closest("[data-w]");
  if (w) { const W = WIDGETS[w.dataset.w], v = {}; w.querySelectorAll("input").forEach((x, i) => { v[x.dataset.k] = +x.value; x.previousElementSibling.lastElementChild.textContent = W.i[i][6](+x.value); }); w.querySelector(".aus").innerHTML = W.f(v); }
  if (t.dataset.chk) { S.chk[t.dataset.chk] = t.checked ? 1 : 0; sichern(); }
  if (t.dataset.set) { S.set[t.dataset.set] = t.checked ? 1 : 0; anwenden(); sichern(); }
  if (t.classList.contains("rein")) { R.t = t.value; R.e = null; R.f = false; t.parentElement.querySelector(".raus").textContent = ""; }
  if (t.id === "such") { let n = 0; const s = t.value.trim().toLowerCase(); document.querySelectorAll(".lex>div").forEach(d => { d.hidden = !d.dataset.b.includes(s); n += !d.hidden; }); $("#nix").hidden = n > 0; }
  const f = { "o-q": "q", "o-art": "art", "o-lim": "lim", "o-w": "w" }[t.id];
  if (f) { tk[f] = t.value; $("#o-limz").hidden = tk.art !== "limit"; $("#o-aus").innerHTML = rechne(); }
  if (t.id === "zahl" && L) L.z.t = t.value;
});
addEventListener("keydown", e => { if (e.target.classList?.contains("rein") && (e.key === "Enter" || e.key === "=")) { e.preventDefault(); return taste("="); } if (e.key === "Escape" && offen && !fen.open) TUN.zu(); });
fen.addEventListener("click", e => { if (e.target === fen) fen.close(); });
fen.addEventListener("close", () => { document.body.append($("#meldung")); if (!offen) zeige(); });
addEventListener("hashchange", () => { if (fen.open) fen.close(); if (offen) { offen = false; zeigeL(); } banner = ""; zeige(); });
let bw = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth !== bw) { bw = innerWidth; male(); } }); ro.observe(document.documentElement);
document.fonts?.ready.then(() => maleHeld());

function start(d = {}) {
  if (d.S && d.S.n >= S.n) S = d.S; if (d.L) { L = d.L; offen = d.offen; } if (d.tk) tk = d.tk; if (d.R) R = d.R; S.set = S.set || {};
  tagesbonus(); zeige(); if (offen) zeigeL(); verbinden();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, L, offen, tk, R }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}
