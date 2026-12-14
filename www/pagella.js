/* pagella.js — la pagella del modello.
   Prima della chiusura salva da sola la previsione della giornata (punti, esito, modificatore, giocatori);
   dopo la chiusura salva i voti veri; a fine giornata confronta le due cose.
   Tutto in localStorage.pagella = { <giornata>: { pred:{...}, real:{...} } } (entra nel backup). */

const PG_KEY = 'pagella';
const pgLoad = () => xget(PG_KEY, {});
const pgFv = n => { const x = VOTES[n]; return x && x.fv != null ? x.fv : null };

/* modificatore reale, con le stesse regole della simulazione (portiere + 3 migliori difensori a voto, almeno 4 difensori schierati) */
function pgReal(xi, bench) {
  const S = partial(xi, bench), pl = xi.filter(p => pgFv(p.n) != null);
  S.subs.forEach(s => { const q = bench.find(b => b.n == s.split(' per ')[0]); if (q) pl.push(q) });
  const nd = xi.filter(p => p.r == 'D').length, gk = pl.find(p => p.r == 'P'), gv = gk && VOTES[gk.n].v,
    dv = pl.filter(p => p.r == 'D').map(p => VOTES[p.n].v).filter(v => v != null).sort((a, b) => b - a);
  let m = 0;
  if (RULES.mod && nd >= 4 && gv != null && dv.length >= 3) { const av = (gv + dv[0] + dv[1] + dv[2]) / 4; MODS.forEach(([q, v]) => { if (av >= q) m = v }) }
  return { s: S.s, m, tot: S.s + m, n: S.n, subs: S.subs.slice(), sv: xi.filter(p => typeof noVote == 'function' && noVote(p)).map(p => p.n) } }

function pgSave() {
  try {
    if (typeof ME == 'undefined') return; if (!sim) runSim();
    const D = pgLoad(), g = CURG, now = Date.now(), e = D[g] || {};
    if (now < DEADLINE) {
      e.pred = { ts: now, opn, mod, ma: sim.ma, mo: sim.mo, w: sim.w, d: sim.d, md: sim.mod, sc: sim.sc && sim.sc[0] ? [sim.sc[0][0], sim.sc[0][1]] : null,
        xi: ME.xi.map(p => [p.n, p.r, +p.xp.toFixed(2), +p.pv.toFixed(2)]), bench: ME.bench.map(p => p.n),
        op: OP.xi.map(p => [p.n, p.r, +p.xp.toFixed(2)]), opVera: !!(LUX && LUX.op) };
    } else if (e.pred && Object.keys(VOTES).length && ME.xi.some(p => pgFv(p.n) != null)) {
      const me = pgReal(ME.xi, ME.bench), op = pgReal(OP.xi, OP.bench);
      e.real = { ts: now, fin: now > END.getTime(), me, op, opVera: !!(LUX && LUX.op),
        fv: Object.fromEntries([...ME.xi, ...ME.bench].map(p => [p.n, pgFv(p.n)]).filter(x => x[1] != null)),
        xi: ME.xi.map(p => p.n), bench: ME.bench.map(p => [p.n, p.r]) };
    } else return;
    D[g] = e; xset(PG_KEY, D);
  } catch (err) { } }

/* risultato vero: prima quello ufficiale inserito in Classifica, altrimenti quello calcolato coi voti */
function pgEsito(g, e) {
  const m = CAL.find(x => x.g == g && (x.h == MY || x.a == MY) && x.ok && x.hs != null);
  const me = m ? (m.h == MY ? m.hs : m.as) : e.real.me.tot, op = m ? (m.h == MY ? m.as : m.hs) : e.real.op.tot;
  const a = gol(me), b = gol(op);
  return { me, op, a, b, k: a > b ? 'w' : a == b ? 'd' : 'l', uff: !!m } }

/* risultato previsto in gol: il più probabile della simulazione; per le previsioni salvate prima del 14/12 lo ricavo dai punti attesi */
function pgSc(p) { if (!p) return null; if (p.sc && p.sc[0]) return { s: String(p.sc[0]).replace(/\s*[-–]\s*/, '-'), pr: p.sc[1] };
  return p.ma != null && p.mo != null ? { s: gol(p.ma) + '-' + gol(p.mo), pr: null } : null }
function pgRound(g, e) {
  const p = e.pred, r = e.real, E = pgEsito(g, e), pr = { w: p.w, d: p.d, l: Math.max(0, 1 - p.w - p.d) }[E.k];
  const lab = { w: 'Vinta', d: 'Pareggiata', l: 'Persa' }[E.k], pc = v => Math.round(v * 100) + '%';
  const xp = Object.fromEntries(p.xi.map(x => [x[0], x[2]]));
  const dif = r.xi.filter(n => r.fv[n] != null && xp[n] != null).map(n => ({ n, d: r.fv[n] - xp[n], fv: r.fv[n] })).sort((a, b) => b.d - a.d);
  const up = dif.filter(x => x.d >= 1).slice(0, 2), dn = dif.filter(x => x.d <= -1).slice(-2).reverse();
  /* in panchina qualcuno ha fatto meglio del peggiore titolare dello stesso ruolo? */
  const miss = r.bench.map(([n, ro]) => ({ n, ro, fv: r.fv[n] })).filter(x => x.fv != null).map(x => {
    const w = r.xi.filter(n => r.fv[n] != null && (p.xi.find(y => y[0] == n) || [])[1] == x.ro).sort((a, b) => r.fv[a] - r.fv[b])[0];
    return w && x.fv - r.fv[w] >= 1.5 ? { ...x, w, g: x.fv - r.fv[w] } : null }).filter(Boolean).sort((a, b) => b.g - a.g)[0];
  const ln = (k, a, b, dv) => `<div class="pgl"><span>${k}</span><span class="mut">${a}</span><b>${b}${dv == null ? '' : `<small class="pgd">${dv >= 0 ? '+' : ''}${f(dv, 1)}</small>`}</b></div>`;
  return `<div class="card2 pgc"><div class="dsh"><b>Giornata ${g} · ${xesc(p.opn)}</b><span class="pill ${E.k == 'w' ? 'k-ok' : E.k == 'l' ? 'k-bad' : 'k-mut'}">${lab} ${E.a}-${E.b}</span></div>
    ${r.fin ? '' : '<div class="mut" style="margin:6px 0 0">Giornata in corso: la pagella diventa definitiva alla fine.</div>'}
    <div class="pgg"><div class="pgl pgh"><span></span><span>previsto</span><b>fatto</b></div>
    ${ln('Tuoi punti', f(p.ma), f(E.me), E.me - p.ma)}
    ${ln('Suoi punti', f(p.mo), f(E.op) + (E.uff || r.opVera ? '' : '*'), E.op - p.mo)}
    ${(() => { const q = pgSc(p); return q ? ln('Risultato', q.s.replace('-', ' – '), E.a + ' – ' + E.b, null) : '' })()}
    ${ln('Modificatore', '+' + f(p.md), '+' + r.me.m, null)}
    ${ln('Esito', `${pc(p.w)} / ${pc(p.d)} / ${pc(1 - p.w - p.d)}`, lab, null)}</div>
    <div class="pgv">${pr >= .45 ? 'Il modello l’aveva vista giusta.' : pr >= .3 ? 'Risultato tra quelli possibili.' : 'Sorpresa: il modello dava questo risultato solo al ' + pc(pr) + '.'}</div>
    ${up.length || dn.length ? `<div class="pgs">${up.map(x => `<span class="pgp up">${xesc(sn(x.n))} ${f(x.fv)} <small>+${f(x.d)}</small></span>`).join('')}${dn.map(x => `<span class="pgp dn">${xesc(sn(x.n))} ${f(x.fv)} <small>${f(x.d)}</small></span>`).join('')}</div>` : ''}
    ${miss ? `<div class="mut" style="margin-top:8px">In panchina ${xesc(sn(miss.n))} ha preso ${f(miss.fv)}, ${xesc(sn(miss.w))} ${f(r.fv[miss.w])}.</div>` : ''}
    ${E.uff || r.opVera ? '' : '<div class="hint" style="margin:6px 0 0">* stima: non hai inserito la sua formazione vera né il risultato.</div>'}</div>` }

function vPag() {
  const D = pgLoad(), G = Object.keys(D).map(Number).filter(g => D[g].pred && D[g].real).sort((a, b) => b - a), F = G.filter(g => D[g].real.fin);
  const empty = `<div class="card2"><p style="margin:4px 8px 0;font-weight:600">La prima pagella arriva a fine giornata ${D[CURG] && D[CURG].pred ? CURG : CURG + (Date.now() < DEADLINE ? '' : 1)}</p><p class="mut" style="margin:6px 8px 4px">Prima della chiusura l’app salva da sola cosa prevede (punti, esito, modificatore, voti dei tuoi). A fine giornata lo confronta con com’è andata davvero. Basta aprire l’app almeno una volta prima della chiusura.</p></div>`;
  if (!G.length) return `<div class="lbl" style="margin-top:6px">PAGELLA DEL MODELLO</div>` + empty;
  return `<div class="lbl" style="margin-top:6px">PAGELLA DEL MODELLO</div>${pgSum(D, F)}<div class="lbl">GIORNATA PER GIORNATA</div>${G.map(g => pgRound(g, D[g])).join('')}
    ${D[CURG] && D[CURG].real ? '' : `<div class="hint">Giornata ${CURG}: previsione ${D[CURG] && D[CURG].pred ? 'salvata, aspetto i voti' : 'ancora da salvare (apri l’app prima della chiusura)'}.</div>`}` }

/* riassunto della pagella sulle giornate finite (lo usa anche lo Storico) */
function pgSum(D, F) {
  let sum = '';
  if (F.length) {
    const R = F.map(g => ({ e: D[g], E: pgEsito(g, D[g]) })), n = R.length, av = a => a.reduce((s, v) => s + v, 0) / n;
    const err = av(R.map(x => Math.abs(x.E.me - x.e.pred.ma))), bias = av(R.map(x => x.E.me - x.e.pred.ma));
    const pTrue = av(R.map(x => ({ w: x.e.pred.w, d: x.e.pred.d, l: Math.max(0, 1 - x.e.pred.w - x.e.pred.d) })[x.E.k]));
    const mdP = av(R.map(x => x.e.pred.md)), mdR = av(R.map(x => x.e.real.me.m));
    const sg = v => (v >= 0 ? '+' : '−') + f(Math.abs(v), 1), one = n == 1, r0 = R[0];
    const ek = { w: 'alla vittoria', d: 'al pareggio', l: 'alla sconfitta' }, pc = Math.round(pTrue * 100);
    const row = (t, v, s) => `<div class="pgq"><div class="pgq1"><span>${t}</span><b>${v}</b></div><small>${s}</small></div>`;
    const ptsV = one ? `${f(r0.e.pred.ma, 1)} → ${f(r0.E.me, 1)}` : `±${f(err, 1)}`;
    const ptsS = one ? (Math.abs(bias) < 1.5 ? 'Previsti → fatti: quasi uguali.' : `Previsti → fatti: ${f(Math.abs(bias), 1)} punti ${bias > 0 ? 'in più' : 'in meno'} del previsto.`)
      : `Errore medio tra punti previsti e fatti. In media fai ${f(Math.abs(bias), 1)} punti ${bias >= 0 ? 'in più' : 'in meno'} del previsto.`;
    const resS = one ? `La probabilità che dava ${ek[r0.E.k]}, cioè a come è finita. Più è alta, più ci aveva visto giusto (a caso sarebbe 33%).`
      : `In media, la probabilità che dava al risultato poi uscito. Più è alta, meglio indovina (a caso sarebbe 33%).`;
    const modV = one ? `${sg(mdP)} → ${mdR > 0 ? '+' + f(mdR, 1) : '0'}` : `${sg(mdP)} → ${sg(mdR)}`;
    const modS = one ? (mdR > 0 ? 'Bonus difesa previsto e preso.' : 'Il bonus difesa era previsto, ma non è scattato.') : 'Bonus difesa previsto e preso, in media a giornata.';
    sum = `<div class="dk pgbox"><div class="pgt">Quanto ci ha preso l'app${one ? ` <span>giornata ${F[0]}</span>` : ` <span>su ${n} giornate</span>`}</div>
      ${row('I tuoi punti', ptsV, ptsS)}
      ${row('Il risultato', pc + '%', resS)}
      ${row('Modificatore difesa', modV, modS)}
      ${n < 5 ? '<div class="pgn">Servono più giornate per giudicare: per ora è solo un primo segnale.</div>' : ''}</div>`;
  }
  return sum }

(function () {
  const s = document.createElement('style');
  s.textContent = `
.pgc{margin-bottom:10px;padding:16px}.pgg{margin-top:12px}
.pgd{display:block;font-size:11px;font-weight:500;color:var(--mut)}.pgl{display:grid;grid-template-columns:1fr auto 76px;gap:10px;align-items:baseline;padding:7px 0;border-top:1px solid var(--line)}.pgl:first-child{border:0}
.pgl b{text-align:right;font-variant-numeric:tabular-nums}.pgl .mut{font-variant-numeric:tabular-nums}.pgh{font-size:11px;color:var(--mut);letter-spacing:.04em;text-transform:uppercase;padding-bottom:2px}.pgh b{font-weight:600}
.pgok{color:var(--ok,#1C8A4C)}.pgno{color:var(--bad,#C2372B)}.pgv{margin-top:10px;font-size:14px}
.pgs{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.pgp{font-size:13px;padding:5px 10px;border-radius:999px;background:var(--soft,#EEF1F6)}.pgp small{font-weight:700}.pgp.up small{color:var(--ok,#1C8A4C)}.pgp.dn small{color:var(--bad,#C2372B)}
.pgbox{padding:18px;gap:0}.pgt{font-size:17px;font-weight:700;margin-bottom:6px}.pgt span{font-size:13px;font-weight:500;opacity:.65;margin-left:4px}.pgq{padding:12px 0;border-top:1px solid rgba(255,255,255,.12)}.pgt+.pgq{border-top:0}.pgq1{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:15px;font-weight:600}.pgq1 b{font:700 24px/1.1 "Barlow Condensed",sans-serif;color:var(--acc2,#FFD23F);font-variant-numeric:tabular-nums;white-space:nowrap}.pgq small{display:block;font-size:13px;opacity:.75;line-height:1.35;margin-top:3px}.pgn{font-size:12px;opacity:.65;margin-top:6px}
.pgk{display:grid;grid-template-columns:1fr 1fr;gap:14px 12px}.pgk div{display:flex;flex-direction:column;gap:2px}.pgk b{font:700 26px/1.1 "Barlow Condensed",sans-serif;color:var(--acc2,#FFD23F)}.pgk small{font-size:12px;opacity:.75;line-height:1.3}`;
  document.head.appendChild(s) })();
