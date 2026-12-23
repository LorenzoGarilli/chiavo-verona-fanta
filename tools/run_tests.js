// Test dell'app: carica aggiorna.js + extra.js + lo script principale di www/index.html in un finto browser,
// rende tutte le viste in diversi momenti della giornata e cerca undefined / NaN / errori.
// Uso: node tools/run_tests.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const www = path.join(__dirname, '..', 'www');
const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const pre = ['version.js', 'aggiorna.js', 'extra.js', 'ds.js', 'pagella.js', 'storico.js', 'calendario.js', 'ocr.js', 'controlla.js'].map(f => fs.readFileSync(path.join(www, f), 'utf8')).join('\n;\n');
const LU = JSON.parse(fs.readFileSync(path.join(__dirname, 'formazioni_g12.json'), 'utf8'));
let fail = 0;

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
  const up = A.matchLegaf([['Martinez Jo.', 'Inter', 'P', 1, -1, 0, 6, 6, [6]], ['Zè Pedro', 'Cagliari', 'D', 1, 0, 0, 6, 6, [6]]], 'Cagliari',
    [{ full: 'Zé Pedro', gk: false, pres: 14, gol: 1, ass: 0, mv: 6.1, fm: 6.3, ult: [6, 7, 6.5] }]);
  assert.deepStrictEqual(Object.keys(up), ['1']); assert.strictEqual(up[1][3], 14);
  const LGr = [['Paz N.', 'Como', 'C', 13, 4, 4, 6, 7.7, [7]], ['Douvikas', 'Como', 'A', 13, 6, 1, 6, 7.5, [7]], ['Butez', 'Como', 'P', 13, -10, 0, 6, 6, [6]], ['Thuram', 'Inter', 'A', 13, 6, 2, 6, 7.4, [7]], ['Martinez L.', 'Inter', 'A', 12, 5, 1, 6, 7.2, [7]]];
  const rg = A.parseRigoristi('Menu Como Inter Notizie. Rigoristi: Como 1° Nico Paz 2° Anastasios Douvikas — Inter 1° Lautaro Martinez 2° Marcus Thuram. Altre notizie', LGr, ['Como', 'Inter']);
  assert.deepStrictEqual(rg, { Como: ['Paz N.', 'Douvikas'], Inter: ['Martinez L.', 'Thuram'] });
  const sp = (cls, n) => ({ classList: { contains: c => c == cls }, nextSibling: { textContent: n + ' ' } });
  /* xGstats: abbinamento nomi (lettere speciali, nomi doppi, cognomi uguali, portieri finti) */
  const xr = [{ full: 'Giovanni Di Lorenzo', url: '/p/1', gk: false, min: 900, xg: 0.5, ass: 1 }, { full: 'Lorenzo Lucca', url: '/p/2', gk: false, min: 300, xg: 2, ass: 0 },
    { full: 'Frank Anguissa', url: '/p/3', gk: false, min: 800, xg: 1, ass: 2 }, { full: 'Rasmus Højlund', url: '/p/4', gk: false, min: 700, xg: 4, ass: 1 }, { full: 'Alex Meret', url: '/p/5', gk: true, min: 900, xg: null, ass: 0 }];
  const xm = A.matchXgs([['Di Lorenzo', 'Napoli', 'D'], ['Zambo Anguissa', 'Napoli', 'C'], ['Hojlund', 'Napoli', 'A'], ['Meret', 'Napoli', 'P'], ['Lucca', 'Napoli', 'A']], 'Napoli', xr);
  assert.deepStrictEqual(Object.keys(xm).length, 5); assert.strictEqual(xm['di lorenzo|napoli'][3], '/p/1'); assert.strictEqual(xm['zambo anguissa|napoli'][3], '/p/3'); assert.strictEqual(xm['hojlund|napoli'][1], 4);
  assert.deepStrictEqual(A.legafCards({ querySelectorAll: () => [sp('g', 3), sp('r', 1)], getAttribute: () => '6' }), { y: 3, rd: 1 });
  assert.strictEqual(A.matchLegaf([['Zè Pedro', 'Cagliari', 'D', 1, 0, 0, 6, 6, [6]]], 'Cagliari', [{ full: 'Zé Pedro', gk: false, pres: 14, gol: 1, ass: 0, mv: 6.1, fm: 6.3, ult: [6], y: 2, rd: 0 }])[0][9].join(), '2,0');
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
}

// 2. viste dell'app
// T_ONLY=<regex>: solo alcuni scenari, per lanciarli in parallelo (senza: tutti)
const ONLY = process.env.T_ONLY ? new RegExp(process.env.T_ONLY) : null;
function run(label, { now, mem = {} }) {
  if (ONLY && !ONLY.test(label)) return;
  const RealNow = Date.now; if (now) Date.now = () => now;
  const store = {}; const el = k => store[k] || (store[k] = { _h: '', set innerHTML(v) { this._h = v }, get innerHTML() { return this._h }, set textContent(v) { this._t = v }, classList: { add() {}, remove() {} }, querySelector: () => ({ focus() {}, onclick: null }), setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {} });
  global.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v, removeItem: k => delete mem[k], key: i => Object.keys(mem)[i], clear() { for (const k in mem) delete mem[k] }, get length() { return Object.keys(mem).length } };
  global.document = { querySelector: el, querySelectorAll: () => [], getElementById: el, addEventListener() {}, body: { appendChild() {} }, createElement: () => el(Math.random()), head: { appendChild() {} }, hidden: false };
  global.window = { addEventListener() {}, open() {} }; global.scrollTo = () => 0; global.navigator = { clipboard: { writeText: () => Promise.resolve() }, onLine: true };
  global.fetch = () => Promise.reject(new Error('offline nei test'));
  const errs = []; const chk = (n, s) => { if (typeof s != 'string') { errs.push(n + ': not string'); return } const m = s.match(/.{40}(undefined|NaN|\[object Object\]|null<).{20}/); if (m) errs.push(n + ': ' + m[0]) };
  try {
    eval(pre + '\n;\n' + main + `;recalc();pgSave();
    chk('oggi',vOggi());chk('merc',vMerc());chk('ds',vDS());chk('class',vClass());chk('cal',vCal());for(const d of ['p','r','t','l','g']){det=d;chk('det-'+d,vDet())}
    if(Date.now()<DEADLINE)chk('match',vMatch());
    P.forEach(p=>{openP(p.i);chk('openP '+p.n,store['#sh']._h)});openUpd();chk('upd',store['#sh']._h);editLU('op');chk('editLU',store['#sh']._h);editLU('me');chk('editLUme',store['#sh']._h);
    openRis();chk('ris',store['#sh']._h);chk('ready',readyRow());
    globalThis.__r={me:partial(ME.xi,ME.bench),op:partial(OP.xi,OP.bench),sim:sim&&[sim.w,sim.d,sim.l,sim.pr.w].map(x=>+x.toFixed(3)),seas:season(0).find(o=>o.t==MY),ready:readyCheck().map(x=>x.t),pag:(()=>{const D=pgLoad(),g=D[CURG]||{};return{pred:!!g.pred,real:!!g.real,fin:!!(g.real&&g.real.fin),card:/Giornata 12 ·/.test(vPag()),nv:Object.keys(VOTES).length,mefv:ME.xi.filter(p=>VOTES[p.n]&&VOTES[p.n].fv!=null).length,dl:Date.now()>=DEADLINE,me:g.real&&+g.real.me.tot.toFixed(1),md:g.real&&g.real.me.m}})(),cal:CALC&&CALC.L.map(x=>'G'+x.m.g+' '+x.op+' '+x.lv.k+' '+Math.round(x.w*100)+'/'+Math.round(x.l*100)),ds:(()=>{const R=DSR;return{diag:R.diag.map(d=>d.r+d.rk),fa:R.faTop.map(m=>m.x.n+'>'+m.out.n+' +'+m.g.toFixed(2)),tr:R.trTop.map(x=>x.t+': '+x.give.map(g=>g.n)+' => '+x.get.map(g=>g.n)+' '+x.gm.toFixed(2)+'/'+x.gt.toFixed(2)),sell:R.sell.map(s=>s.x.n),plan:(p=>p&&[p.gm.toFixed(2),p.base.top3.toFixed(2),p.s.top3.toFixed(2)])(dsPlan(R))}})()}`)
  } catch (e) { errs.push('THROW ' + e.stack.split('\n').slice(0, 3).join(' | ')) }
  Date.now = RealNow; if (errs.length) fail++;
  const r = globalThis.__r || {}; globalThis.__r = null;
  console.log('==', label, errs.length ? errs.slice(0, 8) : 'OK', JSON.stringify({ sim: r.sim, win: r.seas && +r.seas.win.toFixed(3), top3: r.seas && +r.seas.top3.toFixed(3), last: r.seas && +r.seas.last.toFixed(3), ready: r.ready, pag: r.pag, cal: r.cal, ds: r.ds }).slice(0, 1500));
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
// pagella: previsione salvata prima della chiusura, poi confronto a giornata finita (stesso telefono)
const PM = { lux_g12: JSON.stringify(LU) };
run('pagella: prima', { now: D('2026-12-10T12:00:00+01:00'), mem: PM });
// voti di prova (solo per il test) per tutti i giocatori delle due formazioni
const VV = {}; [...LU.me.xi, ...LU.op.xi, ...LU.me.bench.slice(0, 4)].forEach((n, i) => VV[n] = { v: 6 + (i % 3) * .5, fv: 6 + (i % 5) * .75 });
PM.dati_app = JSON.stringify({ ts: D('2026-12-15T09:00:00+01:00'), VOTES: { g: 12, v: VV } });
run('pagella: finita', { now: D('2026-12-15T10:00:00+01:00'), mem: PM });
if (!/"card":true/.test(globalThis.__lastLog || '')) { }
if (fail) { console.error(fail + ' scenari con errori'); process.exit(1) }

