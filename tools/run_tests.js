// Test dell'app: carica aggiorna.js + extra.js + lo script principale di www/index.html in un finto browser,
// rende tutte le viste in diversi momenti della giornata e cerca undefined / NaN / errori.
// Uso: node tools/run_tests.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const www = path.join(__dirname, '..', 'www');
const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const pre = ['version.js', 'leghe.js', 'aggiorna.js', 'extra.js', 'mercato.js', 'ds.js', 'pagella.js', 'storico.js', 'calendario.js', 'ocr.js', 'controlla.js'].map(f => fs.readFileSync(path.join(www, f), 'utf8')).join('\n;\n');
const LU = JSON.parse(fs.readFileSync(path.join(__dirname, 'formazioni_g12.json'), 'utf8'));
let fail = 0;
global.document = { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} } }; /* per i require diretti */

// 1. funzioni pure di aggiorna.js
{
  const A = require(path.join(www, 'aggiorna.js'));
  const now = Date.parse('2026-12-10T12:00:00+01:00');
  assert.strictEqual(A.romeISO(A.parseItDate('venerdì 11 dicembre, 20:45', now)), '2026-12-11T20:45:00+01:00');
  assert.strictEqual(A.romeISO(A.parseItDate('sabato 2 gennaio, 15:00', now)), '2027-01-02T15:00:00+01:00');
  assert.strictEqual(A.romeISO(Date.parse('2027-04-10T13:00:00Z')), '2027-04-10T15:00:00+02:00');
  assert.strictEqual(A.stagione(now), '2026-27');
  assert.strictEqual(A.canonTeam('Hellas Verona', ['Verona', 'Inter']), 'Verona');
  assert.strictEqual(A.canonTeam('Inter Milan', ['Verona', 'Inter']), 'Inter');
  const LGr = [['Paz N.', 'Como', 'C', 13, 4, 4, 6, 7.7, [7]], ['Douvikas', 'Como', 'A', 13, 6, 1, 6, 7.5, [7]], ['Butez', 'Como', 'P', 13, -10, 0, 6, 6, [6]], ['Thuram', 'Inter', 'A', 13, 6, 2, 6, 7.4, [7]], ['Martinez L.', 'Inter', 'A', 12, 5, 1, 6, 7.2, [7]]];
  const rg = A.parseRigoristi('Menu Como Inter Notizie. Rigoristi: Como 1° Nico Paz 2° Anastasios Douvikas — Inter 1° Lautaro Martinez 2° Marcus Thuram. Altre notizie', LGr, ['Como', 'Inter']);
  assert.deepStrictEqual(rg, { Como: ['Paz N.', 'Douvikas'], Inter: ['Martinez L.', 'Thuram'] });
  /* xGstats: abbinamento nomi (lettere speciali, nomi doppi, cognomi uguali, portieri finti) */
  const xr = [{ full: 'Giovanni Di Lorenzo', url: '/p/1', gk: false, min: 900, xg: 0.5, ass: 1 }, { full: 'Lorenzo Lucca', url: '/p/2', gk: false, min: 300, xg: 2, ass: 0 },
    { full: 'Frank Anguissa', url: '/p/3', gk: false, min: 800, xg: 1, ass: 2 }, { full: 'Rasmus Højlund', url: '/p/4', gk: false, min: 700, xg: 4, ass: 1 }, { full: 'Alex Meret', url: '/p/5', gk: true, min: 900, xg: null, ass: 0 }];
  const xm = A.matchXgs([['Di Lorenzo', 'Napoli', 'D'], ['Zambo Anguissa', 'Napoli', 'C'], ['Hojlund', 'Napoli', 'A'], ['Meret', 'Napoli', 'P'], ['Lucca', 'Napoli', 'A']], 'Napoli', xr);
  assert.deepStrictEqual(Object.keys(xm).length, 5); assert.strictEqual(xm['di lorenzo|napoli'][3], '/p/1'); assert.strictEqual(xm['zambo anguissa|napoli'][3], '/p/3'); assert.strictEqual(xm['hojlund|napoli'][1], 4);
  /* probabilità di avere un voto: titolare = % piena; riserva taglio 55%, che sparisce per chi prende quasi sempre voto */
  assert.strictEqual(A.pctPv('X', 90), .9); assert.strictEqual(A.pctPv('X', 60), .6 * .75); assert.ok(Math.abs(A.pctPv('X', 90, null, 'A') - .92) < 1e-9); assert.strictEqual(A.pctPv('X', 100, null, 'C'), 1);
  /* portieri: la % è già quella da titolare, niente taglio da panchina */
  assert.strictEqual(A.pctPv('X', 30, .1, 'P'), .3);
  /* due portieri della stessa squadra: intervalli che non si sovrappongono, somma massima 0,97; se uno ha già il voto l'altro non gioca */
  const gk = new Function(main.match(/function gkOne[\s\S]*?return M\}/)[0] + ';return gkOne')();
  const g1 = { r: 'P', t: 'Inter', pv: .7 }, g2 = { r: 'P', t: 'Inter', pv: .3 }, g3 = { r: 'P', t: 'Lecce', pv: .9 }, d1 = { r: 'D', t: 'Inter', pv: .9 };
  const gm = gk([g1, g2, g3, d1], () => null); assert.strictEqual(gm.size, 2); assert.strictEqual(gm.get(g1)[1], gm.get(g2)[0]); assert.ok(Math.abs(gm.get(g2)[1] - .97) < 1e-9);
  const gv = gk([g1, g2], p => p == g1 ? { f: 1 } : null).get(g2); assert.strictEqual(gv[0], gv[1]);
  /* voti: 55 = senza voto su fantacalcio.it */
  assert.strictEqual(A.vok(55), null); assert.strictEqual(A.vok(5.5), 5.5);
  const sv = A.fixSV({ 'Kevin Carlos': { v: 55, fv: 55, n: '' }, Malen: { v: 7, fv: 10, n: '1 gol' } });
  assert.strictEqual(sv['Kevin Carlos'].fv, null); assert.strictEqual(sv.Malen.fv, 10);
  /* taratura del modificatore: voti puri di portieri e difensori, i senza voto e gli altri ruoli non contano */
  const MV = { v: 1, done: [], p: {} }, RLt = { Gallo: 'D', Caprile: 'P', Malen: 'A' }, nm = n => n;
  assert.strictEqual(A.mvAdd(MV, [{ n: 'Gallo', t: 'Lecce', v: 6.5 }, { n: 'Gallo', t: 'Lecce', v: null }, { n: 'Malen', t: 'Roma', v: 7 }, { n: 'Caprile', t: 'Cagliari', v: 6 }], nm, n => RLt[n], []), 2);
  A.mvAdd(MV, [{ n: 'Gallo', t: 'Lecce', v: 5.5 }], nm, n => RLt[n], []);
  assert.deepStrictEqual(MV.p.Gallo, [2, 12, 72.5]); const ms = A.mvStats(MV.p, n => RLt[n]);
  assert.strictEqual(ms.D.n, 2); assert.strictEqual(ms.D.m, 6); assert.strictEqual(ms.P.n, 1);
  /* web app: i risultati condivisi si uniscono a quelli inseriti sul telefono, che valgono di più */
  const RC = JSON.parse(fs.readFileSync(path.join(__dirname, 'risultati_lega.json'), 'utf8')), mio = { ...RC[0], hs: 60, res: 'x' };
  const mg = A.mergeCALR(RC, [mio, { g: 99, h: 'a', a: 'b' }]); assert.strictEqual(mg.length, RC.length + 1); assert.strictEqual(mg[0].res, 'x');
  assert.deepStrictEqual(A.mergeCALR(null, null), []);
  /* web app: quando rileggere i siti (1/1/2027: GitHub saltava gli avvii programmati) */
  const E = require('./web_eta.js'), gE = { DLS: '2027-01-02T12:25:00+01:00', ENDS: '2027-01-03T22:45:00+01:00' }, tE = x => Date.parse(x), vE = (ora, min) => E.serve({ ts: tE(ora) - min * 60e3, g: gE }, tE(ora));
  assert.deepStrictEqual([vE('2027-01-02T09:00:00+01:00', 40), vE('2027-01-02T09:00:00+01:00', 56)], [false, true]); /* sabato mattina */
  assert.deepStrictEqual([vE('2027-01-02T11:35:00+01:00', 14), vE('2027-01-02T11:35:00+01:00', 16), vE('2027-01-03T17:00:00+01:00', 16)], [false, true, true]); /* ufficiali e partite */
  assert.deepStrictEqual([vE('2027-01-05T10:00:00+01:00', 120), vE('2027-01-05T10:00:00+01:00', 171), E.serve(null, 1), E.serve({}, 1)], [false, true, true, true]);
  console.log('== funzioni di aggiornamento OK');
  const O = require(path.join(www, 'ocr.js')); let ln = 0;
  const W = t => t.split('\n').flatMap((r, y) => { ln++; return r.split(' ').filter(Boolean).map((w, x) => ({ t: w, x: x * 50, y: y * 30, line: ln })) });
  const lu = O.ocrLineup(W('Maignan 6,5\nJimenez A. 7\nKevin Carlos 6\nZe Pedro 6\nPANCHINA\nDiego Carlos -\nMartinez Jo. -'), ['Maignan', 'Jimenez A.', 'Kevin Carlos', 'Diego Carlos', 'Zè Pedro', 'Martinez Jo.', 'Martinez L.'], () => 'D');
  assert.deepStrictEqual(lu.xi, ['Maignan', 'Jimenez A.', 'Kevin Carlos', 'Zè Pedro']); assert.deepStrictEqual(lu.bench, ['Diego Carlos', 'Martinez Jo.']);
  const rr = O.ocrResults(W('Paris Saint Madottain 1-2 Chiavo Verona\n71,5 76'), [{ h: 'Chiavo Verona', a: 'Paris Saint Madottain' }]);
  assert.deepStrictEqual(rr[0], { hs: 76, as: 71.5 });
  /* calendario di Leghe (15/12): punti su una riga sopra i nomi, due partite una sotto l'altra */
  const WL = (rows) => rows.flatMap(([y, ws], k) => ws.map(([t, x]) => ({ t, x, y, line: 100 + k })));
  const rl = O.ocrResults(WL([[753, [['2|0', 490]]], [833, [['76', 493], ['58', 554]]], [858, [['Chiavo', 124], ['Verona', 247], ['Paris', 659], ['Saint', 751], ['Madottain', 853]]],
    [1003, [['1|3', 492]]], [1083, [['71', 493], ['79', 553]]], [1109, [['Mistonero', 161], ['A.F.C.', 696], ['Richmond', 807]]]]),
    [{ h: 'Chiavo Verona', a: 'Paris Saint Madottain' }, { h: 'Mistonero', a: 'A.F.C. Richmond' }]);
  assert.deepStrictEqual(rl, [{ hs: 76, as: 58 }, { hs: 71, as: 79 }]);
  console.log('== lettura screenshot (funzioni) OK');
  /* seconda lega: Excel del calendario di Leghe (blocchi affiancati, con o senza girone, punti numerici o testo) e delle rose */
  const G = require(path.join(www, 'leghe.js'));
  const c1 = G.parseCalX([['Calendario'], ['1ª Giornata lega', null, '3ª Giornata serie a', null, null, null, '2ª Giornata lega', null, '4ª Giornata serie a'],
    ['Alfa', 71.5, 66, 'Beta 2', '2-1', null, 'Beta 2', 0, 0, 'Alfa', '-'], ['Gamma', '60,5', '80', 'Delta', null, null, 'Delta', '0.0', 0, 'Gamma', '-'], [],
    ['3ª Giornata lega', null, '5ª Giornata serie a'], ['Alfa', 0, 0, 'Gamma', '-']]);
  assert.strictEqual(c1.length, 5); assert.deepStrictEqual(c1[0], { g: 1, sa: 3, h: 'Alfa', a: 'Beta 2', hs: 71.5, as: 66, res: '2-1', ok: true });
  assert.deepStrictEqual(c1[1], { g: 1, sa: 3, h: 'Gamma', a: 'Delta', hs: 60.5, as: 80, res: '-', ok: true }); assert.deepStrictEqual(c1[4], { g: 3, sa: 5, h: 'Alfa', a: 'Gamma', hs: null, as: null, res: '-', ok: false });
  G.legaGol(c1, 66, 4); assert.strictEqual(c1[1].res, '0-4');
  const c2 = G.parseCalX([['1ª Giornata lega', '3ª Giornata serie a', null, null, null, null, '2ª Giornata lega', '4ª Giornata serie a'], ['A', 'Alfa', 71.5, 66, 'Beta', '2-1', 'B', 'Beta', 0, 0, 'Alfa', '-']]);
  assert.strictEqual(c2.length, 2); assert.strictEqual(c2[0].h + c2[0].a + c2[0].hs, 'AlfaBeta71.5'); assert.strictEqual(c2[1].g + c2[1].h, '2Beta'); assert.deepStrictEqual(G.parseCalX([['boh'], []]), []);
  const r1 = G.parseRoseX([['Rose'], ['Alfa', null, null, null, null, 'Beta'], ['Ruolo', 'Calciatore', 'Squadra', 'Costo', null, 'Ruolo', 'Calciatore', 'Squadra', 'Costo'], ['P', 'Meret', 'NAP', 12, null, 'D', 'Gila *', 'MIL', 3], ['Crediti Residui: 7', null, null, null, null, 'A', 'Kean', 'FIO', 90]]);
  assert.deepStrictEqual(r1, { R: { Alfa: [['Meret', 12, 'P']], Beta: [['Gila', 3, 'D'], ['Kean', 90, 'A']] }, mantra: false });
  assert.strictEqual(G.parseRoseX([['Alfa'], ['Ruolo', 'Calciatore', 'Squadra', 'Costo'], ['Dd;Dc', 'Di Lorenzo', 'NAP', 9]]).mantra, true);
  const c3 = [{ h: 'ALFA', a: 'beta  fc' }, { h: 'Boh', a: 'Alfa' }]; assert.deepStrictEqual(G.legaNomi(c3, { Alfa: [], 'Beta FC': [] }), ['Boh']); assert.strictEqual(c3[0].h + c3[0].a, 'AlfaBeta FC');
  /* nomi di squadra che sembrano numeri, riposo, doppioni di nome, partite che mancano */
  const c4 = G.parseCalX([['1ª Giornata lega', null, '3ª Giornata serie a', null, null, null, '2ª Giornata lega', null, '4ª Giornata serie a'], ['1907', 70, 66, 'Alfa', '1-1', null, 'Beta', 60, 71, '1907', '0-1'], ['Beta', 68, 0, 'Riposo', '-', null, 'Alfa', 66, 0, 'Riposa', '-']]);
  assert.deepStrictEqual(c4.map(m => [m.g, m.h, m.a, m.hs, m.as, m.res]), [[1, '1907', 'Alfa', 70, 66, '1-1'], [2, 'Beta', '1907', 60, 71, '0-1']]);
  const c5 = [{ h: 'Real.', a: 'real' }]; assert.deepStrictEqual(G.legaNomi(c5, { 'Real.': [], real: [] }), []); assert.strictEqual(c5[0].h + '|' + c5[0].a, 'Real.|real', 'il nome esatto vince su quello simile');
  const full = []; for (let g = 1; g <= 3; g++) [['A', 'B'], ['C', 'D']].forEach(([h, a]) => full.push({ g, sa: g, h, a })); assert.deepStrictEqual(G.legaBuchi(full), []); assert.deepStrictEqual(G.legaBuchi(full.filter((m, i) => i != 3)), [2]);
  const c6 = [{ h: 'A', a: 'B', hs: 71, as: 60, res: '-', ok: true }, { h: 'A', a: 'B', hs: 71, as: 60, res: '3-0', ok: true }]; G.legaGol(c6, 66, 6); assert.deepStrictEqual(c6.map(m => m.res), ['1-0', '3-0']); G.legaGol(c6, 66, 5); assert.deepStrictEqual(c6.map(m => m.res), ['2-0', '3-0'], 'i gol calcolati seguono le soglie, quelli del file restano');
  assert.throws(() => G.legaPulita({ RO: { A: [] }, CAL: [] }));
  const lp = G.legaPulita({ RO: { '<b>A</b>': [['Kean', '9', 'a'], ['X', 1, 'Z']], B: [] }, CAL: [{ g: '1', sa: 3, h: '<b>A</b>', a: 'B', hs: 'boh', as: 70, res: '1-x', ok: true }] });
  assert.ok(!/[<>]/.test(JSON.stringify(lp))); assert.deepStrictEqual(Object.values(lp.RO)[0], [['Kean', 9, 'A']]); assert.deepStrictEqual([lp.CAL[0].g, lp.CAL[0].res, lp.CAL[0].ok, lp.CAL[0].h], [1, '-', false, Object.keys(lp.RO)[0]]);
  console.log('== seconda lega (file di Leghe) OK');
}

// 2. viste dell'app
// T_ONLY=<regex>: solo alcuni scenari, per lanciarli in parallelo (senza: tutti)
const ONLY = process.env.T_ONLY ? new RegExp(process.env.T_ONLY) : null;
function run(label, { now, mem = {}, extra = '0', src = main, soloDati = false }) {
  if (ONLY && !ONLY.test(label)) return;
  const RealNow = Date.now; if (now) Date.now = () => now;
  const store = {}; const el = k => store[k] || (store[k] = { _h: '', set innerHTML(v) { this._h = v }, get innerHTML() { return this._h }, set textContent(v) { this._t = v }, classList: { add() {}, remove() {} }, querySelector: () => ({ focus() {}, onclick: null }), setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {} });
  global.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v, removeItem: k => delete mem[k], key: i => Object.keys(mem)[i], clear() { for (const k in mem) delete mem[k] }, get length() { return Object.keys(mem).length } };
  global.document = { querySelector: el, querySelectorAll: () => [], getElementById: el, addEventListener() {}, body: { appendChild() {} }, createElement: () => el(Math.random()), head: { appendChild() {} }, hidden: false };
  global.window = { addEventListener() {}, open() {} }; global.scrollTo = () => 0; global.navigator = { clipboard: { writeText: () => Promise.resolve() }, onLine: true };
  global.fetch = () => Promise.reject(new Error('offline nei test'));
  /* si chiama «testo» e non «chk»: index.html ha già una sua chk(), che qui la nascondeva e il controllo non girava mai */
  const errs = []; const testo = (n, s) => { if (typeof s != 'string') { errs.push(n + ': not string'); return } const m = s.match(/[\s\S]{0,60}(undefined|NaN|Infinity|\[object Object\]|null<|>null)[\s\S]{0,20}/); if (m) errs.push(n + ': ' + m[0]) };
  try {
    /* soloDati: niente schermate (le provano gli altri scenari), solo i valori chiesti in extra */
    if (soloDati) eval(pre + '\n;\n' + src + `;recalc();globalThis.__x=(${extra});`); else
    eval(pre + '\n;\n' + src + `;recalc();pgSave();
    testo('oggi',vOggi());testo('merc',vMerc());testo('ds',vDS());testo('class',vClass());testo('cal',vCal());for(const d of ['p','r','t','l','g']){det=d;testo('det-'+d,vDet())}
    if(Date.now()<DEADLINE)testo('match',vMatch());
    P.forEach(p=>{openP(p.i);testo('openP '+p.n,store['#sh']._h)});openUpd();testo('upd',store['#sh']._h);editLU('op');testo('editLU',store['#sh']._h);editLU('me');testo('editLUme',store['#sh']._h);
    /* formazione stimata dell'avversario: 11 diversi, un modulo vero, nessuno quasi sicuro fuori se in panchina c'è un pari ruolo che gioca; il modulo ricordato vale finché gli undici sono vicini */
    {const E=likely(opn),k=['D','C','A'].map(r=>E.xi.filter(p=>p.r==r).length).join('-');if(new Set(E.xi).size!=11||!FORM[k]||E.xi.filter(p=>p.r=='P').length!=1)errs.push('formazione stimata: '+E.xi.length+' '+k);
     E.xi.forEach(p=>{if(p.pv<.2&&E.bench.some(q=>q.r==p.r&&q.pv>=.7))errs.push('formazione stimata: '+p.n+' titolare con pv '+p.pv)});if(E.xi.length+E.bench.length>P.filter(p=>p.o==opn).length)errs.push('formazione stimata: doppioni')}
    openRis();testo('ris',store['#sh']._h);testo('ready',readyRow());testo('perché',whyXI());if(Date.now()<DEADLINE)testo('prima di chiudere',prepCard());testo('copia',String(typeof exp=='function'&&exp.length==0&&exp()||''));LEGHE.length&&(legheSheet(),testo('leghe',store['#sh']._h));legaForm(LEGA?LEGA.id:null);testo('modulo lega',store['#sh']._h);
    globalThis.__x=(${extra});
    globalThis.__r={me:partial(ME.xi,ME.bench),op:partial(OP.xi,OP.bench),sim:sim&&[sim.w,sim.d,sim.l,sim.pr.w].map(x=>+x.toFixed(3)),seas:season(0).find(o=>o.t==MY),ready:readyCheck().map(x=>x.t),pag:(()=>{const D=pgLoad(),g=D[CURG]||{};return{pred:!!g.pred,real:!!g.real,fin:!!(g.real&&g.real.fin),card:/Giornata 12 ·/.test(vPag()),nv:Object.keys(VOTES).length,mefv:ME.xi.filter(p=>VOTES[p.n]&&VOTES[p.n].fv!=null).length,dl:Date.now()>=DEADLINE,me:g.real&&+g.real.me.tot.toFixed(1),md:g.real&&g.real.me.m}})(),cal:CALC&&CALC.L.map(x=>'G'+x.m.g+' '+x.op+' '+x.lv.k+' '+Math.round(x.w*100)+'/'+Math.round(x.l*100)),ds:(()=>{const R=DSR;return{diag:R.diag.map(d=>d.r+d.rk),fa:R.faTop.map(m=>m.x.n+'>'+m.out.n+' +'+m.g.toFixed(2)),tr:R.trTop.map(x=>x.t+': '+x.give.map(g=>g.n)+' => '+x.get.map(g=>g.n)+' '+x.gm.toFixed(2)+'/'+x.gt.toFixed(2)),sell:R.sell.map(s=>s.x.n),plan:(p=>p&&[p.gm.toFixed(2),p.base.top3.toFixed(2),p.s.top3.toFixed(2)])(dsPlan(R))}})()}`)
  } catch (e) { errs.push('THROW ' + e.stack.split('\n').slice(0, 3).join(' | ')) }
  Date.now = RealNow; if (errs.length) fail++;
  const r = globalThis.__r || {}; globalThis.__r = null;
  console.log('==', label, errs.length ? errs.slice(0, 8) : 'OK', JSON.stringify({ sim: r.sim, win: r.seas && +r.seas.win.toFixed(3), top3: r.seas && +r.seas.top3.toFixed(3), last: r.seas && +r.seas.last.toFixed(3), ready: r.ready, pag: r.pag, cal: r.cal, ds: r.ds }).slice(0, 1500));
  const x = globalThis.__x; globalThis.__x = null; return x;
}
const D = s => new Date(s).getTime(), lux = { lux_g12: JSON.stringify(LU) };
run('prima della chiusura', { now: D('2026-12-10T12:00:00+01:00') });
run('live', { now: D('2026-12-13T16:00:00+01:00') });
run('giornata finita', { now: D('2026-12-15T10:00:00+01:00') });
run('live + formazioni vere', { now: D('2026-12-13T16:00:00+01:00'), mem: lux });
run('prima + formazione mia', { now: D('2026-12-10T12:00:00+01:00'), mem: { xi_g12: JSON.stringify(LU.me.xi) } });
// dati scaricati: giornata nuova + risultati inseriti a mano
run('dati aggiornati (G13)', { now: D('2026-12-16T12:00:00+01:00'), mem: { dati_app: JSON.stringify({ ts: D('2026-12-16T11:00:00+01:00'),
  g: { CURG: 13, DLS: '2026-12-19T14:55:00+01:00', ENDS: '2026-12-21T22:45:00+01:00', NEXTDLS: '2026-12-26T14:55:00+01:00', SF: [['Genoa', 'Udinese', '2026-12-19T15:00:00+01:00'], ['Inter', 'Lazio', '2026-12-20T20:45:00+01:00']] },
  PCT: { g: 13, v: { Caprile: 90, Malen: 85 } }, INJN: { Ostigard: 'infortunato' }, CALR: [{ g: 12, h: 'Chiavo Verona', a: 'Paris Saint Madottain', hs: 74, as: 69.5, res: '2-1' }] }) } });
/* DATI VECCHI (29/12): quello che è scritto nel file è fermo a quando è stato scritto. Con i dati scaricati non deve più contare. */
{ const now = D('2026-12-29T12:00:00+01:00'), names = [...main.match(/const RO=(\{.*?\]\]\})/s)[1].matchAll(/\["([^"]+)", \d+, "[PDCA]"\]/g)].map(m => m[1]);
  const v = {}; names.forEach((n, i) => { if (i % 3) v[n] = 40 + (i * 7) % 60 }); /* un terzo senza %: lì si vedrebbero gli stati del file */
  const g = { CURG: 14, DLS: '2027-01-02T12:25:00+01:00', ENDS: '2027-01-03T22:45:00+01:00', NEXTDLS: '2027-01-05T18:25:00+01:00', SF: [['Cagliari', 'Genoa', '2027-01-02T12:30:00+01:00'], ['Inter', 'Sassuolo', '2027-01-03T18:00:00+01:00']] };
  const dati = (o = {}) => ({ dati_app: JSON.stringify({ ts: now - 36e5, g, PCT: { g: 14, v }, INJN: { Locatelli: 'infortunato' }, NOTE: { Juventus: 'indisponibili Locatelli' }, INJ: [], ...o }) });
  /* 1. incroci di ogni giornata = quelli del calendario, anche per quella dopo la giornata in corso */
  const x = run('vecchi: incroci delle prossime giornate', { now, soloDati: true, mem: dati(), extra: '[14,15,16].map(g=>calSA(g).Inter.opp)' });
  if (x) assert.deepStrictEqual(x, ['Sassuolo', 'Lazio', 'Juventus']);
  const y = run('vecchi: giornata nuova senza partite', { now, soloDati: true, mem: dati({ g: { ...g, SF: [] } }), extra: '[calSA(14).Inter.opp,FX.Milan.opp]' });
  if (y) assert.deepStrictEqual(y, ['Sassuolo', 'Monza']);
  /* 2. sporco apposta i dati di giornata scritti nel file: il risultato deve restare identico */
  const F = `({p:P.map(p=>[p.n,p.st,p.pv,+p.xp.toFixed(6),+dsAv(p).toFixed(6)]),ds:dsCand().slice(0,60).map(f=>[f.n,+f.a.toFixed(6),+f.b.toFixed(6)]),l:[...LONG].sort(),inc:[14,15,16,17].map(g=>calSA(g))})`;
  const sporco = main.replace('\napplyLega();', `\nfor(const n in INFO)INFO[n][1]='infortunato';for(const n in LMAP){INJN[n]='squalificato';PCT[n]=3;LONG.push(n)}LG.forEach(p=>{NOTE[p[1]]=(NOTE[p[1]]||'indisponibili ')+p[0]+', '});SF.forEach(m=>{const t=m[0];m[0]=m[1];m[1]=t});SF.pop();INJ.push({n:'Malen',o:MY,t:'x',lv:'lungo',p:'rottura',ret:'maggio',src:''});VOTES.Malen={v:4,fv:4};\napplyLega();`);
  assert.notStrictEqual(sporco, main);
  const a = run('vecchi: dati del file', { now, soloDati: true, mem: dati(), extra: F }), b = run('vecchi: dati del file sporcati', { now, soloDati: true, mem: dati(), extra: F, src: sporco });
  if (a && b) { assert.ok(a.p.length > 200 && a.ds.length > 10); assert.deepStrictEqual(b, a) }
  /* 3. date di rientro a cavallo dell'anno; disponibilità a mano valida solo per la sua giornata */
  const m = dati(); m.ovr = '{"Malen":"infortunato"}'; m.ovr_g = '13'; const m2 = dati(); m2.ovr = '{"Malen":"infortunato"}'; m2.ovr_g = '14';
  const Z = `(()=>{const J=Date.parse('2027-01-08T12:00:00+01:00'),X=Date.now(),w=(t,n)=>{const r=dsRet(t,n);return r==null?null:new Date(r+36e5*3).toISOString().slice(0,10)},lv=t=>injRow('a','b','c','D','infortunato',t,'').lv;
    return{d:[w('operato il 5 dicembre',J),w('operato il 5 dicembre, rientro a febbraio',J),w('operato l’8 settembre, rientro marzo',X),w('rientro 5 gennaio',X),w('rientro ottobre 2027',X)],lv:[lv('lesione, rientro 5 gennaio'),lv('rientro a maggio'),lv('frattura')],st:P.find(p=>p.n=='Malen').st}})()`;
  const q = run('vecchi: disponibilità della giornata prima', { now, soloDati: true, mem: m, extra: Z }), r = run('vecchi: disponibilità di questa giornata', { now, soloDati: true, mem: m2, extra: Z });
  if (q) { assert.deepStrictEqual(q.d, [null, '2027-02-15', '2027-03-15', '2027-01-05', '2027-10-15']); assert.deepStrictEqual(q.lv, ['lieve', 'lungo', 'lungo']); assert.notStrictEqual(q.st, 'infortunato'); assert.strictEqual(r.st, 'infortunato') } }
// pagella: previsione salvata prima della chiusura, poi confronto a giornata finita (stesso telefono)
const PM = { lux_g12: JSON.stringify(LU) };
run('pagella: prima', { now: D('2026-12-10T12:00:00+01:00'), mem: PM });
// voti di prova (solo per il test) per tutti i giocatori delle due formazioni
const VV = {}; [...LU.me.xi, ...LU.op.xi, ...LU.me.bench.slice(0, 4)].forEach((n, i) => VV[n] = { v: 6 + (i % 3) * .5, fv: 6 + (i % 5) * .75 });
PM.dati_app = JSON.stringify({ ts: D('2026-12-15T09:00:00+01:00'), VOTES: { g: 12, v: VV } });
run('pagella: finita', { now: D('2026-12-15T10:00:00+01:00'), mem: PM });
if (!/"card":true/.test(globalThis.__lastLog || '')) { }
/* seconda lega sullo stesso telefono: 4 squadre con i giocatori delle nostre rose rimescolati, giornata 1 = 10ª di Serie A, regole sue.
   I dati scaricati hanno le giornate della nostra lega (13 = 16ª di Serie A) e devono diventare la sua 7ª. */
{ const L2 = { id: 'l2', name: 'Amici', my: 'Alfa', CAL: [] }, T4 = ['Alfa', 'Beta', 'Gamma', 'Delta'], RO1 = JSON.parse(main.match(/const RO=(\{.*?\}),LMAP/s) ? main.match(/const RO=(\{.*?\}),LMAP/s)[1] : main.match(/const RO=(\{.*?\]\]\})/s)[1]), R4 = {}; T4.forEach(t => R4[t] = []);
  ['P', 'D', 'C', 'A'].forEach(r => Object.values(RO1).flat().filter(x => x[2] == r).slice(0, { P: 12, D: 32, C: 32, A: 24 }[r]).forEach((x, i) => R4[T4[i % 4]].push(x)));
  const zp = Object.values(RO1).flat().find(x => x[0] == 'Zè Pedro'); R4.Alfa = R4.Alfa.filter(x => x[0] != 'Zè Pedro').concat([['Ze Pedro.', 5, 'D']]); for (const t of T4.slice(1)) R4[t] = R4[t].filter(x => x[0] != zp[0]);
  const RR = [[[0, 1], [2, 3]], [[2, 0], [1, 3]], [[0, 3], [1, 2]]]; for (let g = 1; g <= 12; g++) RR[g % 3].forEach(([h, a], i) => { const ok = g < 7, hs = 66 + (g * 7 + i * 5) % 20, as = 60 + (g * 11 + i * 3) % 22; L2.CAL.push({ g, sa: g + 9, h: T4[h], a: T4[a], hs: ok ? hs : null, as: ok ? as : null, res: ok ? Math.max(0, Math.floor((hs - 66) / 4) + 1) + '-' + Math.max(0, Math.floor((as - 66) / 4) + 1) : '-', ok }) });
  const SF13 = [['Genoa', 'Udinese', '2026-12-19T15:00:00+01:00'], ['Cagliari', 'Roma', '2026-12-20T20:45:00+01:00']];
  const m2 = () => ({ leghe: JSON.stringify([L2]), lega_on: '"l2"', 'l2:ro_up': JSON.stringify({ ts: 1, name: 'x.xlsx', RO: R4 }), 'l2:rules': JSON.stringify({ first: 66, step: 4, subs: 3, cs: 0, mod: true, mods: [[6, 1], [6.5, 3], [7, 6]], v5: 1 }), modPref: '"3-4-3"', must: '["Malen"]',
    dati_app: JSON.stringify({ ts: D('2026-12-16T11:00:00+01:00'), g: { CURG: 13, DLS: '2026-12-19T14:55:00+01:00', ENDS: '2026-12-21T22:45:00+01:00', NEXTDLS: '2026-12-26T14:55:00+01:00', SF: SF13 },
      PCT: { g: 13, v: { 'Zè Pedro': 55, Malen: 85 }, s: ['Zè Pedro'] }, INJN: { 'Zè Pedro': 'dubbio' }, CALR: [{ g: 12, h: 'Chiavo Verona', a: 'Paris Saint Madottain', hs: 74, as: 69.5, res: '2-1' }] }) });
  const X = `{MY,CURG,op:opn,n:TEAMS.length,z:P.find(p=>p.n=='Ze Pedro.').pct,str:PSTR.has('Ze Pedro.'),inj:INJ.map(x=>x.n+x.o).join(),mods:MODS.length,csb:CSB,sub:MAXS(),mod,must:MUST.length,calr:(datiGet().CALR||[]).length,liberi:LG.some((x,i)=>x[0]=='Zè Pedro'),st:LS.get('modPref',null)}`;
  const a = m2(), x = run('lega: seconda lega, prima', { now: D('2026-12-16T12:00:00+01:00'), mem: a, extra: X });
  if (x) { assert.deepStrictEqual([x.MY, x.CURG, x.n, x.z, x.str, x.inj, x.mods, x.csb, x.sub, x.must, x.calr, x.st], ['Alfa', 7, 4, 55, true, 'Ze Pedro.Alfa', 3, 0, 3, 0, 0, null]);
    assert.ok(a['l2:pagella'] && !a.pagella, 'la pagella va nella sua lega'); assert.strictEqual(a.modPref, '"3-4-3"') }
  run('lega: seconda lega, live', { now: D('2026-12-20T18:00:00+01:00'), mem: m2() });
  /* regole facoltative: fattore campo, panchina corta, cambio modulo (nella nostra lega sono spente) */
  { const n = m2(); n['l2:rules'] = JSON.stringify({ first: 66, step: 4, subs: 3, cs: 0, mod: true, mods: [[6, 1], [6.5, 3], [7, 6]], v5: 1, home: 2, bench: 7, cm: 1 });
    const q = run('lega: seconda lega, regole facoltative', { now: D('2026-12-16T12:00:00+01:00'), mem: n, extra: `(()=>{const H=CAL.find(m=>m.g==CURG&&(m.h==MY||m.a==MY)),k=RULES.home,V=(xi,b)=>[...xi,...b].forEach(p=>{p.vt0=VOTES[p.n];VOTES[p.n]={v:6,fv:6}}),no=x=>delete VOTES[x.n],xi=ME.xi,bn=ME.bench;V(xi,bn);const A=partial(xi,bn),d=xi.filter(p=>p.r=='D');
      return{hb:HB,bmx:BMX,cmb:CMB,n:bn.length,por:bn.filter(p=>p.r=='P').length,ruoli:new Set(bn.map(p=>p.r)).size,h:hbOf(H.h),a:hbOf(H.a),ok:[okF(3,4,3),okF(2,5,3),okF(5,4,1),okF(6,3,1),okF(4,2,4)]}})()` });
    if (q) assert.deepStrictEqual(q, { hb: 2, bmx: 7, cmb: true, n: 7, por: 1, ruoli: 4, h: 2, a: 0, ok: [true, false, true, false, false] }) }
  const b = m2(); b.leghe = JSON.stringify([{ ...L2, CAL: L2.CAL.filter(m => m.sa != 16) }]); const y = run('lega: salta la giornata', { now: D('2026-12-16T12:00:00+01:00'), mem: b, extra: '[CURG,DLS,FX.Genoa&&FX.Genoa.ko]' }); if (y) assert.deepStrictEqual(y, [8, '2026-12-26T13:55:00.000Z', null]);
  const c = m2(); delete c['l2:ro_up']; const z = run('lega: incompleta, torna alla nostra', { now: D('2026-12-16T12:00:00+01:00'), mem: c, extra: '[MY,CURG,mod]' }); if (z) assert.deepStrictEqual(z, ['Chiavo Verona', 13, '3-4-3']);
  const e = m2(); e.lega_on = '"base"'; const w = run('lega: aperta la nostra', { now: D('2026-12-16T12:00:00+01:00'), mem: e, extra: '[MY,CURG,CSB,MAXS(),TEAMS.length]' }); if (w) assert.deepStrictEqual(w, ['Chiavo Verona', 13, 1, 5, 10]) }
/* mercato di gennaio: resta / altra italiana / estero, chi non è più nelle probabili, mercato chiuso, a marzo sparisce */
{ const V = `(()=>{const o=mkMine(dsBuild()).find(o=>o.x.n=='Varela G.'),v=P.find(p=>p.n=='Varela G.'&&p.o==MY),D=dsAstaData();testo('foglio mercato',JSON.stringify(D.mkt||''));testo('piano',JSON.stringify(D.piano));mkOpen(v.i);testo('scheda mercato',store['#sh']._h);
    return{on:mkOn(),chiuso:mkClosed(),s:o.s&&[o.s.pr,o.s.pi,o.s.pe].map(x=>+x.toFixed(2)),due:!!(o.s&&o.s.due),di:o.s&&o.di,de:o.s&&o.de,a:o.x.a,a0:o.x.a0,st:v.st,pv:v.pv,xi:ME.xi.includes(v),fuori:D.plan.map(m=>m.y.n),b:D.piano.filter(r=>/^SE VARELA/.test(r[0])).length,sez:vDS().includes('MERCATO DI GENNAIO'),lega:season(0).find(o=>o.t==MY).win}})()`;
  const t0 = D('2026-12-29T12:00:00+01:00'), M = (label, now, mem) => run('mercato: ' + label, { now, mem: mem || {}, extra: V });
  for (const n of Object.keys(eval('(()=>{const module={};' + fs.readFileSync(path.join(www, 'mercato.js'), 'utf8').split('/* ---------- stato')[0] + ';return MERC})()').g)) assert.ok(main.includes('"' + n + '"'), 'mercato.js: ' + n + ' non è tra i giocatori');
  /* file scaricato ogni giorno: si accettano solo voci fatte bene, le altre si scartano; un file non credibile non cambia niente */
  { const K = require(path.join(www, 'mercato.js')), T = ['Monza', 'Napoli', 'Fiorentina', 'Genoa', 'Lazio', 'Roma', 'Juventus', 'Torino', 'Cagliari', 'Como', 'Atalanta', 'Sassuolo', 'Lecce', 'Bologna', 'Inter'], base = () => JSON.parse(JSON.stringify({ ts: '2026-12-28T07:00:00+01:00', g: K.MERC.g, in: K.MERC.in }));
    const ok = K.mercClean(base(), T, t0, []), n0 = Object.keys(K.MERC.g).length; assert.strictEqual(Object.keys(ok.g).length, n0); assert.strictEqual(ok.in.length, K.MERC.in.length);
    const x = base(), bad = []; x.g['Lucca'].src = [['x', "https://a.it/');alert(1)//"]]; x.g['Neres'].tx = '<img src=x>'; x.g['Lang'].est = 1.4; x.g['Stones'].t = 'Real Madrid'; x.in[0].src = ['x', 'javascript:1']; const c = K.mercClean(x, T, t0, bad); assert.strictEqual(Object.keys(c.g).length, n0 - 4); assert.strictEqual(bad.length, 5);
    for (const y of [null, {}, { ...base(), g: {} }, { ...base(), ts: 'boh' }, { ...base(), ts: '2027-05-01' }]) assert.strictEqual(K.mercClean(y, T, t0), null);
    const z = base(); z.g['Varela G.'].est = .2; z.g['Dodò'].ok = 'est'; const d = K.mercDiff(K.MERC.g, z.g); assert.deepStrictEqual(Object.keys(d).sort(), ['Dodò', 'Varela G.']); assert.strictEqual(d['Dodò'][2], 'est');
    const f = base(); f.g['Varela G.'] = { ...f.g['Varela G.'], ok: 'est' }; const q = M('notizie scaricate', t0, { merc: JSON.stringify(f), merc_new: JSON.stringify({ ts: t0, v: K.mercDiff(K.MERC.g, f.g) }) }); if (q) assert.deepStrictEqual([q.st, q.xi, q.s], ['assente', false, [0, 0, 1]]) }
  const a = M('stime', t0); if (a) { assert.ok(a.on && a.sez && !a.chiuso && a.b == 3); assert.ok(a.s[0] < 1 && Math.abs(a.s[0] + a.s[1] + a.s[2] - 1) < .011); assert.ok(a.di < -.3 && a.de < a.di, 'perderlo del tutto costa più che vederlo giocare meno'); assert.ok(a.a < a.a0) }
  const b = M('via dalla Serie A', t0, { mkt: '{"Varela G.":{"s":"est"}}' }); if (b) { assert.deepStrictEqual([b.s, b.st, b.pv, b.xi, b.a, b.b], [[0, 0, 1], 'assente', 0, false, 0, 0]); assert.ok(b.fuori.includes('Varela G.') && b.de < -.3); if (a) assert.ok(b.lega < a.lega - .02, 'senza Varela la lega è più difficile') }
  const c = M('altra italiana da titolare', t0, { mkt: '{"Varela G.":{"s":"ita","tit":0.85}}' }); if (c) { assert.deepStrictEqual([c.s, c.xi], [[0, 1, 0], true]); assert.ok(Math.abs(c.di) < .6) }
  const d = M('chiuso, notizie vecchie', D('2027-02-02T12:00:00+01:00')); if (d) assert.deepStrictEqual([d.on, d.chiuso, d.due, d.s, d.a == d.a0], [true, true, true, [1, 0, 0], true]);
  const e = M('finito a marzo', D('2027-03-05T12:00:00+01:00')); if (e) assert.deepStrictEqual([e.on, e.sez, e.s], [false, false, null]);
  /* fuori dalle probabili della sua squadra (che ha già 16 nomi) e non infortunato = assente: niente «gioca sempre» dalle presenze */
  const lgm = [...main.matchAll(/\["([^"]+)", ?"Monza", ?"[PDCA]"/g)].map(m => m[1]).filter(n => n != 'Varela G.').slice(0, 18), pct = {}; lgm.forEach(n => pct[n] = 70);
  const f = M('fuori dalle probabili', t0, { dati_app: JSON.stringify({ ts: t0, PCT: { g: 12, v: pct, s: lgm.slice(0, 11) }, INJN: { Ostigard: 'infortunato' } }) }); if (f && lgm.length >= 16) assert.deepStrictEqual([f.st, f.pv, f.xi], ['assente', 0, false]);
  console.log('nomi del Monza nel file:', lgm.length) }
if (fail) { console.error(fail + ' scenari con errori'); process.exit(1) }

