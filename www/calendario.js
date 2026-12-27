/* calendario.js — le prossime partite di lega con la difficoltà.
   Difficoltà = probabilità di vittoria/sconfitta stimate con la stessa forza squadre della classifica prevista (lgPar),
   più gli incroci di Serie A (orari per la giornata in corso e la successiva, il resto dal calendario SAC).
   Per la giornata in corso, prima della chiusura, usa il pronostico della scheda Partita (sim).
   Tutto è una stima: lo dice anche la scheda. */

const CAL_N = 4;                                   /* quante partite mostrare */
const CAL_LV = [                                   /* livelli: soglia su (P vittoria − P sconfitta) */
  { min: .35, k: 'Favorito', c: '#30A46C', s: 'Sulla carta parti avanti, ma nel fantacalcio una giornata storta capita: non è mai facile.' },
  { min: .08, k: 'Abbordabile', c: '#7CB342', s: 'Parti leggermente avanti: la formazione giusta può fare la differenza.' },
  { min: -.08, k: 'Equilibrata', c: '#E0A100', s: 'Partita aperta: decidono i dettagli e la formazione.' },
  { min: -.35, k: 'Difficile', c: '#F06C1F', s: 'Lui parte avanti: servono i tuoi migliori e un po’ di fortuna.' },
  { min: -9, k: 'Sfavorito', c: '#E5484D', s: 'Sulla carta parte avanti lui, ma una giornata buona basta per ribaltarla.' }];
const calLv = d => CAL_LV.find(l => d >= l.min);
let CALC = null;

/* calendario completo di Serie A 2026-27 (giornate 1-38, fantacalcio.it /serie-a/calendario, letto il 21/12/2026): solo gli incroci, senza orari.
   Gli orari della giornata in corso e della successiva restano in SF/NEXTSF. */
const SAC = [null,
"Inter-Monza|Udinese-Como|Genoa-Napoli|Parma-Cagliari|Frosinone-Juventus|Venezia-Lecce|Atalanta-Sassuolo|Torino-Milan|Bologna-Lazio|Roma-Fiorentina",
"Milan-Venezia|Fiorentina-Frosinone|Monza-Udinese|Sassuolo-Torino|Juventus-Parma|Napoli-Como|Cagliari-Inter|Lazio-Genoa|Lecce-Roma|Atalanta-Bologna",
"Genoa-Como|Fiorentina-Torino|Inter-Napoli|Roma-Atalanta|Frosinone-Venezia|Parma-Monza|Bologna-Sassuolo|Juventus-Milan|Cagliari-Lecce|Udinese-Lazio",
"Venezia-Fiorentina|Genoa-Frosinone|Lazio-Milan|Atalanta-Cagliari|Lecce-Monza|Napoli-Bologna|Sassuolo-Juventus|Como-Parma|Torino-Roma|Inter-Udinese",
"Monza-Sassuolo|Bologna-Torino|Udinese-Cagliari|Roma-Inter|Venezia-Lazio|Fiorentina-Napoli|Frosinone-Como|Parma-Genoa|Juventus-Atalanta|Milan-Lecce",
"Genoa-Fiorentina|Inter-Parma|Napoli-Frosinone|Como-Roma|Lazio-Monza|Lecce-Bologna|Sassuolo-Milan|Cagliari-Juventus|Atalanta-Venezia|Torino-Udinese",
"Frosinone-Sassuolo|Venezia-Napoli|Bologna-Inter|Roma-Genoa|Udinese-Lecce|Fiorentina-Como|Milan-Atalanta|Juventus-Lazio|Monza-Cagliari|Parma-Torino",
"Torino-Monza|Cagliari-Bologna|Como-Sassuolo|Napoli-Roma|Lazio-Parma|Inter-Fiorentina|Atalanta-Frosinone|Genoa-Venezia|Lecce-Juventus|Udinese-Milan",
"Sassuolo-Lazio|Roma-Cagliari|Torino-Como|Milan-Bologna|Parma-Udinese|Venezia-Inter|Genoa-Juventus|Monza-Napoli|Frosinone-Lecce|Fiorentina-Atalanta",
"Bologna-Monza|Udinese-Roma|Milan-Inter|Como-Venezia|Frosinone-Torino|Lazio-Cagliari|Lecce-Genoa|Juventus-Napoli|Sassuolo-Fiorentina|Atalanta-Parma",
"Venezia-Udinese|Cagliari-Frosinone|Torino-Lecce|Parma-Bologna|Roma-Sassuolo|Napoli-Lazio|Genoa-Milan|Monza-Atalanta|Inter-Como|Fiorentina-Juventus",
"Como-Cagliari|Lazio-Lecce|Parma-Roma|Napoli-Torino|Juventus-Venezia|Bologna-Udinese|Sassuolo-Genoa|Milan-Frosinone|Atalanta-Inter|Monza-Fiorentina",
"Venezia-Bologna|Frosinone-Parma|Torino-Lazio|Inter-Genoa|Udinese-Fiorentina|Sassuolo-Napoli|Roma-Monza|Como-Juventus|Lecce-Atalanta|Cagliari-Milan",
"Bologna-Roma|Monza-Como|Frosinone-Inter|Napoli-Lecce|Genoa-Torino|Lazio-Atalanta|Juventus-Udinese|Milan-Parma|Venezia-Sassuolo|Fiorentina-Cagliari",
"Udinese-Frosinone|Cagliari-Venezia|Lecce-Sassuolo|Como-Bologna|Lazio-Roma|Inter-Torino|Parma-Fiorentina|Napoli-Milan|Atalanta-Genoa|Juventus-Monza",
"Frosinone-Lazio|Lecce-Inter|Sassuolo-Parma|Milan-Como|Roma-Juventus|Fiorentina-Bologna|Torino-Cagliari|Venezia-Monza|Genoa-Udinese|Atalanta-Napoli",
"Cagliari-Genoa|Fiorentina-Lazio|Torino-Venezia|Roma-Frosinone|Monza-Milan|Inter-Sassuolo|Como-Lecce|Udinese-Atalanta|Parma-Napoli|Bologna-Juventus",
"Genoa-Monza|Venezia-Roma|Milan-Fiorentina|Juventus-Torino|Frosinone-Bologna|Lecce-Parma|Atalanta-Como|Lazio-Inter|Sassuolo-Udinese|Napoli-Cagliari",
"Monza-Frosinone|Roma-Milan|Bologna-Genoa|Como-Lazio|Fiorentina-Lecce|Parma-Venezia|Torino-Atalanta|Inter-Juventus|Cagliari-Sassuolo|Udinese-Napoli",
"Parma-Inter|Atalanta-Roma|Cagliari-Como|Lazio-Bologna|Napoli-Fiorentina|Lecce-Udinese|Sassuolo-Monza|Milan-Torino|Juventus-Genoa|Venezia-Frosinone",
"Bologna-Atalanta|Genoa-Parma|Lecce-Torino|Inter-Venezia|Roma-Udinese|Fiorentina-Sassuolo|Como-Napoli|Frosinone-Milan|Juventus-Cagliari|Monza-Lazio",
"Atalanta-Fiorentina|Cagliari-Parma|Genoa-Lecce|Lazio-Venezia|Milan-Juventus|Monza-Roma|Napoli-Inter|Sassuolo-Como|Torino-Frosinone|Udinese-Bologna",
"Atalanta-Lazio|Bologna-Milan|Como-Monza|Fiorentina-Udinese|Inter-Cagliari|Juventus-Sassuolo|Lecce-Napoli|Parma-Frosinone|Roma-Torino|Venezia-Genoa",
"Bologna-Como|Cagliari-Lazio|Frosinone-Fiorentina|Genoa-Atalanta|Inter-Milan|Monza-Lecce|Napoli-Juventus|Roma-Parma|Torino-Sassuolo|Udinese-Venezia",
"Atalanta-Monza|Como-Torino|Fiorentina-Inter|Juventus-Bologna|Lazio-Napoli|Lecce-Frosinone|Milan-Genoa|Sassuolo-Roma|Udinese-Parma|Venezia-Cagliari",
"Bologna-Lecce|Cagliari-Udinese|Como-Milan|Frosinone-Napoli|Genoa-Lazio|Inter-Atalanta|Monza-Juventus|Parma-Sassuolo|Roma-Venezia|Torino-Fiorentina",
"Atalanta-Torino|Fiorentina-Venezia|Juventus-Roma|Lazio-Frosinone|Lecce-Como|Milan-Cagliari|Monza-Genoa|Napoli-Parma|Sassuolo-Bologna|Udinese-Inter",
"Bologna-Napoli|Cagliari-Fiorentina|Como-Udinese|Frosinone-Monza|Genoa-Roma|Lazio-Juventus|Milan-Sassuolo|Parma-Lecce|Torino-Inter|Venezia-Atalanta",
"Atalanta-Milan|Fiorentina-Genoa|Inter-Frosinone|Juventus-Como|Monza-Bologna|Napoli-Venezia|Parma-Lazio|Roma-Lecce|Sassuolo-Cagliari|Udinese-Torino",
"Cagliari-Napoli|Como-Fiorentina|Frosinone-Udinese|Genoa-Inter|Lecce-Lazio|Milan-Monza|Roma-Bologna|Sassuolo-Atalanta|Torino-Juventus|Venezia-Parma",
"Bologna-Venezia|Cagliari-Atalanta|Fiorentina-Milan|Frosinone-Genoa|Inter-Roma|Juventus-Lecce|Lazio-Torino|Napoli-Sassuolo|Parma-Como|Udinese-Monza",
"Atalanta-Udinese|Bologna-Cagliari|Como-Frosinone|Fiorentina-Parma|Milan-Napoli|Monza-Inter|Roma-Lazio|Sassuolo-Lecce|Torino-Genoa|Venezia-Juventus",
"Cagliari-Monza|Frosinone-Roma|Genoa-Sassuolo|Inter-Bologna|Juventus-Fiorentina|Lazio-Como|Lecce-Milan|Napoli-Udinese|Parma-Atalanta|Venezia-Torino",
"Atalanta-Juventus|Bologna-Fiorentina|Como-Inter|Lecce-Cagliari|Milan-Lazio|Monza-Venezia|Roma-Napoli|Sassuolo-Frosinone|Torino-Parma|Udinese-Genoa",
"Fiorentina-Roma|Frosinone-Atalanta|Genoa-Cagliari|Inter-Lecce|Lazio-Sassuolo|Napoli-Monza|Parma-Milan|Torino-Bologna|Udinese-Juventus|Venezia-Como",
"Bologna-Frosinone|Cagliari-Torino|Como-Atalanta|Juventus-Inter|Lazio-Udinese|Lecce-Fiorentina|Milan-Roma|Monza-Parma|Napoli-Genoa|Sassuolo-Venezia",
"Atalanta-Lecce|Fiorentina-Monza|Frosinone-Cagliari|Genoa-Bologna|Inter-Lazio|Parma-Juventus|Roma-Como|Torino-Napoli|Udinese-Sassuolo|Venezia-Milan",
"Bologna-Parma|Cagliari-Roma|Como-Genoa|Juventus-Frosinone|Lazio-Fiorentina|Lecce-Venezia|Milan-Udinese|Monza-Torino|Napoli-Atalanta|Sassuolo-Inter"];

/* partite di Serie A di una giornata di lega: giornata in corso (SF, con orari), la successiva (NEXTSF se è davvero un'altra giornata),
   altrimenti il calendario completo (SAC, giornata di Serie A = CAL.sa) */
function calSA(g) {
  let L = g == CURG ? SF : g == CURG + 1 && typeof NEXTSF != 'undefined' && NEXTSF && NEXTSF.length && (!SF.length || NEXTSF[0][0] != SF[0][0] || NEXTSF[0][1] != SF[0][1]) ? NEXTSF : null;
  if (!L || !L.length) { const sa = (CAL.find(m => m.g == g) || {}).sa, r = sa && SAC[sa]; if (r) L = r.split('|').map(x => x.split('-')) }
  if (!L || !L.length) return null; const m = {}; L.forEach(([h, a, ko]) => { m[h] = { opp: a, home: true, ko }; m[a] = { opp: h, home: false, ko } }); return m }

/* 11 tipo di una squadra (miglior modulo per valore DS) */
function calXI(t, R) {
  const L = R.T[t].slice().sort((a, b) => b.v - a.v), by = r => L.filter(x => x.r == r);
  let best = null; for (const k in FORM) { const [d, c, a] = FORM[k], xi = [...by('P').slice(0, 1), ...by('D').slice(0, d), ...by('C').slice(0, c), ...by('A').slice(0, a)], s = xi.reduce((u, x) => u + x.v, 0); if (!best || s > best.s) best = { s, xi } }
  return best ? best.xi : [] }

/* quanto pesano gli incroci di Serie A sui punti attesi dell'11 tipo (rispetto a una partita media) */
function calFx(xi, fxm) {
  let s = 0, good = [], bad = [];
  xi.forEach(x => { const p = x.p, fx = fxm[p.t]; if (!p.lg || !fx) return; const d = (tech(p.r, p.lg, p.li, p.t, fx).xp - tech(p.r, p.lg, p.li, p.t, null).xp) * Math.min(1, x.a);
    s += d; if (d >= .25) good.push(sn(p.n)); else if (d <= -.25) bad.push(sn(p.n)) });
  return { s, good, bad } }

function calBuild() {
  const R = DSR && DSR.k == dsKey() ? DSR : Object.assign(dsBuild(), { k: dsKey() });
  const par = lgPar(0), ix = {}; TEAMS.forEach((t, i) => ix[t] = i);
  const S = standings(), pos = t => S.findIndex(s => s.t == t) + 1, ptOf = t => (S.find(s => s.t == t) || {}).pt || 0;
  const all = TEAMS.flatMap(t => H[t] || []), LM = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 70;
  const valRk = t => 1 + TEAMS.filter(u => R.val[u] > R.val[t]).length;
  const goals = x => Math.max(0, Math.floor((x - RULES.first) / RULES.step) + 1);
  const live = Date.now() >= DEADLINE;
  const next = CAL.filter(m => !m.ok && (m.h == MY || m.a == MY) && m.g >= CURG && !(m.g == CURG && live)).sort((a, b) => a.g - b.g).slice(0, CAL_N);
  const myXI = calXI(MY, R);
  return next.map(m => {
    const op = m.h == MY ? m.a : m.h, opXI = calXI(op, R), fxm = calSA(m.g);
    const fm = fxm ? calFx(myXI, fxm) : null, fo = fxm ? calFx(opXI, fxm) : null;
    const cs = m.h == MY ? HB / 2 : -HB / 2; /* fattore campo, se la lega ce l'ha */
    const me = par[ix[MY]][0] + (fm ? fm.s : 0) + cs, he = par[ix[op]][0] + (fo ? fo.s : 0) - cs;
    let w = 0, d = 0, l = 0, src = 'stima';
    if (m.g == CURG && !live && typeof runSim == 'function' && !sim) runSim();
    if (m.g == CURG && !live && sim && sim.w != null) { w = sim.w; d = sim.d; l = sim.l; src = 'partita' }
    else { const r = rng(700 + m.g), n = 3000, sm = par[ix[MY]][1], so = par[ix[op]][1];
      for (let k = 0; k < n; k++) { const a = goals(me + gs(r) * sm), b = goals(he + gs(r) * so); if (a > b) w++; else if (a < b) l++; else d++ }
      w /= n; d /= n; l /= n }
    const lv = calLv(w - l), why = [];
    /* perché: rosa, forma, reparti, assenze, Serie A, andata */
        /* rose: la classifica delle rose esagera (sono tutte entro 2-3 punti a giornata): dico di quanto, non solo il posto */
    const dv = (R.val[MY] || 0) - (R.val[op] || 0);
    why.push({ w: Math.abs(dv) * (m.g == CURG && sim && sim.w != null && !live ? 1 : 2), t: Math.abs(dv) < .5 ? `Rose quasi alla pari: meno di mezzo punto a giornata di differenza.` : `La ${dv > 0 ? 'tua' : 'sua'} rosa vale circa ${f(Math.abs(dv), 1)} punti a giornata in più${Math.abs(dv) < 1.5 ? ' (poco: conta di più come gioca quel giorno)' : ''}.` });
    const hs = H[op] || [], av = hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : LM;
    if (hs.length >= 3 && Math.abs(av - LM) >= 2) why.push({ w: Math.abs(av - LM) / 1.5, t: `In lega fa ${f(av, 1)} punti di media a giornata (media della lega ${f(LM, 1)}): ${av > LM ? 'rende più di quanto dice la rosa' : 'finora ha reso poco'}.` });
    const h3 = hs.slice(-3);
    if (h3.length >= 2) { const a3 = h3.reduce((a, b) => a + b, 0) / h3.length, df = a3 - LM;
      if (df >= 3) why.push({ w: df / 2, t: `In forma: ${f(a3, 1)} punti di media nelle ultime ${h3.length} (media della lega ${f(LM, 1)}).` });
      else if (df <= -3) why.push({ w: -df / 2, t: `In calo: ${f(a3, 1)} punti di media nelle ultime ${h3.length} (media della lega ${f(LM, 1)}).` }) }
    const rr = ['P', 'D', 'C', 'A'].map(r => ({ r, k: R.rank(op, r) })), top = rr.filter(x => x.k <= 2), low = rr.filter(x => x.k >= TEAMS.length - 1 && x.k > 2);
    if (top.length) why.push({ w: 2.5, t: `${top.map(x => DS_RP[x.r]).join(' e ')} tra le migliori della lega: è il suo punto di forza.` });
    if (low.length) why.push({ w: 2.2, t: `${low.map(x => DS_RP[x.r]).join(' e ')} tra le più deboli della lega: è il suo punto debole.` });
    const ahead = m.g - CURG + 1;
    /* assenti: chi sarebbe nel suo 11 tipo a rosa sana (per valore quando gioca) e salta questa giornata */
    const hXI = calXI(op, { T: { [op]: R.T[op].map(x => Object.assign({}, x, { v: x.b * Math.min(1, x.a + .3) })) } }),
      gone = x => { const st = x.p && x.p.st; return m.g == CURG ? st == 'infortunato' || st == 'squalificato' || st == 'assente' : (LONG.includes(x.n) || st == 'infortunato') && dsMiss(x.n, st) >= ahead },
      out = hXI.filter(gone).map(x => sn(x.n));
    if (out.length) why.push({ w: 2 + 1.2 * out.length, t: `${m.g == CURG ? 'Questa giornata gli mancano' : 'Gli mancano ancora'} ${out.slice(0, 4).join(', ')}${out.length > 4 ? ` e altri ${out.length - 4}` : ''} (infortun${out.length > 1 ? 'i' : 'io'}, squalific${out.length > 1 ? 'he' : 'a'} o mercato).` });
    if (fm && Math.abs(fm.s) >= .6) why.push({ w: 2 + 2 * Math.abs(fm.s), t: `Serie A: incroci ${fm.s > 0 ? 'favorevoli' : 'difficili'} per i tuoi titolari (${sg(fm.s)} punti${(fm.s > 0 ? fm.good : fm.bad).length ? ': ' + (fm.s > 0 ? fm.good : fm.bad).slice(0, 3).join(', ') : ''}).` });
    if (fo && Math.abs(fo.s) >= .6) why.push({ w: 2 + 2 * Math.abs(fo.s), t: `Serie A: incroci ${fo.s > 0 ? 'favorevoli' : 'difficili'} per i suoi titolari (${sg(fo.s)} punti${(fo.s > 0 ? fo.good : fo.bad).length ? ': ' + (fo.s > 0 ? fo.good : fo.bad).slice(0, 3).join(', ') : ''}).` });
    const prev = CAL.find(x => x.ok && x.g < m.g && ((x.h == MY && x.a == op) || (x.a == MY && x.h == op)));
    if (prev) { const [x, y] = prev.res.split('-').map(Number), mine = prev.h == MY ? x : y, his = prev.h == MY ? y : x;
      why.push({ w: 1.2, t: `All’andata (G${prev.g}): ${mine > his ? 'vinta' : mine < his ? 'persa' : 'pareggiata'} ${mine}-${his} (${f(prev.h == MY ? prev.hs : prev.as, 1)} a ${f(prev.h == MY ? prev.as : prev.hs, 1)}).` }) }
    if (src == 'partita' && sim.ma != null) { const dm = sim.ma - sim.mo;
      why.push({ w: 9, t: `Pronostico di questa giornata (formazioni, chi gioca, partite di Serie A): punti attesi tu ${f(sim.ma, 1)}, lui ${f(sim.mo, 1)}${Math.abs(dm) < 1 ? ' — quasi pari' : dm > 0 ? ' — sei avanti' : ' — è avanti lui'}.` }) }
    /* posta in palio: il resto della stagione simulato due volte, stessi numeri casuali, con questa partita vinta e persa */
    const sw = typeof season == 'function' ? (() => { const W = season(0, 1000, null, { m, o: 1 }).find(o => o.t == MY), Lo = season(0, 1000, null, { m, o: -1 }).find(o => o.t == MY);
      return { w1: W.win, w0: Lo.win, p1: W.top3, p0: Lo.top3, e1: W.ex, e0: Lo.ex } })() : null;
    const S0 = S.find(s => s.t == MY) || { pt: 0 }, gap = ptOf(op) - S0.pt, myPos = pos(MY);
    /* scontro diretto: lui è vicino in classifica (entro 4 punti) e almeno uno dei due lotta per il podio */
    const direct = all.length > 0 && Math.abs(gap) <= 2 && Math.min(pos(op), myPos) <= 4, atTop = direct && Math.min(pos(op), myPos) == 1;
    return { m, op, w, d, l, me, he, lv, why: why.sort((a, b) => b.w - a.w).slice(0, 4).map(x => x.t), pos: pos(op), pt: ptOf(op), src, sa: !!fxm, sw, direct, top: atTop, gap } }) }

/* quanto conta questa partita per la classifica: podio e vittoria della lega se la vinci o se la perdi */
function calStake(x) {
  const s = x.sw; if (!s) return ''; const pc = v => Math.round(v * 100) + '%', dp = s.p1 - s.p0, dw = s.w1 - s.w0;
  const big = dp >= .2 || dw >= .12, small = dp < .1 && dw < .06;
  const head = x.direct ? `<b>Scontro diretto${x.top ? ' per il primo posto' : ''}</b>: ${x.gap == 0 ? 'ha i tuoi stessi punti' : `è ${Math.abs(x.gap)} punt${Math.abs(x.gap) == 1 ? 'o' : 'i'} ${x.gap > 0 ? 'sopra' : 'sotto'} di te`} (${x.pos}°)` : `<b>Posta in palio ${big ? 'alta' : small ? 'normale' : 'media'}</b>`;
  return `<div class="calst${x.direct || big ? ' hi' : ''}"><div>${head}</div>
    <div class="calsg"><span></span><small>Se la vinci</small><small>Se la perdi</small>
      <span>Vincere la lega</span><b>${pc(s.w1)}</b><b>${pc(s.w0)}</b>
      <span>Podio</span><b>${pc(s.p1)}</b><b>${pc(s.p0)}</b></div>
    <small class="mut">${x.direct ? 'Contro una rivale vicina i 3 punti contano doppio: li prendi tu e non li prende lei.' : x.flat ? 'In questa lega le prime sono tutte vicine: ogni partita pesa più o meno così.' : big ? 'Una delle partite che pesano di più sul tuo piazzamento.' : 'Pesa meno delle altre.'} Stima sul resto della stagione.</small></div>` }

var CAL_SEL = 0;
function vCalendar() {
  const key = [dsKey(), Date.now() >= DEADLINE, typeof sim != 'undefined' && sim ? sim.w : 0].join('|');
  if (!CALC || CALC.k != key) { CALC = { k: key, L: calBuild() }; const D = CALC.L.filter(x => x.sw).map(x => x.sw.p1 - x.sw.p0); if (D.length) { const fl = Math.max(...D) - Math.min(...D) < .04; CALC.L.forEach(x => x.flat = fl) } }
  const L = CALC.L, pc = v => Math.round(v * 100) + '%';
  if (!L.length) return '';
  if (!(CAL_SEL < L.length)) CAL_SEL = 0;
  const strip = `<div class="calstrip">${L.map((x, i) => `<button class="${i == CAL_SEL ? 'on' : ''}" style="--c:${x.lv.c}" onclick="CAL_SEL=${i};draw()" aria-pressed="${i == CAL_SEL}"><small>G${x.m.g}${x.direct ? ' · <i class="caldir">diretto</i>' : ''}</small><span>${x.lv.k}</span><b>${xesc(x.op)}</b></button>`).join('')}</div>`;
  const cards = L.filter((x, i) => i == CAL_SEL).map((x, i) => `<div class="calc" style="--c:${x.lv.c}"><div class="calh"><div><small>GIORNATA ${x.m.g}${x.m.g == CURG ? ' · QUESTA' : ''} · ${x.m.h == MY ? 'IN CASA' : 'FUORI'}</small><b>${xesc(x.op)}</b><span class="mut">${x.pos}° in classifica · ${x.pt} punti</span></div><span class="calp">${x.lv.k}</span></div>
    <div class="calbar"><u style="width:${x.w * 100}%;background:var(--me)"></u><u style="width:${x.d * 100}%;background:var(--par)"></u><u style="width:${x.l * 100}%;background:var(--he)"></u></div>
    <div class="calwdl"><span>Vinci <b>${pc(x.w)}</b></span><span>Pari <b>${pc(x.d)}</b></span><span>Perdi <b>${pc(x.l)}</b></span></div>
    <div class="calsum">${x.lv.s}</div>
    ${calStake(x)}
    <ul class="calwhy">${x.why.slice(0, 3).map(t => `<li>${xesc(t)}</li>`).join('')}</ul>
    <div class="mut calft">${x.src == 'partita' ? 'Numeri del pronostico della scheda Partita.' : `Punti attesi: tu ${f(x.me, 0)}, lui ${f(x.he, 0)}${x.sa ? '' : ' · incroci di Serie A non ancora noti'}.`}</div></div>`).join('');
  return `<div class="lbl">PROSSIME PARTITE</div>${strip}${cards}<div class="hint">Stime: forza delle rose, punti fatti in lega e, quando si conoscono, le partite di Serie A dei titolari.</div>` }

/* fortuna: punti veri meno punti attesi giocando ogni giornata contro tutte le altre (stessi punteggi, stesse soglie dei gol).
   ST_D[t] = dettagli per la scheda che si apre toccando la squadra in classifica (stTeam) */
let ST_D = {};
function stLuck() { const gl = t => Math.max(0, Math.floor((t - RULES.first) / RULES.step) + 1), E = {}, G = {}, D = {};
  const d = t => D[t] = D[t] || { n: 0, pt: 0, gf: 0, gs: 0, egs: 0, op: 0, cw: 0, cl: 0 };
  CAL.filter(m => m.ok && m.res && isFinite(m.hs) && isFinite(m.as)).forEach(m => { (G[m.g] = G[m.g] || []).push([m.h, m.hs], [m.a, m.as]);
    const [x, y] = m.res.split('-').map(Number);
    [[m.h, x, y, m.hs, m.as], [m.a, y, x, m.as, m.hs]].forEach(([t, f, a, p, q]) => { const o = d(t); o.n++; o.gf += f; o.gs += a; o.op += q; o.pt += f > a ? 3 : f == a ? 1 : 0;
      if (f != a && Math.abs(p - q) < 6) f > a ? o.cw++ : o.cl++ }) });
  Object.values(G).forEach(sc => { if (sc.length < 4) return; sc.forEach(([t, p]) => { let e = 0, eg = 0; sc.forEach(([u, q]) => { if (u == t) return; const a = gl(p), c = gl(q); e += a > c ? 3 : a == c ? 1 : 0; eg += c });
    E[t] = (E[t] || 0) + e / (sc.length - 1); d(t).egs += eg / (sc.length - 1) }) });
  const L = {}; let lp = 0, ln = 0; Object.keys(D).forEach(t => { lp += D[t].op; ln += D[t].n });
  Object.keys(E).forEach(t => { L[t] = D[t].pt - E[t]; D[t].ept = E[t]; D[t].lg = ln ? lp / ln : 0 }); ST_D = D; return L }
function stTeam(t) { const o = ST_D[t]; if (!o || !o.n) return; const f1 = v => v.toFixed(1).replace('.', ','), lk = o.pt - o.ept, r = Math.round(o.ept);
  const row = (k, v, s) => `<div class="stdr"><span>${k}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const gsd = o.gs - o.egs, opd = o.op / o.n - o.lg;
  const why = Math.abs(lk) < 3 ? 'In linea: ha più o meno i punti che i suoi punteggi meritano.' :
    `${lk > 0 ? 'Fortunato' : 'Sfortunato'}: con gli stessi punteggi, giocando ogni giornata contro tutte, avrebbe circa ${r} punti invece di ${o.pt}.` +
    (Math.abs(gsd) >= 2 ? ` Ha subito ${Math.round(Math.abs(gsd))} gol ${gsd < 0 ? 'in meno' : 'in più'} del normale: ${gsd < 0 ? 'ha pescato gli avversari nelle giornate storte' : 'ha pescato gli avversari nelle giornate migliori'}.` : '');
  $('#sh').innerHTML = `<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button>
    <div class="stdh"><b>${xesc(t)}</b><small>${o.n} giornate giocate</small></div>
    <div class="stdw">${why}</div>
    <div class="stdc">
    ${row('Punti in classifica', o.pt, `meritati circa ${f1(o.ept)}`)}
    ${row('Gol fatti', o.gf, 'dipendono solo dai suoi punti')}
    ${row('Gol subiti', o.gs, `attesi ${f1(o.egs)}`)}
    ${row('Punti degli avversari', f1(o.op / o.n), `a giornata · la lega fa ${f1(o.lg)}${Math.abs(opd) >= 1 ? (opd < 0 ? ' · gli sono capitati in giornate storte' : ' · gli sono capitati in giornate buone') : ''}`)}
    ${row('Partite strette', `${o.cw} ${o.cw == 1 ? 'vinta' : 'vinte'} · ${o.cl} ${o.cl == 1 ? 'persa' : 'perse'}`, 'decise da meno di 6 punti (meno di un gol di soglia)')}
    </div>
    <p class="mut lkn">Gol attesi subiti = quanti ne avrebbe presi in media contro i punteggi di tutte le altre squadre nelle stesse giornate. Sono dati veri del calendario, i «meritati» sono un calcolo.</p>`;
  $('#sheet').classList.add('on') }
/* scheda Lega: probabilità di vincere, calendario con difficoltà, classifica (prende il posto di "Chi vince la lega") */
function vCal() {
  if (!SEAS) SEAS = season(0);
  const me = SEAS.find(o => o.t == MY), S = standings(), LK = stLuck(), cur = S.findIndex(s => s.t == MY) + 1, left = new Set(CAL.filter(m => !m.ok).map(m => m.g)).size, pc = v => Math.round(v * 100) + '%';
  /* giornate finite senza risultati: la classifica è ferma lì, meglio dirlo */
  const miss = [...new Set(CAL.filter(m => !m.ok && (m.g < CURG || (m.g == CURG && Date.now() > END.getTime()))).map(m => m.g))];
  const missH = miss.length ? `<button class="row2" onclick="openRis(${miss[0]})"><span class="dt r"></span><span class="rt"><b>${miss.length == 1 ? `Mancano i risultati della giornata ${miss[0]}` : `Mancano i risultati di ${miss.length} giornate`}</b><small>La classifica qui sotto non li conta: ${LEGA ? 'ricarica il calendario o scrivili a mano' : 'inseriscili'}</small></span>${CHEV}</button>` : '';
  return ttl(`${cur}° POSTO · ${left} GIORNATE DA GIOCARE`, 'Lega') +
    `<div class="hero"><div class="big3">${pc(me.win)}</div><div class="mut2">di vincere la lega</div><div class="tl2"><div><b>${pc(me.top3)}</b><small>podio</small></div><div><b>${pc(me.last)}</b><small>ultimo posto</small></div></div></div>` +
    vCalendar() +
    `<div class="lbl">CLASSIFICA DI OGGI</div>${missH}<div class="card2 scroll"><table class="stb"><thead><tr><th></th><th>Squadra</th><th class="n">Pt</th><th class="n">V-N-P</th><th class="n">Media</th></tr></thead><tbody>${S.map((s, i) => { const g = s.v + s.n + s.p, d = LK[s.t];
      return `<tr class="${s.t == MY ? 'me' : ''} sttap" data-t="${xesc(s.t)}" onclick="stTeam(this.dataset.t)"><td class="n">${i + 1}</td><td>${xesc(s.t)}${d != null && Math.abs(d) >= 3 ? `<span class="lkt ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.round(Math.abs(d))} ${d > 0 ? 'fortuna' : 'sfortuna'}</span>` : ''}</td><td class="n"><b>${s.pt}</b></td><td class="n">${s.v}-${s.n}-${s.p}</td><td class="n">${g ? (s.fp / g).toFixed(1).replace('.', ',') : '–'}</td></tr>` }).join('')}</tbody></table>
    <p class="mut lkn">Media = fantapunti a giornata. Fortuna = punti in classifica in più (o in meno) di quelli che avrebbe fatto con gli stessi punteggi giocando ogni giornata contro tutte le altre squadre: misura gli avversari pescati. Mostrata da ±3 punti. Tocca una squadra per i dettagli.</p></div>
    <button class="lk ctr" onclick="openRis()">Inserisci i risultati di una giornata</button>` }

(function () {
  const s = document.createElement('style');
  s.textContent = `
.lkt{display:table;margin-top:2px;font-size:10.5px;font-weight:600;padding:1px 6px;border-radius:8px;white-space:nowrap;vertical-align:1px}.lkt.up{background:var(--surf2,rgba(0,0,0,.06));color:var(--mut)}.lkt.dn{background:rgba(220,60,60,.12);color:#c43c3c}.sttap{cursor:pointer}.stdh{padding:4px 44px 0 2px}.stdh b{display:block;font-size:22px;letter-spacing:-.3px}.stdh small{color:var(--mut)}.stdw{font-size:14.5px;line-height:1.45;margin:6px 0 14px}.stdc{background:var(--surf);border-radius:20px;padding:4px 16px}.stdr{display:grid;grid-template-columns:1fr auto;padding:11px 0;border-bottom:1px solid var(--line,rgba(0,0,0,.08))}.stdr:last-child{border:0}.stdr b{text-align:right}.stdr small{grid-column:1/3;color:var(--mut);font-size:12px;margin-top:2px}.lkn{font-size:11.5px;margin:8px 4px 2px}
.calstrip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 12px}
.calstrip button{background:var(--surf);border:0;border-radius:16px;padding:10px 8px;border-top:5px solid var(--c);min-width:0;text-align:left;font:inherit;color:inherit;cursor:pointer;box-shadow:inset 0 0 0 2px transparent}.calstrip button.on{box-shadow:inset 0 0 0 2px var(--c)}
.calstrip small{display:block;color:var(--mut);font-size:11px}.calstrip b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.calstrip span{display:block;font-size:11px;font-weight:600;color:var(--c);margin-top:2px}
.calc{background:var(--surf);border-radius:22px;padding:16px;margin-bottom:10px;border-left:6px solid var(--c)}
.calh{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.calh small{display:block;color:var(--mut);font-size:11px;letter-spacing:.04em}
.calh b{display:block;font-size:18px;margin:2px 0}.calh .mut{font-size:13px}
.calp{flex:none;background:var(--c);color:#fff;font:600 12px/1 Inter,sans-serif;padding:6px 10px;border-radius:20px}
.calbar{display:flex;height:8px;border-radius:4px;overflow:hidden;margin-top:12px;background:var(--line)}.calbar u{display:block;height:100%}
.calwdl{display:flex;justify-content:space-between;font-size:13px;color:var(--mut);margin-top:6px}.calwdl b{color:var(--ink,inherit)}
.calsum{font-weight:600;margin-top:10px;font-size:14.5px}
.calwhy{margin:8px 0 0;padding-left:18px;font-size:13.5px;line-height:1.45}.calwhy li{margin:3px 0}
.calft{font-size:12px;margin-top:8px}
.calst{margin-top:12px;padding:10px 12px;border-radius:14px;background:var(--bg,#F3F5F9);font-size:13.5px}.calst.hi{box-shadow:inset 0 0 0 1.5px var(--acc)}.calst>small{display:block;margin-top:6px;font-size:12px}
.calsg{display:grid;grid-template-columns:1fr auto auto;gap:4px 16px;margin-top:8px;align-items:baseline}.calsg small{color:var(--mut);font-size:11px;text-align:right}.calsg b{text-align:right;font-variant-numeric:tabular-nums}
.caldir{font-style:normal;color:var(--acc);font-weight:700}`;
  document.head.appendChild(s) })();
