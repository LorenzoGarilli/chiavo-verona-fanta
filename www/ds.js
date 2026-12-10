/* ds.js — il Direttore sportivo.
   Valuta le rose di tutte le squadre e propone: diagnosi per reparto, svincolati che servono davvero,
   scambi vantaggiosi per entrambi, chi vendere, e un piano della settimana.
   Unità di misura: punti attesi a giornata (stessa base del resto dell'app: tech().neu pesato per le presenze).
   Tutto è una stima: lo dice anche la scheda. */

const DS_DEPTH = .15;            /* peso delle riserve (giornate in cui un titolare salta) */
const DS_NEED = { P: 1, D: 3, C: 4, A: 3 };
const DS_R1 = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
const DS_RP = { P: 'Porta', D: 'Difesa', C: 'Centrocampo', A: 'Attacco' };
let DSR = null;                  /* risultato in cache: si ricalcola quando cambiano i dati */

/* valore stagionale di un giocatore in rosa */
/* disponibilità per il RESTO DELLA STAGIONE (stessa misura per tutte le squadre).
   Base: quanto ha giocato finora. Gli stati di questa settimana (dubbio, ballottaggio, squalifica) NON contano:
   valgono una giornata, non la stagione. Le % di fantacalcio.it qui non si usano: ci sono solo per te e l'avversario.
   - titolare: almeno 0,9 (chi ha saltato partite a inizio stagione ma ora gioca non va punito)
   - riserva: metà delle sue presenze · infortunato (non lungo): 0,7 delle presenze · infortunio lungo: 0 */
const dsGP = () => Math.max(1, ...LG.map(r => r[3] || 0)) * .9;
const dsPR = pres => Math.min(1, (pres || 0) / dsGP());
const dsAvN = (n, st, pres) => LONG.includes(n) ? 0 : st == 'titolare' ? Math.max(.9, dsPR(pres)) : st == 'riserva' ? .5 * dsPR(pres) : st == 'infortunato' ? .7 * dsPR(pres) : dsPR(pres);
const dsAv = q => dsAvN(q.n, q.st, q.pres);
/* equilibrio di uno scambio: quanto vale ciò che dai rispetto a ciò che chiedi (1 = alla pari). Un altro allenatore guarda anche questo, non solo i suoi punti. */
const dsFM = xs => xs.reduce((s, x) => s + (x.p && x.p.lg ? FMR(x.p.lg) : 6), 0) / xs.length;
/* mai cedere chi ha una fantamedia chiaramente più alta di chi arriva */
const dsFMok = (gv, rc) => dsFM(rc) >= dsFM(gv) - .15;
const dsFair = (gv, rc) => gv.reduce((s, x) => s + x.v, 0) / Math.max(.01, rc.reduce((s, x) => s + x.v, 0));
const dsV = q => q.base * dsAv(q);
/* valore di una rosa: miglior modulo possibile + un po' di peso alle riserve */
function dsTeamVal(list) {
  const by = { P: [], D: [], C: [], A: [] }; list.forEach(x => by[x.r] && by[x.r].push(Math.max(0, x.v)));
  for (const r in by) by[r].sort((a, b) => b - a);
  const top = (r, k) => by[r].slice(0, k).reduce((s, v) => s + v, 0), nxt = (r, k, m) => by[r].slice(k, k + m).reduce((s, v) => s + v, 0);
  let best = -1, bk = null;
  for (const k in FORM) { const [d, c, a] = FORM[k], s = top('P', 1) + top('D', d) + top('C', c) + top('A', a); if (s > best) { best = s; bk = [d, c, a] } }
  return best + DS_DEPTH * (nxt('P', 1, 1) + nxt('D', bk[0], 2) + nxt('C', bk[1], 2) + nxt('A', bk[2], 2)) }

function dsBuild() {
  const T = {}; TEAMS.forEach(t => T[t] = P.filter(p => p.o == t).map(p => ({ n: p.n, r: p.r, v: dsV(p), p, o: t })));
  const val = {}; TEAMS.forEach(t => val[t] = dsTeamVal(T[t]));
  /* forza per reparto: media dei titolari tipo (1 P, 3 D, 4 C, 3 A) */
  const str = {}; TEAMS.forEach(t => { str[t] = {}; for (const r in DS_NEED) { const a = T[t].filter(x => x.r == r).map(x => x.v).sort((x, y) => y - x).slice(0, DS_NEED[r]); str[t][r] = a.reduce((s, v) => s + v, 0) / DS_NEED[r] } });
  const rank = (t, r) => 1 + TEAMS.filter(u => str[u][r] > str[t][r]).length;
  const mine = T[MY], V0 = val[MY];

  /* --- 1. diagnosi --- */
  const diag = ['P', 'D', 'C', 'A'].map(r => {
    const rk = rank(MY, r), L = mine.filter(x => x.r == r).sort((a, b) => b.v - a.v), avgStart = TEAMS.reduce((s, t) => s + str[t][r], 0) / TEAMS.length;
    const good = L.filter(x => x.v >= avgStart * .92), notes = [];
    const need = r == 'P' ? 1 : r == 'D' ? 4 : r == 'C' ? 4 : 2;
    if (good.length < need) notes.push(good.length ? `solo ${good.length} sopra la media della lega` : 'nessuno sopra la media della lega');
    else if (good.length >= need + 2) notes.push(`${good.length - need} buoni in più: merce di scambio`);
    const inj = L.filter(x => LONG.includes(x.n)); if (inj.length) notes.push('fuori a lungo: ' + inj.map(x => sn(x.n)).join(', '));
    return { r, rk, lv: rk <= 3 ? 'forte' : rk <= 7 ? 'nella media' : 'debole', notes, avg: avgStart } });
  const weakR = diag.slice().sort((a, b) => b.rk - a.rk)[0];

  /* --- 2. svincolati utili --- */
  const free = LG.map((p, i) => ({ i, p })).filter(x => !USED.has(x.i) && x.p[3] >= 3 && !LONG.includes(x.p[0]) && !outNews(x.p) && (INJN[x.p[0]] != 'infortunato' && INJN[x.p[0]] != 'squalificato'))
    .map(x => { const p = x.p, Tq = tech(p[2], p, x.i, p[1], null), l = (p[8] || []).slice(-3), fo = l.length >= 2 ? l.reduce((s, v) => s + Math.min(v, 12), 0) / l.length : null;
      return { n: p[0], t: p[1], r: p[2], v: Tq.neu * dsAvN(p[0], INJN[p[0]], p[3]), lg: p, fo, fm: FMR(p), pres: p[3], pct: PCT[p[0]] } });
  const fa = [];
  free.forEach(x => {
    let best = null;
    mine.filter(y => y.r == x.r && !MUST.includes(y.n)).forEach(y => {
      const g = dsTeamVal(mine.filter(z => z !== y).concat([x])) - V0; if (!best || g > best.g) best = { g, out: y } });
    if (best && best.g >= .12) fa.push({ x, out: best.out, g: best.g, kind: x.fo != null && x.fo - x.fm >= .5 && x.fo >= 7 ? 'in forma' : x.pres >= 8 && x.fm >= 6.4 ? 'solido' : 'utile' }) });
  /* prima i reparti deboli: chi copre un buco vale di più di un'altra alternativa dove sei già forte */
  const rkMy = {}; ['P', 'D', 'C', 'A'].forEach(r => rkMy[r] = rank(MY, r));
  fa.forEach(m => { const k = rkMy[m.x.r]; m.sc = m.g * (k >= 6 ? 1.3 : k <= 2 ? .75 : 1); m.weak = k >= 6 });
  fa.sort((a, b) => b.sc - a.sc);
  const faTop = []; const usedOut = new Set();
  for (const m of fa) { if (faTop.length >= 5) break; if (usedOut.has(m.out.n) && faTop.length >= 3) continue; faTop.push(m); usedOut.add(m.out.n) }

  /* --- 3. scambi (1 per 1 e 2 per 2, stessi ruoli: le rose di Leghe hanno un numero fisso per ruolo) --- */
  const S = standings(), pos = t => S.findIndex(s => s.t == t) + 1, myPos = pos(MY), myPt = (S.find(s => s.t == MY) || {}).pt || 0;
  const rival = t => { const s = S.find(x => x.t == t); return s && (Math.abs(s.pt - myPt) <= 4 || pos(t) <= 3) };
  const trades = [];
  const give1 = mine.filter(x => !MUST.includes(x.n) && x.v > 0);
  TEAMS.filter(t => t != MY).forEach(t => {
    const his = T[t], H0 = val[t], get = his.filter(x => x.v > 0 && !LONG.includes(x.n));
    const evalT = (gv, rc) => {
      const me2 = mine.filter(x => !gv.includes(x)).concat(rc.map(x => ({ ...x, o: MY }))), hi2 = his.filter(x => !rc.includes(x)).concat(gv.map(x => ({ ...x, o: t })));
      return { gm: dsTeamVal(me2) - V0, gt: dsTeamVal(hi2) - H0 } };
    for (const b of get) for (const a of give1) {
      if (a.r != b.r) continue;
      const e = evalT([a], [b]); if (e.gm >= .15 && e.gt >= -.05 && dsFair([a], [b]) >= .9 && dsFMok([a], [b])) trades.push({ t, give: [a], get: [b], ...e }) }
    /* 2 per 2: due dei miei che servono meno, per due suoi */
    const spare = give1.filter(x => dsTeamVal(mine.filter(z => z !== x)) - V0 > -.35).sort((a, b) => b.v - a.v).slice(0, 8);
    const hisTop = get.slice().sort((a, b) => b.v - a.v).slice(0, 12), key2 = (x, y) => [x.r, y.r].sort().join('');
    for (let i = 0; i < spare.length; i++) for (let j = i + 1; j < spare.length; j++) {
      const k = key2(spare[i], spare[j]);
      for (let u = 0; u < hisTop.length; u++) for (let w = u + 1; w < hisTop.length; w++) {
        if (key2(hisTop[u], hisTop[w]) != k) continue;
        const e = evalT([spare[i], spare[j]], [hisTop[u], hisTop[w]]); if (e.gm >= .25 && e.gt >= 0 && dsFair([spare[i], spare[j]], [hisTop[u], hisTop[w]]) >= .9 && dsFMok([spare[i], spare[j]], [hisTop[u], hisTop[w]])) trades.push({ t, give: [spare[i], spare[j]], get: [hisTop[u], hisTop[w]], ...e }) } } });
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

  DSR = { diag, weakR, faTop, trTop, sell, V0, str, rank, T, val, ts: Date.now() };
  return DSR }

/* impatto sulla stagione (podio) delle mosse migliori: simulazioni con gli stessi numeri casuali */
function dsSeason(gm, am) { const s = season(gm * .6, 1200, am).find(o => o.t == MY); return s }
function dsPlan(R) {
  if (!SEAS) SEAS = season(0); const base = SEAS.find(o => o.t == MY);
  const fa = R.faTop[0], tr = R.trTop.find(x => !fa || !x.give.some(g => g.n == fa.out.n));
  if (!fa && !tr) return null;
  const gm = (fa ? fa.g : 0) + (tr ? tr.gm : 0), am = tr ? { [tr.t]: tr.gt * .6 } : null, s = dsSeason(gm, am);
  return { fa, tr, gm, base, s } }

/* ---------- vista ---------- */
const dsPc = v => Math.round(v * 100) + '%';
const dsN = x => `<b>${xesc(sn(x.n))}</b>`;
function dsMsg(x) {
  const gv = x.give.map(g => `${g.n} (${DS_R1[g.r]}${g.p.lg ? ', fantamedia ' + f(FMR(g.p.lg), 2) : ''})`).join(' e '), gt = x.get.map(g => g.n).join(' e ');
  const need = R => { const w = ['P', 'D', 'C', 'A'].map(r => ({ r, k: DSR.rank(x.t, r) })).sort((a, b) => b.k - a.k)[0]; return w ? DS_RP[w.r].toLowerCase() : '' };
  return `Ciao! Ti propongo uno scambio: io ti do ${gv}, tu mi dai ${gt}. Ti sistema ${need()}, che è il reparto dove hai più margine. Che dici?` }
async function dsShare(i) {
  const x = DSR.trTop[i]; if (!x) return; const text = dsMsg(x), S = plug('Share');
  if (isNative() && S) { try { await S.share({ text, dialogTitle: 'Proponi lo scambio' }); return } catch (e) { if (String(e && e.message).match(/cancel/i)) return } }
  try { await navigator.clipboard.writeText(text); xtoast('Messaggio copiato: incollalo su WhatsApp') } catch (e) { xtoast(text, null, null, 20000) } }

function vDS() {
  const R = DSR && DSR.k == dsKey() ? DSR : Object.assign(dsBuild(), { k: dsKey() }), pl = dsPlan(R), ro = LS.get('ro_up', null);
  const bar = r => `<span class="dsrk"><u style="width:${Math.round((11 - r.rk) / 10 * 100)}%"></u></span>`;
  const head = ttl('LA ROSA PER IL RESTO DELLA STAGIONE', 'Direttore sportivo');
  const plan = pl ? `<div class="lbl">IL PIANO DEL DS</div><div class="dk"><div class="dsplan">${[
      pl.fa ? `Prendi ${dsN(pl.fa.x)} dagli svincolati al posto di ${dsN(pl.fa.out)}` : '',
      pl.tr ? `${pl.fa ? 'e proponi' : 'Proponi'} a <b>${xesc(pl.tr.t)}</b>: ${pl.tr.give.map(dsN).join(' + ')} per ${pl.tr.get.map(dsN).join(' + ')}` : ''].filter(Boolean).join(' ')}.</div>
      <div class="dsnum"><div><small>Punti a giornata</small><b>+${f(pl.gm, 1)}</b></div><div><small>Podio</small><b>${dsPc(pl.base.top3)} → <span style="color:var(--acc2,#4C8DFF)">${dsPc(pl.s.top3)}</span></b></div></div></div>` : '';
  const diag = `<div class="lbl">LA TUA ROSA, REPARTO PER REPARTO</div><div class="card2 lst">${R.diag.map(d => `<div class="dsd"><div class="dsh"><b>${DS_RP[d.r]}</b><span class="pill ${d.lv == 'forte' ? 'k-ok' : d.lv == 'debole' ? 'k-bad' : 'k-mut'}">${d.rk}ª su ${TEAMS.length}</span></div>${bar(d)}${d.notes.length ? `<small>${xesc(d.notes.join(' · '))}</small>` : ''}</div>`).join('')}</div>`;
  const faH = `<div class="lbl">SVINCOLATI CHE TI SERVONO</div>${R.faTop.length ? `<div class="card2 lst">${R.faTop.map(m => `<div class="dsm"><span class="rl">${m.x.r}</span><div class="dmain"><b>${xesc(m.x.n)}</b> <span class="mut">${xesc(m.x.t)}</span><small>${m.weak ? '<b style="color:var(--acc)">Rinforza un tuo reparto debole</b> · ' : ''}Al posto di ${xesc(sn(m.out.n))} · ${m.kind == 'in forma' ? 'in forma: ultimi voti ' + f(m.x.fo, 1) : m.kind == 'solido' ? 'solido: fantamedia ' + f(m.x.fm, 2) + ' in ' + m.x.pres + ' partite' : 'fantamedia ' + f(m.x.fm, 2)}${m.x.pct != null ? ' · titolare al ' + m.x.pct + '%' : ''}</small></div><span class="dg">+${f(m.g, 1)}</span></div>`).join('')}</div><div class="hint">+ = punti attesi a giornata in più per la tua squadra.</div>` : '<div class="card2"><p class="mut" style="margin:0 8px">Nessuno svincolato migliora davvero la tua rosa adesso.</p></div>'}`;
  const trH = `<div class="lbl">SCAMBI DA PROPORRE</div>${R.trTop.length ? R.trTop.map((x, i) => `<div class="card2 dst"><div class="dsh"><b>${xesc(x.t)}</b><span class="pill ${x.acc == 3 ? 'k-ok' : x.acc == 2 ? 'k-mut' : 'k-warn'}">${x.acc == 3 ? 'conviene anche a lui' : x.acc == 2 ? 'alla pari per lui' : 'difficile che accetti'}</span></div>
      <div class="dsx"><div><small>DAI</small>${x.give.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div><span class="ar">→</span><div><small>RICEVI</small>${x.get.map(g => `<div>${dsN(g)} <span class="mut">${g.r}</span></div>`).join('')}</div></div>
      <div class="mut dsmeta">Tu ${sg(x.gm)} punti a giornata · lui ${Math.abs(x.gt) < .05 ? 'pari' : sg(x.gt)}${x.riv ? ' · <b style="color:#E5484D">attenzione: è una tua rivale in classifica</b>' : ''}</div>
      <button class="btn wide" style="margin-top:10px" onclick="dsShare(${i})">Proponi su WhatsApp</button></div>`).join('') : '<div class="card2"><p class="mut" style="margin:0 8px">Questa settimana non trovo scambi che convengano a te e che l’altro avrebbe motivo di accettare.</p></div>'}`;
  const seH = R.sell.length ? `<div class="lbl">DA USARE COME MERCE DI SCAMBIO</div><div class="card2 lst">${R.sell.map(s => `<div class="dsm"><span class="rl">${s.x.r}</span><div class="dmain"><b>${xesc(s.x.n)}</b><small>${xesc(s.why.join(' · '))}</small></div></div>`).join('')}</div>` : '';
  const foot = `<div class="hint" style="margin-top:16px">Sono stime sulle rose ${ro ? 'caricate il ' + new Date(ro.ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : 'del file iniziale'}. Dopo un acquisto o uno scambio vero carica l’Excel delle rose da ↻ Aggiorna, altrimenti il DS ragiona su rose vecchie. Svincolati e scambi si fanno quando la tua lega apre il mercato.</div>
    <button class="lk ctr" onclick="go('x','r')">Tutte le analisi della rosa</button>`;
  return head + plan + diag + faH + trH + seH + foot }
const dsKey = () => [CURG, VUPD, DUPD, MUST.join(), (LS.get('ro_up', null) || {}).ts || 0].join('|');

(function () {
  const s = document.createElement('style');
  s.textContent = `
.dsplan{font-size:17px;line-height:1.45;color:#fff}.dsplan b{color:#fff}
.dsnum{display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid #ffffff22}.dsnum div{flex:1}.dsnum small{display:block;color:#ffffffa0;font-size:12px}.dsnum b{font:700 24px/1.2 "Barlow Condensed",sans-serif;color:#fff}
.dsd{padding:10px 8px;border-bottom:1px solid var(--line)}.dsd:last-child{border:0}.dsd small{display:block;color:var(--mut);margin-top:4px}
.dsh{display:flex;justify-content:space-between;align-items:center;gap:8px}
.dsrk{display:block;height:6px;border-radius:3px;background:var(--line);margin-top:8px;overflow:hidden}.dsrk u{display:block;height:100%;background:var(--acc,#123E85);border-radius:3px}
.dsm{display:flex;align-items:center;gap:12px;padding:10px 8px;border-bottom:1px solid var(--line)}.dsm:last-child{border:0}
.dsm .rl{width:28px;height:28px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-size:12px;font-weight:600;flex:none}
.dsm .dmain{flex:1;min-width:0}.dsm small{display:block;color:var(--mut);font-size:12.5px;line-height:1.35}
.dsm .dg{font:700 20px "Barlow Condensed",sans-serif;color:#30A46C}
.dst{margin-bottom:10px;padding:16px}.dsx{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:10px}
.dsx small{display:block;color:var(--mut);font-size:11px;letter-spacing:.04em}.dsx .ar{font-size:20px;color:var(--mut)}.dsx>div:last-child{text-align:right}
.dsmeta{margin-top:10px;font-size:13px}`;
  document.head.appendChild(s) })();
