/* aggiorna.js — "Aggiorna": scarica i dati veri e li applica all'app.
   Fonti: fantacalcio.it (probabili formazioni, % titolarità, infortuni, squalifiche, orari, voti)
          legaf.it (presenze, gol, assist, media voto, fantamedia, ultimi voti).
   Nell'APK le richieste passano dal telefono (CapacitorHttp), quindi niente limiti CORS.
   I dati scaricati stanno in localStorage['dati_app'] e vengono applicati all'avvio da applyDati(),
   chiamata da index.html subito dopo le costanti dei dati.
   Se un sito cambia struttura, il parser relativo smette di trovare dati: l'app lo segnala e tiene i dati vecchi. */

const UPD_KEY = 'dati_app';
var G0 = null; /* giornata scritta nel file, prima degli aggiornamenti */
function datiGet() { try { return JSON.parse(localStorage.getItem(UPD_KEY)) || null } catch (e) { return null } }
function datiSet(d) { localStorage.setItem(UPD_KEY, JSON.stringify(d)) }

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
function parseVoti(doc) {
  const V = [];
  doc.querySelectorAll('table').forEach(tb => {
    const tn = tb.querySelector('thead .team-name'); if (!tn) return; const team = tn.textContent.trim();
    tb.querySelectorAll('tbody tr').forEach(tr => {
      const a = tr.querySelector('.player-name span'); if (!a) return;
      const pill = tr.querySelector('.pill'); if (!pill) return; /* il primo voto è quello della redazione Fantacalcio */
      const g = pill.querySelector('.player-grade'), fg = pill.querySelector('.player-fanta-grade');
      const v = num(g && g.getAttribute('data-value')), fv = num(fg && fg.getAttribute('data-value'));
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
var RIG = {}, RIGTS = 0;
function repl(o, n) { for (const k in o) delete o[k]; Object.assign(o, n) }
function applyDati() {
  G0 = CURG; const D = datiGet(); if (!D) return;
  try {
    if (D.g && D.g.CURG >= CURG) { CURG = D.g.CURG; DLS = D.g.DLS; ENDS = D.g.ENDS; NEXTDLS = D.g.NEXTDLS; if (D.g.SF && D.g.SF.length) { SF.length = 0; D.g.SF.forEach(x => SF.push(x)) } }
    if (CURG != G0) repl(VOTES, {});
    if (D.PCT && D.PCT.g == CURG) repl(PCT, D.PCT.v);
    else if (CURG != G0) repl(PCT, {});
    if (D.INJN) repl(INJN, D.INJN);
    if (D.NOTE) Object.assign(NOTE, D.NOTE);
    if (D.INJ) { INJ.length = 0; D.INJ.forEach(x => INJ.push(x)) }
    /* infortuni lunghi: tolgo chi è tornato, aggiungo i nuovi */
    if (D.INJN && typeof LONG != 'undefined') {
      for (let i = LONG.length - 1; i >= 0; i--) if (D.INJN[LONG[i]] != 'infortunato') LONG.splice(i, 1);
      (D.INJ || []).forEach(x => { if (x.lv == 'lungo' && !LONG.includes(x.n)) LONG.push(x.n) }) }
    if (D.DUPD) DUPD = D.DUPD;
    if (D.VOTES && D.VOTES.g == CURG) { repl(VOTES, D.VOTES.v); VUPD = D.VUPD || VUPD }
    if (D.LG) for (const i in D.LG) if (LG[i] && LG[i][0] == D.LG[i][0]) LG[i] = D.LG[i];
    /* forza delle squadre: partite e gol fatti/subiti aggiornati dalla classifica; gli xG di squadra restano quelli del file
       ma riscalati sulle partite giocate (stessa media a partita), così la forza = metà gol veri, metà xG */
    if (D.TAB && D.TAB.v && typeof XS == 'object') for (const t in D.TAB.v) { const x = XS[t], [pg, gf, gs] = D.TAB.v[t]; if (!x || !(pg > 0) || pg < x[0]) continue; const k = pg / x[0];
      XS[t] = [pg, gf, gs, +(x[3] * k).toFixed(2), +(x[4] * k).toFixed(2)].concat(x.slice(5).map(v => Math.round(v * k))) }
    if (D.RIG && D.RIG.v) { RIG = D.RIG.v; RIGTS = D.RIG.ts }
    (D.CALR || []).forEach(r => { const m = CAL.find(m => m.g == r.g && m.h == r.h && m.a == r.a); if (m) { m.hs = r.hs; m.as = r.as; m.res = r.res; m.ok = true } });
  } catch (e) { console.warn('applyDati', e) } }
function applyLGX(L) { const D = datiGet(); if (D && D.LGX && D.LGX.length) { L.length = 0; D.LGX.forEach(x => L.push(x)) } }

/* ---------- Aggiorna ---------- */
const FC = 'https://www.fantacalcio.it', LF = 'https://legaf.it';
async function aggiornaTutto(say) {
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
      const pct = {}, st = {};
      pf.players.forEach(x => { const n = nameOf(x.n, canonTeam(x.t, list));
        if (x.pct != null && pct[n] == null) pct[n] = x.pct;
        if (x.st && x.st != 'ballottaggio') st[n] = x.st; else if (x.st == 'ballottaggio' && !st[n]) st[n] = 'ballottaggio' });
      D.PCT = { g, v: pct }; D.INJN = st;
      const notes = {}; for (const t in pf.notes) { const N = pf.notes[t], s = [];
        if (N.squalificati.length) s.push('squalificati ' + N.squalificati.join(', '));
        if (N.indisponibili.length) s.push('indisponibili ' + N.indisponibili.join(', '));
        if (N.dubbio.length) s.push('in dubbio ' + N.dubbio.join(', '));
        notes[canonTeam(t, list)] = s.length ? s.join('; ') : 'nessun indisponibile' }
      D.NOTE = notes;
      const nxt = CAL.find(m => m.g == g && (m.h == MY || m.a == MY)), op = nxt ? (nxt.h == MY ? nxt.a : nxt.h) : null, own = {};
      P.forEach(p => { if (p.o == MY || p.o == op) own[p.n] = p });
      const RW = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
      D.INJ = pf.players.filter(x => (x.st == 'infortunato' || x.st == 'squalificato' || x.st == 'dubbio') && own[nameOf(x.n, canonTeam(x.t, list))]).map(x => {
        const n = nameOf(x.n, canonTeam(x.t, list)), p = own[n], nt = x.note || (x.st == 'squalificato' ? 'squalificato' : '');
        return { n, o: p.o, t: canonTeam(x.t, list) + ' · ' + RW[p.r], lv: x.st == 'dubbio' ? 'lieve' : /crociat|frattur|operat|gennaio|febbraio|marzo|aprile|lesione/i.test(nt) ? 'lungo' : 'lieve',
          p: nt ? nt.charAt(0).toUpperCase() + nt.slice(1) : '', ret: x.st == 'dubbio' ? 'In dubbio per questa giornata' : ((nt.match(/(rientro|ipotesi rientro|out)[^;]*/i) || [''])[0]), src: 'Fantacalcio.it (' + fmtNow(now) + ')' } });
      D.DUPD = fmtNow(now);
    } else if (lg && lg > CURG) warn.push('fantacalcio.it mostra già la prossima giornata: la passo appena finisce questa');
  } catch (e) { warn.push('probabili formazioni non lette (' + e.message + ')') }

  /* 2. voti della giornata */
  const sa = (CAL.find(m => m.g == g) || {}).sa, ko0 = D.g && D.g.CURG == g ? new Date(D.g.DLS).getTime() : new Date(DLS).getTime();
  if (sa && now > ko0) {
    say('Leggo i voti da fantacalcio.it…');
    try {
      const V = parseVoti(toDoc(await getText(`${FC}/voti-fantacalcio-serie-a/${stagione(now)}/${sa}`))), v = {};
      V.forEach(x => { const n = nameOf(x.n, canonTeam(x.t, list)); v[n] = { v: x.v, fv: x.fv, s: 'fantacalcio.it', n: x.note } });
      if (Object.keys(v).length) { D.VOTES = { g, v }; D.VUPD = fmtNow(now) }
    } catch (e) { warn.push('voti non letti (' + e.message + ')') } }

  /* 3. statistiche LEGAF (al massimo una volta ogni 12 ore: sono 20 pagine) */
  if (!D.LGts || now - D.LGts > 12 * 3600e3 || D.LGv != 3) {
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
    } catch (e) { warn.push('statistiche LEGAF non lette (' + e.message + ')') } }

  /* 4. rigoristi (una volta al giorno) */
  if (!D.RIG || now - D.RIG.ts > 24 * 3600e3) {
    say('Leggo i rigoristi da fantacalcio.it…');
    let ok = false;
    for (const u of ['/rigoristi-serie-a', '/serie-a/rigoristi']) {
      try { const doc = toDoc(await getText(FC + u)), r = parseRigoristi(doc.body ? doc.body.textContent : '', LG.concat(LGX), list);
        if (Object.keys(r).length >= 12) { D.RIG = { ts: now, v: r }; RIG = r; RIGTS = now; ok = true; break } } catch (e) {} }
    if (!ok) warn.push('rigoristi non letti') }

  D.ts = now; datiSet(D);
  if (warn.length >= 2 && !D.PCT && !D.VOTES && !D.LG) throw new Error(warn.join('; '));
  return { warn } }

/* testo per il pannello Aggiorna e per la testata */
function updStatLine() { const D = datiGet(); return D && D.LGts ? 'Aggiornate: ' + fmtNow(D.LGts) + '. Fonte: LEGAF (anche gol fatti e subiti delle squadre). Gli xG restano quelli del file iniziale.' : 'Quelle del file iniziale. Fonte: LEGAF.' }
function updAge() { const D = datiGet(); if (!D || !D.ts) return 'dati del ' + String(DUPD).split(',')[0];
  const m = Math.round((Date.now() - D.ts) / 60e3); return m < 2 ? 'dati di adesso' : m < 60 ? `dati di ${m} min fa` : m < 1440 ? `dati di ${Math.round(m / 60)} h fa` : 'dati del ' + fmtNow(D.ts).split(',')[0] }

if (typeof module != 'undefined') module.exports = { parseClassifica, parseRigoristi, legafCards, parseItDate, romeISO, romeOff, stagione, canonTeam, matchLegaf, nz };
