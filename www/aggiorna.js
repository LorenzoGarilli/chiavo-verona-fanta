/* aggiorna.js — "Aggiorna": scarica i dati veri e li applica all'app.
   Fonti: fantacalcio.it (probabili formazioni, % titolarità, infortuni, squalifiche, orari, voti)
          legaf.it (presenze, gol, assist, media voto, fantamedia, ultimi voti).
   Nell'APK le richieste passano dal telefono (CapacitorHttp), quindi niente limiti CORS.
   I dati scaricati stanno in localStorage['dati_app'] e vengono applicati all'avvio da applyDati(),
   chiamata da index.html subito dopo le costanti dei dati.
   Se un sito cambia struttura, il parser relativo smette di trovare dati: l'app lo segnala e tiene i dati vecchi. */

const UPD_KEY = 'dati_app';
var G0 = null; /* giornata scritta nel file, prima degli aggiornamenti */
/* dati_app è uno solo, con le giornate della nostra lega; in una lega aggiunta si leggono tradotti (legaDati) e si salvano solo i suoi risultati */
const lgAltra = () => typeof LEGA != 'undefined' && !!LEGA;
function datiRaw() { try { return JSON.parse(localStorage.getItem(UPD_KEY)) || null } catch (e) { return null } }
function datiRawSet(d) { localStorage.setItem(UPD_KEY, JSON.stringify(d)) }
function datiGet() { const D = datiRaw(); return lgAltra() ? legaDati(D, D && D.ts) : D }
function datiSet(d) { if (lgAltra()) legaSet(d); else datiRawSet(d) }

/* ---------- utilità ---------- */
const nz = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const num = s => { if (s == null) return null; const v = parseFloat(String(s).replace(',', '.')); return isFinite(v) ? v : null };
const MESI = { gennaio: 0, febbraio: 1, marzo: 2, aprile: 3, maggio: 4, giugno: 5, luglio: 6, agosto: 7, settembre: 8, ottobre: 9, novembre: 10, dicembre: 11 };

/* ora legale italiana: dall'ultima domenica di marzo all'ultima di ottobre, alle 01:00 UTC */
function lastSun(y, m) { const d = new Date(Date.UTC(y, m + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.getUTCDate() }
function romeOff(ms) { const y = new Date(ms).getUTCFullYear(), a = Date.UTC(y, 2, lastSun(y, 2), 1), b = Date.UTC(y, 9, lastSun(y, 9), 1); return ms >= a && ms < b ? 2 : 1 }
function romeISO(ms) { const o = romeOff(ms), d = new Date(ms + o * 3600e3), p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:00+0${o}:00` }
/* "venerdì 11 dicembre, 20:45" → millisecondi (anno: quello più vicino a oggi) */
function parseItDate(txt, now) {
  const m = nz(txt).match(/(\d{1,2}) ([a-z]+) (\d{1,2}) (\d{2})/); if (!m || MESI[m[2]] == null) return null;
  let best = null;
  for (const y of [new Date(now).getFullYear() - 1, new Date(now).getFullYear(), new Date(now).getFullYear() + 1]) {
    const loc = Date.UTC(y, MESI[m[2]], +m[1], +m[3], +m[4]); let ms = loc - 3600e3; ms = loc - romeOff(ms) * 3600e3;
    if (best == null || Math.abs(ms - now) < Math.abs(best - now)) best = ms }
  return best }
function fmtNow(ms) { const d = new Date(ms); return d.getDate() + ' ' + Object.keys(MESI)[d.getMonth()] + ', ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') }
function stagione(ms) { const d = new Date(ms), y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; return y + '-' + String(y + 1).slice(2) }

async function getText(url, ms = 25000) {
  const t = new Promise((_, ko) => setTimeout(() => ko(new Error('tempo scaduto')), ms));
  const r = await Promise.race([fetch(url, { headers: { 'Accept': 'text/html' } }), t]);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.text() }
const toDoc = h => new DOMParser().parseFromString(h, 'text/html');

/* ---------- nomi: dal sito ai nomi delle rose ---------- */
/* squadre di Serie A come le scrive l'app */
function teamList() { const s = new Set(); try { Object.keys(XS).forEach(t => s.add(t)); LG.forEach(r => s.add(r[1])) } catch (e) {} return [...s] }
const TEAM_ALIAS = { 'hellas verona': 'Verona', 'inter milan': 'Inter', 'internazionale': 'Inter', 'ac milan': 'Milan', 'as roma': 'Roma', 'ss lazio': 'Lazio', 'ssc napoli': 'Napoli', 'juventus fc': 'Juventus' };
function canonTeam(name, list) {
  list = list || teamList(); const k = nz(name); if (TEAM_ALIAS[k]) return TEAM_ALIAS[k];
  return list.find(t => nz(t) == k) || list.find(t => k.split(' ').includes(nz(t)) || nz(t).split(' ').includes(k)) || name }
/* trova il nome in rosa (P) di un giocatore letto dal sito, controllando la squadra di Serie A */
function mkNameMap(players) {
  const by = {}; players.forEach(p => { (by[nz(p.n)] = by[nz(p.n)] || []).push(p) });
  return (name, team) => {
    const c = by[nz(name)]; if (c) { const t = c.filter(p => !team || !p.t || nz(p.t) == nz(team)); if (t.length) return t[0].n; }
    return name } }

/* ---------- fantacalcio.it: probabili formazioni ---------- */
function parseProbabili(doc, now) {
  const out = { sa: null, matches: [], players: [], notes: {} };
  doc.querySelectorAll('li.match-item').forEach(li => {
    const cards = [...li.querySelectorAll('.team-card')]; if (cards.length < 2) return;
    const teams = cards.map(c => (c.querySelector('.team-name') || {}).textContent || '').map(s => s.trim());
    const mw = li.querySelector('.matchweek'); if (mw && !out.sa) out.sa = parseInt(mw.textContent) || null;
    const dt = li.querySelector('.match-info .match-date'), ko = dt ? parseItDate(dt.textContent, now) : null;
    out.matches.push({ h: teams[0], a: teams[1], ko });
    const slug = {};
    cards.forEach((c, k) => c.querySelectorAll('.player-item').forEach(it => {
      const a = it.querySelector('.player-name'), n = a && a.querySelector('span') ? a.querySelector('span').textContent.trim() : null; if (!n) return;
      const href = a.getAttribute('href') || '', s = (href.match(/squadre\/([^/]+)\//) || [])[1]; if (s) slug[s] = teams[k];
      const pv = it.querySelector('.progress-value'), pct = pv ? parseInt(pv.textContent) : null;
      out.players.push({ n, t: teams[k], pct: isFinite(pct) ? pct : null, starter: !!it.closest('.starters') }) }));
    const teamOf = a => { const s = ((a.getAttribute('href') || '').match(/squadre\/([^/]+)\//) || [])[1]; return slug[s] || null };
    const sec = (cls, st) => li.querySelectorAll('section.' + cls + ' .player-name').forEach(a => {
      const n = (a.querySelector('span') || a).textContent.trim(), t = teamOf(a), row = a.closest('li'),
        note = row ? row.textContent.replace(/\s+/g, ' ').trim().replace(n, '').replace(/^[\s,:-]+/, '').replace(/\s*\d{1,3}%$/, '') : '';
      if (!t) return; out.players.push({ n, t, st, note });
      const N = out.notes[t] = out.notes[t] || { squalificati: [], indisponibili: [], dubbio: [] };
      if (st == 'squalificato') N.squalificati.push(n); else if (st == 'infortunato') N.indisponibili.push(n + (note ? ' (' + note + ')' : '')); else if (st == 'dubbio') N.dubbio.push(n + (note ? ' (' + note + ')' : '')) });
    sec('suspendeds', 'squalificato'); sec('injureds', 'infortunato'); sec('dubts', 'dubbio'); sec('ballots', 'ballottaggio') });
  return out }

/* ---------- fantacalcio.it: voti ---------- */
/* probabilità di AVERE UN VOTO (non solo di giocare). La % di fantacalcio.it per chi parte dalla panchina conta anche
   gli ingressi negli ultimi minuti, che spesso finiscono senza voto: stima, solo ~55% degli ingressi dalla panchina prende voto.
   PSTR = titolari nelle probabili formazioni (salvati da Aggiorna); senza, sotto il 65% si toglie un po' meno (non so chi parte titolare).
   Chi finora ha preso voto in quasi tutte le partite della squadra (vr = presenze a voto / partite) entra presto quando
   entra: il taglio si riduce fino a sparire (vr ≥ 0,8). Chi ha poche presenze (rientri da infortunio) resta prudente. */
/* TARATURA DEL MODIFICATORE: voti puri veri (fantacalcio.it) di portieri e difensori delle rose, giornata per giornata.
   MV = { v:1, done:[giornate di Serie A lette], p:{ nome:[voti, somma, somma dei quadrati]} } → MVP (per giocatore) e MVR (per ruolo:
   media, deviazione di un voto attorno alla media del giocatore, quanti voti). Li usa vmod() in index.html. */
var MVP = null, MVR = null;
function mvAdd(MV, V, nameOf, roleOf, list) { let k = 0;
  V.forEach(x => { if (x.v == null) return; const n = nameOf(x.n, canonTeam(x.t, list)), r = roleOf(n); if (r != 'P' && r != 'D') return;
    const a = MV.p[n] = MV.p[n] || [0, 0, 0]; a[0]++; a[1] += x.v; a[2] += x.v * x.v; k++ }); return k }
function mvStats(p, roleOf) { const R = {};
  for (const n in p) { const r = roleOf(n); if (r != 'P' && r != 'D') continue; const a = p[n], o = R[r] = R[r] || { c: 0, s: 0, w: 0, df: 0 };
    o.c += a[0]; o.s += a[1]; if (a[0] >= 2) { o.w += Math.max(0, a[2] - a[1] * a[1] / a[0]); o.df += a[0] - 1 } }
  const out = {}; for (const r in R) { const o = R[r]; out[r] = { n: o.c, m: o.c ? o.s / o.c : 6, sd: o.df > 10 ? Math.sqrt(o.w / o.df) : .6 } } return out }
var PSTR = null, POFF = null; const SUB_VOTE = .55;
/* FORMAZIONI UFFICIALI: quando una squadra ha tutti gli 11 titolari al 100% e la sua partita inizia entro 2 ore,
   le % della panchina sul sito restano quelle generiche della settimana (es. 60%). Chi non è titolare allora
   prende un voto solo se entra presto: stima, al massimo il 40% per centrocampisti e attaccanti, 25% difensori, 2% portieri. */
const OFF_CAP = { P: .02, D: .25, C: .4, A: .4 };
function offNow(t) { if (!POFF || !t || !POFF.has(t) || typeof FX == 'undefined' || !FX[t] || !FX[t].ko) return false;
  return new Date(FX[t].ko).getTime() - Date.now() < 2 * 3600e3 }
/* titolare delle probabili in ballottaggio: se perde il posto spesso entra lo stesso e prende voto (SUB_IN per ruolo) */
const SUB_IN = { P: 0, D: .2, C: .35, A: .4 };
function pctPv(n, pct, vr, r, t, x) { const p = pct / 100, bench = PSTR ? !PSTR.has(n) : pct < 65;
  if (!bench) { if (!r || p >= .95) return p; const k = vr != null && isFinite(vr) ? Math.max(0, Math.min(1, (vr - .3) / .5)) : .5; return Math.min(.95, Math.max(p, p + (1 - p) * (SUB_IN[r] || 0) * k)) }
  /* un portiere non subentra: la sua % è già la probabilità di giocare titolare (niente taglio da panchina) */
  if (r == 'P') return PSTR && offNow(t) ? Math.min(p, OFF_CAP.P) : p;
  const base = PSTR ? SUB_VOTE : .75, k = vr != null && isFinite(vr) ? Math.max(0, Math.min(1, (vr - .3) / .5)) : 0;
  const v = p * (base + (1 - base) * k);
  if (!(PSTR && r && offNow(t))) return v;
  const cap = OFF_CAP[r] ?? .4, b = benchVote(x, r);
  return b == null ? Math.min(v, cap) : Math.min(v, b) }
/* quanto spesso prende voto quando parte dalla panchina (stima): partite a voto A, minuti M, partite della squadra G.
   Titolare ~78', subentrato con voto ~22' → titolari S = (M − 22A)/56, ingressi con voto B = A − S;
   quota B / (G − S) avvicinata al tetto del ruolo con 4 partite fittizie (le partite da infortunato contano come panchina: prudente) */
function benchVote(x, r) { if (!x || !x.g || x.a == null || x.m == null || r == 'P') return null;
  const A = x.a, S = Math.max(0, Math.min(A, (x.m - 22 * A) / 56)), B = A - S, NB = Math.max(0, x.g - S), cap = OFF_CAP[r] ?? .4;
  return Math.max(.03, Math.min(.7, (B + cap * 4) / (NB + 4))) }
const vok = v => v != null && isFinite(v) && v >= 1 && v <= 10 ? v : null;
/* voti salvati prima della correzione: 55 (= senza voto) diventa senza voto */
function fixSV(V) { for (const n in V) { const x = V[n]; if (x && x.v != null && vok(x.v) == null) { x.v = null; x.fv = null; x.n = 'senza voto' } } return V }
function parseVoti(doc) {
  const V = [];
  doc.querySelectorAll('table').forEach(tb => {
    const tn = tb.querySelector('thead .team-name'); if (!tn) return; const team = tn.textContent.trim();
    tb.querySelectorAll('tbody tr').forEach(tr => {
      const a = tr.querySelector('.player-name span'); if (!a) return;
      const pill = tr.querySelector('.pill'); if (!pill) return; /* il primo voto è quello della redazione Fantacalcio */
      const g = pill.querySelector('.player-grade'), fg = pill.querySelector('.player-fanta-grade');
      /* fantacalcio.it scrive 55 per «senza voto»: un voto vero va da 1 a 10 */
      const v = vok(num(g && g.getAttribute('data-value'))), fv = v == null ? null : num(fg && fg.getAttribute('data-value'));
      const b = {}; tr.querySelectorAll('.player-bonus').forEach(s => b[s.getAttribute('title')] = +s.getAttribute('data-value') || 0);
      const cards = g ? (g.classList.contains('red-card') ? 'esp.' : g.classList.contains('yellow-card') ? 'amm.' : '') : '';
      const nt = [];
      if (b['Gol segnati']) nt.push(b['Gol segnati'] + ' gol'); if (b['Rigori segnati']) nt.push(b['Rigori segnati'] + ' rig.');
      if (b['Assist']) nt.push(b['Assist'] + ' assist'); if (b['Gol subiti']) nt.push(b['Gol subiti'] + ' gol subiti');
      if (b['Rigori parati']) nt.push('rigore parato'); if (b['Rigori sbagliati']) nt.push('rigore sbagliato'); if (b['Autoreti']) nt.push('autogol');
      if (cards) nt.push(cards);
      V.push({ n: a.textContent.trim(), t: team, v, fv: v == null ? null : fv, note: v == null ? 'senza voto' : nt.join(', ') }) }) });
  return V }

/* ---------- LEGAF: statistiche per squadra ---------- */
function parseLegafTeam(doc) {
  let team = null; doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { const j = JSON.parse(s.textContent); if (j['@type'] == 'SportsTeam') team = j.name } catch (e) {} });
  const R = [];
  doc.querySelectorAll('tbody tr[data-o]').forEach(tr => {
    if (tr.classList.contains('sqt-rep')) return; const b = tr.querySelector('a b'); if (!b) return;
    const c = l => tr.querySelector(`td[data-l="${l}"]`), dv = el => el ? num(el.getAttribute('data-v')) : null;
    const gk = !!c('Gol sub.'), pres = dv(c('Pres.')) || 0;
    const ult = [...tr.querySelectorAll('.sqt-voti i')].map(i => num(i.textContent)).filter(v => v != null);
    const { y, rd } = legafCards(c('Cart.'));
    R.push({ full: b.textContent.trim(), gk, pres, y, rd, gol: gk ? -(dv(c('Gol sub.')) || 0) : (dv(c('Gol')) || 0), ass: dv(c('Ass.')) || 0,
      mv: dv(c('MV')), fm: dv(c('FM')), ult: ult.slice(-3) }) });
  return { team, rows: R } }
/* classifica di Serie A (pagina /serie-a di LEGAF): la tabella con le colonne PG, GF, GS → partite, gol fatti, gol subiti */
function parseClassifica(doc) {
  const out = {};
  doc.querySelectorAll('table').forEach(tb => {
    const th = [...tb.querySelectorAll('th')].map(x => x.textContent.trim()), iP = th.indexOf('PG'), iF = th.indexOf('GF'), iS = th.indexOf('GS');
    if (iP < 0 || iF < 0 || iS < 0) return;
    tb.querySelectorAll('tbody tr').forEach(tr => { const td = [...tr.querySelectorAll('td')], a = tr.querySelector('.c-sq a') || tr.querySelector('a'); if (!a || td.length <= iS) return;
      const v = [iP, iF, iS].map(i => parseInt(td[i].textContent)); if (v.every(x => x >= 0)) out[a.textContent.trim()] = v }) });
  return out }
/* cartellini: <span class="sqt-cart g"></span>3 <span class="sqt-cart r"></span>1 (data-v = gialli + 3 × rossi) */
function legafCards(td) {
  if (!td) return { y: null, rd: null }; let y = 0, rd = 0, any = false;
  td.querySelectorAll('.sqt-cart').forEach(sp => { any = true; const n = parseInt(String(sp.nextSibling && sp.nextSibling.textContent || '').trim()) || 0; if (sp.classList.contains('r')) rd += n; else y += n });
  if (!any) y = num(td.getAttribute('data-v')) || 0;
  return { y, rd } }
/* aggancia le righe LEGAF alle righe di LG (stesso ordine: gli indici di LMAP e XGD restano validi) */
function matchLegaf(lgRows, teamName, rows) {
  const upd = {}, tok = s => nz(s).split(' ').filter(w => w.length >= 3);
  lgRows.forEach((r, i) => {
    if (nz(r[1]) != nz(teamName)) return; const t = tok(r[0]); if (!t.length) return;
    const c = rows.filter(x => { const f = tok(x.full); return t.every(w => f.includes(w)) && x.gk == (r[2] == 'P') });
    if (c.length != 1 || !c[0].pres) return; const x = c[0];
    upd[i] = [r[0], r[1], r[2], x.pres, x.gol, x.ass, x.mv != null ? +x.mv.toFixed(2) : r[6], x.fm != null ? +x.fm.toFixed(2) : r[7], x.ult.length ? x.ult : r[8]].concat(x.y != null ? [[x.y, x.rd]] : []) });
  return upd }

/* statistiche di fantacalcio.it (/statistiche-serie-a): una pagina con tutti i giocatori. Sono i voti che usa Leghe,
   quindi media voto e fantamedia vere della lega. LEGAF ha voti suoi, più «schiacciati» (Malen 8,05 contro 9,64):
   da qui prendiamo partite a voto, gol, gol subiti, assist, cartellini, MV e FM; LEGAF resta come riserva.
   Righe: [nome, squadra (3 lettere), pv, mv, fm, gol, gs, ass, amm, esp, rp] */
function parseFcStats(doc) {
  const R = [], g = (tr, k) => { const td = tr.querySelector(`td[data-col-key="${k}"]`); return td ? td.textContent.trim() : '' };
  doc.querySelectorAll('tr.player-row').forEach(tr => { const a = tr.querySelector('a.player-name span') || tr.querySelector('.player-name span'); if (!a) return;
    const pv = parseInt(g(tr, 'pg')) || 0; if (!pv) return; const i = s => parseInt(s) || 0;
    R.push([a.textContent.trim(), g(tr, 'sq').toUpperCase(), pv, num(g(tr, 'mv')), num(g(tr, 'mfv')), i(g(tr, 'gol')), i(g(tr, 'gs')), i(g(tr, 'ass')), i(g(tr, 'amm')), i(g(tr, 'esp')), i(g(tr, 'rp')),
      /* ruolo classico: è quello di Leghe (LEGAF mette in attacco molte ali che qui sono centrocampisti) */
      ({ p: 'P', d: 'D', c: 'C', a: 'A' })[String(tr.getAttribute('data-filter-role-classic') || '').toLowerCase()] || '']) });
  return R }
/* applica le statistiche di fantacalcio.it alle righe di LG (stesso formato di LEGAF). Portieri: la fantamedia di fantacalcio.it
   toglie già i gol subiti e non ha la porta inviolata; nel formato di LG la fantamedia del portiere non li toglie e ha la porta
   inviolata (+1 nella lega, CSB): fm = FM + gol subiti a partita + quota stimata di porte inviolate (Poisson sui gol subiti a partita).
   Gli ultimi voti (LEGAF) vengono spostati della stessa differenza di fantamedia, così la forma resta confrontabile. */
/* porta inviolata: 1 punto nella nostra lega, 0 in quelle che non ce l'hanno (RULES.cs) */
const csb = () => typeof CSB == 'number' ? CSB : 1;
function applyFCS(L) { const D = datiGet(); if (!D || !D.FCS || !D.FCS.v || D.FCS.v.length < 300) return 0;
  const by = {}, sur = {}, used = new Set(), free = []; D.FCS.v.forEach(r => { const k = r[1] + '|' + nz(r[0]); by[k] = r; const s = r[1] + '|' + nz(r[0]).split(' ')[0]; (sur[s] = sur[s] || []).push(r) });
  const sq3 = t => String(t || '').slice(0, 3).toUpperCase(), TM = {}; L.forEach(x => { TM[sq3(x[1])] = x[1] });
  /* riga di LG con i numeri di fantacalcio.it; r[11] = ruolo di Leghe (manca nei dati salvati prima del 23/12) */
  const row = (x, r, t) => { const R = r[11] || x[2], gk = R == 'P', pv = r[2];
    const fm = gk ? r[4] + r[6] / pv + csb() * Math.exp(-r[6] / pv) : r[4], sh = x[7] != null ? fm - x[7] : 0;
    return [x[0], t || x[1], R, pv, gk ? -r[6] : r[5], r[7], +r[3].toFixed(2), +fm.toFixed(2), (x[8] || []).map(v => +(v + sh).toFixed(1)), [r[8], r[9]]] };
  let n = 0;
  L.forEach((x, i) => { const sq = sq3(x[1]), k = nz(x[0]);
    let r = by[sq + '|' + k]; if (!r) { const c = sur[sq + '|' + k.split(' ')[0]] || []; if (c.length == 1) r = c[0] }
    if (!r) { free.push(i); return } used.add(r); if (r[3] == null || r[4] == null) return;
    L[i] = row(x, r); n++ });
  /* chi ha voti su fantacalcio.it ma non è in LG: se c'è lo stesso nome senza statistiche ha cambiato squadra (mercato di gennaio),
     altrimenti è un giocatore nuovo e si aggiunge in fondo (l'ordine di LG non cambia: LMAP e XGD restano validi) */
  D.FCS.v.forEach(r => { if (used.has(r) || !r[11] || r[3] == null || r[4] == null || !TM[r[1]]) return; const k = nz(r[0]);
    const f = free.filter(i => nz(L[i][0]) == k && L[i][2] && (L[i][2] == 'P') == (r[11] == 'P'));
    if (f.length == 1) { free.splice(free.indexOf(f[0]), 1); L[f[0]] = row(L[f[0]], r, TM[r[1]]); n++; return }
    L.push(row([r[0], TM[r[1]], r[11], 0, 0, 0, null, null, []], r)); n++ });
  return n }
const fcsOkNow = () => { const D = datiGet(); return !!(D && D.FCS && D.FCS.v && D.FCS.v.length >= 300) };
/* ultimi voti (forma) dalle pagine voti di fantacalcio.it delle giornate finite: D.ULT.r[giornata Serie A] = [[nome, squadra, fantavoto]].
   Portieri nel formato di LG (fantamedia senza gol subiti e con porta inviolata): fantavoto + gol subiti + 1 se porta inviolata.
   Prende gli ultimi 3 voti di ogni giocatore delle giornate lette (al posto di quelli di LEGAF). */
function ultRows(V, list) { return V.filter(x => x.v != null && x.fv != null).map(x => { const gs = +((x.note || '').match(/(\d+) gol subiti/) || [0, 0])[1];
  return [x.n, canonTeam(x.t, list), x.fv, gs] }) }
function applyULT(L) { const D = datiGet(); if (!D || !D.ULT || !D.ULT.r) return 0;
  const rs = Object.keys(D.ULT.r).map(Number).sort((a, b) => a - b); if (!rs.length) return 0;
  const by = {}, sur = {}; rs.forEach(s => D.ULT.r[s].forEach(([n, t, fv, gs]) => { const k = t + '|' + nz(n), q = t + '|' + nz(n).split(' ')[0];
    (by[k] = by[k] || {})[s] = [fv, gs]; (sur[q] = sur[q] || {})[k] = 1 }));
  let c = 0;
  L.forEach(x => { const k0 = nz(x[0]), t = x[1]; let k = t + '|' + k0; if (!by[k]) { const o = Object.keys(sur[t + '|' + k0.split(' ')[0]] || {}); if (o.length == 1) k = o[0] }
    const m = by[k]; if (!m) return; const gk = x[2] == 'P';
    const u = rs.filter(s => m[s]).slice(-3).map(s => { const [fv, gs] = m[s]; return +(gk ? fv + gs + (gs ? 0 : csb()) : fv).toFixed(1) });
    if (u.length) { x[8] = u; c++ } });
  return c }
/* rigoristi (fantacalcio.it): non dipende dalla struttura della pagina. Nel testo cerca i nomi delle squadre;
   dopo ogni nome, fino alla squadra successiva, cerca i giocatori di quella squadra (da LG) e li tiene nell'ordine
   in cui compaiono (1° rigorista, 2°, 3°). Per ogni squadra tiene il tratto con più giocatori trovati (i menu
   con l'elenco delle squadre non hanno giocatori dentro). */
function parseRigoristi(text, lgRows, teams) {
  const T = ' ' + nz(text) + ' ', hits = [];
  teams.forEach(t => { const k = ' ' + nz(t) + ' '; let i = T.indexOf(k); while (i >= 0) { hits.push({ t, i, e: i + k.length }); i = T.indexOf(k, i + 1) } });
  hits.sort((a, b) => a.i - b.i);
  const out = {};
  hits.forEach((h, j) => {
    const seg = T.slice(h.e - 1, Math.min(j + 1 < hits.length ? hits[j + 1].i + 1 : T.length, h.e + 700));
    const found = [];
    lgRows.forEach(r => { if (r[1] != h.t || r[2] == 'P') return; const w = nz(r[0]).split(' ').filter(x => x.length >= 3); if (!w.length) return;
      const pos = w.map(x => seg.indexOf(' ' + x + ' ')); if (pos.some(p => p < 0)) return; found.push({ n: r[0], p: Math.min(...pos) }) });
    found.sort((a, b) => a.p - b.p);
    const names = [...new Set(found.map(f => f.n))].slice(0, 3);
    if (names.length && (!out[h.t] || names.length > out[h.t].length)) out[h.t] = names });
  return out }

/* ---------- applicazione all'avvio ---------- */
/* ---------- xGstats.com: xG e xA (uso autorizzato dal sito, con credito e link a xgstats.com) ----------
   Classifica Serie A: partite, gol, xG fatti e subiti di ogni squadra. Pagina squadra: minuti, gol, assist e xG di
   ogni giocatore. Pagina giocatore: xA (expected assists) della stagione in corso. */
const XGS = 'https://xgstats.com';
const xnum = s => { const t = String(s == null ? '' : s).replace(/[,\s]/g, '').trim(); if (!t || /^[—–-]$/.test(t)) return null; const v = parseFloat(t); return isFinite(v) ? v : null };
function xgsTable(doc, need) {
  for (const tb of doc.querySelectorAll('table')) { const h = [...tb.querySelectorAll('thead th, tr:first-child th')].map(x => x.textContent.trim());
    if (need.every(k => h.includes(k))) return { tb, h } } return null }
function parseXgsLeague(doc) {
  const T = xgsTable(doc, ['MP', 'GF', 'GA', 'xGF', 'xGA']); if (!T) return { teams: {}, slugs: [] };
  const ix = k => T.h.indexOf(k), teams = {}, slugs = [];
  T.tb.querySelectorAll('tbody tr').forEach(tr => { const td = tr.querySelectorAll('td'), a = tr.querySelector('a[href^="/teams/"]'); if (!a) return;
    const v = ['MP', 'GF', 'GA', 'xGF', 'xGA'].map(k => xnum(td[ix(k)] && td[ix(k)].textContent));
    if (v.some(x => x == null)) return; teams[a.textContent.trim()] = v; slugs.push(a.getAttribute('href')) });
  return { teams, slugs } }
function parseXgsTeam(doc) {
  const h1 = doc.querySelector('h1'), team = h1 ? h1.textContent.trim() : '', T = xgsTable(doc, ['Player', 'Min', 'Goals', 'Assists', 'xG']); if (!T) return { team, rows: [] };
  const ix = k => T.h.indexOf(k), rows = [];
  T.tb.querySelectorAll('tbody tr').forEach(tr => { const td = tr.querySelectorAll('td'), a = tr.querySelector('a[href^="/players/"]'); if (!a) return;
    const c = k => td[ix(k)] ? td[ix(k)].textContent : '', role = tr.querySelector('.role__badge'), pos = role ? role.textContent.trim() : (c('Pos').match(/GK|DF|MF|FW/) || [''])[0];
    const min = xnum(c('Min')) || 0; const gl = xnum(c('Goals')) || 0, as = xnum(c('Assists')) || 0, xg0 = xnum(c('xG')) || 0;
    rows.push({ full: a.textContent.trim(), url: a.getAttribute('href'), gk: pos == 'GK' && !(xg0 > 0 || gl > 0 || as > 0), min, gol: xnum(c('Goals')) || 0, ass: xnum(c('Assists')) || 0, xg: min ? (xnum(c('xG')) || 0) : null }) });
  return { team, rows } }
/* xA della stagione (es. "2026-27"): nel primo riquadro "statistiche dettagliate" di quella stagione, la voce
   "Expected assists" (valore nel primo elemento del dd; il secondo è "per 90") */
function parseXgsXA(doc, season) {
  const P = [...doc.querySelectorAll('p')].filter(p => /season below/.test(p.textContent)), k = P.findIndex(p => p.textContent.includes(season + ' season below'));
  if (k < 0) return null; const a = P[k], b = P[k + 1], inS = el => (a.compareDocumentPosition(el) & 4) && (!b || (b.compareDocumentPosition(el) & 2));
  const dts = [...doc.querySelectorAll('dt')].filter(inS); if (!dts.length) return null;
  const dt = dts.find(d => d.textContent.trim() == 'Expected assists'); if (!dt) return 0;
  const dd = dt.nextElementSibling, v = dd && (dd.firstElementChild || dd).textContent; const x = xnum(v); return x == null ? null : x }
/* abbina i giocatori di una squadra alle righe di LG (stesso metodo di LEGAF: tutte le parole del cognome nel nome completo) */
const xz = s => nz(String(s || '').replace(/[ıİ]/g, 'i').replace(/[øØ]/g, 'o').replace(/[ðđĐ]/g, 'd').replace(/[łŁ]/g, 'l').replace(/[æÆ]/g, 'ae').replace(/ß/g, 'ss'));
function matchXgs(lgRows, teamName, rows) {
  const out = {}, tok = s => xz(s).split(' ').filter(w => w.length >= 3);
  lgRows.forEach(r => { if (nz(r[1]) != nz(teamName)) return; const t = tok(r[0]); if (!t.length) return;
    const same = rows.filter(x => x.gk == (r[2] == 'P'));
    let c = same.filter(x => { const f = tok(x.full); return t.every(w => f.includes(w)) });
    /* nomi doppi tipo "Zambo Anguissa" contro "Frank Anguissa": basta la parola più lunga, se è l'unico */
    if (!c.length) { const w = t.slice().sort((a, b) => b.length - a.length)[0]; if (w.length >= 5) c = same.filter(x => tok(x.full).includes(w)) }
    if (c.length > 1) { const ini = (xz(r[0]).match(/ ([a-z])$/) || [])[1]; if (ini) c = c.filter(x => xz(x.full).startsWith(ini)) }
    if (c.length > 1) { const end = t.join(' '); const e = c.filter(x => xz(x.full).endsWith(end)); if (e.length) c = e }
    if (c.length != 1) return; const x = c[0]; out[nz(r[0]) + '|' + nz(r[1])] = [x.min, x.xg, x.ass, x.url] });
  return out }
/* in index.html, dopo l'unione di LGX: xG, assist veri e xA di xGstats al posto dei vecchi xG del file */
function applyXGS(L, X) { const D = datiGet(); if (!D || !D.XGS || !D.XGS.v) return; const A = D.XA || {};
  L.forEach((r, i) => { const v = D.XGS.v[nz(r[0]) + '|' + nz(r[1])]; if (!v || r[2] == 'P') return; const a = A[v[3]];
    X[i] = [v[0], v[1] == null ? 0 : v[1], a ? a[0] : null, v[2], v[3]] }) }
/* credito richiesto da xGstats: scritta con link alla loro pagina */
function xgsLink(path, txt) { const u = XGS + (path || '/leagues/serie-a'); return `<a href="${u}" onclick="openUrl('${u}');return false">${txt || 'xGstats.com'}</a>` }

var RIG = {}, RIGTS = 0;
function repl(o, n) { for (const k in o) delete o[k]; Object.assign(o, n) }
/* lo stato scritto nel file (INFO) è vecchio: se i dati nuovi non danno più un giocatore
   fuori o in dubbio, quello stato non vale più (prima Santos restava «infortunato») */
function staleInfo(inj) {
  if (typeof INFO == 'undefined' || !inj) return 0; let k = 0;
  Object.keys(INFO).forEach(n => { const x = INFO[n];
    if (x && /infortunato|dubbio|squalificato/.test(x[1] || '') && !inj[n]) { x[1] = 'sconosciuto'; k++ } });
  return k }
/* scheda di un infortunato (usata anche da leghe.js) */
const INJ_RW = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
function injRow(n, o, t, r, st, note, when) { const nt = note || (st == 'squalificato' ? 'squalificato' : '');
  return { n, o, t: t + ' · ' + INJ_RW[r], lv: st == 'dubbio' ? 'lieve' : /crociat|frattur|operat|gennaio|febbraio|marzo|aprile|lesione/i.test(nt) ? 'lungo' : 'lieve',
    p: nt ? nt.charAt(0).toUpperCase() + nt.slice(1) : '', ret: st == 'dubbio' ? 'In dubbio per questa giornata' : ((nt.match(/(rientro|ipotesi rientro|out)[^;]*/i) || [''])[0]), src: 'Fantacalcio.it (' + when + ')' } }
/* testo degli infortuni di tutta la Serie A (nome → «lesione…, rientro da…») */
let INJA = {};
function applyDati() {
  G0 = CURG; const D = datiGet(); if (!D) return;
  try {
    if (D.g && D.g.CURG >= CURG) { CURG = D.g.CURG; DLS = D.g.DLS; ENDS = D.g.ENDS; NEXTDLS = D.g.NEXTDLS; if (D.g.SF && D.g.SF.length) { SF.length = 0; D.g.SF.forEach(x => SF.push(x)) } }
    if (CURG != G0) repl(VOTES, {});
    if (D.PCT && D.PCT.g == CURG) { repl(PCT, D.PCT.v); PSTR = D.PCT.s ? new Set(D.PCT.s) : null; POFF = D.PCT.o ? new Set(D.PCT.o) : null }
    else if (CURG != G0) repl(PCT, {});
    if (D.INJN) { repl(INJN, D.INJN); staleInfo(D.INJN) }
    if (D.NOTE) Object.assign(NOTE, D.NOTE);
    if (D.INJ) { INJ.length = 0; D.INJ.forEach(x => INJ.push(x)) }
    if (D.INJA) INJA = D.INJA;
    /* infortuni lunghi: tolgo chi è tornato, aggiungo i nuovi */
    if (D.INJN && typeof LONG != 'undefined') {
      for (let i = LONG.length - 1; i >= 0; i--) if (D.INJN[LONG[i]] != 'infortunato') LONG.splice(i, 1);
      (D.INJ || []).forEach(x => { if (x.lv == 'lungo' && !LONG.includes(x.n)) LONG.push(x.n) }) }
    if (D.MV && D.MV.p && typeof RO != 'undefined') { const RL = {}; for (const t in RO) RO[t].forEach(x => RL[x[0]] = x[2]); MVP = D.MV.p; MVR = mvStats(MVP, n => RL[n]); MVR.g = (D.MV.done || []).length }
    if (D.DUPD) DUPD = D.DUPD;
    if (D.VOTES && D.VOTES.g == CURG) { repl(VOTES, D.VOTES.v); fixSV(VOTES); csBonus(VOTES); VUPD = D.VUPD || VUPD }
    if (D.LG) for (const i in D.LG) if (LG[i] && LG[i][0] == D.LG[i][0]) LG[i] = D.LG[i];
    /* forza delle squadre: partite e gol fatti/subiti aggiornati dalla classifica; gli xG di squadra restano quelli del file
       ma riscalati sulle partite giocate (stessa media a partita), così la forza = metà gol veri, metà xG */
    const TB = D.XGS && D.XGS.T && (!D.TAB || D.XGS.ts > D.TAB.ts) ? (() => { const v = {}; for (const t in D.XGS.T) v[t] = D.XGS.T[t].slice(0, 3); return { v } })() : D.TAB;
    if (TB && TB.v && typeof XS == 'object') for (const t in TB.v) { const x = XS[t], [pg, gf, gs] = TB.v[t]; if (!x || !(pg > 0) || pg < x[0]) continue; const k = pg / x[0];
      XS[t] = [pg, gf, gs, +(x[3] * k).toFixed(2), +(x[4] * k).toFixed(2)].concat(x.slice(5).map(v => Math.round(v * k))) }
    /* xG di squadra di xGstats (stessa media a partita, sulle partite che ha XS) */
    if (D.XGS && D.XGS.T && typeof XS == 'object') for (const t in D.XGS.T) { const x = XS[t], [mp, , , xgf, xga] = D.XGS.T[t]; if (!x || !(mp > 0)) continue;
      x[3] = +(xgf / mp * x[0]).toFixed(2); x[4] = +(xga / mp * x[0]).toFixed(2) }
    if (D.RIG && D.RIG.v) { RIG = D.RIG.v; RIGTS = D.RIG.ts }
    (D.CALR || []).forEach(r => { const m = CAL.find(m => m.g == r.g && m.h == r.h && m.a == r.a); if (m) { m.hs = r.hs; m.as = r.as; m.res = r.res; m.ok = true } });
  } catch (e) { console.warn('applyDati', e) } }
/* porta inviolata: nella lega il portiere che non prende gol ha +1, il fantavoto di fantacalcio.it non lo comprende.
   Vale per i portieri con voto e senza «gol subiti» nella nota (la nota li riporta quando ce ne sono). */
function gkNames() { const S = new Set(); try { for (const t in RO) RO[t].forEach(x => { if (x[2] == 'P') S.add(x[0]) }) } catch (e) { }
  try { const R = LS.get('ro_up', null); if (R && R.RO) for (const t in R.RO) R.RO[t].forEach(x => { if (x[2] == 'P') S.add(x[0]) }) } catch (e) { } return S }
function csBonus(V, gk) { if (!csb()) return V; gk = gk || gkNames();
  for (const n in V) { const x = V[n]; if (!x || x.cs || x.v == null || x.fv == null || !gk.has(n)) continue;
    if (/gol subit/i.test(x.n || '')) continue; x.fv = Math.round((x.fv + 1) * 10) / 10; x.cs = 1; x.n = (x.n ? x.n + ', ' : '') + 'porta inviolata +1' } return V }
function applyLGX(L) { const D = datiGet(); if (D && D.LGX && D.LGX.length) { L.length = 0; D.LGX.forEach(x => L.push(x)) } }

/* ---------- Aggiorna ---------- */
const FC = 'https://www.fantacalcio.it', LF = 'https://legaf.it';
/* web app (iPhone, window.WEBAPP): il browser non può leggere i siti (CORS). I dati li prepara GitHub ogni poche ore
   eseguendo questo stesso Aggiorna sul server (tools/web_dati.js) e li pubblica in dati.json accanto all'app.
   Risultati di lega (CALR): in dati.json ci sono quelli di tools/risultati_lega.json, uguali per tutti; se la stessa partita
   è stata inserita a mano sul telefono vale quella del telefono. */
function mergeCALR(web, mine) { const k = r => r.g + '|' + r.h + '|' + r.a, M = new Map(); (web || []).concat(mine || []).forEach(r => M.set(k(r), r)); return [...M.values()] }
/* l'app Android nelle leghe aggiunte usa lo stesso file della web app: i siti li legge solo la nostra lega */
const DATI_URL = 'https://lorenzogarilli.github.io/chiavo-verona-fanta/dati.json';
async function webDati() { const r = await fetch((window.WEBAPP ? 'dati.json' : DATI_URL) + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('dati non disponibili (HTTP ' + r.status + ')');
  const R = await r.json(); if (!R || !R.ts) throw new Error('file dei dati vuoto'); return R }
async function aggiornaWeb(say, R) { (say || (() => {}))('Scarico i dati aggiornati…'); R = R || await webDati();
  const L = datiRaw() || {}; if (lgAltra() && L.ts > R.ts) return { warn: [] }; const C = mergeCALR(R.CALR, L.CALR); if (C.length) R.CALR = C; else delete R.CALR; datiRawSet(R);
  return { warn: R.WARN && R.WARN.ts == R.ts ? R.WARN.v : [] } }
async function aggiornaTutto(say) {
  if (window.WEBAPP || lgAltra()) return aggiornaWeb(say);
  say = say || (() => {}); const now = Date.now(), D = datiGet() || {}, warn = [], list = teamList(), nameOf = mkNameMap(P);
  let g = CURG;
  /* 1. probabili formazioni, infortuni, orari */
  say('Leggo probabili formazioni e infortuni da fantacalcio.it…');
  try {
    const pf = parseProbabili(toDoc(await getText(FC + '/probabili-formazioni-serie-a')), now);
    if (pf.matches.length < 5 || !pf.sa) throw new Error('pagina cambiata');
    const lg = (CAL.find(m => m.sa == pf.sa) || {}).g;
    const kos = pf.matches.map(m => m.ko).filter(Boolean).sort((a, b) => a - b);
    if (lg && kos.length && (lg == CURG || (lg > CURG && now > new Date(ENDS).getTime()))) {
      g = lg;
      const nx = CAL.find(m => m.g == g + 1), old = D.g && D.g.CURG == g ? D.g.NEXTDLS : null;
      D.g = { CURG: g, DLS: romeISO(kos[0] - 5 * 60e3), ENDS: romeISO(kos[kos.length - 1] + 2 * 3600e3),
        NEXTDLS: old && new Date(old).getTime() > kos[kos.length - 1] ? old : romeISO(kos[0] + 7 * 864e5),
        SF: pf.matches.filter(m => m.ko).map(m => [canonTeam(m.h, list), canonTeam(m.a, list), romeISO(m.ko)]) };
      const pct = {}, st = {}, str = [], sq = {};
      pf.players.forEach(x => { const n = nameOf(x.n, canonTeam(x.t, list));
        if (x.pct != null && pct[n] == null) pct[n] = x.pct;
        if (x.starter && x.pct != null && !str.includes(n)) str.push(n);
        if (x.starter && x.pct != null) { const T = canonTeam(x.t, list), q = sq[T] = sq[T] || [0, 0]; q[0]++; if (x.pct >= 99) q[1]++ }
        if (x.st && x.st != 'ballottaggio') st[n] = x.st; else if (x.st == 'ballottaggio' && !st[n]) st[n] = 'ballottaggio' });
      /* pagina letta ma quasi vuota: il sito è cambiato. Tengo i dati di prima invece di cancellarli */
      if (Object.keys(pct).length < 100) throw new Error('trovati solo ' + Object.keys(pct).length + ' giocatori: la pagina potrebbe essere cambiata');
      const off = Object.keys(sq).filter(T => sq[T][0] >= 11 && sq[T][1] == sq[T][0]);
      D.PCT = { g, v: pct, s: str, o: off }; D.INJN = st;
      const notes = {}; for (const t in pf.notes) { const N = pf.notes[t], s = [];
        if (N.squalificati.length) s.push('squalificati ' + N.squalificati.join(', '));
        if (N.indisponibili.length) s.push('indisponibili ' + N.indisponibili.join(', '));
        if (N.dubbio.length) s.push('in dubbio ' + N.dubbio.join(', '));
        notes[canonTeam(t, list)] = s.length ? s.join('; ') : 'nessun indisponibile' }
      D.NOTE = notes;
      const nxt = CAL.find(m => m.g == g && (m.h == MY || m.a == MY)), op = nxt ? (nxt.h == MY ? nxt.a : nxt.h) : null, own = {};
      P.forEach(p => { if (p.o == MY || p.o == op) own[p.n] = p });
      D.INJ = pf.players.filter(x => (x.st == 'infortunato' || x.st == 'squalificato' || x.st == 'dubbio') && own[nameOf(x.n, canonTeam(x.t, list))]).map(x => {
        const n = nameOf(x.n, canonTeam(x.t, list)), p = own[n]; return injRow(n, p.o, canonTeam(x.t, list), p.r, x.st, x.note, fmtNow(now)) });
      /* infortuni di TUTTI (anche delle altre squadre e degli svincolati): il testo dice quando rientrano e lo usa il DS (dsMiss) */
      D.INJA = {}; pf.players.forEach(x => { if (x.st == 'infortunato' && x.note) D.INJA[nameOf(x.n, canonTeam(x.t, list))] = String(x.note).slice(0, 200) });
      D.DUPD = fmtNow(now);
    } else if (lg && lg > CURG) warn.push('fantacalcio.it mostra già la prossima giornata: la passo appena finisce questa');
  } catch (e) { warn.push('probabili formazioni non lette (' + e.message + ')') }

  /* 2. voti della giornata */
  const sa = (CAL.find(m => m.g == g) || {}).sa, ko0 = D.g && D.g.CURG == g ? new Date(D.g.DLS).getTime() : new Date(DLS).getTime();
  if (sa && now > ko0) {
    say('Leggo i voti da fantacalcio.it…');
    try {
      const V = parseVoti(toDoc(await getText(`${FC}/voti-fantacalcio-serie-a/${stagione(now)}/${sa}`))), v = {};
      V.forEach(x => { const n = nameOf(x.n, canonTeam(x.t, list)); v[n] = { v: x.v, fv: x.fv, s: 'fantacalcio.it', n: x.note, t: canonTeam(x.t, list) } });
      if (Object.keys(v).length) { D.VOTES = { g, v }; D.VUPD = fmtNow(now) }
      else if (SF.some(m => new Date(m[2]).getTime() + 3 * 3600e3 < now)) warn.push('voti: la pagina non ha dato nessun voto, ma ci sono partite finite (il sito potrebbe essere cambiato)')
    } catch (e) { warn.push('voti non letti (' + e.message + ')') } }

  /* 2b. voti puri delle giornate passate, per tarare il modificatore (al massimo 6 pagine per volta, poi una a settimana) */
  if (sa) { const MV = D.MV = D.MV && D.MV.v == 1 ? D.MV : { v: 1, done: [], p: {} }, RL = {}; P.forEach(p => RL[p.n] = p.r);
    const todo = []; for (let s = 1; s < sa; s++) if (!MV.done.includes(s)) todo.push(s);
    if (now > new Date(ENDS).getTime() && !MV.done.includes(sa)) todo.push(sa);
    let bad = 0;
    for (const s of todo.slice(0, 6)) { say(`Leggo i voti della ${s}ª giornata (taratura del modificatore)…`);
      try { const V = parseVoti(toDoc(await getText(`${FC}/voti-fantacalcio-serie-a/${stagione(now)}/${s}`)));
        if (V.length < 100) { bad++; continue } mvAdd(MV, V, nameOf, n => RL[n], list); MV.done.push(s) } catch (e) { bad++ } }
    if (bad) warn.push(`voti delle giornate passate: ${bad} ${bad == 1 ? 'pagina non letta' : 'pagine non lette'} (riprovo al prossimo aggiornamento)`) }

  /* 2b'. ultimi voti per la forma: le ultime 5 giornate finite (ognuna letta una volta sola) */
  if (sa) { const U = D.ULT = D.ULT && D.ULT.v == 1 ? D.ULT : { v: 1, r: {} }, last = now > new Date(ENDS).getTime() ? sa : sa - 1, todo = [];
    for (let s = Math.max(1, last - 4); s <= last; s++) if (!U.r[s]) todo.push(s);
    for (const s in U.r) if (+s < last - 4) delete U.r[s];
    let bad = 0;
    for (const s of todo) { say(`Leggo i voti della ${s}ª giornata (forma dei giocatori)…`);
      try { const V = parseVoti(toDoc(await getText(`${FC}/voti-fantacalcio-serie-a/${stagione(now)}/${s}`))); if (V.length < 100) { bad++; continue } U.r[s] = ultRows(V, list) } catch (e) { bad++ } }
    if (bad) warn.push(`ultimi voti: ${bad} ${bad == 1 ? 'giornata non letta' : 'giornate non lette'} (riprovo al prossimo aggiornamento)`) }

  /* 2c. statistiche di fantacalcio.it (MV e FM vere della lega), una pagina, al massimo ogni 6 ore */
  if (!D.FCS || now - D.FCS.ts > 6 * 3600e3 || !(D.FCS.v && D.FCS.v[0] && D.FCS.v[0].length > 11)) {
    say('Leggo medie e fantamedie da fantacalcio.it…');
    try { const R = parseFcStats(toDoc(await getText(FC + '/statistiche-serie-a'))); if (R.length < 300) throw new Error('pagina cambiata'); D.FCS = { ts: now, v: R } }
    catch (e) { warn.push('fantamedie di fantacalcio.it non lette (provo LEGAF)') } }

  /* 3. statistiche LEGAF (al massimo una volta ogni 12 ore: sono 20 pagine) */
  /* dal 22/12 solo di riserva: statistiche da fantacalcio.it, ultimi voti dalle pagine voti, classifica da xGstats.
     Si legge solo se mancano le statistiche di fantacalcio.it, e un errore qui non è più un avviso se quelle ci sono. */
  const fcsOk = D.FCS && D.FCS.v && D.FCS.v.length >= 300 && now - D.FCS.ts < 3 * 86400e3;
  if (!fcsOk && (!D.LGts || now - D.LGts > 12 * 3600e3 || D.LGv != 3)) {
    say('Leggo le statistiche da LEGAF…');
    try {
      const idx = await getText(LF + '/serie-a'), slugs = [...new Set((idx.match(/href="\/serie-a\/[a-z0-9_]+"/g) || []).map(s => s.slice(6, -1)))];
      if (slugs.length < 15) throw new Error('pagina cambiata');
      try { const C = parseClassifica(toDoc(idx)), v = {}; for (const t in C) v[canonTeam(t, list)] = C[t]; if (Object.keys(v).length >= 18) D.TAB = { ts: now, v } } catch (e) {}
      const upd = {}, lgx = LGX.map(r => r.slice()); let done = 0;
      const one = async s => { try { const T = parseLegafTeam(toDoc(await getText(LF + s))); if (!T.team || !T.rows.length) return;
        const tn = canonTeam(T.team, list); Object.assign(upd, matchLegaf(LG, tn, T.rows));
        const ux = matchLegaf(lgx, tn, T.rows); for (const i in ux) lgx[i] = ux[i] } catch (e) {} finally { done++; say(`Leggo le statistiche da LEGAF… ${done}/${slugs.length}`) } };
      for (let i = 0; i < slugs.length; i += 5) await Promise.all(slugs.slice(i, i + 5).map(one));
      if (Object.keys(upd).length < 100) throw new Error('trovati pochi giocatori');
      D.LG = Object.assign(D.LG || {}, upd); D.LGX = lgx; D.LGts = now; D.LGv = 3;
    } catch (e) { warn.push('statistiche non lette né da fantacalcio.it né da LEGAF (' + e.message + ')') } }

  /* 3b. xG e xA da xGstats.com (squadre ogni 12 ore; xA dalla pagina di ogni giocatore delle rose, a rate) */
  if (!D.XGS || now - D.XGS.ts > 12 * 3600e3 || D.XGSv != 1) {
    say('Leggo gli xG da xGstats.com…');
    try {
      const L = parseXgsLeague(toDoc(await getText(XGS + '/leagues/serie-a')));
      if (L.slugs.length < 18) throw new Error('pagina cambiata');
      const T = {}; for (const t in L.teams) T[canonTeam(t, list)] = L.teams[t];
      const v = {}, all = LG.concat(LGX); let done = 0;
      const one = async u => { try { const R = parseXgsTeam(toDoc(await getText(XGS + u))); if (R.rows.length) Object.assign(v, matchXgs(all, canonTeam(R.team, list), R.rows)) }
        catch (e) {} finally { done++; say(`Leggo gli xG da xGstats.com… ${done}/${L.slugs.length}`) } };
      for (let i = 0; i < L.slugs.length; i += 4) await Promise.all(L.slugs.slice(i, i + 4).map(one));
      if (Object.keys(v).length < 150) throw new Error('trovati pochi giocatori');
      D.XGS = { ts: now, v, T }; D.XGSv = 1;
    } catch (e) { warn.push('xG non letti da xGstats (' + e.message + ')') } }
  if (D.XGS && D.XGS.v) {
    const A = D.XA = D.XA || {}, nxt = CAL.find(m => m.g == g && (m.h == MY || m.a == MY)), op = nxt ? (nxt.h == MY ? nxt.a : nxt.h) : null, seen = new Set();
    const todo = P.filter(p => p.o && p.r != 'P' && p.lg).map(p => ({ p, v: D.XGS.v[nz(p.lg[0]) + '|' + nz(p.lg[1])] }))
      .filter(x => x.v && x.v[0] > 0 && !seen.has(x.v[3]) && seen.add(x.v[3])).filter(x => { const a = A[x.v[3]]; return !a || (a[2] != x.v[0] && now - a[1] > 2 * 864e5) || now - a[1] > 7 * 864e5 })
      .sort((a, b) => ((b.p.o == MY) * 2 + (b.p.o == op)) - ((a.p.o == MY) * 2 + (a.p.o == op)) || b.v[0] - a.v[0]).slice(0, 60);
    if (todo.length) { let done = 0, ok = 0; const ss = stagione(now);
      const one = async x => { try { const doc = toDoc(await getText(XGS + x.v[3])), xa = parseXgsXA(doc, ss); if (xa != null) { A[x.v[3]] = [xa, now, x.v[0]]; ok++ } }
        catch (e) {} finally { done++; say(`Leggo gli xA da xGstats.com… ${done}/${todo.length}`) } };
      for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map(one));
      if (!ok) warn.push('xA non letti da xGstats') } }

  /* 4. rigoristi (una volta al giorno) */
  if (!D.RIG || now - D.RIG.ts > 24 * 3600e3) {
    say('Leggo i rigoristi da fantacalcio.it…');
    let ok = false;
    for (const u of ['/rigoristi-serie-a', '/serie-a/rigoristi']) {
      try { const doc = toDoc(await getText(FC + u)), r = parseRigoristi(doc.body ? doc.body.textContent : '', LG.concat(LGX), list);
        if (Object.keys(r).length >= 12) { D.RIG = { ts: now, v: r }; RIG = r; RIGTS = now; ok = true; break } } catch (e) {} }
    if (!ok) warn.push('rigoristi non letti') }

  D.ts = now; D.WARN = { ts: now, v: warn.slice() }; datiSet(D);
  if (warn.length >= 2 && !D.PCT && !D.VOTES && !D.LG && !D.XGS) throw new Error(warn.join('; '));
  return { warn } }

/* testo per il pannello Aggiorna e per la testata */
function statTs(D) { return D ? Math.max(D.FCS ? D.FCS.ts : 0, D.LGts || 0) || null : null }
function updStatLine() { const D = datiGet(), ts = statTs(D); return ts ? 'Aggiornate: ' + fmtNow(ts) + '. Fonte: fantacalcio.it' + (D.FCS ? '' : ' (LEGAF di riserva)') + '.' + (D.XGS ? ' xG, xA e classifica: xGstats.com.' : ' Gli xG restano quelli del file iniziale.') : 'Quelle del file iniziale.' }
/* in fondo al pannello Aggiorna: fonti dei dati e credito con link a xGstats (richiesto dal sito per usare i dati) */
function updFonti() { const D = datiGet(), x = D && D.XGS ? fmtNow(D.XGS.ts) : null;
  return `<div class="ufonti"><b>Da dove arrivano i dati</b><p>Statistiche e voti dei giocatori, probabili formazioni, infortuni e rigoristi: fantacalcio.it. LEGAF solo di riserva, se fantacalcio.it non risponde.</p>
  <p>xG e xA di giocatori e squadre e classifica di Serie A: i dati arrivano da ${xgsLink('/leagues/serie-a', 'xGstats.com')}${x ? ' (letti il ' + x + ')' : ''}. Grazie a xGstats per il permesso di usarli.</p></div>` }
function updAge() { const D = datiGet(); if (!D || !D.ts) return 'dati del ' + String(DUPD).split(',')[0];
  const m = Math.round((Date.now() - D.ts) / 60e3); return m < 2 ? 'dati di adesso' : m < 60 ? `dati di ${m} min fa` : m < 1440 ? `dati di ${Math.round(m / 60)} h fa` : 'dati del ' + fmtNow(D.ts).split(',')[0] }

if (typeof module != 'undefined') module.exports = { mergeCALR, parseFcStats, applyFCS, ultRows, applyULT, mvAdd, mvStats, staleInfo, pctPv, fixSV, vok, csBonus, updFonti, xgsLink, parseXgsLeague, parseXgsTeam, parseXgsXA, matchXgs, applyXGS, parseClassifica, parseRigoristi, legafCards, parseItDate, romeISO, romeOff, stagione, canonTeam, matchLegaf, nz };
