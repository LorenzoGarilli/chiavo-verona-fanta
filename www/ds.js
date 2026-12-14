/* ds.js — il Direttore sportivo.
   Valuta le rose di tutte le squadre e propone: diagnosi per reparto, svincolati che servono davvero,
   scambi vantaggiosi per entrambi, chi vendere, e un piano della settimana.
   Unità di misura: punti attesi a giornata (stessa base del resto dell'app: tech().neu pesato per le presenze).
   Tutto è una stima: lo dice anche la scheda. */

const DS_NEED = { P: 1, D: 3, C: 4, A: 3 };
const DS_R1 = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
const DS_RP = { P: 'Porta', D: 'Difesa', C: 'Centrocampo', A: 'Attacco' };
let DSR = null;                  /* risultato in cache: si ricalcola quando cambiano i dati */

/* valore stagionale di un giocatore in rosa */
/* disponibilità per il RESTO DELLA STAGIONE (stessa misura per tutte le squadre) = probabilità che giochi una giornata qualsiasi.
   Base: quanto ha giocato finora. Gli stati di questa settimana (dubbio, ballottaggio, squalifica) NON contano:
   valgono una giornata, non la stagione. Le % di fantacalcio.it qui non si usano: ci sono solo per te e l'avversario.
   - titolare: 0,9 (chi ha saltato partite a inizio stagione ma ora gioca non va punito)
   - riserva: metà delle sue presenze
   - infortunato: perde le giornate che salterà (data di rientro letta dalle notizie; se manca, 2 giornate o 6 se è un infortunio lungo) */
const dsGP = () => Math.max(1, ...LG.map(r => r[3] || 0)) * .9;
const dsPR = pres => Math.min(1, (pres || 0) / dsGP());
/* giornate di lega che restano */
const dsLeft = () => Math.max(1, Math.max(...CAL.map(m => m.g)) - CURG + 1);
const DS_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
/* data di rientro più lontana citata nelle notizie (es. "rientro più probabile il 20 dicembre", "torna a gennaio") */
function dsRet(txt, now) {
  if (!txt) return null; const t = txt.toLowerCase(), d0 = new Date(now), y = d0.getFullYear(), m0 = d0.getMonth(); let best = null;
  /* date già passate (es. "operato il 2 novembre") non dicono quando rientra: si ignorano */
  const put = (d, m) => { const dt = new Date(y + (m < m0 - 1 ? 1 : 0), m, d).getTime(); if (dt > now - 864e5 && (best == null || dt > best)) best = dt };
  for (const x of t.matchAll(/(\d{1,2})\s+(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-z]*/g)) put(+x[1], DS_MESI.findIndex(n => n.startsWith(x[2])));
  if (best == null) for (const x of t.matchAll(/(inizio|metà|meta|fine)?\s*(gennaio|febbraio|marzo|aprile|maggio|giugno|settembre|ottobre|novembre|dicembre)/g)) put(x[1] == 'inizio' ? 5 : x[1] == 'fine' ? 28 : 15, DS_MESI.indexOf(x[2]));
  if (best == null) { const x = t.match(/(\d+)\s*(settiman|mes)/); if (x) best = now + (+x[1]) * (x[2] == 'mes' ? 30 : 7) * 864e5 }
  return best }
/* giornate che salterà ancora */
function dsMiss(n, st) {
  const long = LONG.includes(n); if (!long && st != 'infortunato') return 0;
  const it = (typeof INJ != 'undefined' ? INJ : []).find(x => x.n == n), now = Date.now(), r = it ? dsRet((it.ret || '') + ' ' + (it.p || ''), now) : null;
  if (r != null) return Math.max(0, Math.ceil((r - now) / 6048e5));
  return long ? 6 : 2 }
/* nessuno gioca tutte le giornate che restano (infortuni, squalifiche, turnover): tetto 0,92 */
const DS_AMAX = .92;
const dsAvN = (n, st, pres) => {
  const pr = dsPR(pres), a = Math.min(DS_AMAX, st == 'titolare' ? Math.max(.9, pr) : st == 'riserva' ? .5 * pr : pr), L = dsLeft();
  return a * Math.max(0, 1 - dsMiss(n, st) / L) };
const dsAv = q => dsAvN(q.n, q.st, q.pres);
/* equilibrio di uno scambio: quanto vale ciò che dai rispetto a ciò che chiedi (1 = alla pari). Un altro allenatore guarda anche questo, non solo i suoi punti. */
const dsFM = xs => xs.reduce((s, x) => s + (x.p && x.p.lg ? FMR(x.p.lg) : 6), 0) / xs.length;
/* mai cedere chi ha una fantamedia chiaramente più alta di chi arriva */
const dsFMok = (gv, rc) => dsFM(rc) >= dsFM(gv) - .15;
/* come lo vede l'altro allenatore: non guarda i nostri numeri ma fantamedia, gol e assist e quanto l'ha pagato all'asta.
   Valore percepito = fantamedia + 0,4 × (quota di costo nel ruolo − 0,5). Uno scambio è credibile solo se
   (1) ciò che dai vale, a occhio, almeno quanto ciò che chiedi (tolleranza 0,1) e
   (2) il più forte che chiedi non è nettamente più forte del più forte che dai (fantamedia +0,3 al massimo):
   nessuno cede la sua stella per due giocatori normali. */
let DS_CQ = null;
const dsCQ = x => { const c = (x.p && x.p.cost) || 1, L = DS_CQ && DS_CQ[x.r]; if (!L || !L.length) return .5;
  let k = 0; while (k < L.length && L[k] < c) k++; let e = k; while (e < L.length && L[e] == c) e++; return ((k + e) / 2) / L.length };
const dsFm1 = x => x.p && x.p.lg ? FMR(x.p.lg) : 6;
const dsPerc = x => dsFm1(x) + .4 * (dsCQ(x) - .5);
const dsReal = (gv, rc) => {
  if (rc.reduce((s, x) => s + dsPerc(x), 0) > gv.reduce((s, x) => s + dsPerc(x), 0) + .1) return false;
  const top = xs => Math.max(...xs.map(dsFm1));
  return top(rc) <= top(gv) + .3 };
const dsFair = (gv, rc) => gv.reduce((s, x) => s + x.v, 0) / Math.max(.01, rc.reduce((s, x) => s + x.v, 0));
/* valore quando gioca per la stagione: tech().neu (con xG e xA) + cartellini e rigori (cpSeason) */
const dsB = q => q.base + (q.cps || 0);
const dsV = q => dsB(q) * dsAv(q);
/* valore di una rosa = punti attesi a giornata del miglior modulo, con le riserve che entrano quando un titolare non gioca.
   Per ogni reparto: giocatori in ordine di valore; ognuno porta il suo valore × probabilità che giochi × probabilità che
   davanti a lui ne giochino meno di quanti ne servono (come i cambi automatici di Leghe, stesso ruolo). Se non basta nessuno: 0. */
function dsRole(list, kmax) {
  const L = list.slice().sort((a, b) => b.b - a.b), E = new Array(kmax + 1).fill(0);
  let dist = [1];                                   /* dist[j] = probabilità che j giocatori più forti siano disponibili */
  for (const x of L) {
    const a = Math.max(0, Math.min(1, x.a)), b = Math.max(0, x.b);
    let cum = 0; for (let k = 1; k <= kmax; k++) { cum += dist[k - 1] || 0; E[k] += b * a * cum }
    const nd = new Array(dist.length + 1).fill(0); dist.forEach((p, j) => { nd[j] += p * (1 - a); nd[j + 1] += p * a }); dist = nd }
  return E }
const DS_KM = { P: 1, D: 5, C: 5, A: 3 };
const dsPrep = list => { const by = { P: [], D: [], C: [], A: [] }; list.forEach(x => by[x.r] && by[x.r].push(x)); const E = {}; for (const r in by) E[r] = dsRole(by[r], DS_KM[r]); return { by, E } };
const dsFval = E => { let best = -1; for (const k in FORM) { const [d, c, a] = FORM[k], s = E.P[1] + E.D[d] + E.C[c] + E.A[a]; if (s > best) best = s } return best };
/* valore dopo aver tolto "out" e aggiunto "inn": ricalcola solo i reparti toccati */
const dsSwap = (S, out, inn) => { const E = { ...S.E }; new Set(out.concat(inn).map(x => x.r)).forEach(r => { E[r] = dsRole(S.by[r].filter(x => !out.includes(x)).concat(inn.filter(x => x.r == r)), DS_KM[r]) }); return dsFval(E) };
const dsTeamVal = list => dsFval(dsPrep(list).E);

/* ---------- lunghezza della rosa ----------
   Quanto è sicuro che un giocatore giochi davvero: quota di minuti sulle partite della sua squadra (xGstats), oppure,
   senza minuti, quota di partite a voto. Chi entra sempre nel secondo tempo prende voto ma non è un titolare fisso:
   per questo i minuti contano più delle presenze. Gli infortunati lunghi perdono le giornate che salteranno. */
const dsTG = t => (t && XS[t] && XS[t][0]) || Math.max(1, dsGP() / .9);
function dsRel(li, pres, t, n, st) {
  const xg = li != null && XGD[li], G = dsTG(t), L = dsLeft(), k = Math.max(0, 1 - dsMiss(n, st) / L);
  if (xg && xg[0] > 0) { const v = Math.min(1, xg[0] / (G * 90)) * k; return { v, m: 1, c: v >= .65 ? 2 : v >= .3 ? 1 : 0 } }
  const v = Math.min(1, (pres || 0) / G) * k; return { v, m: 0, c: v >= .8 ? 2 : v >= .45 ? 1 : 0 } }
const dsRelQ = q => dsRel(q.p.li, q.p.pres, q.p.t, q.n, q.p.st);
/* modulo migliore di una rosa (quanti ne servono per reparto) */
const dsModK = E => { let best = -1, bk = null; for (const k in FORM) { const [d, c, a] = FORM[k], s = E.P[1] + E.D[d] + E.C[c] + E.A[a]; if (s > best) { best = s; bk = k } } return bk };
/* probabilità che in un reparto giochino davvero (da titolari in Serie A) meno di "need" giocatori: allora entra chi parte
   dalla panchina o non entra nessuno. Probabilità di ciascuno = quota di minuti (dsRel). */
function dsGap(list, need) {
  let dist = [1]; list.forEach(x => { const a = Math.max(0, Math.min(1, x.rl != null ? x.rl : dsRelQ(x).v)), nd = new Array(dist.length + 1).fill(0); dist.forEach((p, j) => { nd[j] += p * (1 - a); nd[j + 1] += p * a }); dist = nd });
  return dist.slice(0, need).reduce((s, p) => s + p, 0) }
/* probabilità che prenda un voto in una giornata qualsiasi: quota di partite a voto (anche spezzoni), senza chi è fuori a lungo */
const dsVoteP = q => { const p = q.p, k = Math.max(0, 1 - dsMiss(q.n, p.st) / dsLeft()); return Math.min(.97, (p.pres || 0) / dsTG(p.t)) * k };
function dsDepth(T, val) {
  /* modulo che usi adesso (scelto da te o consigliato), altrimenti il migliore per la rosa */
  const fk = typeof mod != 'undefined' && FORM[mod] ? mod : dsModK(dsPrep(T[MY]).E), NEED = { P: 1, D: FORM[fk][0], C: FORM[fk][1], A: FORM[fk][2] };
  const gap = {}; TEAMS.forEach(t => { gap[t] = {}; for (const r in NEED) gap[t][r] = dsGap(T[t].filter(x => x.r == r), NEED[r]) });
  /* giocare in 10: in un reparto meno giocatori con voto di quanti ne schieri (i cambi sono solo nello stesso ruolo).
     Stima con giocatori indipendenti: nella realtà infortuni e turni di riposo si accumulano, quindi è un minimo. */
  const vg = {}, ten = {}; TEAMS.forEach(t => { vg[t] = {}; let ok = 1; for (const r in NEED) { vg[t][r] = dsGap(T[t].filter(x => x.r == r).map(x => ({ rl: dsVoteP(x) })), NEED[r]); ok *= 1 - vg[t][r] } ten[t] = 1 - ok });
  const tenAvg = TEAMS.reduce((s, t) => s + ten[t], 0) / TEAMS.length, tenRk = 1 + TEAMS.filter(t => ten[t] < ten[MY] - 1e-9).length;
  /* riserve che giocano quasi sempre, per squadra e reparto (dietro ai titolari, cioè i primi per valore) */
  const sure = {}; TEAMS.forEach(t => { sure[t] = {}; for (const r in NEED) sure[t][r] = T[t].filter(x => x.r == r).sort((a, b) => b.v - a.v).slice(NEED[r]).filter(x => dsRelQ(x).c == 2).length });
  const out = ['P', 'D', 'C', 'A'].map(r => {
    const L = T[MY].filter(x => x.r == r).sort((a, b) => b.v - a.v), st = L.slice(0, NEED[r]), rs = L.slice(NEED[r]).map(x => Object.assign({ x }, dsRelQ(x)));
    const g = gap[MY][r], avg = TEAMS.reduce((s, t) => s + gap[t][r], 0) / TEAMS.length, rk = 1 + TEAMS.filter(t => gap[t][r] < g - 1e-9).length;
    const sAvg = TEAMS.reduce((s, t) => s + sure[t][r], 0) / TEAMS.length, shaky = st.filter(x => dsRelQ(x).c < 2);
    const lv = rk >= 7 || (!sure[MY][r] && g > avg * 1.25 && g >= .05) ? 'corta' : rk <= 3 && sure[MY][r] >= 1 ? 'lunga' : 'giusta';
    return { r, need: NEED[r], st, rs, shaky, g, avg, rk, s: sure[MY][r], sAvg, lv, v10: vg[MY][r] } });
  return { fk, NEED, out, gap, ten: ten[MY], tenAvg, tenRk, left: dsLeft() } }

function dsBuild() {
  const T = {}; TEAMS.forEach(t => T[t] = P.filter(p => p.o == t).map(p => ({ n: p.n, r: p.r, b: dsB(p), a: dsAv(p), v: dsV(p), p, o: t })));
  const val = {}; TEAMS.forEach(t => val[t] = dsTeamVal(T[t]));
  /* forza per reparto: punti attesi per posto (1 P, 3 D, 4 C, 3 A), riserve comprese */
  const str = {}; TEAMS.forEach(t => { str[t] = {}; for (const r in DS_NEED) str[t][r] = dsRole(T[t].filter(x => x.r == r), DS_NEED[r])[DS_NEED[r]] / DS_NEED[r] });
  const rank = (t, r) => 1 + TEAMS.filter(u => str[u][r] > str[t][r]).length;
  DS_CQ = { P: [], D: [], C: [], A: [] }; P.forEach(p => p.o && DS_CQ[p.r] && DS_CQ[p.r].push(p.cost || 1)); for (const r in DS_CQ) DS_CQ[r].sort((a, b) => a - b);
  const mine = T[MY], V0 = val[MY];

  /* --- 1. diagnosi --- */
  const diag = ['P', 'D', 'C', 'A'].map(r => {
    const rk = rank(MY, r), L = mine.filter(x => x.r == r).sort((a, b) => b.v - a.v), avgStart = TEAMS.reduce((s, t) => s + str[t][r], 0) / TEAMS.length;
    /* "buono" = chi rende almeno quanto un titolare medio della lega in quel ruolo e gioca con continuità */
    const avgB = TEAMS.reduce((s, t) => { const a = T[t].filter(x => x.r == r).sort((x, y) => y.v - x.v).slice(0, DS_NEED[r]); return s + a.reduce((u, x) => u + x.b, 0) / Math.max(1, a.length) }, 0) / TEAMS.length;
    const good = L.filter(x => x.b >= avgB - .1 && x.a >= .6), notes = [];
    const need = r == 'P' ? 1 : r == 'D' ? 4 : r == 'C' ? 4 : 2;
    if (good.length < need) notes.push(good.length ? `solo ${good.length} sopra la media della lega` : 'nessuno sopra la media della lega');
    else if (good.length >= need + 2) notes.push(`${good.length - need} buoni in più: merce di scambio`);
    const inj = L.filter(x => LONG.includes(x.n)); if (inj.length) notes.push('infortunati: ' + inj.map(x => { const m = dsMiss(x.n, x.p.st); return sn(x.n) + (m ? ` (ancora ~${m} giornat${m == 1 ? 'a' : 'e'})` : ' (rientro vicino)') }).join(', '));
    return { r, rk, lv: rk <= 3 ? 'forte' : rk <= 7 ? 'nella media' : 'debole', notes, avg: avgStart } });
  const weakR = diag.slice().sort((a, b) => b.rk - a.rk)[0];
  const depth = dsDepth(T, val);

  /* --- 2. svincolati utili --- */
  const free = LG.map((p, i) => ({ i, p })).filter(x => !USED.has(x.i) && x.p[3] >= 3 && !LONG.includes(x.p[0]) && !outNews(x.p) && (INJN[x.p[0]] != 'infortunato' && INJN[x.p[0]] != 'squalificato'))
    .map(x => { const p = x.p, Tq = tech(p[2], p, x.i, p[1], null), l = (p[8] || []).slice(-3), fo = l.length >= 2 ? l.reduce((s, v) => s + Math.min(v, 12), 0) / l.length : null;
      const a = dsAvN(p[0], INJN[p[0]], p[3]), b = Tq.neu + (typeof cpSeason == 'function' ? cpSeason(p, p[2]).d : 0);
      return { n: p[0], t: p[1], r: p[2], b, a, v: b * a, lg: p, fo, fm: FMR(p), pres: p[3], pct: PCT[p[0]] } });
  const fa = [];
  free.forEach(x => {
    let best = null;
    mine.filter(y => y.r == x.r && !MUST.includes(y.n)).forEach(y => {
      const g = dsTeamVal(mine.filter(z => z !== y).concat([x])) - V0; if (!best || g > best.g) best = { g, out: y } });
    if (best && best.g >= .05) fa.push({ x, out: best.out, g: best.g, kind: x.fo != null && x.fo - x.fm >= .5 && x.fo >= 7 ? 'in forma' : x.pres >= 8 && x.fm >= 6.4 ? 'solido' : 'utile' }) });
  /* per allungare il reparto più corto: uno svincolato che gioca quasi sempre al posto di chi gioca meno */
  const shortR = depth.out.filter(d => d.lv == 'corta' && d.r != 'P').sort((a, b) => b.g - a.g)[0];
  if (shortR) {
    const R0 = shortR.r, cand = mine.filter(y => y.r == R0 && !MUST.includes(y.n)).sort((a, b) => dsRelQ(a).v * a.b - dsRelQ(b).v * b.b);
    let bestL = null;
    free.filter(x => x.r == R0).forEach(x => { const q = dsRel(LG.indexOf(x.lg), x.pres, x.t, x.n, INJN[x.n]); x.rl = q.v; if (q.c < 2) return;
      for (const y of cand.slice(0, 3)) {
        const after = mine.filter(z => z !== y).concat([x]), g2 = dsGap(after.filter(z => z.r == R0), depth.NEED[R0]), gn = dsTeamVal(after) - V0;
        const v2 = dsGap(after.filter(z => z.r == R0).map(z => ({ rl: z === x ? Math.min(.97, x.pres / dsTG(x.t)) : dsVoteP(z) })), depth.NEED[R0]);
        const sc = gn + 4 * (shortR.g - g2) + 10 * (shortR.v10 - v2); if (g2 < shortR.g - .01 && gn > -.05 && (!bestL || sc > bestL.sc)) bestL = { x, out: y, g2, v2, gn, sc } } });
    shortR.fix = bestL }
  /* prima i reparti deboli: chi copre un buco vale di più di un'altra alternativa dove sei già forte */
  const rkMy = {}; ['P', 'D', 'C', 'A'].forEach(r => rkMy[r] = rank(MY, r));
  fa.forEach(m => { const k = rkMy[m.x.r]; m.sc = m.g * (k >= 6 ? 1.3 : k <= 2 ? .75 : 1); m.weak = k >= 6 });
  fa.sort((a, b) => b.sc - a.sc);
  /* top 10: i primi 3 cambiano giocatori diversi (sono le mosse da fare davvero), poi i migliori per guadagno */
  const faTop = [], usedOut = new Set();
  for (const m of fa) { if (faTop.length >= 3) break; if (usedOut.has(m.out.n)) continue; faTop.push(m); usedOut.add(m.out.n) }
  faTop.sort((a, b) => b.g - a.g);
  const rest = fa.filter(m => !faTop.includes(m)).sort((a, b) => b.g - a.g).slice(0, 10 - faTop.length); faTop.push(...rest)
  faTop.forEach(m => m.rel = dsRel(LG.indexOf(m.x.lg), m.x.pres, m.x.t, m.x.n, INJN[m.x.n]))

  /* --- 3. scambi (1 per 1 e 2 per 2, stessi ruoli: le rose di Leghe hanno un numero fisso per ruolo) --- */
  const S = standings(), pos = t => S.findIndex(s => s.t == t) + 1, myPos = pos(MY), myPt = (S.find(s => s.t == MY) || {}).pt || 0;
  const rival = t => { const s = S.find(x => x.t == t); return s && (Math.abs(s.pt - myPt) <= 4 || pos(t) <= 3) };
  const trades = [], SM = dsPrep(mine);
  const give1 = mine.filter(x => !MUST.includes(x.n) && x.v > 0), key2 = (x, y) => [x.r, y.r].sort().join('');
  TEAMS.filter(t => t != MY).forEach(t => {
    const his = T[t], H0 = val[t], SH = dsPrep(his), get = his.filter(x => x.v > 0 && !LONG.includes(x.n));
    /* prima i controlli che costano poco (equilibrio, fantamedia), poi il guadagno di lui, infine il tuo */
    const tryT = (gv, rc, g) => { if (dsFair(gv, rc) < .9 || !dsFMok(gv, rc) || !dsReal(gv, rc)) return; const gt = dsSwap(SH, rc, gv) - H0; if (gt < -.05) return;
      const gm = dsSwap(SM, gv, rc) - V0; if (gm >= g) trades.push({ t, give: gv, get: rc, gm, gt }) };
    /* 1 per 1 stesso ruolo: quasi sempre un gioco a somma zero, esce solo se le panchine sono molto diverse */
    for (const b of get) for (const a of give1) {
      if (a.r != b.r) continue;
      tryT([a], [b], .15) }
    /* 2 per 2 con gli stessi ruoli in tutto (anche ruoli diversi: es. un tuo centrocampista + un tuo attaccante per un suo
       centrocampista + un suo attaccante). È qui che nascono gli scambi utili a entrambi: ognuno rinforza il reparto dove è più corto. */
    const hisTop = get.slice().sort((a, b) => b.v - a.v).slice(0, 14), HP = {};
    for (let u = 0; u < hisTop.length; u++) for (let w = u + 1; w < hisTop.length; w++) (HP[key2(hisTop[u], hisTop[w])] ||= []).push([hisTop[u], hisTop[w]]);
    for (let i = 0; i < give1.length; i++) for (let j = i + 1; j < give1.length; j++)
      for (const rc of HP[key2(give1[i], give1[j])] || []) tryT([give1[i], give1[j]], rc, .2) });
  trades.forEach(x => { x.fair = dsFair(x.give, x.get); x.acc = x.gt >= .2 && x.fair >= 1 ? 3 : x.gt >= 0 && x.fair >= .97 ? 2 : 1; x.riv = rival(x.t) && x.gt > .2; x.sc = x.gm + .5 * Math.min(x.gt, .5) - (x.riv ? .3 : 0) - (x.acc == 1 ? .3 : 0) });
  trades.sort((a, b) => b.sc - a.sc);
  const trTop = [], seenT = {}, seenP = new Set();
  for (const x of trades) { if (trTop.length >= 4) break; if (x.acc < 2) continue; if (x.get.some(g => seenP.has(g.n)) || (seenT[x.t] || 0) >= 2) continue; x.get.forEach(g => seenP.add(g.n)); seenT[x.t] = (seenT[x.t] || 0) + 1; trTop.push(x) }

  /* --- 4. chi vendere / usare come merce di scambio --- */
  /* mai i titolari veri: chi è nella tua formazione e gioca sicuro, o è titolare in Serie A e rende */
  const xiN = new Set((typeof ME != 'undefined' && ME.xi || []).map(p => p.n));
  const sell = mine.filter(x => !MUST.includes(x.n) && x.p.lg && !LONG.includes(x.n)).map(x => {
    const marg = V0 - dsTeamVal(mine.filter(z => z !== x)), l = (x.p.lg[8] || []).slice(-3), fo = l.length >= 2 ? l.reduce((s, v) => s + v, 0) / l.length : null, fm = FMR(x.p.lg), now = dsAv(x.p);
    const starter = now >= .7 && (xiN.has(x.n) || fm >= 6.5);
    const xg = XGD[x.p.li], over = xg && x.p.lg[4] - xg[1] >= 2.5;
    const why = [];
    if (starter) return null;
    if (marg < .12 && now < .65 && (fm >= 6.3 || x.p.cost >= 10)) why.push('da te fa la riserva: vale di più come pedina di scambio');
    if (fo != null && fm != null && fo < fm - 1 && now < .7 && x.p.pres >= 6) why.push('in calo e non più sicuro del posto');
    if (over) why.push('segna molto più delle occasioni che crea: i gol caleranno');
    return why.length ? { x, why, marg } : null }).filter(Boolean).sort((a, b) => a.marg - b.marg).slice(0, 4);

  /* --- 5. da svincolare: chi porta meno alla rosa (valore × presenze, con i cambi automatici), poi chi gioca meno.
     Per ognuno il miglior svincolato dello stesso ruolo che prenderebbe il suo posto. --- */
  const cut = mine.filter(x => !MUST.includes(x.n)).map(x => {
    const marg = V0 - dsTeamVal(mine.filter(z => z !== x)), rel = dsRelQ(x), fm = x.p.lg ? FMR(x.p.lg) : null, G = dsTG(x.p.t);
    const rep = fa.filter(m => m.out === x).sort((a, b) => b.g - a.g)[0] || null;
    return { x, marg, rel, fm, pres: x.p.pres || 0, G, rep, sc: marg + .01 * (x.p.pres || 0) / Math.max(1, G) * 10 + (fm != null ? .03 * (fm - 6) : 0) } });
  cut.sort((a, b) => a.sc - b.sc);
  const cutTop = cut.slice(0, 5);
  DSR = { diag, weakR, depth, faTop, cutTop, trTop, sell, V0, str, rank, T, val, ts: Date.now() };
  return DSR }

/* impatto sulla stagione (podio) delle mosse migliori: simulazioni con gli stessi numeri casuali */
function dsSeason(gm, am) { const s = season(gm * .6, 1200, am).find(o => o.t == MY); return s }
function dsPlan(R) {
  if (!SEAS) SEAS = season(0); const base = SEAS.find(o => o.t == MY);
  const fa = R.faTop[0], tr = R.trTop.find(x => !fa || !x.give.some(g => g.n == fa.out.n));
  if (!fa && !tr) return null;
  /* le due mosse insieme (non sempre si sommano: possono toccare lo stesso reparto) */
  const M = R.T[MY], after = M.filter(x => !(fa && x === fa.out) && !(tr && tr.give.includes(x))).concat(fa ? [fa.x] : [], tr ? tr.get : []);
  const gm = dsTeamVal(after) - R.V0, am = tr ? { [tr.t]: tr.gt * .6 } : null, s = dsSeason(gm, am);
  return { fa, tr, gm, base, s } }

/* ---------- vista ---------- */
const dsPc = v => Math.round(v * 100) + '%';
const dsN = x => `<b>${xesc(sn(x.n))}</b>`;
function dsMsg(x) {
  const gv = x.give.map(g => `${g.n} (${DS_R1[g.r]}${g.p.lg ? ', fantamedia ' + f(FMR(g.p.lg), 2) : ''})`).join(' e '), gt = x.get.map(g => g.n).join(' e ');
  const need = R => { const w = ['P', 'D', 'C', 'A'].map(r => ({ r, k: DSR.rank(x.t, r) })).sort((a, b) => b.k - a.k)[0]; return w ? DS_RP[w.r].toLowerCase() : '' };
  return `Ciao! Ti propongo uno scambio: io ti do ${gv}, tu mi dai ${gt}. Ti sistema ${need()}, che è il reparto dove hai più margine. Che dici?` }
let DS_TR2 = null;
async function dsShare(i) {
  const x = (DS_TR2 || DSR.trTop)[i]; if (!x) return; const text = dsMsg(x), S = plug('Share');
  if (isNative() && S) { try { await S.share({ text, dialogTitle: 'Proponi lo scambio' }); return } catch (e) { if (String(e && e.message).match(/cancel/i)) return } }
  try { await navigator.clipboard.writeText(text); xtoast('Messaggio copiato: incollalo su WhatsApp') } catch (e) { xtoast(text, null, null, 20000) } }

function vDS() {
  const R = DSR && DSR.k == dsKey() ? DSR : Object.assign(dsBuild(), { k: dsKey() }), pl = dsPlan(R), ro = LS.get('ro_up', null);
  const bar = r => `<span class="dsrk"><u style="width:${Math.round((11 - r.rk) / 10 * 100)}%"></u></span>`;
  /* le rose cambiano a ogni mercato e Leghe non le condivide: dico subito di quando sono */
  const rd = ro ? new Date(ro.ts) : null, rOld = !rd || Date.now() - rd > 14 * 864e5;
  const roseH = `<button class="row2 dsrose${rOld ? ' old' : ''}" onclick="openUpd()"><span class="rt"><b>Rose ${rd ? 'del ' + rd.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : 'del file iniziale'}</b><small>${rOld ? 'Se c’è stato mercato, ricarica l’Excel delle rose da Leghe: i consigli valgono solo se le rose sono giuste' : 'Dopo ogni acquisto o scambio ricarica l’Excel delle rose da Leghe'}</small></span>${typeof CHEV != 'undefined' ? CHEV : '›'}</button>`;
  const head = ttl('LA ROSA PER IL RESTO DELLA STAGIONE', 'Direttore sportivo') + roseH;
  const plan = pl ? `<div class="lbl">IL PIANO DEL DS</div><div class="dk"><div class="dsplan">${[
      pl.fa ? `Prendi ${dsN(pl.fa.x)} dagli svincolati al posto di ${dsN(pl.fa.out)}` : '',
      pl.tr ? `${pl.fa ? 'e proponi' : 'Proponi'} a <b>${xesc(pl.tr.t)}</b>: ${pl.tr.give.map(dsN).join(' + ')} per ${pl.tr.get.map(dsN).join(' + ')}` : ''].filter(Boolean).join(' ')}.</div>
      <div class="dsnum"><div><small>Punti a giornata</small><b>+${f(pl.gm, 1)}</b></div><div><small>Podio</small><b>${dsPc(pl.base.top3)} → <span style="color:var(--acc2,#4C8DFF)">${dsPc(pl.s.top3)}</span></b></div></div></div>` : '';
  const diag = `<div class="lbl">LA TUA ROSA, REPARTO PER REPARTO</div><div class="card2 lst">${R.diag.map(d => `<div class="dsd"><div class="dsh"><b>${DS_RP[d.r]}</b><span class="pill ${d.lv == 'forte' ? 'k-ok' : d.lv == 'debole' ? 'k-bad' : 'k-mut'}">${d.rk}ª su ${TEAMS.length}</span></div>${bar(d)}${d.notes.length ? `<small>${xesc(d.notes.join(' · '))}</small>` : ''}</div>`).join('')}</div>`;
  const faRow = (m, i) => `<div class="dsm"><span class="dsno">${i + 1}</span><span class="rl">${m.x.r}</span><div class="dmain"><b>${xesc(m.x.n)}</b> <span class="mut">${xesc(m.x.t)}</span><small>Al posto di ${xesc(sn(m.out.n))} · ${m.kind == 'in forma' ? 'in forma, ultimi voti ' + f(m.x.fo, 1) : 'fantamedia ' + f(m.x.fm, 2) + (m.x.pres ? ' in ' + m.x.pres : '')}${m.rel && m.rel.c == 2 ? ' · gioca quasi sempre' : m.rel && m.rel.c == 0 ? ' · gioca poco' : ''}</small></div><span class="dg">+${f(m.g, 1)}</span></div>`;
  const faH = dsDepthH(R) + `<div class="lbl">SVINCOLATI CHE TI SERVONO · TOP ${R.faTop.length}</div>${R.faTop.length ? `<div class="card2 lst">${R.faTop.map(faRow).join('')}<p class="hint" style="margin:8px">+ = punti a giornata in più per la tua rosa (stima). I primi 3 sostituiscono giocatori diversi: si possono prendere insieme.</p></div>` : '<div class="card2"><p class="mut" style="margin:0 8px">Nessuno svincolato migliora davvero la tua rosa adesso.</p></div>'}`;
  /* due scambi che usano lo stesso giocatore non si possono fare entrambi: il secondo deve essere diverso */
  const TR2 = []; R.trTop.forEach(x => { if (TR2.length < 2 && !TR2.some(y => y.give.some(a => x.give.some(b => a.n == b.n)))) TR2.push(x) }); DS_TR2 = TR2;
  const trH = `<div class="lbl">SCAMBI DA PROPORRE</div>${TR2.length ? TR2.map((x, i) => `<div class="card2 dst"><div class="dsh"><b>${xesc(x.t)}</b><span class="pill ${x.acc == 3 ? 'k-ok' : x.acc == 2 ? 'k-mut' : 'k-warn'}">${x.acc == 3 ? 'conviene anche a lui' : x.acc == 2 ? 'alla pari per lui' : 'difficile che accetti'}</span></div>
      <div class="dsx"><div><small>DAI</small>${x.give.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div><span class="ar">→</span><div><small>RICEVI</small>${x.get.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div></div>
      <div class="mut dsmeta">Fantamedia: dai ${f(dsFM(x.give), 2)}, ricevi ${f(dsFM(x.get), 2)}</div><div class="mut dsmeta">Tu ${sg(x.gm)} punti a giornata · lui ${Math.abs(x.gt) < .05 ? 'pari' : sg(x.gt)}${x.riv ? ' · <b style="color:#E5484D">attenzione: è una tua rivale in classifica</b>' : ''}</div>
      <button class="btn wide" style="margin-top:10px" onclick="dsShare(${i})">Proponi su WhatsApp</button></div>`).join('') : '<div class="card2"><p class="mut" style="margin:0 8px">Questa settimana non trovo scambi che convengano a te e che l’altro avrebbe motivo di accettare.</p></div>'}`;
  const cutH = R.cutTop && R.cutTop.length ? `<div class="lbl">DA SVINCOLARE · TOP ${R.cutTop.length}</div><div class="card2 lst">${R.cutTop.map((c, i) => `<div class="dsm"><span class="dsno">${i + 1}</span><span class="rl">${c.x.r}</span><div class="dmain"><b>${xesc(c.x.n)}</b> <span class="mut">${xesc(c.x.p.t || '')}</span><small>${c.pres} presenze su ${c.G}${c.fm != null ? ' · fantamedia ' + f(c.fm, 2) : ''} · ${c.rel.c == 2 ? 'gioca quasi sempre' : c.rel.c == 1 ? 'gioca a metà' : 'gioca poco'}${LONG.includes(c.x.n) || c.x.p.st == 'infortunato' ? ' · infortunato' : ''}${c.rep ? `<br>Al suo posto: <b>${xesc(c.rep.x.n)}</b> (${xesc(c.rep.x.t)}) +${f(c.rep.g, 1)} punti a giornata` : '<br>Nessuno svincolato lo migliora davvero'}</small></div><span class="dsv">${c.marg < .05 ? '0' : '−' + f(c.marg, 1)}</span></div>`).join('')}<p class="hint" style="margin:8px">A destra: punti a giornata che la rosa perde senza di lui (stima, con i cambi automatici). Contano soprattutto le presenze: chi non gioca non porta punti.</p></div>` : '';
  const seH = R.sell.length ? `<div class="lbl">DA USARE COME MERCE DI SCAMBIO</div><div class="card2 lst">${R.sell.map(s => `<div class="dsm"><span class="rl">${s.x.r}</span><div class="dmain"><b>${xesc(s.x.n)}</b><small>${xesc(s.why.join(' · '))}</small></div></div>`).join('')}</div>` : '';
  const foot = `<div class="hint" style="margin-top:16px">Stime (+ = punti a giornata in più) sulle rose ${ro ? 'del ' + new Date(ro.ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : 'del file iniziale'}. Dopo un acquisto carica l’Excel delle rose da ↻ Aggiorna.</div>`;
  return head + plan + diag + faH + cutH + trH + seH + foot }
/* «Lunghezza della rosa»: per ogni reparto chi gioca quasi sempre, a metà o quasi mai dietro ai titolari, e quanto spesso resti corto */
function dsDepthH(R) {
  const D = R.depth; if (!D) return '';
  const pc = v => v < .01 ? 'meno dell’1%' : Math.round(v * 100) + '%', nm = xs => xs.map(o => xesc(sn(o.x.n))).join(', ');
  const LV = { corta: ['Corta', 'k-bad'], giusta: ['Giusta', 'k-mut'], lunga: ['Lunga', 'k-ok'] };
  const rows = D.out.map(d => {
    const a = d.rs.filter(o => o.c == 2), b = d.rs.filter(o => o.c == 1), c = d.rs.filter(o => o.c == 0), lines = [];
    const tit = d.r == 'P' ? 'il titolare' : `i ${d.need} titolari`;
    if (d.r == 'P') lines.push(a.length ? `Riserva che gioca: ${nm(a)}` : `Riserve che giocano poco: ${nm(d.rs) || 'nessuna'}`);
    else {
      lines.push(a.length ? `Dietro ${tit} giocano quasi sempre: <b>${nm(a)}</b>` : `Dietro ${tit} <b>nessuno gioca quasi sempre</b>`);
      if (b.length) lines.push(`A metà (ballottaggio o spesso dalla panchina): ${nm(b)}`);
      if (c.length) lines.push(`Quasi mai: ${nm(c)}`);
      if (d.shaky.length) lines.push(`Anche tra i titolari non è fisso: ${d.shaky.map(x => xesc(sn(x.n))).join(', ')}`) }
    if (d.r != 'P' || d.g >= .05) lines.push(`Giornate in cui ti manca un titolare fisso: <b>${pc(d.g)}</b> · media lega ${pc(d.avg)}`);
    if (d.fix) lines.push(`<span class="dsfix">Per allungarlo: <b>${xesc(d.fix.x.n)}</b> <span class="mut">${xesc(d.fix.x.t)}</span>, svincolato che gioca quasi sempre, al posto di ${xesc(sn(d.fix.out.n))}: giornate senza un titolare fisso ${pc(d.g)} → ${pc(d.fix.g2)}${d.v10 >= .005 ? ` · in 10 da questo reparto ${pc(d.v10)} → ${pc(d.fix.v2)}` : ''}${Math.abs(d.fix.gn) >= .05 ? ` · ${sg(d.fix.gn)} punti a giornata` : ''}</span>`);
    else if (d.lv == 'corta') lines.push('Tra gli svincolati non c’è chi gioca sempre in questo ruolo: cercalo negli scambi.');
    return `<div class="dsd"><div class="dsh"><b>${DS_RP[d.r]}</b><span class="pill ${LV[d.lv][1]}">${LV[d.lv][0]} · ${d.rk}ª su ${TEAMS.length}</span></div><small>${lines.join('<br>')}</small></div>` }).join('');
  const sh = D.out.filter(d => d.lv == 'corta' && d.r != 'P').sort((a, b) => b.g - a.g)[0];
  const lead = sh ? `<p class="dslead">Il punto debole della rosa è la <b>panchina ${{ D: 'in difesa', C: 'a centrocampo', A: 'in attacco' }[sh.r]}</b>: quando salta un titolare entra chi parte spesso dalla panchina (voto basso o nessun voto). Meglio una riserva normale che gioca sempre che una più forte in ballottaggio.</p>` : `<p class="dslead">La rosa non ha reparti corti rispetto alla lega.</p>`;
  const anyM = D.out.some(d => d.rs.some(o => o.m));
  /* giocare in 10: probabilità a giornata, volte attese nel resto della stagione e da quale reparto nasce */
  const times = D.ten * D.left, src = D.out.slice().sort((a, b) => b.v10 - a.v10)[0];
  const tenH = `<div class="dsten"><div class="dsh"><b>Giocare con un uomo in meno</b><span class="pill ${D.tenRk >= 7 ? 'k-bad' : D.tenRk <= 3 ? 'k-ok' : 'k-mut'}">${D.tenRk}ª su ${TEAMS.length}</span></div>
    <div class="dsnum2"><div><b>${pc(D.ten)}</b><small>a giornata (stima)</small></div><div><b>${times < .5 ? 'meno di 1' : '~' + Math.round(times)}</b><small>volt${times >= 1.5 ? 'e' : 'a'} nelle ${D.left} giornate che restano</small></div><div><b>${pc(D.tenAvg)}</b><small>media lega</small></div></div>
    ${src && src.v10 >= .01 ? `<small>Nasce soprattutto ${{ P: 'in porta', D: 'in difesa', C: 'a centrocampo', A: 'in attacco' }[src.r]}: se non prendono voto ${src.need > 1 ? 'i titolari' : 'il titolare'} e le riserve, il posto resta vuoto (cambi solo nello stesso ruolo). È un minimo: infortuni e turni di riposo spesso arrivano insieme.</small>` : '<small>È una stima: infortuni e turni di riposo spesso arrivano insieme.</small>'}</div>`;
  return `<div class="lbl">LUNGHEZZA DELLA ROSA</div><div class="card2 lst">${tenH}${lead}${rows}<p class="hint" style="margin:8px">Calcolato sul ${D.fk}. «Quasi sempre» = ${anyM ? 'gioca in media più di 60 minuti a partita (minuti da xGstats; senza minuti, prende voto in 8 partite su 10)' : 'prende voto in almeno 8 partite su 10'}; le percentuali sono stime.</p></div>` }
const dsKey = () => [CURG, VUPD, DUPD, MUST.join(), (LS.get('ro_up', null) || {}).ts || 0].join('|');

(function () {
  const s = document.createElement('style');
  s.textContent = `
.dsplan{font-size:17px;line-height:1.45;color:#fff}.dsplan b{color:#fff}
.dsnum{display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid #ffffff22}.dsnum div{flex:1}.dsnum small{display:block;color:#ffffffa0;font-size:12px}.dsnum b{font:700 24px/1.2 "Barlow Condensed",sans-serif;color:#fff}
.dsd{padding:10px 8px;border-bottom:1px solid var(--line)}.dsd:last-child{border:0}.dsd small{display:block;color:var(--mut);margin-top:4px}
.dsh{display:flex;justify-content:space-between;align-items:center;gap:8px}
.dsrose{margin:0 0 10px}.dsrose.old{border:1.5px solid var(--warn2,#F5A524)}.dsrk{display:block;height:6px;border-radius:3px;background:var(--line);margin-top:8px;overflow:hidden}.dsrk u{display:block;height:100%;background:var(--acc,#123E85);border-radius:3px}
.dsm{display:flex;align-items:center;gap:12px;padding:10px 8px;border-bottom:1px solid var(--line)}.dsm:last-child{border:0}
.dsm .rl{width:28px;height:28px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-size:12px;font-weight:600;flex:none}
.dsm .dmain{flex:1;min-width:0}.dsm small{display:block;color:var(--mut);font-size:12.5px;line-height:1.35}
.dsm .dsno{width:16px;flex:none;text-align:right;color:var(--mut);font:600 14px "Barlow Condensed",sans-serif}.dsm .dsv{font:700 20px "Barlow Condensed",sans-serif;color:var(--mut)}.dsm .dg{font:700 20px "Barlow Condensed",sans-serif;color:#30A46C}
.dst{margin-bottom:10px;padding:16px}.dsx{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:10px}
.dsx small{display:block;color:var(--mut);font-size:11px;letter-spacing:.04em}.dsx .ar{font-size:20px;color:var(--mut)}.dsx>div:last-child{text-align:right}
.dsmeta{margin-top:6px;font-size:13px}
.dslead{margin:6px 8px 8px;font-size:14.5px;line-height:1.4}.dsd small b{color:var(--ink,#111)}.dsfix{display:block;margin-top:4px;color:var(--ink,#111)}
.dsten{padding:10px 8px 12px;border-bottom:1px solid var(--line)}.dsten small{display:block;color:var(--mut);margin-top:6px;font-size:12.5px;line-height:1.35}.dsnum2{display:flex;gap:10px;margin-top:8px}.dsnum2>div{flex:1}.dsnum2 b{font:700 24px/1.1 "Barlow Condensed",sans-serif;display:block}.dsnum2 small{margin-top:2px}`;
  document.head.appendChild(s) })();
