/* mercato_check.js — controlla il file delle notizie di mercato prima di pubblicarlo (stesse regole con cui l'app lo accetta).
   Uso: node tools/mercato_check.js <mercato.json> [mercato.json di prima]   controlla e mostra cosa cambia
        node tools/mercato_check.js --chi [mercato.json]                     elenco dei giocatori da cercare
        node tools/mercato_check.js --base <file>                            scrive il file di partenza dai dati dentro l'app */
const fs = require('fs'), path = require('path'), www = path.join(__dirname, '..', 'www');
global.document = { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} } };
const M = require(path.join(www, 'mercato.js')), html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
const LG = JSON.parse(html.match(/const LG=(\[\[.*?\]\]\])/s)[1]), RO = JSON.parse(html.match(/const RO=(\{.*?\]\]\})/s)[1]);
const teams = [...new Set(LG.map(p => p[1]))], names = new Set(LG.map(p => p[0])), read = f => JSON.parse(fs.readFileSync(f, 'utf8')), [a, b] = process.argv.slice(2);
if (a == '--base') { fs.writeFileSync(b, JSON.stringify({ ts: M.MERC.ts, g: M.MERC.g, in: M.MERC.in }, null, 1) + '\n'); console.log('scritto', b); process.exit() }
if (a == '--chi') { const g = b ? read(b).g : M.MERC.g; console.log('ROSA DI CHIAVO VERONA (tutti, uno per uno):\n' + RO['Chiavo Verona'].map(x => { const p = LG.find(q => q[0] == x[0]); return x[0] + (p ? ' (' + p[1] + ', ' + p[2] + ')' : '') }).join(', '));
  const own = n => (Object.entries(RO).find(([, r]) => r.some(x => x[0] == n)) || ['svincolato'])[0]; console.log('\nGIÀ IN ELENCO, DI ALTRI:\n' + Object.keys(g).filter(n => own(n) != 'Chiavo Verona').map(n => n + ' (' + g[n].t + ', ' + own(n) + ')').join(', '));
  console.log('\nSQUADRE: ' + teams.join(', ')); process.exit() }
const bad = [], d = read(a), c = M.mercClean(d, teams, Date.now(), bad); Object.keys(d.g || {}).forEach(n => { if (!names.has(n)) bad.push(n + ': nome non trovato, deve essere scritto come su fantacalcio.it') });
if (b) { const o = read(b); if (!(Date.parse(d.ts) > Date.parse(o.ts))) bad.push('ts deve essere più recente di ' + o.ts);
  const D = M.mercDiff(o.g, d.g), pc = v => Math.round(v * 100) + '%'; console.log('Cambia: ' + (Object.keys(D).map(n => n + ' resta ' + pc(D[n][0]) + ' → ' + pc(D[n][1]) + (D[n][2] ? ' UFFICIALE ' + D[n][2] : '')).join('; ') || 'niente di importante'));
  Object.keys(D).filter(n => !D[n][2] && Math.abs(D[n][0] - D[n][1]) > .4).forEach(n => bad.push(n + ': cambia di oltre 40 punti senza essere ufficiale')) }
if (bad.length || !c) { console.error('NON VA BENE:\n- ' + bad.join('\n- ')); process.exit(1) }
console.log('OK:', Object.keys(c.g).length, 'giocatori,', c.in.length, 'arrivi, notizie del', c.ts);
