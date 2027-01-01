/* extra.js — funzioni dell'app Android:
   1. promemoria prima della chiusura e avviso se un titolare non è sicuro di giocare
   2. aggiornamento automatico all'apertura (dati più vecchi di 3 ore)
   3. controllo "formazione pronta"
   4. backup / ripristino dei dati salvati sul telefono
   5. avviso quando su GitHub c'è un APK più nuovo
   + inserimento a mano dei risultati di lega (Leghe Fantacalcio non ha un'API pubblica). */

const isNative = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const plug = n => window.Capacitor && Capacitor.Plugins ? Capacitor.Plugins[n] : null;
const xesc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const xget = (k, d) => { try { const v = localStorage.getItem(LK(k)); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
const xset = (k, v) => localStorage.setItem(LK(k), JSON.stringify(v)); /* LK: chiavi separate per ogni lega (leghe.js) */
const T0 = Date.now();

/* ---------- stile grafico: a = Chiaro gialloblù, b = Notte da stadio, o = originale ---------- */
const STILI = [['auto', 'Automatico'], ['a', 'Chiaro'], ['b', 'Scuro'], ['o', 'Originale']];
/* «Automatico» segue il tema del telefono (chiaro di giorno, scuro di notte se il telefono è impostato così) */
const stDark = () => { try { return matchMedia('(prefers-color-scheme: dark)').matches } catch (e) { return false } };
const stRes = s => s == 'auto' || !s ? (stDark() ? 'b' : 'a') : s;
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (xget('stile', 'auto') == 'auto') { applyStile('auto'); if (typeof draw == 'function') draw() } }) } catch (e) { }
function applyStile(s) {
  s = stRes(s); const h = document.documentElement;
  if (s == 'o') { delete h.dataset.stile; delete h.dataset.theme } else { h.dataset.stile = s; h.dataset.theme = s == 'b' ? 'dark' : 'light' }
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = s == 'b' ? '#0A1020' : s == 'a' ? '#F2F4F8' : m.content }
function setStile(s) { xset('stile', s); applyStile(s); if (typeof draw == 'function') draw(); if (document.getElementById('stsel')) document.querySelectorAll('#stsel button').forEach(b => b.classList.toggle('on', b.dataset.s == s)) }
try { applyStile(xget('stile', 'auto')) } catch (e) { }
try { (function () { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'stile.css';
  /* ui.css: il linguaggio visivo comune (si carica per ultimo e vale per tutti gli stili) */
  const u = document.createElement('link'); u.rel = 'stylesheet'; u.href = 'ui.css';
  document.addEventListener('DOMContentLoaded', () => { document.body.appendChild(l); document.body.appendChild(u) }) })() } catch (e) { }

(function css() {
  const s = document.createElement('style');
  s.textContent = `
.rdy{background:var(--surf);border-radius:22px;padding:14px 18px;margin-top:12px}
.rdy h3{display:flex;align-items:center;gap:10px;font-size:19px;margin:0 0 6px}
.rdy h3 i{width:12px;height:12px;border-radius:50%;background:#30A46C;flex:none}
.rdy.ko h3 i{background:#E5484D}.rdy.mid h3 i{background:#F5A524}
.rdy ul{margin:0;padding-left:20px;color:var(--mut);font-size:14px}.rdy li{margin:3px 0}
.xset{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line)}
.xset small{display:block;color:var(--mut)}
.xsw{appearance:none;width:46px;height:28px;border-radius:14px;background:var(--line);position:relative;flex:none;cursor:pointer;transition:.2s}
.xsw:checked{background:var(--acc,#123E85)}.xsw::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}
.xsw:checked::after{left:21px}
.xnew{display:block;background:#FFC62933;border-radius:16px;padding:12px 14px;margin:0 0 16px;color:var(--ink);text-decoration:none}
.ris{display:grid;grid-template-columns:1fr 64px 12px 64px 1fr;gap:6px;align-items:center;margin:8px 0}
.ris input{width:64px;font:600 16px Inter,sans-serif;padding:8px;border:1px solid var(--line);border-radius:10px;background:var(--surf);color:var(--ink);text-align:center}
.ris span:last-child{text-align:right}.ris span{font-size:13px;line-height:1.25;overflow-wrap:break-word;hyphens:auto}
.ris b{text-align:center;color:var(--mut)}
.xtoast{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:99;background:var(--ink);color:var(--surf);border-radius:16px;padding:12px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px #0004;font-size:14px}
.xtoast button{background:var(--surf);color:var(--ink);border:0;border-radius:10px;padding:8px 12px;font-weight:600;flex:none}`;
  document.head.appendChild(s) })();

function xtoast(text, btn, fn, ms) {
  document.querySelectorAll('.xtoast').forEach(e => e.remove());
  const e = document.createElement('div'); e.className = 'xtoast'; e.setAttribute('role', 'status');
  e.innerHTML = `<span>${xesc(text)}</span>${btn ? `<button>${xesc(btn)}</button>` : ''}`;
  if (btn) e.querySelector('button').onclick = () => { e.remove(); fn && fn() };
  document.body.appendChild(e); setTimeout(() => e.remove(), ms || 9000) }

/* ---------- 3. formazione pronta ---------- */
function readyCheck() {
  const out = [], xi = ME.xi, bench = ME.bench, ko0 = SF.length ? Math.min(...SF.map(m => new Date(m[2]).getTime())) : 0;
  /* un titolare incerto con un cambio sicuro dietro è una scelta voluta (vedi "Perché questa formazione"), non un errore */
  const cover = p => typeof subOf == 'function' ? subOf(p, bench) : bench.find(q => q.r == p.r && q.pv >= .6);
  xi.forEach(p => {
    if (p.st == 'infortunato' || p.st == 'squalificato') out.push({ k: 2, t: `${sn(p.n)} è ${p.st}: toglilo` });
    else if (p.st == 'assente') out.push({ k: 2, t: `${sn(p.n)} è fuori dalle probabili formazioni: controlla se è stato ceduto` });
    else if (p.pv < .75) { const c = cover(p); out.push({ k: c ? 0 : p.pv < .5 ? 2 : 1, t: `${sn(p.n)} gioca al ${Math.round(p.pv * 100)}%${MUST.includes(p.n) ? ' (sempre titolare)' : ''}: ${c ? 'se salta entra ' + sn(c.n) : CMB ? 'può entrare un altro ruolo, cambiando modulo' : 'nessun cambio sicuro in panchina'}` }) } });
  for (const r of ['P', 'D', 'C', 'A']) {
    if (!xi.some(p => p.r == r && p.pv < .9)) continue;
    if (!(CMB && r != 'P') && !bench.some(q => q.r == r && q.pv >= .6)) out.push({ k: 1, t: `Nessun ${{ P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' }[r]} sicuro in panchina` }) }
  const koN = SF.length ? Math.max(...SF.map(m => new Date(m[2]).getTime())) : 0;
  const late = xi.filter(p => p.ko && koN - ko0 > 48 * 3600e3 && new Date(p.ko).getTime() > koN - 24 * 3600e3 && p.pv < .9);
  if (late.length) out.push({ k: 1, t: `Posticipi, notizie tardi: ${late.map(p => sn(p.n)).join(', ')}` });
  return out }
function readyRow() {
  try {
    /* solo gli avvisi veri: i titolari incerti con un cambio sicuro sono già spiegati in "Perché questa formazione" */
    const c = readyCheck().filter(x => x.k > 0), k = c.reduce((m, x) => Math.max(m, x.k), 0);
    return `<div class="rdy ${k == 2 ? 'ko' : k == 1 ? 'mid' : ''}"><h3><i></i>${k == 2 ? 'Formazione da sistemare' : k == 1 ? 'Formazione quasi pronta' : 'Formazione pronta'}</h3>${c.length ? `<ul>${c.map(x => `<li>${xesc(x.t)}</li>`).join('')}</ul>` : ''}</div>`
  } catch (e) { return '' } }

/* ---------- 1. promemoria e avvisi ---------- */
const NOTIF = () => xget('notif_on', true);
async function notifPerm() { const L = plug('LocalNotifications'); if (!L) return false;
  try { let p = await L.checkPermissions(); if (p.display != 'granted') p = await L.requestPermissions(); return p.display == 'granted' } catch (e) { return false } }
async function scheduleReminders() {
  const L = plug('LocalNotifications'); if (!L || !isNative()) return;
  /* altra lega che salta questa giornata: orario solo stimato, restano i promemoria della nostra */
  if (LEGA && NOTIF() && !SF.some(m => m[2])) return;
  try { await L.cancel({ notifications: [{ id: 1 }, { id: 2 }] }) } catch (e) {}
  if (!NOTIF() || !(await notifPerm())) return;
  const dl = DEADLINE.getTime(), c = readyCheck(), bad = c.filter(x => x.k == 2).length, hh = kofT(DEADLINE), list = [];
  const body = bad ? `Da sistemare: ${c.filter(x => x.k == 2).map(x => x.t).join('; ')}` : c.length ? `Da controllare: ${c[0].t}` : 'La formazione consigliata è pronta: copiala su Leghe Fantacalcio.';
  if (dl - 3600e3 > Date.now() + 60e3) list.push({ id: 1, title: `Formazione: chiude alle ${hh}`, body, schedule: { at: new Date(dl - 3600e3), allowWhileIdle: true } });
  if (dl - 15 * 60e3 > Date.now() + 60e3) list.push({ id: 2, title: `Ultimi 15 minuti per la formazione`, body: 'Hai inserito la formazione su Leghe Fantacalcio?', schedule: { at: new Date(dl - 15 * 60e3), allowWhileIdle: true } });
  if (list.length) try { await L.schedule({ notifications: list }) } catch (e) { console.warn(e) } }
const kofT = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
/* dopo un aggiornamento: avvisa se un titolare è diventato incerto */
async function lineupAlert() {
  if (Date.now() >= DEADLINE.getTime()) return;
  const bad = ME.xi.filter(p => p.st == 'infortunato' || p.st == 'squalificato' || p.pv < .6);
  const key = CURG + ':' + bad.map(p => p.n).sort().join(','), seen = xget('alert_last', '');
  if (!bad.length || key == seen) { xset('alert_last', key); return }
  xset('alert_last', key);
  const t = bad.map(p => { const alt = ME.bench.find(q => q.r == p.r && q.pv >= .6); return `${sn(p.n)} ${p.st == 'infortunato' || p.st == 'squalificato' ? p.st : p.st == 'assente' ? 'fuori dalle probabili formazioni' : 'in dubbio (' + Math.round(p.pv * 100) + '%)'}${alt ? ', entra ' + sn(alt.n) : ''}` }).join('; ');
  xtoast(t, 'Vedi', () => { tab = 'g'; draw() }, 12000);
  const L = plug('LocalNotifications');
  if (L && isNative() && NOTIF() && document.hidden) try { await L.schedule({ notifications: [{ id: 3, title: 'Cambia la formazione', body: t, schedule: { at: new Date(Date.now() + 2000) } }] }) } catch (e) {} }
async function setNotif(on) { xset('notif_on', !!on); if (on && !(await notifPerm())) { xtoast('Le notifiche sono bloccate: attivale dalle impostazioni di Android.'); } await scheduleReminders() }

/* ---------- 4. backup ---------- */
function backupData() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k) } return { app: 'chiavo-verona-fanta', v: window.APP_VERSION, ts: Date.now(), data: o } }
const exportBackup = () => saveTxt('chiavo-fanta-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(backupData()), 'Backup Chiavo Fanta');
/* salva un file di testo: condivisione sul telefono (APK), download nel browser */
async function saveTxt(name, txt, title) {
  const F = plug('Filesystem'), S = plug('Share');
  if (isNative() && F && S) {
    try { const r = await F.writeFile({ path: name, data: txt, directory: 'CACHE', encoding: 'utf8' }); await S.share({ title, files: [r.uri] }); return } catch (e) { if (String(e && e.message).match(/cancel/i)) return; xtoast('Salvataggio non riuscito: ' + (e.message || e)); return } }
  /* iPhone: dalla schermata Home il download non è comodo, meglio il menu di condivisione (salva su File, WhatsApp…) */
  if (iOS()) try { const fl = new File([txt], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [fl] })) { await navigator.share({ title, files: [fl] }); return } } catch (e) { if (e && e.name == 'AbortError') return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove() }
/* iPhone/iPad nel browser o come app sulla schermata Home (le due cose hanno memorie separate) */
const iOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1);
const iHome = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
async function importBackup(inp) {
  const fl = inp.files && inp.files[0]; if (!fl) return;
  try { const j = JSON.parse(await fl.text()); if (j.app != 'chiavo-verona-fanta' || !j.data) throw new Error('non è un backup di questa app');
    if (!confirm(`Ripristino il backup del ${new Date(j.ts).toLocaleString('it-IT')}? I dati attuali su questo telefono verranno sostituiti.`)) return;
    /* un backup senza altre leghe non cancella quelle create su questo telefono */
    const keep = {}; if (!j.data.leghe) Object.keys(localStorage).filter(k => k == 'leghe' || LEGHE.some(l => k.startsWith(l.id + ':'))).forEach(k => keep[k] = localStorage.getItem(k));
    localStorage.clear(); for (const k in j.data) localStorage.setItem(k, j.data[k]); for (const k in keep) localStorage.setItem(k, keep[k]); location.reload() }
  catch (e) { xtoast('Ripristino non riuscito: ' + (e.message || e)) } }

/* ---------- 5. nuova versione ---------- */
const vnum = s => String(s || '').replace(/^v/, '').split('.').map(n => parseInt(n) || 0);
const vnewer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) != (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) } return false };
async function checkVersion(force) {
  const last = xget('ver_chk', null); if (!force && last && Date.now() - last.ts < 3 * 3600e3) return last.rel;
  try { const r = await fetch(`https://api.github.com/repos/${window.APP_REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) return null;
    const j = await r.json(), apk = (j.assets || []).find(a => /\.apk$/i.test(a.name)), rel = { tag: j.tag_name, url: apk ? apk.browser_download_url : j.html_url, page: j.html_url };
    /* pacchetto della sola parte web: web-<versione>-n<APK minimo>.zip */
    const wz = (j.assets || []).map(a => ({ a, m: /^web-[\d.]+-n(\d+)(?:-([0-9a-f]{64}))?\.zip$/.exec(a.name) })).find(x => x.m); if (wz) rel.web = { url: wz.a.browser_download_url, nmin: +wz.m[1], sha: wz.m[2] || '' };
    xset('ver_chk', { ts: Date.now(), rel }); return rel } catch (e) { return null } }
/* ---------- aggiornamento automatico (Capacitor Updater, solo dalle Release di GitHub) ----------
   Quasi tutte le novità sono nella parte web (HTML/JS): l'app scarica il pacchetto in sottofondo e lo usa dalla
   riapertura successiva, senza reinstallare. Serve l'APK solo se è più vecchio di «APK minimo» (file native_min):
   in quel caso resta l'avviso «Scarica». Se un pacchetto non parte, il componente torna da solo alla versione precedente. */
const UPD = () => isNative() ? plug('CapacitorUpdater') : null;
try { const U = UPD(); if (U) { U.notifyAppReady();
  /* tiene solo il pacchetto in uso e quello pronto per la prossima apertura */
  setTimeout(async () => { try { const c = await U.current(), l = await U.list(); for (const b of (l.bundles || [])) if (c && c.bundle && b.id != c.bundle.id && b.status == 'success') await U.delete({ id: b.id }) } catch (e) {} }, 20000) } } catch (e) {}
async function nativeBuild() { try { const i = await plug('App').getInfo(); return parseInt(i.build) || 0 } catch (e) { return 0 } }
/* esito dell'ultimo tentativo, mostrato sotto «Versione» nel pannello Aggiorna */
const webSt = m => xset('web_st', { ts: Date.now(), m });
async function liveUpdate(rel) {
  const U = UPD(); if (!rel) return false;
  if (!U) { webSt('componente di aggiornamento assente'); return false }
  if (!rel.web || !rel.web.sha) { webSt(rel.tag + (rel.web ? ' senza impronta del pacchetto' : ' senza pacchetto web')); return false }
  const nb = await nativeBuild(); if (nb < rel.web.nmin) { webSt(`serve l’APK: build ${nb}, minimo ${rel.web.nmin}`); return false }
  const d = xget('web_dl', null); if (d && d.tag == rel.tag) return true;
  if (LIVE_BUSY) return false; LIVE_BUSY = true; webSt('scarico ' + rel.tag + '…');
  try { const b = await U.download({ url: rel.web.url, version: rel.tag.replace(/^v/, ''), checksum: rel.web.sha }); await U.next({ id: b.id }); xset('web_dl', { tag: rel.tag, id: b.id }); xset('web_err', null); webSt(rel.tag + ' scaricata, attiva alla riapertura'); return true }
  catch (e) { console.warn('aggiornamento', e); const m = String(e && e.message || e).slice(0, 120); xset('web_err', m); webSt('errore: ' + m); return false }
  finally { LIVE_BUSY = false } }
var LIVE_BUSY = false;
function webStLine() { const w = xget('web_st', null); if (!w) return ''; const d = new Date(w.ts);
  return `<br><span style="font-size:12px">Aggiornamento automatico (${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}): ${xesc(w.m)}</span>` }
/* «controlla aggiornamenti» e avviso nel pannello: prima prova a scaricare la nuova versione dentro l'app, poi (solo se non si può) l'APK */
async function checkNow() {
  if (window.WEBAPP) { location.reload(); return }
  xtoast('Controllo gli aggiornamenti…', null, null, 30000);
  const rel = await checkVersion(true);
  if (!rel) { xtoast('Non riesco a controllare: sei connesso?'); return }
  if (!vnewer(rel.tag, window.APP_VERSION)) { xtoast('Hai già l’ultima versione'); openUpd(); return }
  if (UPD() && rel.web) xtoast(`Scarico la versione ${rel.tag}…`, null, null, 60000);
  if (await liveUpdate(rel)) { xset('ver_seen_' + rel.tag, true); openUpd(); xtoast(`Versione ${rel.tag} scaricata`, 'Attiva ora', liveNow, 15000); return }
  const why = !UPD() ? 'manca il componente di aggiornamento' : !rel.web || !rel.web.sha ? 'la versione non ha il pacchetto completo' : (await nativeBuild()) < rel.web.nmin ? 'serve un APK più recente' : (xget('web_err', null) || 'errore sconosciuto');
  openUpd(); xtoast(`Non si aggiorna da sola (${why}): installa l’APK`, 'Scarica', () => openUrl(rel.url), 20000) }
async function liveNow() { const d = xget('web_dl', null), U = UPD(); if (d && U) try { await U.set({ id: d.id }) } catch (e) { xtoast('Non riesco: chiudi e riapri l’app') } }
function openUrl(u) { window.open(u, '_system') }
function newVerBanner() { if (window.WEBAPP) return ''; const c = xget('ver_chk', null); if (!c || !c.rel || !vnewer(c.rel.tag, window.APP_VERSION)) return '';
  const d = xget('web_dl', null); if (d && d.tag == c.rel.tag) return `<a class="xnew" href="#" onclick="liveNow();return false"><b>Versione ${xesc(c.rel.tag)} pronta</b><br><span class="mut">Si attiva alla prossima apertura. Tocca per attivarla subito.</span></a>`;
  const w = xget('web_st', null); if (LIVE_BUSY && w) return `<div class="xnew"><b>Sto scaricando la versione ${xesc(c.rel.tag)}…</b><br><span class="mut">Fra poco ti avviso: non serve l’APK.</span></div>`;
  if (c.rel.web && UPD()) return `<a class="xnew" href="#" onclick="checkNow();return false"><b>Nuova versione ${xesc(c.rel.tag)} disponibile</b><br><span class="mut">Tocca per scaricarla: si installa da sola, i tuoi dati restano.</span></a>`;
  return `<a class="xnew" href="#" onclick="openUrl('${xesc(c.rel.url)}');return false"><b>Nuova versione ${xesc(c.rel.tag)} disponibile</b><br><span class="mut">Tocca per scaricare l’APK e installalo sopra a questa: i tuoi dati restano.</span></a>` }

/* ---------- risultati di lega a mano ---------- */
const golOf = t => Math.max(0, Math.floor((t - RULES.first) / RULES.step) + 1);
function openRis(g) {
  const open = CAL.filter(m => !m.ok && m.g <= CURG).map(m => m.g), gs = [...new Set(open)];
  g = g || gs[0] || CURG; const M = CAL.filter(m => m.g == g);
  $('#sh').innerHTML = `<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button><h2>Risultati giornata ${g}</h2>
  <p class="mut" style="margin-top:0">Scrivi i fantapunti di ogni squadra come li vedi su Leghe Fantacalcio. I gol li calcolo io (${RULES.first} il primo, poi ogni ${RULES.step}).</p>
  ${gs.length > 1 ? `<div class="seg">${gs.map(x => `<button class="${x == g ? 'on' : ''}" onclick="openRis(${x})">G${x}</button>`).join('')}</div>` : ''}
  ${legaCalBtn()}
  ${typeof ocrBtn == 'function' ? ocrBtn(`shotRis(this,${g})`, '📷 Leggi da screenshot di Leghe') : ''}
  ${M.map((m, i) => `<div class="ris"><span>${xesc(m.h)}</span><input id="rh${i}" type="number" inputmode="decimal" step="0.5" value="${m.ok ? m.hs : ''}" aria-label="Punti ${xesc(m.h)}"><b>–</b><input id="ra${i}" type="number" inputmode="decimal" step="0.5" value="${m.ok ? m.as : ''}" aria-label="Punti ${xesc(m.a)}"><span>${xesc(m.a)}</span></div>`).join('')}
  <button class="btn wide" style="margin-top:12px" onclick="saveRis(${g})">Salva i risultati</button><p id="rismsg" class="mut" role="status"></p>`;
  $('#sheet').classList.add('on') }
function saveRis(g) {
  const M = CAL.filter(m => m.g == g), D = datiGet() || {}, R = (D.CALR || []).filter(r => r.g != g); let n = 0;
  M.forEach((m, i) => { const h = num(document.getElementById('rh' + i).value), a = num(document.getElementById('ra' + i).value);
    if (h == null || a == null) return; R.push({ g, h: m.h, a: m.a, hs: h, as: a, res: golOf(h) + '-' + golOf(a) }); n++ });
  if (!n) { document.getElementById('rismsg').textContent = 'Scrivi almeno una partita.'; return }
  D.CALR = R; datiSet(D); LS.set('upd_req', { k: 'ris', ts: Date.now() }); location.reload() }

/* ---------- pannello Aggiorna (rifatto il 12/12): stato dei dati + un solo pulsante grande, poi elenchi raggruppati ---------- */
function updAgeMin() { const D = datiGet(); return D && D.ts ? (Date.now() - D.ts) / 60e3 : null }
/* cosa non è andato nell'ultimo Aggiorna (anche quello automatico all'apertura): se un sito cambia pagina si vede qui */
function updWarn(D) { const W = D && D.WARN; if (!W || !W.v || !W.v.length) return '';
  return `<div class="uwarn"><b>Ultimo aggiornamento (${xesc(fmtNow(W.ts))}): qualcosa non è stato letto</b><ul>${W.v.map(t => `<li>${xesc(t)}</li>`).join('')}</ul><small>I dati di prima restano. Se succede più volte di fila, il sito ha cambiato pagina e va sistemato l'app.</small></div>` }
function updPanel(R, UNMl) {
  const D = datiGet() || {}, m = updAgeMin(), st = xget('stile', 'auto'), short = t => String(t || '').replace(/(\d+) (\w{3})\w*/, '$1 $2');
  const age = m == null ? 'Dati del file iniziale' : m < 2 ? 'Aggiornati adesso' : m < 60 ? `Aggiornati ${Math.round(m)} min fa` : m < 1440 ? `Aggiornati ${Math.round(m / 60)} h fa` : 'Aggiornati il ' + fmtNow(D.ts).split(',')[0];
  /* voti: la data vale solo se sono della giornata in corso; prima della chiusura non ce ne sono ancora (prima restava la data del file, «8 dic») */
  const lv = m == null || m > 720 ? 'old' : m > 180 ? 'mid' : 'ok';
  const row = (k, v) => `<div><small>${k}</small><b>${xesc(short(v))}</b></div>`;
  const chev = '<i class="uch" aria-hidden="true">›</i>';
  return `<h2 class="uh">Aggiorna</h2>
  <div class="uhero"><div class="uage"><span class="udot ${lv}"></span>${age}</div>
    <div class="ugrid">${row('Voti', D.VOTES && D.VOTES.g == CURG ? VUPD : Date.now() < DEADLINE ? 'dal ' + new Date(DLS).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) : 'in arrivo')}${row('Formazioni', DUPD)}${row('Statistiche', typeof statTs == 'function' && statTs(D) ? fmtNow(statTs(D)) : 'file iniziale')}</div>
    <button class="ubig" onclick="reqUpd(this)"><span class="usp" aria-hidden="true"></span><span class="ubt">Aggiorna adesso</span></button>
    ${updWarn(D)}
    <p id="updmsg" class="umsg" role="status">${window.WEBAPP || LEGA ? 'I dati li prepara un server, di solito ogni ora nei giorni di partita e ogni 3 negli altri: il pulsante scarica gli ultimi pronti. Arrivano anche da soli quando apri l’app.' : 'Si aggiorna anche da solo quando apri l’app, se i dati hanno più di 3 ore.'}</p></div>
  ${newVerBanner()}
  <div class="ulbl">Lega${LEGHE.length ? ' · ' + xesc((LEGA || LEGA_B).name) : ''}</div>
  <div class="ugrp">
    <button class="urow" onclick="openRis()"><span><b>Risultati di giornata</b><small>${LEGA ? 'Ricarica il calendario o scrivili a mano, a fine giornata' : 'Leghe non li condivide: inseriscili a fine giornata'}</small></span>${chev}</button>
    <label class="urow"><span><b>Rose della lega</b><small>${R ? `“${xesc(R.name)}” del ${new Date(R.ts).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}` : 'Quelle del file iniziale'} · carica l’Excel dopo un acquisto</small></span>${chev}<input type="file" accept=".xlsx,.xls,.csv" onchange="upRose(this)" style="display:none"></label>
    ${R && !LEGA ? `<button class="urow" onclick="resetRose()"><span><b class="ured">Torna alle rose iniziali</b></span></button>` : ''}
    ${legaRow()}
  </div>
  <p id="upmsg" class="umsg" role="status"></p>
  ${UNMl && UNMl.length ? `<p class="umsg">Senza statistiche (nomi non riconosciuti): ${UNMl.map(xesc).join(', ')}.</p>` : ''}
  <div class="ulbl">Impostazioni</div>
  <div class="ugrp">
    <div class="urow ustatic"><span><b>Stile</b></span></div>
    <div class="useg" id="stsel">${STILI.map(([k, n]) => `<button data-s="${k}" class="${k == st ? 'on' : ''}" onclick="setStile('${k}')">${n}</button>`).join('')}</div>
    ${window.WEBAPP ? '' : `<label class="urow"><span><b>Promemoria</b><small>1 ora e 15 minuti prima della chiusura, e se un tuo titolare diventa incerto</small></span><input class="xsw" type="checkbox" ${NOTIF() ? 'checked' : ''} onchange="setNotif(this.checked)"></label>`}
    <div class="urow ustatic ucol"><span><b>Backup</b><small>Formazioni, rose e risultati sono solo su questo telefono</small></span>
      <span class="ubk"><button class="upill" onclick="exportBackup()">Esporta</button><label class="upill">Importa<input type="file" accept="application/json,.json" onchange="importBackup(this)" style="display:none"></label></span></div>
  </div>
  <div class="ufoot">Versione ${xesc(window.APP_VERSION)} · <a href="#" onclick="checkNow();return false">Controlla aggiornamenti</a>${webStLine()}</div>
  ${typeof updFonti == 'function' ? updFonti() : ''}` }
/* vecchio blocco, usato solo se index.html non chiama updPanel */
function updExtra() { return newVerBanner() }
(() => { const c = document.createElement('style'); c.textContent = `
#sh .uh{margin:0 0 14px;font-size:28px;letter-spacing:-.02em}
.uhero{background:var(--bg);border-radius:20px;padding:16px 16px 12px;margin-bottom:16px}
.uage{display:flex;align-items:center;gap:8px;font-size:20px;font-weight:700;letter-spacing:-.01em}
.uwarn{margin:10px 0 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--warn2,#F5A524) 14%,transparent);font-size:13px}.uwarn ul{margin:4px 0;padding-left:18px}.uwarn small{color:var(--mut)}.udot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--ok,#1C8A4C)}.udot.mid{background:var(--warn2,#F5A524)}.udot.old{background:var(--bad,#C2372B)}
.ugrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
.ugrid div{background:var(--surf);border-radius:12px;padding:8px 10px;min-width:0}
.ugrid small{display:block;color:var(--mut);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.ugrid b{display:block;font-size:13px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ubig{width:100%;min-height:54px;border:0;border-radius:16px;background:var(--acc,#123E85);color:#fff;font:inherit;font-size:17px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;box-shadow:0 6px 18px color-mix(in srgb,var(--acc,#123E85) 30%,transparent);transition:transform .1s}
.ubig:active{transform:scale(.98)}.ubig:disabled{opacity:.85}
.usp{width:18px;height:18px;border-radius:50%;border:2.5px solid #ffffff55;border-top-color:#fff;display:none}
.ubig:disabled .usp{display:block;animation:uspin .8s linear infinite}@keyframes uspin{to{transform:rotate(360deg)}}
.ubig::before{content:'↻';font-size:20px;line-height:1}.ubig:disabled::before{display:none}
.umsg{color:var(--mut);font-size:13px;margin:10px 2px 0;text-align:center}.umsg:empty{display:none}
.ulbl{color:var(--mut);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin:20px 4px 8px}
.ugrp{background:var(--bg);border-radius:16px;overflow:hidden}
.urow{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:12px 14px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer;min-height:52px}
.ugrp>.urow:first-child{border-top:0}.urow.ustatic{cursor:default}
.urow span{min-width:0}.urow b{display:block;font-weight:600}.urow small{display:block;color:var(--mut);font-size:13px;margin-top:2px}
.ured{color:var(--bad,#C2372B)}.uch{font-style:normal;color:var(--mut);font-size:22px;line-height:1}
.useg{display:flex;gap:2px;margin:-4px 14px 12px;background:color-mix(in srgb,var(--mut) 16%,transparent);border-radius:10px;padding:2px}
.useg button{flex:1;border:0;background:none;border-radius:8px;padding:8px 4px;font:inherit;font-size:13px;font-weight:600;color:var(--ink);cursor:pointer;min-height:36px}
.useg button.on{background:var(--surf);box-shadow:0 1px 3px #0002}
.urow.ucol{flex-direction:column;align-items:stretch}.ubk{display:flex;gap:8px;flex:none}.ucol .upill{flex:1;text-align:center;padding:10px 12px}.upill{border:0;background:var(--surf);color:var(--acc,#123E85);border-radius:16px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.ufoot{text-align:center;color:var(--mut);font-size:13px;margin:22px 0 0}.ufoot a{color:var(--acc,#123E85);font-weight:600;text-decoration:none}
.xnew{margin:0 0 4px}
.ufonti{color:var(--mut);font-size:13px;margin:16px 4px 8px;text-align:center}.ufonti b{display:block;color:var(--ink);font-size:13px;margin-bottom:4px}.ufonti p{margin:0 0 6px}.ufonti a{color:var(--acc,#123E85);font-weight:600}`; document.head.appendChild(c) })();

/* ---------- 2. avvio ---------- */
async function appReady() {
  scheduleReminders(); lineupAlert(); if (typeof mercPull == 'function') setTimeout(() => mercPull(), 2500);
  if (window.WEBAPP) { webPull(); return }
  checkVersion(false).then(async rel => { if (!rel || !vnewer(rel.tag, window.APP_VERSION)) return;
    if (await liveUpdate(rel)) { if (!xget('ver_seen_' + rel.tag, false)) { xset('ver_seen_' + rel.tag, true); xtoast(`Versione ${rel.tag} scaricata: sarà attiva alla prossima apertura`, 'Attiva ora', liveNow, 10000) } return }
    if (!xget('ver_seen_' + rel.tag, false)) { xset('ver_seen_' + rel.tag, true); xtoast(`C’è la versione ${rel.tag}: serve installare l’APK`, 'Scarica', () => openUrl(rel.url), 12000) } });
  if (LEGA) { webPull(); return }
  const D = datiGet();
  /* statistiche salvate senza il ruolo di Leghe (versioni prima del 23/12): si rileggono subito, senza aspettare le 3 ore */
  const oldR = D && D.FCS && D.FCS.v && D.FCS.v[0] && D.FCS.v[0].length < 12 && Date.now() - D.ts > 10 * 60e3;
  if (isNative() && navigator.onLine !== false && (!D || !D.ts || oldR || Date.now() - D.ts > 3 * 3600e3)) {
    xtoast('Aggiorno i dati…', null, null, 60000);
    try { const r = await aggiornaTutto(() => {});
      const quiet = Date.now() - T0 < 20000 && !document.querySelector('#sheet.on');
      if (quiet) { LS.set('upd_req', { k: 'dati', ts: Date.now(), v: VUPD, d: DUPD, warn: r.warn }); location.reload() }
      else xtoast('Dati aggiornati', 'Mostra', () => location.reload(), 15000) }
    catch (e) { xtoast('Aggiornamento automatico non riuscito: riprova da ↻') } } }
/* web app: all'apertura (e quando torni sull'app) scarica dati.json se è più nuovo, al massimo ogni 15 minuti */
async function webPull() { if (navigator.onLine === false || Date.now() - xget('web_chk', 0) < 15 * 60e3) return; xset('web_chk', Date.now());
  try { const R = await webDati(), D = datiGet(); if (D && D.ts >= R.ts) return; await aggiornaWeb(null, R);
    const quiet = Date.now() - T0 < 20000 && !document.querySelector('#sheet.on');
    if (quiet) { LS.set('upd_req', { k: 'dati', ts: Date.now(), v: VUPD, d: DUPD, warn: [] }); location.reload() } else xtoast('Dati aggiornati', 'Mostra', () => location.reload(), 15000) } catch (e) {} }
document.addEventListener('visibilitychange', () => { if ((window.WEBAPP || LEGA) && !document.hidden) webPull() });
document.addEventListener('visibilitychange', () => { if (!document.hidden && typeof DEADLINE != 'undefined') { const D = datiGet(); if (isNative() && !LEGA && D && Date.now() - D.ts > 3 * 3600e3) appReady() } });

/* ---------- movimento: al cambio di scheda il contenuto entra con una dissolvenza e i numeri grandi salgono ----------
   Solo quando cambia la scheda (non a ogni ridisegno) e mai se il telefono chiede meno animazioni. */
(function () {
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false } };
  const count = el => { const m = (el.textContent || '').match(/^(\d{1,3})%$/); if (!m) return; const to = +m[1], t0 = performance.now(), D = 450;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + '%'; if (k < 1) requestAnimationFrame(step) }; requestAnimationFrame(step) };
  let last = null;
  const hook = () => { if (typeof draw != 'function' || draw.__ui) return; const d0 = draw;
    draw = function () { const r = d0.apply(this, arguments); try { const t = typeof tab != 'undefined' ? tab : null;
      if (t !== last && last !== null && !calm()) { const v = document.getElementById('view'); if (v) { v.classList.remove('tabin'); void v.offsetWidth; v.classList.add('tabin');
        v.querySelectorAll('.m2p b, .msw b, .big3').forEach(count) } } last = t } catch (e) { } return r };
    draw.__ui = 1; last = typeof tab != 'undefined' ? tab : null };
  document.addEventListener('DOMContentLoaded', hook); window.addEventListener('load', hook) })();
