/* web_dati.js — per la web app (iPhone): esegue "Aggiorna" dell'app in un browser sul server di GitHub
   e salva il risultato (localStorage.dati_app) in un file dati.json che la web app scarica.
   Nel browser del telefono i siti (fantacalcio.it, LEGAF, xGstats) non si possono leggere (CORS):
   qui le richieste le fa il server, con gli stessi parser dell'app (nessun codice duplicato).
   Uso: node tools/web_dati.js <cartella www> <file di uscita> [url del dati.json precedente] */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [, , WWW = 'www', OUT = 'dati.json', PREV = ''] = process.argv;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { const f = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b) }) });
(async () => {
  await new Promise(ok => srv.listen(8790, ok));
  let prev = null;
  if (PREV) try { const r = await fetch(PREV + '?t=' + Date.now()); if (r.ok) prev = await r.text(); JSON.parse(prev) } catch (e) { prev = null }
  console.log(prev ? 'Dati precedenti: ' + prev.length + ' byte' : 'Nessun dato precedente');
  const b = await chromium.launch(), pg = await b.newPage();
  pg.on('pageerror', e => console.log('Errore pagina:', e.message));
  const log = {};
  await pg.route(u => !u.href.startsWith('http://localhost:8790'), async route => {
    const u = new URL(route.request().url());
    if (/api\.github\.com/.test(u.host)) return route.abort();
    try { const r = await route.fetch({ timeout: 30000 }); log[u.host] = (log[u.host] || []).concat(r.status());
      await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': '*' } }) }
    catch (e) { log[u.host] = (log[u.host] || []).concat('errore'); await route.abort() } });
  await pg.goto('http://localhost:8790/index.html');
  await pg.evaluate(p => { localStorage.clear(); if (p) localStorage.setItem('dati_app', p) }, prev);
  await pg.reload(); await pg.waitForTimeout(3000);
  const res = await pg.evaluate(async () => { try { const r = await aggiornaTutto(t => console.log(t)); return { ok: true, warn: r.warn } } catch (e) { return { ok: false, err: String(e && e.message || e) } } });
  for (const h in log) { const c = {}; log[h].forEach(s => c[s] = (c[s] || 0) + 1); console.log(h, JSON.stringify(c)) }
  console.log('Risultato:', JSON.stringify(res));
  const d = await pg.evaluate(() => localStorage.getItem('dati_app'));
  await b.close(); srv.close();
  if (!res.ok || !d) { console.log('Aggiornamento non riuscito: tengo i dati precedenti'); if (prev) fs.writeFileSync(OUT, prev); process.exit(prev ? 0 : 1) }
  const D = JSON.parse(d); delete D.CALR;
  /* risultati di lega condivisi: chi apre la web app per la prima volta ha la classifica giusta (vedi mergeCALR) */
  try { const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'risultati_lega.json'), 'utf8')); if (C.length) { D.CALR = C; console.log('Risultati di lega condivisi:', C.length) } } catch (e) { console.log('Risultati di lega non letti:', e.message) }
  fs.writeFileSync(OUT, JSON.stringify(D)); console.log('Scritto', OUT, fs.statSync(OUT).size, 'byte');
})();
