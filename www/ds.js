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
  if (!txt) return null; const t = txt.toLowerCase(), d0 = new Date(now), y0 = d0.getFullYear() - (d0.getMonth() < 6 ? 1 : 0); let best = null;
  /* date già passate (es. "operato il 2 novembre") non dicono quando rientra: si ignorano */
  /* l'anno è quello della stagione (luglio-dicembre il primo, gennaio-giugno il secondo) se non è scritto: prima a gennaio
     «operato il 5 dicembre» diventava dicembre dell'anno dopo, cioè fuori tutta la stagione */
  const put = (d, m, y) => { const dt = new Date(+y || y0 + (m < 6 ? 1 : 0), m, d).getTime(); if (dt > now - 864e5 && (best == null || dt > best)) best = dt };
  for (const x of t.matchAll(/(\d{1,2})\s+(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-z]*(?:\s+(20\d\d))?/g)) put(+x[1], DS_MESI.findIndex(n => n.startsWith(x[2])), x[3]);
  if (best == null) for (const x of t.matchAll(/(inizio|metà|meta|fine)?\s*(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)(?:\s+(20\d\d))?/g)) put(x[1] == 'inizio' ? 5 : x[1] == 'fine' ? 28 : 15, DS_MESI.indexOf(x[2]), x[3]);
  if (best == null) { const x = t.match(/(\d+)\s*(settiman|mes)/); if (x) best = now + (+x[1]) * (x[2] == 'mes' ? 30 : 7) * 864e5 }
  return best }
/* soglie di classifica pensate per 10 squadre (3ª, 6ª, 7ª), in proporzione se la lega ne ha un altro numero */
const rkN = k => Math.round(k * TEAMS.length / 10);
/* giornate che salterà ancora */
const dsInjA = n => { const it = (typeof INJ != 'undefined' ? INJ : []).find(x => x.n == n); return it ? (it.ret || '') + ' ' + (it.p || '') : (typeof INJA != 'undefined' && INJA[n]) || '' };
function dsMiss(n, st) {
  if (!MK_RAW && mkGone(n)) return dsLeft(); /* ha lasciato la Serie A */
  const long = LONG.includes(n); if (!long && st != 'infortunato') return 0;
  const tx = dsInjA(n), now = Date.now(), r = dsRet(tx, now);
  /* stagione finita: salta tutto quello che resta */
  if (/(stagione|campionato|annata) (finit|conclus|terminat)/i.test(tx)) return dsLeft();
  if (r != null) return Math.max(0, Math.ceil((r - now) / 6048e5));
  /* infortunio grave senza una data (rottura, crociato, frattura, operazione): almeno 8 giornate, è una stima */
  if (/rottura|crociat|frattur|operat|intervento/i.test(tx)) return 8;
  return long ? 6 : 2 }
/* nessuno gioca tutte le giornate che restano (infortuni, squalifiche, turnover): tetto 0,92 */
const DS_AMAX = .92;
/* Revisione 15/12: prima lo stato di questa settimana decideva quasi tutto (titolare → almeno 0,9, riserva → metà):
   Vitinha, a voto 14 volte su 15, valeva 0,5 perché nelle probabili di inizio settimana era in panchina; Spence, a voto
   7 volte su 15, valeva 0,9. Ora conta per il 70% la quota vera di partite a voto (sulle partite della sua squadra)
   e per il 30% lo stato della settimana (titolare 0,92 · ballottaggio 0,6 · riserva 0,3; altrimenti la quota stessa). */
const DS_SIG = { titolare: .92, ballottaggio: .6, riserva: .3, assente: 0 };
const dsAvN = (n, st, pres, t) => {
  const pr = Math.min(1, (pres || 0) / dsTG(t)), sg = DS_SIG[st] != null ? DS_SIG[st] : pr, a = Math.min(DS_AMAX, .7 * pr + .3 * sg), L = dsLeft();
  return a * Math.max(0, 1 - dsMiss(n, st) / L) };
/* presenze per la disponibilità: se xGstats dà più minuti di quante partite intere dicono le presenze (riga vecchia o messa
   a mano, es. Diego Carlos 1 presenza e 510 minuti), conto almeno minuti/90 */
const dsPres = (li, pres) => { const x = li != null && XGD[li]; return Math.max(pres || 0, x && x[0] ? Math.floor(x[0] / 90) : 0) };
const dsAv = q => dsAvN(q.n, q.st == 'assente' && mkGone(q.n) ? '' : q.st, dsPres(q.li, q.pres), q.t);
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
/* valore quando gioca, per il resto della stagione: la forma delle ultime 3 (fa) vale per la prossima giornata, non per 24:
   ne tengo il 40% (prima tutta: Zerbin, svincolato con un 12,5 nelle ultime 3, valeva 0,6 in più della sua fantamedia) */
const DS_FA = .4;
const dsB = q => q.base - (1 - DS_FA) * ((q.T && q.T.fa) || 0) + (q.cps || 0);
const dsV = q => dsB(q) * dsAv(q);
/* valore di una rosa = punti attesi a giornata del miglior modulo, con le riserve che entrano quando un titolare non gioca.
   Per ogni reparto: giocatori in ordine di valore; ognuno porta il suo valore × probabilità che giochi × probabilità che
   davanti a lui ne giochino meno di quanti ne servono (come i cambi automatici di Leghe, stesso ruolo). Se non basta nessuno: 0. */
/* portieri della stessa squadra di Serie A: ne gioca uno solo, quindi non sono indipendenti (es. Martinez Jo. e Provedel
   dell'Inter: insieme prendono voto in tutte le partite). Diventano un solo «posto» con probabilità = somma (max 0,97)
   e valore = media pesata. Prima risultavano senza portiere il 31%·69% = 21% delle giornate. */
const dsClub = x => (x.p && x.p.t) || x.t || '';
function dsGK(list, av, set) {
  if (!list.length || list.some(x => x.r != 'P')) return list; const g = {}, out = [];
  list.forEach(x => { const c = dsClub(x); if (!c) { out.push(x); return } (g[c] = g[c] || []).push(x) });
  for (const c in g) { const L = g[c]; if (L.length == 1) { out.push(L[0]); continue }
    const A = L.map(av), s = A.reduce((u, v) => u + v, 0); out.push(set(L, Math.min(.97, s), A, s)) }
  return out }
function dsRole(list, kmax) {
  list = dsGK(list, x => Math.max(0, Math.min(1, x.a)), (L, a, A, s) => ({ r: 'P', b: s ? L.reduce((u, x, i) => u + Math.max(0, x.b) * A[i], 0) / s : 0, a }));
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
  list = dsGK(list, x => Math.max(0, Math.min(1, x.rl != null ? x.rl : dsRelQ(x).v)), (L, a) => ({ r: 'P', rl: a }));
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
  const vg = {}, ten = {}; TEAMS.forEach(t => { vg[t] = {}; let ok = 1; for (const r in NEED) { vg[t][r] = dsGap(T[t].filter(x => x.r == r).map(x => ({ rl: dsVoteP(x), r: x.r, t: x.p.t })), NEED[r]); ok *= 1 - vg[t][r] } ten[t] = 1 - ok });
  const tenAvg = TEAMS.reduce((s, t) => s + ten[t], 0) / TEAMS.length, tenRk = 1 + TEAMS.filter(t => ten[t] < ten[MY] - 1e-9).length;
  /* riserve che giocano quasi sempre, per squadra e reparto (dietro ai titolari, cioè i primi per valore) */
  const sure = {}; TEAMS.forEach(t => { sure[t] = {}; for (const r in NEED) sure[t][r] = T[t].filter(x => x.r == r).sort((a, b) => b.v - a.v).slice(NEED[r]).filter(x => dsRelQ(x).c == 2).length });
  const out = ['P', 'D', 'C', 'A'].map(r => {
    const L = T[MY].filter(x => x.r == r).sort((a, b) => b.v - a.v), st = L.slice(0, NEED[r]), rs = L.slice(NEED[r]).map(x => Object.assign({ x }, dsRelQ(x)));
    const g = gap[MY][r], avg = TEAMS.reduce((s, t) => s + gap[t][r], 0) / TEAMS.length, rk = 1 + TEAMS.filter(t => gap[t][r] < g - 1e-9).length;
    const sAvg = TEAMS.reduce((s, t) => s + sure[t][r], 0) / TEAMS.length, shaky = st.filter(x => dsRelQ(x).c < 2);
    /* «corta» solo se ti manca davvero un titolare fisso in almeno l'8% delle giornate: con 6% contro 3% della lega la classifica
       diceva 9ª e «corta», ma sono differenze minime */
    const lv = (rk >= rkN(7) && g >= .08) || (!sure[MY][r] && g > avg * 1.25 && g >= .08) ? 'corta' : rk <= rkN(3) && sure[MY][r] >= 1 ? 'lunga' : 'giusta';
    return { r, need: NEED[r], st, rs, shaky, g, avg, rk, s: sure[MY][r], sAvg, lv, v10: vg[MY][r] } });
  return { fk, NEED, out, gap, ten: ten[MY], tenAvg, tenRk, left: dsLeft() } }

/* chi si può svincolare per far posto a x: stesso ruolo, mai un «sempre titolare» (a meno che abbia lasciato la Serie A) */
const dsOuts = (mine, x) => mine.filter(z => z.r == x.r && (!MUST.includes(z.n) || mkGone(z.n) || z.a <= 0));
/* svincolati (tutti quelli con almeno 3 presenze, anche infortunati: a gennaio possono essere rientrati), con il rischio di mercato */
function dsCand() {
  const vq = (pres, t) => { const G = dsTG(t); return G ? Math.min(1, (pres || 0) / G) : 0 }, cand = [];
  LG.forEach((p, i) => {
    if (USED.has(i) || (p[3] || 0) < 3 || !DS_NEED[p[2]]) return;
    const out = noPr(p[0], p), Tq = tech(p[2], p, i, p[1], null), st = INJN[p[0]] || (out ? 'assente' : ''), a = out ? 0 : dsAvN(p[0], st, dsPres(i, p[3]), p[1]);
    const b = Tq.neu - (1 - DS_FA) * (Tq.fa || 0) + (typeof cpSeason == 'function' ? cpSeason(p, p[2]).d : 0);
    cand.push(mkAdj({ n: p[0], t: p[1], r: p[2], b, a, i, lg: p, st, q: vq(p[3], p[1]), p: { lg: p, t: p[1], li: i, pres: p[3] } })) });
  return cand }
/* mosse una dopo l'altra: ognuna toglie un giocatore diverso, guadagno ricalcolato sulla rosa già cambiata. first = chi va tolto per primo */
function dsMoves(mine, cand, n, first) {
  const S = dsPrep(mine), plan = [], oUsed = [], iUsed = [], V0 = dsFval(S.E); let Vc = V0;
  for (let k = 0; k < n; k++) { let best = null; const alts = {}, only = !k && first ? [first] : null;
    cand.forEach(x => { if (iUsed.includes(x)) return; (only ? only.filter(y => y.r == x.r) : dsOuts(mine, x)).forEach(y => { if (oUsed.includes(y)) return;
      const g = dsSwap(S, oUsed.concat([y]), iUsed.concat([x])) - Vc; (alts[y.n] = alts[y.n] || []).push({ x, g }); if (!best || g > best.g) best = { x, y, g } }) });
    if (!best || best.g < .05) break;
    const alt = (alts[best.y.n] || []).filter(z => z.x !== best.x && z.g >= .03).sort((a, b) => b.g - a.g).slice(0, 2);
    oUsed.push(best.y); iUsed.push(best.x); Vc += best.g; plan.push(Object.assign(best, { alt, tot: Vc - V0 })) }
  return { plan, V: Vc, V0 } }
function dsBuild() {
  const T = {}; TEAMS.forEach(t => T[t] = P.filter(p => p.o == t).map(p => mkAdj({ n: p.n, r: p.r, b: dsB(p), a: mkRaw(() => dsAv(p)), p, o: t })));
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
    return { r, rk, lv: rk <= rkN(3) ? 'forte' : rk <= rkN(7) ? 'nella media' : 'debole', notes, avg: avgStart } });
  const weakR = diag.slice().sort((a, b) => b.rk - a.rk)[0];
  const depth = dsDepth(T, val);

  /* --- 2. svincolati utili --- */
  const free = LG.map((p, i) => ({ i, p })).filter(x => !USED.has(x.i) && x.p[3] >= 3 && !mkGone(x.p[0]) && !noPr(x.p[0], x.p) && !LONG.includes(x.p[0]) && !outNews(x.p) && (INJN[x.p[0]] != 'infortunato' && INJN[x.p[0]] != 'squalificato'))
    .map(x => { const p = x.p, Tq = tech(p[2], p, x.i, p[1], null), l = (p[8] || []).slice(-3), fo = l.length >= 2 ? l.reduce((s, v) => s + Math.min(v, 12), 0) / l.length : null;
      const a = dsAvN(p[0], INJN[p[0]], dsPres(x.i, p[3]), p[1]), b = Tq.neu - (1 - DS_FA) * (Tq.fa || 0) + (typeof cpSeason == 'function' ? cpSeason(p, p[2]).d : 0);
      return mkAdj({ n: p[0], t: p[1], r: p[2], b, a, i: x.i, st: INJN[p[0]] || '', lg: p, fo, fm: FMR(p), pres: p[3], pct: PCT[p[0]] }) });
  /* tutte le coppie fuori → dentro dello stesso ruolo, con il guadagno della rosa */
  const allP = [];
  free.forEach(x => {
    x.kind = x.fo != null && x.fo - x.fm >= .5 && x.fo >= 7 ? 'in forma' : x.pres >= 8 && x.fm >= 6.4 ? 'solido' : 'utile';
    dsOuts(mine, x).forEach(y => {
      const g = dsTeamVal(mine.filter(z => z !== y).concat([x])) - V0; if (g >= .05) allP.push({ x, out: y, g, kind: x.kind }) }) });
  allP.sort((a, b) => b.g - a.g);
  const fa = []; { const seen = new Set(); allP.forEach(m => { if (!seen.has(m.x.n)) { seen.add(m.x.n); fa.push(m) } }) }
  /* mercato svincolati: le 5 coppie migliori con giocatori diversi sia fuori sia dentro (si possono fare tutte insieme),
     poi altri 5 svincolati utili (ognuno con il suo miglior cambio) */
  const faTop = [], usedO = new Set(), usedI = new Set();
  for (const m of allP) { if (faTop.length >= 5) break; if (usedO.has(m.out.n) || usedI.has(m.x.n)) continue; faTop.push(m); usedO.add(m.out.n); usedI.add(m.x.n) }
  const faMore = fa.filter(m => !usedI.has(m.x.n)).slice(0, 5);
  const relOf = m => dsRel(LG.indexOf(m.x.lg), m.x.pres, m.x.t, m.x.n, INJN[m.x.n]);
  faTop.concat(faMore).forEach(m => { m.rel = relOf(m); m.relO = dsRelQ(m.out) });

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

  DSR = { diag, weakR, depth, faTop, faMore, trTop, sell, V0, str, rank, T, val, ts: Date.now(), nTr: trades.length, nTr2: trades.filter(x => x.acc >= 2).length };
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
  /* le rose cambiano a ogni mercato e Leghe non le condivide: dico subito di quando sono */
  const rd = ro ? new Date(ro.ts) : null, rOld = !rd || Date.now() - rd > 14 * 864e5;
  const roseH = `<button class="row2 dsrose${rOld ? ' old' : ''}" onclick="openUpd()"><span class="rt"><b>Rose ${rd ? 'del ' + rd.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : 'del file iniziale'}</b><small>${rOld ? 'Se c’è stato mercato, ricarica l’Excel delle rose da Leghe: i consigli valgono solo se le rose sono giuste' : 'Dopo ogni acquisto o scambio ricarica l’Excel delle rose da Leghe'}</small></span>${typeof CHEV != 'undefined' ? CHEV : '›'}</button>`;
  const head = ttl('LA ROSA PER IL RESTO DELLA STAGIONE', 'Direttore sportivo') + roseH;
  /* 1. il piano */
  const plan = pl ? `<div class="lbl">IL PIANO DEL DS</div><div class="dk"><div class="dsplan">${[
      pl.fa ? `Svincola ${dsN(pl.fa.out)} e prendi ${dsN(pl.fa.x)}` : '',
      pl.tr ? `${pl.fa ? 'poi proponi' : 'Proponi'} a <b>${xesc(pl.tr.t)}</b>: ${pl.tr.give.map(dsN).join(' + ')} per ${pl.tr.get.map(dsN).join(' + ')}` : ''].filter(Boolean).join(', ')}.</div>
      <div class="dsnum"><div><small>Punti a giornata</small><b>+${f(pl.gm, 1)}</b></div><div><small>Podio</small><b>${dsPc(pl.base.top3)} → <span style="color:var(--acc2,#4C8DFF)">${dsPc(pl.s.top3)}</span></b></div></div></div>` : '';
  /* 2. la rosa: forza e lunghezza insieme */
  const rosa = dsRosaH(R);
  /* 3. mercato svincolati: coppie fuori → dentro */
  const relT = q => !q ? '' : q.c == 2 ? 'gioca sempre' : q.c == 1 ? 'gioca a metà' : 'gioca poco';
  const outT = m => { const p = m.out.p, fm = p.lg ? FMR(p.lg) : null; return [`${p.pres || 0}/${dsTG(p.t)} presenze`, fm != null ? 'fm ' + f(fm, 2) : '', relT(m.relO), LONG.includes(m.out.n) || p.st == 'infortunato' ? 'infortunato' : ''].filter(Boolean).join(' · ') };
  const inT = m => [mkTag(m.x.n) ? '<b>' + mkTag(m.x.n) + '</b>' : '', m.kind == 'in forma' ? 'ultimi voti ' + f(m.x.fo, 1) : '', 'fm ' + f(m.x.fm, 2) + ' in ' + m.x.pres, relT(m.rel)].filter(Boolean).join(' · ');
  const pairRow = m => `<div class="dsp"><div class="dmain"><div class="dsio"><span class="ico o">↓</span><span><b>${xesc(sn(m.out.n))}</b> <span class="mut">${m.out.r}</span><small>${outT(m)}</small></span></div>
      <div class="dsio"><span class="ico i">↑</span><span><b>${xesc(m.x.n)}</b> <span class="mut">${xesc(m.x.t)}</span><small>${inT(m)}</small></span></div></div><span class="dg">+${f(m.g, 1)}</span></div>`;
  const faIn = R.faTop.map(pairRow).join('') + `
      ${R.faMore && R.faMore.length ? `<details class="dsmore"><summary>Altri ${R.faMore.length} svincolati utili</summary>${R.faMore.map(pairRow).join('')}</details>` : ''}
      <p class="hint" style="margin:8px">↓ chi svincolare, ↑ chi prendere. + = punti a giornata in più per la rosa (stima). Le prime ${R.faTop.length} mosse usano giocatori diversi: si possono fare tutte.</p>`;
  /* durante il mercato di gennaio, se un tuo giocatore importante è a rischio, i cambi stanno dentro «Cosa comprare» (mercato.js) */
  const mk = mkCard(R, faIn), faH = mk.includes('COSA COMPRARE') && R.faTop.length ? '' : `<div class="lbl">MERCATO SVINCOLATI</div>${R.faTop.length ? `<div class="card2 lst">${faIn}</div>`
    : '<div class="card2"><p class="mut" style="margin:0 8px">Nessuno svincolato migliora davvero la tua rosa adesso.</p></div>'}`;
  /* 4. scambi (due che usano lo stesso giocatore non si possono fare entrambi) */
  const TR2 = []; R.trTop.forEach(x => { if (TR2.length < 2 && !TR2.some(y => y.give.some(a => x.give.some(b => a.n == b.n)))) TR2.push(x) }); DS_TR2 = TR2;
  const trH = `<div class="lbl">SCAMBI DA PROPORRE</div>${TR2.length ? TR2.map((x, i) => `<div class="card2 dst"><div class="dsh"><b>${xesc(x.t)}</b><span class="pill ${x.acc == 3 ? 'k-ok' : x.acc == 2 ? 'k-mut' : 'k-warn'}">${x.acc == 3 ? 'conviene anche a lui' : x.acc == 2 ? 'alla pari per lui' : 'difficile che accetti'}</span></div>
      <div class="dsx"><div><small>DAI</small>${x.give.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div><span class="ar">→</span><div><small>RICEVI</small>${x.get.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div></div>
      <div class="mut dsmeta">Fantamedia: dai ${f(dsFM(x.give), 2)}, ricevi ${f(dsFM(x.get), 2)}</div><div class="mut dsmeta">Tu ${sg(x.gm)} punti a giornata · lui ${Math.abs(x.gt) < .05 ? 'pari' : sg(x.gt)}${x.riv ? ' · <b style="color:#E5484D">attenzione: è una tua rivale in classifica</b>' : ''}</div>
      <button class="btn wide" style="margin-top:10px" onclick="dsShare(${i})">Proponi su WhatsApp</button></div>`).join('') : '<div class="card2"><p class="mut" style="margin:0 8px">Questa settimana non trovo scambi che convengano a te e che l’altro avrebbe motivo di accettare.</p></div>'}`;
  const foot = `<div class="hint" style="margin-top:16px">Stime sulle rose ${ro ? 'del ' + new Date(ro.ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : 'del file iniziale'}. Dopo un acquisto carica l’Excel delle rose da ↻ Aggiorna.</div>`;
  const astaH = `<div class="lbl">ASTA DI RIPARAZIONE</div><div class="card2"><p class="mut" style="margin:0 0 10px">Un Excel con il piano d’asta (chi svincolare, chi prendere, quanto offrire e chi può superarti), tutti gli svincolati, chi tenere della tua rosa e i crediti delle altre squadre.</p>
    <label class="dscr"><span>Tuoi crediti per l’asta</span><input type="number" min="0" inputmode="numeric" value="${dsCredits().c[MY]}" onchange="dsSetCr(this.value)"></label>
    <p class="mut" style="margin:4px 0 10px;font-size:12px">${dsCredits().auto ? 'Calcolati dalle rose: ' + dsCredits().bud + ' meno quelli spesi. Correggili se la lega ne restituisce per gli svincolati.' : 'Inseriti da te. Cancella il numero per tornare al calcolo dalle rose.'}</p>
    <button class="btn wide" onclick="dsExcel()">Scarica l’Excel per l’asta</button></div>`;
  return head + plan + mk + rosa + faH + trH + astaH + foot }
/* «La tua rosa»: per reparto forza (rispetto alla lega) e lunghezza (chi gioca davvero dietro ai titolari), più il rischio di giocare in 10 */
function dsRosaH(R) {
  const D = R.depth; if (!D) return '';
  const pc = v => v < .01 ? 'meno dell’1%' : Math.round(v * 100) + '%', nm = xs => xs.map(o => xesc(sn(o.x.n))).join(', ');
  const LV = { corta: ['corta', 'k-bad'], giusta: ['lunghezza ok', 'k-mut'], lunga: ['lunga', 'k-ok'] };
  const times = D.ten * D.left, src = D.out.slice().sort((a, b) => b.v10 - a.v10)[0];
  const AT = { P: 'in porta', D: 'in difesa', C: 'a centrocampo', A: 'in attacco' };
  /* col cambio modulo entra anche un altro ruolo: questa stima (solo stesso ruolo) direbbe troppo, quindi non si mostra */
  const tenH = CMB ? '' : `<div class="dsten"><div class="dsh"><b>Giocare con un uomo in meno</b><span class="pill ${D.tenRk >= rkN(7) ? 'k-bad' : D.tenRk <= rkN(3) ? 'k-ok' : 'k-mut'}">${D.tenRk}ª su ${TEAMS.length}</span></div>
    <div class="dsnum2"><div><b>${pc(D.ten)}</b><small>a giornata</small></div><div><b>${times < .5 ? 'meno di 1' : '~' + Math.round(times)}</b><small>volt${times >= 1.5 ? 'e' : 'a'} su ${D.left} giornate</small></div><div><b>${pc(D.tenAvg)}</b><small>media lega</small></div></div>
    <small>Stima minima (infortuni e riposi spesso arrivano insieme)${src && src.v10 >= .01 ? `; il rischio nasce soprattutto ${AT[src.r]}` : ''}.</small></div>`;
  const rows = D.out.map(d => {
    const dg = R.diag.find(x => x.r == d.r) || { rk: '-', lv: 'nella media', notes: [] };
    const a = d.rs.filter(o => o.c == 2), b = d.rs.filter(o => o.c == 1), c = d.rs.filter(o => o.c == 0);
    const res = [a.length ? `gioca sempre ${nm(a)}` : d.r != 'P' ? '<b>nessuna riserva gioca sempre</b>' : '', b.length ? `a metà ${nm(b)}` : '', c.length ? `poco ${nm(c)}` : ''].filter(Boolean).join(' · ');
    const lines = [`Riserve: ${res || 'nessuna'}`];
    if (d.shaky.length) lines.push(`Titolari non fissi: ${d.shaky.map(x => xesc(sn(x.n))).join(', ')}`);
    dg.notes.filter(n => !/merce di scambio/.test(n)).forEach(n => lines.push(xesc(n.charAt(0).toUpperCase() + n.slice(1))));
    return `<div class="dsd"><div class="dsh"><b>${DS_RP[d.r]}</b><span class="dspl"><span class="pill ${dg.lv == 'forte' ? 'k-ok' : dg.lv == 'debole' ? 'k-bad' : 'k-mut'}">forza ${dg.rk}ª</span><span class="pill ${LV[d.lv][1]}">${LV[d.lv][0]}</span></span></div><small>${lines.join('<br>')}</small></div>` }).join('');
  const anyM = D.out.some(d => d.rs.some(o => o.m));
  return `<div class="lbl">LA TUA ROSA</div><div class="card2 lst">${tenH}${rows}<p class="hint" style="margin:8px">Forza: posizione nella lega (1ª = la migliore). Lunghezza sul ${D.fk}: «gioca sempre» = ${anyM ? 'più di 60 minuti a partita in media' : 'voto in 8 partite su 10'}.</p></div>` }
const dsKey = () => [CURG, VUPD, DUPD, MUST.join(), (LS.get('ro_up', null) || {}).ts || 0, MERC.ts, JSON.stringify(mkOv()), mkOn(), mkClosed()].join('|');

(function () {
  const s = document.createElement('style');
  s.textContent = `
.dscr{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--bg);border-radius:14px;padding:10px 12px}.dscr span{font-weight:600}.dscr input{width:84px;font:inherit;font-size:17px;font-weight:700;text-align:right;border:0;background:var(--surf);color:inherit;border-radius:10px;padding:6px 8px}
.dsplan{font-size:17px;line-height:1.45;color:#fff}.dsplan b{color:#fff}
.dsnum{display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid #ffffff22}.dsnum div{flex:1}.dsnum small{display:block;color:#ffffffa0;font-size:12px}.dsnum b{font:700 24px/1.2 "Barlow Condensed",sans-serif;color:#fff}
.dsd{padding:10px 8px;border-bottom:1px solid var(--line)}.dsd:last-child{border:0}.dsd small{display:block;color:var(--mut);margin-top:4px}
.dsh{display:flex;justify-content:space-between;align-items:center;gap:8px}
.dsrose{margin:0 0 10px}.dsrose.old{border:1.5px solid var(--warn2,#F5A524)}.dsrk{display:block;height:6px;border-radius:3px;background:var(--line);margin-top:8px;overflow:hidden}.dsrk u{display:block;height:100%;background:var(--acc,#123E85);border-radius:3px}
.dsm{display:flex;align-items:center;gap:12px;padding:10px 8px;border-bottom:1px solid var(--line)}.dsm:last-child{border:0}
.dsm .rl{width:28px;height:28px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-size:12px;font-weight:600;flex:none}
.dsm .dmain{flex:1;min-width:0}.dsm small{display:block;color:var(--mut);font-size:12.5px;line-height:1.35}
.dsm .dsno{width:16px;flex:none;text-align:right;color:var(--mut);font:600 14px "Barlow Condensed",sans-serif}.dsp{display:flex;align-items:center;gap:10px;padding:10px 8px;border-bottom:1px solid var(--line)}.dsp:last-of-type{border:0}.dsp .dmain{flex:1;min-width:0}.dsio{display:flex;gap:8px;align-items:flex-start;margin:2px 0}.dsio small{display:block;color:var(--mut);font-size:12.5px;line-height:1.3}.dsio .ico{width:20px;flex:none;font-weight:700;text-align:center}.dsio .ico.o{color:var(--mut)}.dsio .ico.i{color:#30A46C}.dsp .dg{font:700 20px "Barlow Condensed",sans-serif;color:#30A46C}.dsmore summary{padding:10px 8px;color:var(--acc,#123E85);font-weight:600;cursor:pointer}.dspl{display:flex;gap:6px}
.dsm .dsv{font:700 20px "Barlow Condensed",sans-serif;color:var(--mut)}.dsm .dg{font:700 20px "Barlow Condensed",sans-serif;color:#30A46C}
.dst{margin-bottom:10px;padding:16px}.dsx{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:10px}
.dsx small{display:block;color:var(--mut);font-size:11px;letter-spacing:.04em}.dsx .ar{font-size:20px;color:var(--mut)}.dsx>div:last-child{text-align:right}
.dsmeta{margin-top:6px;font-size:13px}
.dslead{margin:6px 8px 8px;font-size:14.5px;line-height:1.4}.dsd small b{color:var(--ink,#111)}.dsfix{display:block;margin-top:4px;color:var(--ink,#111)}
.dsten{padding:10px 8px 12px;border-bottom:1px solid var(--line)}.dsten small{display:block;color:var(--mut);margin-top:6px;font-size:12.5px;line-height:1.35}.dsnum2{display:flex;gap:10px;margin-top:8px}.dsnum2>div{flex:1}.dsnum2 b{font:700 24px/1.1 "Barlow Condensed",sans-serif;display:block}.dsnum2 small{margin-top:2px}`;
  document.head.appendChild(s) })();

/* ---------- Excel per l'asta di riparazione (15/12) ----------
   Un file con 5 fogli: Piano d'asta (mosse, crediti, piano B se parte chi pesa di più, reparti), Svincolati (tutti, con chi
   sostituirebbero e quanto rendono), Mercato di gennaio (rischi, arrivi, altre squadre: vedi mercato.js), La mia rosa, Rivali.
   Tutti i valori sono stime dell'app. */
/* crediti: budget della lega = il più alto speso (almeno 500); i tuoi si possono correggere nella scheda DS (asta_cr) */
function dsCredits() { const sp = {}; TEAMS.forEach(t => sp[t] = (dsRo()[t] || []).reduce((s, x) => s + (+x[1] || 0), 0));
  const bud = Math.max(RULES.bud || 500, ...Object.values(sp)), c = {}; TEAMS.forEach(t => c[t] = Math.max(0, bud - sp[t]));
  const my = LS.get('asta_cr', null); if (my != null && isFinite(my)) c[MY] = +my; return { bud, c, auto: my == null } }
function dsRo() { const u = LS.get('ro_up', null); return u && u.RO ? u.RO : RO }
function dsSetCr(v) { v = String(v).trim(); LS.set('asta_cr', v === '' ? null : Math.max(0, Math.round(+v) || 0)); draw() }
/* infortunio per l'asta: solo i problemi lunghi contano a gennaio, con la data di rientro se c'è */
function dsInjTxt(n, st) { if (st != 'infortunato' && !LONG.includes(n)) return ''; const it = (typeof INJ != 'undefined' ? INJ : []).find(x => x.n == n), nt = it ? it.p : (typeof INJA != 'undefined' && INJA[n]) || '';
  const r = dsRet(dsInjA(n), Date.now());
  const tx = nt ? ': ' + nt : ''; return 'infortunato' + tx + (r && !/rientr/i.test(tx) ? ' · rientro ~' + new Date(r).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '') }
function dsAstaData() {
  const R = DSR && DSR.k == dsKey() ? DSR : Object.assign(dsBuild(), { k: dsKey() }), mine = R.T[MY], V0 = R.val[MY], r2 = v => v == null || isNaN(v) ? '' : Math.round(v * 100) / 100;
  const RN = { P: 'Portiere', D: 'Difensore', C: 'Centrocampista', A: 'Attaccante' }, CR = dsCredits(), myCr = CR.c[MY];
  const weak = new Set(R.diag.filter(d => d.rk >= rkN(6)).map(d => d.r).concat(R.depth.out.filter(o => o.lv == 'corta').map(o => o.r)));
  const S = dsPrep(mine), cand = dsCand(), outs = y => dsOuts(mine, y);
  cand.forEach(x => { let best = null; outs(x).forEach(y => { const g = dsSwap(S, [y], [x]) - V0; if (!best || g > best.g) best = { y, g } }); x.best = best; x.g = best ? best.g : 0 });
  cand.sort((a, b) => b.g - a.g);
  const { plan, V: Vc } = dsMoves(mine, cand, 4, mine.filter(z => mkGone(z.n)).sort((a, b) => b.b0 * b.a0 - a.b0 * a.a0)[0]);
  /* crediti: divisi tra le mosse in proporzione al guadagno, almeno 1 a testa */
  const Gs = plan.reduce((s, m) => s + m.g, 0); let left = myCr;
  plan.forEach((m, k) => { const rest = plan.length - k - 1; const o = Math.max(1, Math.min(left - rest, Math.round(myCr * m.g / (Gs || 1)))); m.off = left - rest >= 1 ? o : 0; left -= m.off });
  const rivW = {}; TEAMS.forEach(t => { if (t == MY) return; const rk = ['P', 'D', 'C', 'A'].map(r => R.rank(t, r)); rivW[t] = ['P', 'D', 'C', 'A'][rk.indexOf(Math.max(...rk))] });
  const beat = m => TEAMS.filter(t => t != MY && CR.c[t] > m.off).sort((a, b) => CR.c[b] - CR.c[a]);
  const pctS = q => Math.round(q * 100) + '%';
  const pH = ['Mossa', 'Ruolo', 'Svincola', 'Prendi', 'Squadra', 'Partite a voto', 'Fantamedia', 'Punti in più a giornata (stima)', 'Offri fino a (crediti)', 'Chi può offrire di più', '2ª scelta', '3ª scelta', 'Infortunio'];
  const pR = plan.map((m, k) => { const B = beat(m), hot = B.filter(t => rivW[t] == m.x.r);
    return [k + 1, RN[m.x.r], m.y.n, m.x.n, m.x.t, pctS(m.x.q), r2(FMR(m.x.lg)), r2(m.g), m.off || 'crediti finiti',
      B.length ? hot.concat(B.filter(t => !hot.includes(t))).slice(0, 3).map(t => t + ' (' + CR.c[t] + (rivW[t] == m.x.r ? ', cerca un ' + DS_R1[m.x.r] : '') + ')').join(', ') + (B.length == 4 ? ' e un’altra' : B.length > 4 ? ' e altre ' + (B.length - 3) : '') : 'nessuno',
      m.alt[0] ? m.alt[0].x.n + ' (+' + r2(m.alt[0].g) + ')' : '', m.alt[1] ? m.alt[1].x.n + ' (+' + r2(m.alt[1].g) + ')' : '', dsInjTxt(m.x.n, m.x.st)] });
  const d = R.depth, ro = LS.get('ro_up', null);
  const piano = [[MY + ' · piano per l’asta di riparazione'],
    ['Creato il ' + new Date().toLocaleString('it-IT') + ' · rose ' + (ro ? 'del ' + new Date(ro.ts).toLocaleDateString('it-IT') : 'del file iniziale: se c’è stato mercato ricarica le rose in ↻ Aggiorna')],
    ['Tuoi crediti: ' + myCr + (CR.auto ? ' (calcolati: ' + CR.bud + ' meno quelli spesi; si correggono nella scheda DS)' : ' (inseriti da te)') + '. Se la lega restituisce crediti per chi svincoli, aggiungili.'], [],
    pH, ...pR,
    plan.length ? ['', '', '', '', '', '', 'Totale', r2(Vc - V0), '', 'punti a giornata in più con tutte le mosse (stima, già ricalcolati sulla rosa cambiata)'] : ['Nessuna mossa vale almeno 0,05 punti a giornata.'], [],
    ...mkPlanX(R),
    ['TUOI REPARTI', 'Forza (posto su ' + TEAMS.length + ')', 'Lunghezza', 'Riserve che giocano sempre', 'Da rinforzare', 'Note'],
    ...['P', 'D', 'C', 'A'].map(r => { const g = R.diag.find(z => z.r == r), o = d.out.find(z => z.r == r); return [DS_RP[r], g.rk, o.lv == 'corta' ? 'corta' : o.lv == 'lunga' ? 'lunga' : 'ok', o.s, weak.has(r) ? 'SÌ' : '', g.notes.join('; ')] }),
    ...(CMB ? [] : [['Giocare con un uomo in meno', Math.round(d.ten * 100) + '% delle giornate', 'media lega ' + Math.round(d.tenAvg * 100) + '%']]), [],
    ['Come leggere: le mosse sono in ordine; ognuna toglie un giocatore diverso e il guadagno tiene conto delle mosse prima. «Offri fino a» divide i tuoi crediti tra le mosse in base a quanto valgono. «Chi può offrire di più» = squadre con più crediti di quella cifra (tra parentesi i loro crediti, stimati dalle rose). Se il primo lo prende un altro, passa alla 2ª o 3ª scelta. Punti e valori sono stime dell’app' + (mkOn() ? ' e tengono conto del rischio che un giocatore cambi squadra o vada all’estero (foglio «Mercato di gennaio»)' : '') + '.']];
  /* svincolati */
  const prio = x => x.g >= .25 && x.q >= .6 ? 'Alta' : x.g >= .08 ? 'Media' : 'Bassa';
  const svH = ['Priorità', 'Ruolo', 'Giocatore', 'Squadra', 'Partite a voto', 'Minuti', 'Fantamedia', 'Gol', 'Assist', 'xG', 'Voto atteso (stima)', 'Punti in più a giornata (stima)', 'Al posto di', 'Infortunio', 'Mercato di gennaio (stima)'];
  const sv = cand.map(x => { const xg = XGD[x.i] || [];
    return [prio(x), RN[x.r], x.n, x.t, (x.lg[3] || 0) + ' su ' + Math.round(dsTG(x.t)) + ' (' + pctS(x.q) + ')', xg[0] || '', r2(FMR(x.lg)), x.r == 'P' ? '' : x.lg[4], x.lg[5], r2(xg[1]), r2(x.b), r2(x.g), x.best ? x.best.y.n : '', dsInjTxt(x.n, x.st), mkOn() ? x.st == 'assente' ? 'non è nelle probabili: forse in partenza' : mkTxt(x.n) : ''] });
  /* la mia rosa */
  const xi = new Set((typeof ME != 'undefined' && ME.xi || []).map(p => p.n));
  const myH = ['Consiglio', 'Ruolo', 'Giocatore', 'Squadra', 'Costo asta', 'Partite a voto', 'Fantamedia', 'Voto atteso (stima)', 'Punti persi a giornata se lo togli (stima)', 'Titolare ora', 'Miglior svincolato al suo posto (se lo cambi solo lui)', 'Infortunio', 'Mercato di gennaio (stima)'];
  const my = mine.slice().sort((a, b) => 'PDCA'.indexOf(a.r) - 'PDCA'.indexOf(b.r) || b.v - a.v).map(x => {
    const marg = V0 - dsTeamVal(mine.filter(z => z !== x)), p = x.p; let sw = null;
    cand.forEach(c => { if (c.r != x.r) return; const g = dsSwap(S, [x], [c]) - V0; if (!sw || g > sw.g) sw = { c, g } });
    const pk = plan.findIndex(m => m.y === x), keep = mkGone(x.n) && pk < 0 ? 'Svincola: ha lasciato la Serie A' : MUST.includes(x.n) && !mkGone(x.n) ? 'Tieni (sempre titolare)' : pk >= 0 ? 'Svincola: mossa ' + (pk + 1) + ' → ' + plan[pk].x.n : marg >= .15 ? 'Tieni' : marg >= .05 ? 'Valuta' : 'Si può lasciare';
    return [keep, RN[x.r], x.n, p.t || '', p.cost || '', (p.pres || 0) + ' su ' + Math.round(dsTG(p.t)), r2(p.lg ? FMR(p.lg) : null), r2(x.b), r2(marg), xi.has(x.n) ? 'sì' : '',
      sw && sw.g >= .05 ? sw.c.n + ' (+' + r2(sw.g) + ')' : '', dsInjTxt(x.n, p.st), mkOn() ? mkTxt(x.n) : ''] });
  /* rivali */
  const St = standings();
  const riv = TEAMS.map(t => { const rk = ['P', 'D', 'C', 'A'].map(r => R.rank(t, r)), w = ['P', 'D', 'C', 'A'][rk.indexOf(Math.max(...rk))], s = St.find(z => z.t == t) || {};
    return [t, St.indexOf(s) + 1, s.pt || 0, CR.c[t], r2(R.val[t]), ...rk, DS_RP[w], t == MY ? '(tu)' : 'probabile concorrente su un ' + DS_R1[w]] }).sort((a, b) => a[1] - b[1]);
  const rivH = ['Squadra', 'Posizione', 'Punti', 'Crediti (stima)', 'Valore rosa a giornata (stima)', 'Porta (posto)', 'Difesa (posto)', 'Centrocampo (posto)', 'Attacco (posto)', 'Reparto più debole', 'All’asta'];
  return { piano, sv: [svH, ...sv], my: [myH, ...my], riv: [rivH, ...riv], mkt: mkSheet(R), plan, cr: myCr } }

async function dsExcel() {
  try {
    xtoast('Preparo l’Excel…'); await loadXLSX(); const D = dsAstaData(), wb = XLSX.utils.book_new();
    const add = (rows, name, w, filt) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = w.map(c => ({ wch: c })); if (filt) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }; XLSX.utils.book_append_sheet(wb, ws, name) };
    add(D.piano, 'Piano d’asta', [22, 15, 16, 18, 13, 12, 11, 14, 12, 44, 22, 22, 36]);
    add(D.sv, 'Svincolati', [9, 15, 22, 13, 16, 8, 10, 6, 7, 6, 11, 12, 18, 36, 34], true);
    if (D.mkt) add(D.mkt, 'Mercato di gennaio', [22, 16, 9, 14, 9, 18, 18, 70, 40]);
    add(D.my, 'La mia rosa', [24, 15, 20, 13, 9, 12, 10, 11, 14, 10, 26, 36, 34], true);
    add(D.riv, 'Rivali', [24, 9, 7, 10, 12, 10, 10, 12, 10, 16, 36], true);
    const name = 'asta-' + nz(MY).replace(/ /g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.xlsx', F = plug('Filesystem'), S = plug('Share');
    if (isNative() && F && S) {
      const data = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }), r = await F.writeFile({ path: name, data, directory: 'CACHE' });
      try { await S.share({ title: 'Asta di riparazione', files: [r.uri] }) } catch (e) { if (!String(e && e.message).match(/cancel/i)) throw e } return }
    XLSX.writeFile(wb, name) } catch (e) { xtoast('Excel non riuscito: ' + (e.message || e)) } }
