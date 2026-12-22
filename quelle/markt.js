// Der Übungsmarkt. Aus seed + Woche entsteht immer derselbe Verlauf,
// darum muss nur beides gespeichert werden. Formeln ändern heißt: laufende Depots ändern sich.
const FIRMEN = [
// b: wie stark sie mit dem Markt geht, v: eigene Schwankung pro Woche, g: Gewinnwachstum pro Jahr
// z: reagiert auf Zinsen, o: auf den Ölpreis, m: Mio. Aktien, e: Gewinn je Aktie, d: Dividende
{ id: "LIMO", n: "Limonara", s: "Konsum", p: 32, m: 90, e: 1.9, d: 0.9, b: .7, v: .018, g: .06, z: -.2, o: -.1, t: "Mias Limonade gibt es inzwischen in jedem Hafen. Solides Geschäft, im Sommer besonders stark." },
{ id: "KRUM", n: "Knusperkrume", s: "Konsum", p: 24, m: 60, e: 1.7, d: 1.0, b: .5, v: .015, g: .02, z: -.1, o: -.1, t: "Brot und Kekse gehen immer. Wächst langsam, zahlt aber zuverlässig Dividende." },
{ id: "WOLK", n: "Wolkenwerk", s: "Technik", p: 88, m: 140, e: 2.2, d: 0, b: 1.3, v: .032, g: .16, z: -.9, o: 0, t: "Software für kleine Firmen. Wächst schnell, die Erwartungen sind entsprechend hoch." },
{ id: "ROBO", n: "Robbenwerk Robotik", s: "Technik", p: 19, m: 45, e: -.6, d: 0, b: 1.6, v: .055, g: .2, z: -1.1, o: 0, t: "Baut Roboter, die Häfen putzen. Tolle Idee, bisher aber nur Verluste." },
{ id: "MOEW", n: "Möwenflug", s: "Reise", p: 15, m: 120, e: 1.4, d: .3, b: 1.5, v: .036, g: .03, z: -.4, o: -1, t: "Fliegt zu 40 Inseln. Hängt stark vom Ölpreis und von der Urlaubslaune ab." },
{ id: "ANKR", n: "Ankerbank", s: "Finanzen", p: 41, m: 100, e: 4.1, d: 1.8, b: 1.1, v: .022, g: .03, z: .7, o: 0, t: "Verleiht Geld an Reedereien und Familien. Verdient bei höheren Zinsen oft besser." },
{ id: "KRAE", n: "Kräuterkai Pharma", s: "Gesundheit", p: 67, m: 80, e: 3.4, d: 1.3, b: .5, v: .024, g: .07, z: -.2, o: 0, t: "Stellt Medikamente her. Die braucht man immer, aber jede Zulassung ist ein Risiko." },
{ id: "WIND", n: "Sturmstrom", s: "Energie", p: 28, m: 110, e: 1.6, d: 1.1, b: .6, v: .02, g: .04, z: -.6, o: .4, t: "Betreibt Windräder auf See. Planbare Einnahmen, aber viele Kredite." },
{ id: "ZIEG", n: "Ziegel & Söhne", s: "Bau", p: 36, m: 50, e: 3.0, d: 1.4, b: 1.2, v: .025, g: .02, z: -.9, o: -.2, t: "Baut Häuser. Sind Kredite teuer, wird weniger gebaut." },
{ id: "PIXL", n: "Pixelpirat", s: "Unterhaltung", p: 46, m: 40, e: 1.5, d: 0, b: 1.1, v: .045, g: .1, z: -.5, o: 0, t: "Entwickelt Videospiele. Ein Hit macht reich, ein Flop tut weh." },
];
const ETF = { id: "MEER", n: "Sieben-Meere-ETF", s: "ETF", t: "Ein Korb mit allen zehn Firmen dieses Marktes. Große Firmen zählen mehr. Dividenden werden automatisch wieder angelegt. Laufende Kosten: 0,2 % im Jahr." };
const VORLAUF = 52, JAHR = 52;

function zufall(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return { u, n };
}

const WELT = [
{ h: "Zentralbank erhöht überraschend die Zinsen", w: "Sparen wird attraktiver und Kredite werden teurer. Das belastet Wachstumsfirmen und den Bau, Banken verdienen oft mehr.", l: "3.2", m: -.012, z: .05 },
{ h: "Zentralbank senkt überraschend die Zinsen", w: "Kredite werden billiger und Sparen bringt weniger. Das hilft vor allem Technik und Bau.", l: "3.2", m: .012, z: -.05 },
{ h: "Ölpreis steigt kräftig", w: "Treibstoff wird teurer. Das trifft Möwenflug am härtesten.", l: "3.2", m: -.004, o: .09 },
{ h: "Ölpreis fällt deutlich", w: "Fliegen wird billiger. Möwenflug freut sich, andere merken wenig.", l: "3.2", m: .003, o: -.09 },
{ h: "Wirtschaft wächst stärker als erwartet", w: "Die Leute geben mehr aus. Zyklische Firmen profitieren am meisten. Wichtig ist das Wort „erwartet“.", l: "3.1", m: .028 },
{ h: "Wirtschaft schwächelt", w: "Reisen und Hausbau werden verschoben. Brot und Medikamente braucht man trotzdem, darum fallen sie weniger.", l: "3.2", m: -.03 },
];
const EIGEN = {
LIMO: [["Neue Sorte Rhabarber-Minze ist ausverkauft", .07], ["Rückruf: Glassplitter in einer Charge", -.1]],
KRUM: [["Großauftrag einer Supermarktkette", .06], ["Getreide wird teurer", -.05]],
WOLK: [["Wolkenwerk gewinnt 2.000 neue Firmenkunden", .1], ["Datenpanne legt Dienste zwei Tage lahm", -.13]],
ROBO: [["Erster Hafen bestellt 50 Putzroboter", .2], ["Prototyp fällt vor laufender Kamera ins Wasser", -.18]],
MOEW: [["Rekordbuchungen für den Sommer", .09], ["Pilotenstreik: Hunderte Flüge fallen aus", -.11]],
ANKR: [["Ankerbank übersteht Stresstest mit Bestnote", .05], ["Großer Kredit fällt aus", -.09]],
KRAE: [["Neues Medikament wird zugelassen", .14], ["Studie enttäuscht, Medikament gestoppt", -.17]],
WIND: [["Genehmigung für neuen Windpark auf See", .06], ["Flaute: ungewöhnlich wenig Wind", -.05]],
ZIEG: [["Stadt beauftragt 800 neue Wohnungen", .08], ["Baustopp wegen fehlender Genehmigung", -.08]],
PIXL: [["Neues Spiel bricht Verkaufsrekord", .19], ["Erscheinungstermin um ein Jahr verschoben", -.16]],
};

// Liefert Kurse [firma][woche], Nachrichten und Kennzahlen bis zur Woche T
function simuliere(seed, T) {
  const r = zufall(seed), n = VORLAUF + T, P = {}, E = {}, news = [], div = {}, nach = {};
  const fair = {}, eps = {}, p = {};
  FIRMEN.forEach(f => { p[f.id] = f.p * (.85 + .1 * r.u()); eps[f.id] = f.e; fair[f.id] = f.p / Math.max(f.e, .5); P[f.id] = [p[f.id]]; E[f.id] = [f.e]; nach[f.id] = []; });
  let etf = 50; P.MEER = [etf];
  const crash1 = VORLAUF + 26 + Math.floor(r.u() * 24), crash2 = crash1 + 150 + Math.floor(r.u() * 60);
  const SCHOCK = [-.07, -.09, .03, -.08, -.03, .04, .02, -.02, .03, .025, .01, .02, .015, .01, .015, .01, .01, .01, .01, .01];
  for (let t = 1; t <= n; t++) {
    // Immer gleich viele Zufallszahlen je Woche ziehen, damit frühere Wochen fest bleiben
    const mz = r.n(), wz = r.u(), ww = Math.floor(r.u() * WELT.length), ez = r.u(), ew = Math.floor(r.u() * FIRMEN.length), eg = r.u() < .5 ? 0 : 1, hz = r.u(), hw = r.u() < .5 ? "ROBO" : "PIXL";
    const zs = FIRMEN.map(() => [r.n(), r.n()]);
    let c = [crash1, crash2].map(x => t - x).find(x => x >= 0 && x < SCHOCK.length), m = .0006 + .019 * mz, welt = null;
    const ruhig = c === undefined;
    if (!ruhig) {
      m = SCHOCK[c] + .006 * mz;
      if (c === 0) news.push({ t, h: "Schwere Finanzkrise: Kurse brechen ein", w: "Aus Angst verkaufen viele gleichzeitig alles, auch Aktien gesunder Firmen. Jetzt zeigt sich, wer einen Plan hat.", l: "5.4", big: 1 });
      if (c === 3) news.push({ t, h: "Panik an der Börse hält an", w: "Einzelne Erholungstage wechseln mit neuen Verlusten. Das ist typisch für einen Crash.", l: "5.4", big: 1 });
      if (c === 9) news.push({ t, h: "Die Lage beruhigt sich", w: "Die Nachrichten sind noch schlecht, aber weniger schlecht als befürchtet. Die Kurse blicken voraus.", l: "3.1", big: 1 });
    } else if (wz < .09) { welt = WELT[ww]; news.push({ t, h: welt.h, w: welt.w, l: welt.l, big: 1 }); }
    const hype = ruhig && !welt && hz < .022 ? hw : null;
    if (hype) { nach[hype] = [-.05, -.06, -.04, -.05, -.03]; news.push({ t, id: hype, h: "Alle reden über " + FIRMEN.find(f => f.id === hype).n, w: "In Chatgruppen wird die Aktie gefeiert. An der Firma hat sich nichts geändert, nur an der Stimmung.", l: "3.3" }); }
    let kap = 0, kapNeu = 0;
    FIRMEN.forEach((f, i) => {
      const id = f.id, alt = p[id];
      let x = f.b * (m + (welt ? welt.m : 0)) + f.v * .75 * zs[i][0];
      if (welt) x += (welt.z || 0) * f.z + (welt.o || 0) * f.o;
      if (hype === id) x += .22; else if (nach[id].length) x += nach[id].shift();
      eps[id] += Math.abs(f.e) * f.g / JAHR;
      if ((t + i * 5) % 13 === 0) {
        const s = Math.max(-2, Math.min(2, zs[i][1]));
        x += s * f.v * 1.5; eps[id] += Math.abs(f.e) * s * .04;
        const plus = f.e > 0 ? "Gewinn wächst" : "Verlust schrumpft", art = f.e > 0 ? "Gewinn" : "Verlust";
        if (s > .5) news.push({ t, id, h: f.n + ": " + art + " besser als erwartet", w: "Die Quartalszahlen übertreffen die Erwartungen. Was überrascht, bewegt den Kurs.", l: "3.1" });
        else if (s < -.5) news.push({ t, id, h: f.n + ": " + plus + ", aber weniger als erwartet", w: "Eigentlich eine gute Nachricht. Der Markt hatte aber mehr erhofft, darum drückt sie auf den Kurs.", l: "3.1" });
        else news.push({ t, id, h: f.n + ": Zahlen wie erwartet", w: "Keine Überraschung. Alles war schon eingepreist, die Nachricht bewegt den Kurs kaum.", l: "3.1" });
      }
      if (ez < .16 && ew === i) { const [h, w] = EIGEN[id][eg]; x += w; eps[id] += Math.abs(f.e) * w * .4; news.push({ t, id, h, w: w > 0 ? "Das betrifft nur diese eine Firma. Die Anleger erwarten jetzt höhere Gewinne." : "Das betrifft nur diese eine Firma. Wer breit streut, spürt es kaum.", l: w > 0 ? "3.2" : "5.2" }); }
      // Langfristig zieht der Gewinn den Kurs zu sich
      const ziel = eps[id] > 0 && f.e > 0 ? fair[id] * eps[id] : f.p * (1 + .05 * t / JAHR);
      x += .025 * Math.log(ziel / alt);
      let neu = alt * Math.exp(x), dv = 0;
      if (f.d && (t + i * 7) % JAHR === 20) {
        dv = Math.round(Math.max(.1, f.d * eps[id] / f.e) * 100) / 100;
        neu = Math.max(.5, neu - dv); (div[t] = div[t] || {})[id] = dv;
        news.push({ t, id, h: f.n + " zahlt " + dv.toFixed(2).replace(".", ",") + " Taler Dividende", w: "Das Geld geht an alle Aktionäre. Der Kurs sinkt etwa um den gleichen Betrag, weil die Firma nun ärmer ist.", l: "1.3" });
      }
      p[id] = Math.max(.5, neu); kap += alt * f.m; kapNeu += (p[id] + dv) * f.m;
      P[id].push(p[id]); E[id].push(eps[id]);
    });
    etf *= kapNeu / kap * (1 - .002 / JAHR); P.MEER.push(etf);
  }
  return { P, E, news, div, n };
}
const papier = id => id === "MEER" ? ETF : FIRMEN.find(f => f.id === id);
const spanne = id => id === "MEER" ? .0005 : Math.max(.001, papier(id).v / 12); // halber Spread
if (typeof module !== "undefined") module.exports = { FIRMEN, simuliere, VORLAUF };
