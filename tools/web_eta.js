/* web_eta.js — GitHub salta molti avvii programmati (1/1/2027: 1 su 8, dati fermi da 9 ore). Il workflow quindi prova spesso
   e qui si decide se serve davvero: si rileggono i siti solo se i dati pubblicati sono più vecchi di
   - 15 minuti da 75 minuti prima della chiusura (formazioni ufficiali) alla fine della giornata (voti)
   - 55 minuti da venerdì a lunedì
   - 170 minuti negli altri giorni.
   Uso: node tools/web_eta.js <url di dati.json>   → scrive fare=true|false in GITHUB_OUTPUT */
const limite = (D, now) => { const g = D.g || {}, a = Date.parse(g.DLS) - 75 * 60e3, b = Date.parse(g.ENDS);
  if (now >= a && now <= b) return 15; return [5, 6, 0, 1].includes(new Date(now).getUTCDay()) ? 55 : 170 };
const serve = (D, now) => !D || !(D.ts > 0) || (now - D.ts) / 60e3 >= limite(D, now);
if (require.main === module) (async () => {
  let D = null; const now = Date.now();
  try { const r = await fetch(process.argv[2] + '?t=' + now); if (r.ok) D = await r.json() } catch (e) { console.log('dati.json non letto:', e.message) }
  const f = serve(D, now); console.log(D && D.ts ? `Dati di ${Math.round((now - D.ts) / 60e3)} minuti fa, limite ${limite(D, now)}` : 'Nessun dato pubblicato', '→', f ? 'aggiorno' : 'vanno ancora bene');
  if (process.env.GITHUB_OUTPUT) require('fs').appendFileSync(process.env.GITHUB_OUTPUT, 'fare=' + f + '\n') })();
module.exports = { limite, serve };
