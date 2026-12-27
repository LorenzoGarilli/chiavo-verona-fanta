// Sonda del DS: carica l'app in un finto browser e stampa i numeri interni del Direttore sportivo.
// Uso: node tools/probe_ds.js [espressione JS extra da valutare dopo dsBuild()]
const fs = require('fs'), path = require('path');
const www = path.join(__dirname, '..', 'www');
const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const pre = ['version.js', 'leghe.js', 'aggiorna.js', 'extra.js', 'mercato.js', 'ds.js', 'pagella.js', 'storico.js', 'calendario.js', 'ocr.js', 'controlla.js'].map(f => fs.readFileSync(path.join(www, f), 'utf8')).join('\n;\n');
Date.now = () => Date.parse('2026-12-10T12:00:00+01:00');
const mem = {}, el = () => ({ innerHTML: '', classList: { add() {}, remove() {} }, querySelector: () => ({ focus() {} }), setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {} });
global.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v, removeItem: k => delete mem[k], key: i => Object.keys(mem)[i], get length() { return Object.keys(mem).length } };
global.document = { querySelector: el, querySelectorAll: () => [], getElementById: el, addEventListener() {}, body: { appendChild() {} }, createElement: el, head: { appendChild() {} } };
global.window = { addEventListener() {}, open() {} }; global.scrollTo = () => 0; global.navigator = { clipboard: {}, onLine: true }; global.fetch = () => Promise.reject(0);
eval(pre + '\n;\n' + main + ';recalc();const R=dsBuild();' + (process.argv[2] || `
const F=x=>x==null?'-':(+x).toFixed(2);
console.log('FORZA PER REPARTO (media titolari tipo)');TEAMS.forEach(t=>console.log(t.padEnd(26),['P','D','C','A'].map(r=>r+' '+F(R.str[t][r])+' ('+R.rank(t,r)+')').join('  '),' tot '+F(R.val[t])));
console.log('\\nMIA ROSA');R.T[MY].slice().sort((a,b)=>a.r.localeCompare(b.r)||b.v-a.v).forEach(x=>console.log(x.r,x.n.padEnd(18),'base',F(x.p.base),'disp',F(dsAv(x.p)),'v',F(x.v),'st',x.p.st||'-','pres',x.p.pres,'fm',F(x.p.lg&&FMR(x.p.lg)),'pct',x.p.pct??'-'));
console.log('\\nSVINCOLATI',R.faTop.map(m=>m.x.n+' ('+m.x.r+' v '+F(m.x.v)+' fm '+F(m.x.fm)+' pres '+m.x.pres+') per '+m.out.n+' +'+F(m.g)).join('\\n'));
console.log('\\nSCAMBI',R.trTop.length);console.log('VENDI',R.sell.map(s=>s.x.n+': '+s.why.join('; ')).join('\\n'));`));
