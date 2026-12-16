/* ocr.js — lettura degli screenshot sul telefono, gratis e senza internet (Tesseract, lingua italiana, file in vendor/ocr).
   1. Formazione (tua o dell'avversario): cerca nel testo i nomi della rosa di quella squadra; sopra la scritta
      "Panchina" sono titolari, sotto riserve (in ordine). Poi apre la scheda già compilata: si controlla e si conferma.
   2. Risultati di giornata: cerca i nomi delle squadre della lega e i fantapunti vicini, e compila i campi.
   La lettura può sbagliare: si controlla sempre prima di salvare, e si può sempre fare a mano. */

const OCR_DIR = 'vendor/ocr/';
let OCRW = null;

/* ---------- funzioni pure (provate anche nei test) ---------- */
const ocrNorm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9.,\- ]+/g, ' ');
function ocrLev(a, b) {
  if (a == b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)); p = c }
  return p[n] }
/* due parole uguali a meno degli errori tipici della lettura (1 errore ogni 5 lettere) */
const ocrEq = (w, t) => { w = w.replace(/[.,]/g, ''); if (!w) return false; if (t.length <= 3) return w == t; return ocrLev(w, t) <= Math.floor(t.length / 5) };
/* chiave di un nome della rosa: parole "vere" + iniziali (es. "Jimenez A." → ["jimenez"], iniziale "a") */
function ocrKey(name) {
  const t = ocrNorm(name).split(/\s+/).filter(Boolean), main = t.filter(x => !/\.$/.test(x) && x.length > 1), ini = t.filter(x => /\.$/.test(x)).map(x => x.replace(/\./g, ''));
  return { main: main.length ? main : t.map(x => x.replace(/\./g, '')), ini } }
/* words: [{t, x, y, line}] in ordine di lettura. Ritorna le posizioni dei giocatori trovati: [{n, x, y}] */
function ocrFindNames(words, names) {
  const keys = names.map(n => ({ n, k: ocrKey(n) })), hit = {};
  /* prima i nomi più lunghi (così "Kevin Carlos" non viene preso per "Carlos") */
  keys.sort((a, b) => b.k.main.join(' ').length - a.k.main.join(' ').length);
  const used = new Set();
  for (const { n, k } of keys) {
    for (let i = 0; i < words.length && !hit[n]; i++) {
      if (used.has(i)) continue; let ok = true;
      for (let j = 0; j < k.main.length; j++) { const w = words[i + j]; if (!w || used.has(i + j) || w.line != words[i].line || !ocrEq(ocrNorm(w.t), k.main[j])) { ok = false; break } }
      if (!ok) continue;
      /* stesso cognome nella rosa (es. due Martinez): serve l'iniziale giusta subito dopo */
      const twin = keys.some(o => o.n != n && o.k.main.join() == k.main.join());
      if (twin) { const nx = words[i + k.main.length], ini = nx && ocrNorm(nx.t).replace(/[^a-z]/g, ''); if (!ini || !k.ini.some(c => ini.startsWith(c))) continue }
      for (let j = 0; j < k.main.length; j++) used.add(i + j);
      hit[n] = { n, x: words[i].x, y: words[i].y } } }
  /* seconda passata per chi manca: nome e iniziale attaccati («PazN.» = Paz N.) e nomi corti con una lettera sbagliata
     («Caiò» = Calò), solo se nessun altro della rosa somiglia alla stessa parola */
  const loose = (w, t) => ocrLev(w, t) <= Math.max(1, Math.floor(t.length / 4));
  for (const { n, k } of keys) {
    if (hit[n]) continue; const glued = k.main.join('') + k.ini.join('');
    for (let i = 0; i < words.length && !hit[n]; i++) {
      if (used.has(i)) continue; const w = ocrNorm(words[i].t).replace(/[^a-z]/g, ''); if (w.length < 3) continue;
      let ok = w == glued || (k.ini.length && w == k.main.join(''));
      if (!ok && k.main.length == 1 && k.main[0].length >= 4) ok = loose(w, k.main[0]) && !keys.some(o => o.n != n && o.k.main.some(m => m.length >= 3 && loose(w, m)));
      if (!ok) continue; used.add(i); hit[n] = { n, x: words[i].x, y: words[i].y } } }
  return Object.values(hit) }
/* formazione da parole lette: sopra "Panchina" titolari, sotto riserve */
function ocrLineup(words, roster, roleOf) {
  const found = ocrFindNames(words, roster).sort((a, b) => a.y - b.y || a.x - b.x);
  const pk = words.find(w => ocrEq(ocrNorm(w.t), 'panchina') || ocrEq(ocrNorm(w.t), 'riserve'));
  let xi, bench;
  if (pk) { xi = found.filter(f => f.y < pk.y - 4).map(f => f.n); bench = found.filter(f => f.y >= pk.y - 4).map(f => f.n) }
  else { xi = found.slice(0, 11).map(f => f.n); bench = found.slice(11).map(f => f.n) }
  if (xi.length > 11) { bench = xi.slice(11).concat(bench); xi = xi.slice(0, 11) }
  /* un solo portiere titolare: gli altri portieri vanno in panchina */
  if (roleOf) { const gk = xi.filter(n => roleOf(n) == 'P'); if (gk.length > 1) { gk.slice(1).forEach(n => { xi = xi.filter(x => x != n); bench.unshift(n) }) } }
  return { xi, bench, n: found.length } }
/* risultati: per ogni partita della giornata cerca le due squadre e i fantapunti (numeri tipo 72,5) sulla stessa riga o subito sotto */
function ocrResults(words, matches) {
  const lines = []; words.forEach(w => { (lines[w.line] ||= []).push(w) });
  const L = lines.filter(Boolean).map(ws => ({ y: ws[0].y, ws, txt: ocrNorm(ws.map(w => w.t).join(' ')) })).sort((a, b) => a.y - b.y);
  const teamAt = name => { const k = ocrKey(name).main; for (let i = 0; i < L.length; i++) { const ws = L[i].ws.map(w => ocrNorm(w.t)); for (let s = 0; s < ws.length; s++) { let ok = true; for (let j = 0; j < k.length; j++) if (!ws[s + j] || !ocrEq(ws[s + j], k[j])) { ok = false; break } if (ok) return { i, x: L[i].ws[s].x } } } return null };
  const nums = i => (L[i] ? L[i].ws : []).map(w => ({ x: w.x, y: w.y, v: (ocrNorm(w.t).match(/^(\d{2,3})(?:[.,](\d))?$/) || []) })).filter(o => o.v[1]).map(o => ({ x: o.x, y: o.y, v: +(o.v[1] + '.' + (o.v[2] || 0)) })).filter(o => o.v >= 30 && o.v <= 130);
  /* altezza tipica di una riga: serve a decidere quanto lontano cercare i fantapunti */
  const gaps = L.slice(1).map((l, i) => l.y - L[i].y).filter(d => d > 0).sort((p, q) => p - q), lh = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 30;
  return matches.map(m => {
    const a = teamAt(m.h), b = teamAt(m.a); if (!a || !b) return null; a.y = L[a.i].y; b.y = L[b.i].y;
    /* fantapunti: per ogni squadra il numero più vicino al suo nome, sulla stessa riga, quella sopra (Leghe: punti sopra i nomi)
       o quella sotto; vicino = distanza in pixel, l'altezza conta più della larghezza */
    const rows = [...new Set([a.i - 1, a.i, a.i + 1, b.i - 1, b.i, b.i + 1].filter(i => i >= 0 && i < L.length))];
    const ns = rows.flatMap(i => nums(i).map(o => ({ ...o, i })));
    const dist = (o, t) => Math.abs((o.y != null ? o.y : L[o.i].y) - t.y) * 3 + Math.abs(o.x - t.x);
    const near = (t, ex) => ns.filter(o => o !== ex && Math.abs(o.i - t.i) <= 1 && Math.abs((o.y != null ? o.y : L[o.i].y) - t.y) <= lh * 2.5).sort((p, q) => dist(p, t) - dist(q, t))[0];
    const nh = near(a), na = near(b, nh);
    return nh && na ? { hs: nh.v, as: na.v } : null }) }

/* ---------- lettura vera (solo nel telefono / browser) ---------- */
function ocrLoadLib() {
  return new Promise((ok, ko) => { if (typeof Tesseract != 'undefined') return ok(); const s = document.createElement('script'); s.src = OCR_DIR + 'tesseract.min.js'; s.onload = () => ok(); s.onerror = () => ko(new Error('libreria di lettura non trovata')); document.head.appendChild(s) }) }
/* le immagini piccole vengono ingrandite (su quelle grandi l'ingrandimento peggiora la lettura: 7 letto come 1);
   quelle molto grandi rimpicciolite a 1100 px di larghezza (sul telefono la lettura è molto più veloce, il testo resta leggibile) */
function ocrScale(w) { return w < 700 ? 2 : w > 1300 ? 1100 / w : 1 }
function ocrPrep(file) {
  return new Promise((ok, ko) => { const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = ocrScale(img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = 'grayscale(1) contrast(1.15)'; x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ c, k }) };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('immagine non leggibile: usa uno screenshot PNG o JPG')) }; img.src = u }) }

/* stato della lettura: fase e percentuale, così si vede che sta lavorando (e dove si ferma, se si ferma) */
const OCR_FASI = { 'loading tesseract core': 'carico il motore', 'initializing tesseract': 'avvio il motore', 'loading language traineddata': 'carico l’italiano', 'loading language traineddata (from cache)': 'carico l’italiano', 'initializing api': 'quasi pronto', 'recognizing text': 'leggo il testo' };
let OCRS = { fase: '', pct: 0, say: null, t0: 0, lbl: '' };
function ocrTick() { const o = OCRS; if (!o.say) return; const sec = Math.round((Date.now() - o.t0) / 1000); o.say(`${o.lbl}${o.fase ? ' · ' + o.fase : ''}${o.pct ? ' ' + o.pct + '%' : ''} · ${sec} s`) }
function ocrLog(m) { if (!m || !m.status) return; OCRS.fase = OCR_FASI[m.status] || OCRS.fase; OCRS.pct = m.progress > 0 && m.progress < 1 ? Math.round(m.progress * 100) : 0; ocrTick() }
/* se una fase non finisce entro il tempo, si ferma e lo dice (prima poteva restare appesa senza messaggio) */
function ocrTimeout(pr, ms, what) { let h; return Promise.race([pr, new Promise((_, ko) => { h = setTimeout(() => ko(new Error(`${what}: troppo tempo, fermata dopo ${Math.round(ms / 1000)} s${OCRS.fase ? ' (era a: ' + OCRS.fase + ')' : ''}`)), ms) })]).finally(() => clearTimeout(h)) }
let OCRWP = null;
function ocrWorker() {
  if (OCRW) return Promise.resolve(OCRW);
  if (!OCRWP) OCRWP = ocrLoadLib().then(() => Tesseract.createWorker('ita', 1, { workerPath: OCR_DIR + 'worker.min.js', corePath: OCR_DIR, langPath: OCR_DIR, gzip: false, workerBlobURL: false, cacheMethod: 'none', logger: ocrLog, errorHandler: e => console.warn('ocr', e) }))
    .then(w => (OCRW = w)).catch(e => { OCRWP = null; throw e });
  return OCRWP }
/* parte appena tocchi il pulsante: il motore si prepara mentre scegli lo screenshot */
function ocrWarm() { try { ocrWorker().catch(() => {}) } catch (e) {} }
async function ocrReset() { const w = OCRW; OCRW = null; OCRWP = null; try { w && await w.terminate() } catch (e) {} }
async function ocrWords(files, say) {
  OCRS = { fase: '', pct: 0, say, t0: Date.now(), lbl: 'Preparo la lettura' }; const tk = setInterval(ocrTick, 1000); ocrTick();
  try {
    await ocrTimeout(ocrWorker(), 90000, 'Preparazione della lettura');
    const out = []; let line = 0;
    for (let f = 0; f < files.length; f++) {
      OCRS.lbl = files.length > 1 ? `Screenshot ${f + 1} di ${files.length}` : 'Leggo lo screenshot'; OCRS.fase = ''; OCRS.pct = 0; ocrTick();
      const { c, k } = await ocrPrep(files[f]), r = await ocrTimeout(OCRW.recognize(c, {}, { blocks: true }), 120000, 'Lettura'), off = f * 1e5;
      (r.data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => { line++; (l.words || []).forEach(w => out.push({ t: w.text, x: w.bbox.x0 / k, y: off + w.bbox.y0 / k, line })) }))) }
    return out }
  catch (e) { await ocrReset(); throw e }
  finally { clearInterval(tk); OCRS.say = null } }

/* formazione: sostituisce la vecchia lettura con l'IA (che nell'app non c'è) */
async function shotLU(inp) {
  const fl = inp.files ? [...inp.files] : [], E = EDIT, msg = $('#lumsg'); if (!fl.length || !E) return;
  const say = t => { const m = $('#lumsg'); if (m) m.textContent = t };
  try {
    const W = await ocrWords(fl, say), ros = P.filter(p => p.o == E.team), roleOf = n => (ros.find(p => p.n == n) || {}).r;
    const L = ocrLineup(W, ros.map(p => p.n), roleOf);
    if (!L.xi.length) throw new Error('non ho trovato giocatori di ' + E.team + ' nell’immagine');
    EDIT.xi = L.xi; EDIT.bench = L.bench;
    renderLU(`Letti ${L.xi.length} titolari e ${L.bench.length} in panchina${L.xi.length != 11 ? ' — ne servono 11: tocca quelli che mancano' : ''}. Controlla e tocca "Usa questa formazione".`) }
  catch (e) { say('Non sono riuscito a leggere lo screenshot (' + (e && e.message || 'errore') + '). Segna i giocatori a mano qui sotto.') }
  finally { if (inp) inp.value = '' } }

/* risultati di giornata */
async function shotRis(inp, g) {
  const fl = inp.files ? [...inp.files] : [], msg = document.getElementById('rismsg'); if (!fl.length) return;
  const say = t => { if (msg) msg.textContent = t };
  try {
    const W = await ocrWords(fl, say), M = CAL.filter(m => m.g == g), R = ocrResults(W, M); let n = 0;
    R.forEach((r, i) => { if (!r) return; const h = document.getElementById('rh' + i), a = document.getElementById('ra' + i); if (h && a) { h.value = r.hs; a.value = r.as; n++ } });
    say(n ? `Ho compilato ${n} partite su ${M.length}: controlla i numeri e tocca "Salva i risultati".` : 'Non ho trovato i risultati nell’immagine: scrivili a mano.') }
  catch (e) { say('Non sono riuscito a leggere lo screenshot (' + (e && e.message || 'errore') + '). Scrivili a mano.') }
  finally { if (inp) inp.value = '' } }

const ocrBtn = (fn, label) => `<label class="ocrb" onclick="ocrWarm()"><input type="file" accept="image/*" multiple onchange="${fn}"><span>${label}</span></label>`;
if (typeof document != 'undefined' && document.createElement) (function () {
  const s = document.createElement('style');
  s.textContent = `.ocrb{display:flex;align-items:center;justify-content:center;gap:8px;border:1.5px dashed var(--line,#ccd);border-radius:14px;padding:12px;margin:8px 0 4px;font-weight:600;color:var(--acc,#123E85);cursor:pointer}.ocrb input{display:none}`;
  document.head && document.head.appendChild(s) })();
if (typeof module != 'undefined') module.exports = { ocrScale, ocrNorm, ocrLev, ocrEq, ocrKey, ocrFindNames, ocrLineup, ocrResults };
