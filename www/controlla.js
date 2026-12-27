/* «Controlla la mia formazione»: carichi lo screenshot della formazione che hai messo su Leghe (o usi quella inserita a mano)
   e l'app la confronta con quella consigliata: chi non gioca, panchina in ordine sbagliato, reparti senza un cambio
   che gioca, modulo, scambi che valgono punti. Sono stime (stesso modello del resto dell'app).
   Usa: side, best, modRank, REC, OP, P, LUX, MY, CURG, SIMK, RULES (script principale) e ocrWords/ocrLineup (ocr.js). */

function chkGet() { try { return JSON.parse(localStorage.getItem(LK('chk_g' + CURG))) } catch (e) { return null } }
function chkSet(v) { try { v ? localStorage.setItem(LK('chk_g' + CURG), JSON.stringify(v)) : localStorage.removeItem(LK('chk_g' + CURG)) } catch (e) {} }

/* formazione da controllare: quella letta dallo screenshot, altrimenti quella inserita a mano (LUX.me) */
function chkSrc() { const c = chkGet(); if (c && c.xi && c.xi.length) return Object.assign({ from: 'shot' }, c); return typeof LUX == 'object' && LUX && LUX.me && LUX.me.xi ? { xi: LUX.me.xi, bench: LUX.me.bench || [], from: 'man' } : null }

/* vittorie, pareggi e punti attesi di una formazione contro quella (stimata o vera) dell'avversario: stessi numeri casuali per tutte */
function chkWin(xi, bench) {
  const n = 4000, a = side(xi, n, rng(21), bench), b = side(OP.xi, n, rng(22), OP.bench), g = t => Math.max(0, Math.floor((t - RULES.first) / RULES.step) + 1);
  let w = 0, d = 0, s = 0; for (let i = 0; i < n; i++) { const x = g(a.tot[i]), y = g(b.tot[i]); if (x > y) w++; else if (x == y) d++; s += a.tot[i] }
  return { w: w / n, d: d / n, ev: s / n } }

const CHK_RN = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
function chkEval(src) {
  const mine = P.filter(p => p.o == MY), by = n => mine.find(p => p.n == n);
  const xi = src.xi.map(by).filter(Boolean), bench = (src.bench || []).map(by).filter(Boolean), out = [], pc = v => Math.round(v * 100) + '%', nm = p => sn(p.n);
  const cnt = { P: 0, D: 0, C: 0, A: 0 }; xi.forEach(p => cnt[p.r]++);
  const modU = `${cnt.D}-${cnt.C}-${cnt.A}`, okShape = xi.length == 11 && cnt.P == 1 && typeof FORM == 'object' && FORM[modU];
  const res = { xi, bench, modU, okShape, items: out, lvl: 'ok' };
  if (!okShape) { res.lvl = 'warn'; out.push({ k: 'bad', t: `Ho trovato ${xi.length} titolari${xi.length == 11 ? ` ma il modulo ${modU} non è valido` : ''}: controlla la formazione letta e correggila a mano.` }); return res }
  /* 1. titolari che non giocano o sono a rischio, e chi entra al loro posto (primo dello stesso ruolo in panchina che gioca) */
  const enter = p => { for (const q of bench) if (q.r == p.r && q.pv >= .5) return q; return null };
  xi.forEach(p => {
    const why = p.st == 'infortunato' ? 'infortunato' : p.st == 'squalificato' ? 'squalificato' : p.st == 'assente' ? 'non è nelle probabili formazioni' : 'quasi mai in campo';
    if (p.pv <= .05) { const q = mine.filter(q => q.r == p.r && !xi.includes(q)).sort((a, b) => b.xfp - a.xfp)[0]; out.push({ k: 'bad', t: `<b>${nm(p)}</b> non gioca (${why})${q ? `: metti <b>${nm(q)}</b>` : ''}.` }) }
    else if (p.pv < .6) { const q = enter(p); out.push({ k: q ? 'info' : 'warn', t: `<b>${nm(p)}</b> gioca al ${pc(p.pv)}: ${q ? `se salta entra ${nm(q)} (${pc(q.pv)})` : CMB && p.r != 'P' ? 'può entrare un altro ruolo, cambiando modulo' : `in panchina non c'è un ${CHK_RN[p.r]} che gioca sicuro`}.` }) } });
  /* 2. ordine della panchina: per ogni ruolo il primo che entra dovrebbe essere uno che gioca */
  ['P', 'D', 'C', 'A'].forEach(r => {
    const bq = bench.filter(q => q.r == r); if (!bq.length) return; const f = bq[0], better = bq.slice(1).find(q => q.pv >= .7 && q.xfp > f.xfp + .3);
    if (f.pv < .4 && better && xi.some(p => p.r == r && p.pv < .95)) out.push({ k: 'warn', t: `Panchina: il primo ${CHK_RN[r]} è <b>${nm(f)}</b>, che gioca al ${pc(f.pv)}. Metti prima <b>${nm(better)}</b> (${pc(better.pv)}).` }) });
  /* 3. confronto con la formazione migliore con il tuo modulo e con quella consigliata */
  const NN = { P: 1, D: cnt.D, C: cnt.C, A: cnt.A }, B = best(MY, null, NN), U = chkWin(xi, bench), Bw = chkWin(B.xi, B.bench);
  const R = modRank(), top = R[0], meR = R.find(x => x.k == modU);
  res.U = U; res.B = Bw;
  const inB = B.xi.filter(p => !xi.includes(p)), outU = xi.filter(p => !B.xi.includes(p)), sw = [];
  ['P', 'D', 'C', 'A'].forEach(r => { const a = outU.filter(p => p.r == r).sort((x, y) => x.xfp - y.xfp), b = inB.filter(p => p.r == r).sort((x, y) => y.xfp - x.xfp); a.forEach((p, i) => { if (b[i]) sw.push({ o: p, n: b[i], g: b[i].xfp - p.xfp }) }) });
  /* guadagno vero di ogni scambio: simulazione con lo scambio fatto (chi esce va al suo posto in panchina) */
  sw.forEach(s => { const x2 = xi.map(p => p == s.o ? s.n : p), b2 = bench.map(q => q == s.n ? s.o : q); if (!b2.includes(s.o)) b2.push(s.o); s.g = chkWin(x2, b2).ev - U.ev });
  sw.sort((a, b) => b.g - a.g).slice(0, 3).forEach(s => { if (s.g >= .1 && !out.some(x => x.t.includes(nm(s.o) + '</b> non gioca'))) out.push({ k: s.g >= .4 ? 'warn' : 'info', t: `Metti <b>${nm(s.n)}</b> al posto di <b>${nm(s.o)}</b>: +${f(s.g, 1)} punti attesi.` }) });
  const gain = Bw.ev - U.ev, dw = (Bw.w - U.w) * SIMK;
  if (top && meR && top.k != modU && (top.w - meR.w) >= .02) { const mw = typeof mwAdj == 'function' ? mwAdj(R) : x => x.w; out.push({ k: 'info', t: `Con il <b>${top.k}</b> vinci il ${pc(mw(top))}, con il ${modU} il ${pc(mw(meR))}.` }) }
  res.gain = gain; res.dw = dw;
  res.lvl = out.some(x => x.k == 'bad') || gain >= .6 ? 'bad' : out.some(x => x.k == 'warn') || gain >= .2 ? 'warn' : 'ok';
  return res }

function chkView(src) {
  let E; try { E = chkEval(src) } catch (e) { return `<div class="card2"><p class="mut" style="margin:0 8px">Non riesco a controllarla (${esc2(e.message || 'errore')}).</p></div>` }
  const H = { ok: ['Tutto a posto', 'È la formazione giusta (o quasi): non cambierei niente.', 'ck-ok'], warn: ['Si può migliorare', E.gain >= .05 ? `La formazione consigliata fa +${f(E.gain, 1)} punti attesi (vittoria +${Math.max(0, Math.round(E.dw * 100))}%).` : 'Qualche dettaglio da sistemare.', 'ck-warn'], bad: ['Da cambiare', E.gain >= .05 ? `Così perdi circa ${f(E.gain, 1)} punti attesi (vittoria −${Math.max(0, Math.round(E.dw * 100))}%).` : 'C\'è un errore da correggere.', 'ck-bad'] }[E.lvl];
  const shown = E.items.length ? `<ul class="ckl">${E.items.map(x => `<li class="${x.k}">${x.t}</li>`).join('')}</ul>` : '';
  const who = `<div class="ckw">${src.from == 'shot' ? 'Letta dallo screenshot' : 'Inserita a mano'} · ${E.modU} · ${E.xi.map(p => sn(p.n)).join(', ')}</div>`;
  return `<div class="ck ${H[2]}"><div class="ckh"><span class="ckd"></span><b>${H[0]}</b></div><p>${H[1]}</p>${shown}${who}
    <div class="ckb">${src.from == 'shot' ? `<button class="lk" onclick="chkSave()">Salvala come tua</button>` : ''}<button class="lk" onclick="chkFix()">Correggi</button><button class="lk" onclick="chkClear()">Togli</button></div>
    <div class="hint" style="margin:6px 0 0">Stime del modello, confrontate con la formazione dell'avversario ${LUX && LUX.op ? 'inserita' : 'stimata'}.</div></div>` }

function chkCard() {
  if (Date.now() >= DEADLINE) return ''; const src = chkSrc();
  return `<div class="sh2">Controlla la mia formazione</div>${src ? chkView(src) : '<p class="hint" style="margin:0 4px 4px">Fai uno screenshot della formazione che hai messo su Leghe e caricalo: ti dico se va bene.</p>'}
  ${typeof ocrBtn == 'function' ? ocrBtn('chkShot(this)', src ? '📷 Controlla un altro screenshot' : '📷 Carica lo screenshot della tua formazione') : ''}<div id="chkmsg" class="hint" style="margin:0 4px"></div>` }

/* Formazione: un solo riquadro «Prima di chiudere» al posto di Perché questa formazione + Controlla + Formazione pronta.
   Avvisi senza ripetizioni (un giocatore già citato non torna), il perché delle scelte in un <details>, lo screenshot da controllare. */
/* piano B dei moduli: per i due moduli migliori (se vicini) e per quello in uso, chi entra se salta un titolare incerto.
   Il modulo da solo dice poco quando si decide su un giocatore in dubbio: conta chi lo sostituisce. */
function modPlanB() {
  const R = modRank(); if (!R || R.length < 2) return []; const mw = typeof mwAdj == 'function' ? mwAdj(R) : x => x.w, pc = x => Math.round(mw(x) * 100) + '%';
  const top = R[0], cur = R.find(x => x.k == mod) || top, pref = LS.get('modPref', null), out = [];
  const plan = k => { const F = FORM[k], B = best(MY, null, { P: 1, D: F[0], C: F[1], A: F[2] });
    return B.xi.filter(p => p.pv < .75).sort((a, b) => a.pv - b.pv).slice(0, 2).map(p => { const q = subOf(p, B.bench);
      return `se salta ${sn(p.n)} (${Math.round(p.pv * 100)}%) ${q ? `entra ${sn(q.n)} (${Math.round(q.pv * 100)}%${q.pv < .5 ? ', spesso senza voto' : ''})` : CMB ? 'può entrare un altro ruolo' : 'non entra nessuno di sicuro'}` }) };
  /* 3. hai scelto tu un modulo diverso dal consigliato e perdi qualcosa */
  if (pref && cur.k != top.k && mw(top) - mw(cur) >= .005) {
    const a = plan(top.k), b = plan(cur.k);
    out.push({ k: mw(top) - mw(cur) >= .02 ? 'warn' : 'info', t: `Hai scelto il <b>${cur.k}</b>: con il <b>${top.k}</b> vinci il ${pc(top)} invece del ${pc(cur)}${typeof modNote == 'function' ? modNote(top.k).replace(/^ · (.*)$/, (m, t) => ` (${t.replace(/ · /g, ', ').replace(/ \((.*?) in media\)/, ': $1 in media')})`) : ''}.${a.length || b.length ? ` ${top.k}: ${a.join(', ') || 'nessun titolare incerto'}. ${cur.k}: ${b.join(', ') || 'nessun titolare incerto'}.` : ''} <a href="#" onclick="setMod('auto');return false">Usa il ${top.k}</a>` });
    return out }
  /* 2. i due moduli migliori sono vicini: mostra il piano B di entrambi */
  const alt = R.find(x => x.k != cur.k); if (!alt || Math.abs(mw(alt) - mw(cur)) > .05) return out;
  const a = plan(cur.k), b = plan(alt.k); if (!a.length && !b.length) return out;
  out.push({ k: 'info', t: `<b>${cur.k}</b> (${pc(cur)}): ${a.join(', ') || 'nessun titolare incerto'}. <b>${alt.k}</b> (${pc(alt)}): ${b.join(', ') || 'nessun titolare incerto'}.` });
  return out }

function prepCard() {
  if (Date.now() >= DEADLINE) return '';
  const src = chkSrc(); let E = null; if (src) try { E = chkEval(src) } catch (e) {}
  let PB = []; try { PB = modPlanB() } catch (e) { }
  const R = typeof readyCheck == 'function' ? readyCheck() : [], names = P.filter(p => p.o == MY).map(p => sn(p.n)), said = new Set(), items = [];
  const add = (k, t) => { const plain = t.replace(/<[^>]+>/g, ''), m = names.filter(n => plain.includes(n)); if (m.length && m.every(n => said.has(n))) return; m.forEach(n => said.add(n)); items.push({ k, t }) };
  /* il piano B dei moduli va per primo e i giocatori che cita non si ripetono sotto */
  PB.forEach(x => { const plain = x.t.replace(/<[^>]+>/g, ''); names.filter(n => plain.includes(n)).forEach(n => said.add(n)); items.push(x) });
  if (E) E.items.forEach(x => { if (PB.length && /vinci il/.test(x.t)) return; add(x.k == 'bad' ? 'bad' : x.k == 'warn' ? 'warn' : 'info', x.t) });
  /* 3 o più titolari della stessa squadra di Serie A: vanno bene o male insieme (la simulazione ne tiene conto) */
  try { const C = {}; ME.xi.forEach(p => { if (p.t) (C[p.t] = C[p.t] || []).push(p) });
    Object.entries(C).filter(([, L]) => L.length >= 3).forEach(([t, L]) => { const o = FX[t] && FX[t].opp;
      items.push({ k: 'info', t: `Hai ${L.length} titolari della <b>${esc2(t)}</b>${o ? ' (contro ' + esc2(o) + ')' : ''}: ${L.map(p => sn(p.n)).join(', ')}. Se quella squadra ha una giornata storta, vanno male tutti insieme: il rischio è più alto e ne tengo conto nelle percentuali.` }) }) } catch (e) {}
  /* un tuo giocatore che gioca di solito e sparisce dalle probabili: spesso è mercato, va detto subito */
  P.filter(p => p.o == MY && p.st == 'assente' && (p.pres || 0) >= 5).forEach(p => add('warn', typeof mkGone == 'function' && mkGone(p.n) ? `<b>${esc2(sn(p.n))}</b> ha lasciato la Serie A: non lo conto più.` : `<b>${esc2(sn(p.n))}</b> non è nelle probabili${p.t ? ' (' + esc2(p.t) + ')' : ''}: non lo conto. Controlla se è stato ceduto.`));
  /* un ballottaggio che vale almeno l'1% di vittoria non può stare sotto «Tutto a posto» */
  try { const kk = typeof SIMK != 'undefined' ? SIMK : 1, cons = PB.some(x => /Hai scelto/.test(x.t)),
    /* se sopra c'è già «usa il modulo consigliato», gli scambi che cambiano modulo sarebbero lo stesso consiglio detto due volte */
    B = balPairs().filter(x => x.de * kk >= .01 && !(cons && x.mk)).slice(0, 1);
    B.forEach(x => add('warn', `Metti <b>${sn(x.q.n)}</b> al posto di <b>${sn(x.p.n)}</b>: +${f(Math.round(x.de * kk * 1000) / 10, 1)}% di vittoria${x.mk ? ' (passi al ' + x.mk + ')' : ''}. <button class="lk inl" onclick="balApply(${x.p.i},${x.q.i},${x.mk ? `'${x.mk}'` : 'null'})">Scambia</button>`)) } catch (e) {}
  R.forEach(x => add(x.k == 2 ? 'bad' : x.k == 1 ? 'warn' : 'info', esc2(x.t).replace(/^([^:]+?) (gioca al|è )/, '<b>$1</b> $2')));
  const lv = items.some(x => x.k == 'bad') || (E && E.lvl == 'bad') ? 'bad' : items.some(x => x.k == 'warn') || (E && E.lvl == 'warn') ? 'warn' : 'ok';
  const T = { ok: E ? 'Tutto a posto' : 'Formazione pronta', warn: E ? 'Si può migliorare' : 'Quasi pronta', bad: 'Da sistemare' }[lv];
  const sub = E ? (E.gain >= .05 ? (E.lvl == 'bad' ? `Così perdi circa ${f(E.gain, 1)} punti attesi.` : `La consigliata fa +${f(E.gain, 1)} punti attesi.`) : lv == 'ok' ? 'È la formazione giusta (o quasi).' : 'I giocatori vanno bene, ma guarda qui sotto:')
    : PB.some(x => /Hai scelto/.test(x.t)) ? 'È la migliore con il modulo che hai scelto tu: mettila su Leghe, poi carica lo screenshot e la controllo.'
    : 'È la formazione consigliata: mettila su Leghe, poi carica lo screenshot e la controllo.';
  const why = typeof whyXI == 'function' ? (whyXI().match(/<li>[\s\S]*?<\/li>/g) || []) : [];
  const who = E ? `<div class="ckw">${src.from == 'shot' ? 'Letta dallo screenshot' : 'La tua formazione'} · ${E.modU}</div>
    <div class="ckb">${src.from == 'shot' ? `<button class="lk" onclick="chkSave()">Salvala come tua</button>` : ''}<button class="lk" onclick="chkFix()">Correggi</button><button class="lk" onclick="chkClear()">Togli</button></div>` : '';
  return `<div class="sh2">Prima di chiudere</div><div class="ck ck-${lv}"><div class="ckh"><span class="ckd"></span><b>${T}</b></div><p>${sub}</p>
    ${items.length ? `<ul class="ckl">${items.map(x => `<li class="${x.k}">${x.t}</li>`).join('')}</ul>` : ''}${who}
    ${why.length ? `<details class="ckwhy"><summary>Perché questa formazione</summary><ul>${why.join('')}</ul></details>` : ''}
    ${typeof ocrBtn == 'function' ? ocrBtn('chkShot(this)', src ? '📷 Controlla un altro screenshot' : '📷 Carica lo screenshot da Leghe') : ''}<div id="chkmsg" class="hint" style="margin:0 4px"></div></div>` }

async function chkShot(inp) {
  const fl = inp.files ? [...inp.files] : [], say = t => { const m = document.getElementById('chkmsg'); if (m) m.textContent = t }; if (!fl.length) return;
  try {
    const W = await ocrWords(fl, say), ros = P.filter(p => p.o == MY), L = ocrLineup(W, ros.map(p => p.n), n => (ros.find(p => p.n == n) || {}).r);
    if (!L.xi.length) throw new Error('non ho trovato i tuoi giocatori nell’immagine');
    chkSet({ xi: L.xi, bench: L.bench, ts: Date.now() }); draw();
    setTimeout(() => { const el = document.querySelector('.ck'); el && el.scrollIntoView && el.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, 50) }
  catch (e) { say('Non sono riuscito a leggere lo screenshot (' + (e && e.message || 'errore') + '). Puoi inserirla a mano con «La tua formazione» nella scheda Partita.') }
  finally { if (inp) inp.value = '' } }

/* la salva come «la tua formazione» (la stessa di Partita → La tua formazione): dopo la chiusura il live usa questa */
function chkSave() { const c = chkGet(); if (!c) return; LUX.me = { xi: c.xi, bench: c.bench }; LUX._ts = Date.now(); LS.set('lux_g' + CURG, LUX); try { pushSync('sync/lux', { g: CURG, ts: LUX._ts, op: LUX.op || null, me: LUX.me }) } catch (e) {} chkSet(null); recalc(); draw(); toast('✓ Salvata come la tua formazione') }
/* correggere quella letta: diventa «la tua formazione» e si apre la scheda per sistemarla */
function chkFix() { const c = chkGet(); if (c) { LUX.me = { xi: c.xi, bench: c.bench }; LUX._ts = Date.now(); LS.set('lux_g' + CURG, LUX); chkSet(null) } editLU('me') }
function chkClear() { chkSet(null); draw() }

if (typeof document != 'undefined' && document.createElement) (function () {
  const s = document.createElement('style');
  s.textContent = `.ck{background:var(--card,#fff);border-radius:18px;padding:14px 16px;margin:0 0 8px;border:1.5px solid var(--line,#e5e7ee)}.ck p{margin:4px 0 6px;color:var(--mut,#667)}
.ckh{display:flex;align-items:center;gap:8px;font-size:17px}.ckd{width:10px;height:10px;border-radius:50%;background:#2fb36b}.ck-warn .ckd{background:#f2a516}.ck-bad .ckd{background:#e5484d}
.ck-ok{border-color:#bfe7cf}.ck-warn{border-color:#f5dca3}.ck-bad{border-color:#f3b9bb}
.ckl{margin:6px 0;padding-left:18px}.ckl li{margin:4px 0}.ckl li.bad::marker{color:#e5484d}.ckl li.warn::marker{color:#f2a516}
.ckw{font-size:12px;color:var(--mut,#667);margin-top:6px}.ckwhy{margin:8px 0 4px;font-size:14px}.ckwhy summary{cursor:pointer;color:var(--acc);font-weight:600;list-style:none;padding:4px 0}.ckwhy summary::-webkit-details-marker{display:none}.ckwhy ul{margin:4px 0;padding-left:18px;color:var(--mut)}.ckwhy li{margin:4px 0}.ckl li.info{color:var(--mut)}.ck .ocrb,.ck label.btn{margin-top:10px}.ckb{display:flex;gap:14px;flex-wrap:wrap;margin-top:6px}`;
  document.head && document.head.appendChild(s) })();
