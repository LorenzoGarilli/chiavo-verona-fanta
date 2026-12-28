/* leghe.js — più leghe nella stessa app (dal 26/12, per il secondo allenatore che ha un altro fantacalcio).
   La nostra lega («base») resta com'era: dati nel file, chiavi di localStorage senza prefisso.
   Le altre leghe esistono solo sul telefono di chi le crea: mai nel repository né nel sito (sono pubblici).
     localStorage.leghe    = [{ id, name, my, ts, CAL:[{g,sa,h,a,hs,as,res,ok}] }]
     localStorage.lega_on  = id della lega aperta («base» = la nostra)
     localStorage['<id>:…'] = tutto il resto di quella lega (formazioni, rose, regole, pagella, risultati…): vedi LK()
   I dati di Serie A (probabili, voti, statistiche, xG) sono gli stessi per tutte: stanno in dati_app, scritti con le giornate
   della NOSTRA lega. legaDati() li traduce nelle giornate dell'altra passando dalla giornata di Serie A. */
const LEGA_B = { id: 'base', name: 'Fantanta roba 2.0', my: 'Chiavo Verona' };
const lgRaw = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
const lgPut = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const LEGHE = (() => { const L = lgRaw('leghe', []); return Array.isArray(L) ? L.filter(l => l && l.id && l.my && Array.isArray(l.CAL) && l.CAL.length) : [] })();
/* la lega aperta: null = la nostra. Se i suoi dati sono incompleti si torna alla nostra invece di bloccare l'app */
const LEGA = (() => { const l = LEGHE.find(x => x.id == lgRaw('lega_on', 'base')), r = l && lgRaw(l.id + ':ro_up', null); return r && r.RO && r.RO[l.my] ? l : null })();
/* chiavi uguali per tutte le leghe: impostazioni dell'app, non della lega */
const LK = k => !LEGA || /^(leghe|lega_on|tab|det|stile|web_dl|web_st|web_err|notif_on|mkt|merc|merc_chk|merc_new)$|^ver_/.test(k) ? k : LEGA.id + ':' + k;
const legaNz = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- avvio: sostituisce squadra, rose e calendario (chiamata da index.html subito prima di applyDati) ---------- */
let SA_B = {}; /* giornata della nostra lega → giornata di Serie A */
function applyLega() {
  CAL.forEach(m => { SA_B[m.g] = m.sa }); if (!LEGA) return;
  const R = lgRaw(LK('ro_up'), {}).RO, names = new Set(), G = legaG({ CURG, DLS, ENDS, NEXTDLS });
  for (const t in RO) delete RO[t]; for (const t in R) { RO[t] = R[t]; R[t].forEach(x => names.add(x[0])) }
  /* LMAP serve anche a sapere chi è svincolato: via i giocatori delle nostre rose che qui non ha nessuno */
  for (const n in LMAP) if (!names.has(n)) delete LMAP[n];
  CAL.length = 0; LEGA.CAL.forEach(m => CAL.push(Object.assign({}, m)));
  MY = LEGA.my; TEAMS = Object.keys(RO); HIST.length = 0; INJ.length = 0;
  CURG = G.CURG; DLS = G.DLS; ENDS = G.ENDS; NEXTDLS = G.NEXTDLS; legaSF(G) }
/* solo le mie partite: con squadre dispari ogni tanto si riposa, e quella giornata è come se la lega la saltasse */
const legaMie = () => LEGA.CAL.filter(m => m.h == LEGA.my || m.a == LEGA.my);
/* giornata, chiusura e partite nella numerazione dell'altra lega. Se lei in quella giornata di Serie A non gioca (o tu riposi) si va
   alla prossima: orari non ancora noti (ko null) e chiusura stimata di settimana in settimana */
function legaG(G) {
  const sa = SA_B[G.CURG], C = legaMie(), m = C.find(x => x.sa == sa); if (m) return Object.assign({}, G, { CURG: m.g });
  const D7 = 864e5 * 7, iso = t => new Date(t).toISOString(), nx = C.filter(x => x.sa > sa).sort((a, b) => a.sa - b.sa)[0];
  if (nx) { const t = new Date(G.NEXTDLS).getTime() + (nx.sa - sa - 1) * D7, S = typeof SAC != 'undefined' && SAC[nx.sa] ? SAC[nx.sa].split('|') : [];
    return { CURG: nx.g, DLS: iso(t), ENDS: iso(t + 3 * 864e5), NEXTDLS: iso(t + D7), SF: S.map(x => [...x.split('-'), null]) } }
  const l = C.slice().sort((a, b) => b.g - a.g)[0], t = Math.min(new Date(G.DLS).getTime() - D7, Date.now() - 5 * 864e5); /* campionato di lega finito: resta l'ultima giornata, chiusa */
  return { CURG: l.g, DLS: iso(t), ENDS: iso(t + 3 * 864e5), NEXTDLS: iso(t + D7), SF: G.SF } }
function legaSF(G) { if (G.SF && G.SF.length) { SF.length = 0; G.SF.forEach(x => SF.push(x)) } }

/* ---------- dati di Serie A tradotti ---------- */
let LGC = null; /* ultima traduzione, finché dati_app non cambia */
function legaDati(D, key) {
  const own = lgRaw(LK('dati_lega'), null) || {}; key = (key || '') + '|' + JSON.stringify(own); if (LGC && LGC.key === key) return LGC.D;
  let O = null;
  if (D) {
    O = Object.assign({}, D); delete O.CALR;
    /* nomi: come sono scritti nelle rose di questa lega (stesso listone, possono cambiare accenti e punti) */
    const NM = {}; for (const t in RO) RO[t].forEach(([n]) => { const k = legaNz(n); NM[k] = NM[k] === undefined || NM[k] === n ? n : null });
    const nm = n => NM[legaNz(n)] || n, ren = o => { const r = {}; for (const n in o) { const k = nm(n); if (r[k] === undefined || k === n) r[k] = o[n] } return r };
    const gm = g => { const m = legaMie().find(x => x.sa == SA_B[g]); return m ? m.g : null };
    if (D.g) O.g = legaG(D.g);
    if (D.PCT) { const g = gm(D.PCT.g); if (g == null) delete O.PCT; else O.PCT = Object.assign({}, D.PCT, { g, v: ren(D.PCT.v || {}) }, D.PCT.s ? { s: D.PCT.s.map(nm) } : {}) }
    if (D.VOTES) { const g = gm(D.VOTES.g); if (g == null) delete O.VOTES; else O.VOTES = { g, v: ren(D.VOTES.v || {}) } }
    if (D.INJN) O.INJN = ren(D.INJN); if (D.INJA) O.INJA = ren(D.INJA);
    if (D.MV && D.MV.p) O.MV = Object.assign({}, D.MV, { p: ren(D.MV.p) });
    O.INJ = legaInj(O) }
  if (own.CALR && own.CALR.length) (O = O || {}).CALR = own.CALR;
  LGC = { key, D: O }; return O }
/* infortunati miei e dell'avversario (nei dati ci sono solo quelli della nostra lega) */
function legaInj(D) { if (!D.INJN || typeof injRow != 'function') return [];
  const g = D.g ? D.g.CURG : CURG, m = CAL.find(x => x.g == g && (x.h == MY || x.a == MY)), op = m ? (m.h == MY ? m.a : m.h) : null, T = {}, out = [];
  LG.forEach(x => { T[legaNz(x[0])] = x[1] });
  [MY, op].forEach(o => (RO[o] || []).forEach(([n, , r]) => { const st = D.INJN[n]; if (!/^(infortunato|squalificato|dubbio)$/.test(st || '')) return;
    out.push(injRow(n, o, T[legaNz(n)] || '', r, st, D.INJA && D.INJA[n], D.DUPD || '')) }));
  return out }
/* di questa lega si salvano solo i risultati: il resto di dati_app è comune */
function legaSet(d) { lgPut(LK('dati_lega'), { CALR: d && d.CALR || [] }) }

/* ---------- lettura dei file di Leghe ---------- */
/* testo di una cella: spazi doppi via, niente < e > (i nomi finiscono nelle pagine dell'app) */
const legaTx = v => String(v == null ? '' : v).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
/* Calendario (Excel «Calendario» di Leghe): blocchi affiancati «Nª Giornata lega» / «Mª Giornata serie a», sotto le partite:
   [girone] casa, punti, punti, trasferta, risultato («2-1» o «-»). Non dipende dalle colonne esatte.
   Le squadre che si chiamano con un numero («1907») si riconoscono dalla colonna, che è la stessa delle altre partite. */
function parseCalX(rows) {
  const out = [], rw = [], ps = {}, S = legaTx, RP = /^(ripos[oai]|turno di riposo)\b/i, HL = /^(\d+)\s*[ªa°^]?\s*giornata\s+(di\s+)?lega/i, HS = /(\d+)\s*[ªa°^]?\s*giornata\s+(di\s+)?serie\s*a/i;
  const nu = v => { if (v == null || v === '') return null; const x = typeof v == 'number' ? v : /^-?\d+([.,]\d+)?$/.test(S(v)) ? parseFloat(S(v).replace(',', '.')) : NaN; return isFinite(x) ? x : null };
  const add = (g, sa, X, ih, ia) => { const h = S(X[ih]), a = S(X[ia]); if (RP.test(h) || RP.test(a)) return; /* turno di riposo: non è una partita */
    const pt = X.slice(ih + 1, ia).map(nu).filter(x => x != null), r = X.slice(ia + 1).map(S).find(t => /^\d+\s*[-–:]\s*\d+$/.test(t));
    const hs = pt[0] || 0, as = pt.length > 1 ? pt[pt.length - 1] : 0, ok = hs > 0 && as > 0;
    out.push({ g, sa, h, a, hs: ok ? hs : null, as: ok ? as : null, res: ok && r ? r.replace(/\s*[-–:]\s*/, '-') : '-', ok }) };
  rows.forEach((row, i) => (row || []).forEach((v, c) => { const m = S(v).match(HL); if (!m) return;
    let e = c + 1; while (e < Math.max(row.length, c + 6) && !HL.test(S(row[e])) && e < c + 7) e++;
    let sa = null; for (let q = c; q < e; q++) { const y = S(row[q]).match(HS); if (y) { sa = +y[1]; break } }
    for (let j = i + 1; j < rows.length; j++) { const X = (rows[j] || []).slice(c, e); if (X.some(x => HL.test(S(x)))) break;
      const nm = X.map((x, q) => [S(x), q]).filter(([t]) => t && nu(t) == null && !/^(\d+\s*[-–:]\s*\d+|[-–])$/.test(t));
      if (nm.length < 2) { if (X.every(x => S(x) === '')) break; rw.push([+m[1], sa, X]); continue }
      const [h, a] = nm.slice(-2); ps[h[1] + ',' + a[1]] = (ps[h[1] + ',' + a[1]] || 0) + 1; rw.push([+m[1], sa, X, h[1], a[1]]) } }));
  const top = Object.keys(ps).sort((x, y) => ps[y] - ps[x])[0], [ih, ia] = top ? top.split(',').map(Number) : [];
  rw.forEach(([g, sa, X, h, a]) => { const at = top && S(X[ih]) && S(X[ia]); /* una sola colonna fuori posto = nome fatto di numeri */
    if (h == null) { if (at) add(g, sa, X, ih, ia) } else if (at && (h == ih) != (a == ia)) add(g, sa, X, ih, ia); else add(g, sa, X, h, a) });
  return out.sort((x, y) => x.g - y.g) }
/* Rose: due formati di Leghe. (1) blocchi «Ruolo, Calciatore, Squadra, Costo» con il nome della squadra sopra;
   (2) una squadra ogni tre colonne, quello che usa già la nostra lega (parseRose in index.html). */
function parseRoseX(rows) {
  const R = {}, S = legaTx; let mantra = false;
  rows.forEach((row, i) => (row || []).forEach((v, c) => { if (!/^(ruolo|r\.?)$/i.test(S(v))) return;
    const H = (row || []).slice(c, c + 6).map(S), cn = H.findIndex(x => /^(calciatore|giocatore|nome)$/i.test(x)), cc = H.findIndex(x => /^(costo|crediti|prezzo)$/i.test(x)); if (cn < 1) return;
    let t = ''; for (let j = i - 1; j >= Math.max(0, i - 3) && !t; j--) t = S((rows[j] || [])[c]) || S((rows[j] || [])[c + 1]); if (!t) return;
    const L = []; for (let j = i + 1; j < rows.length; j++) { const r = S((rows[j] || [])[c]), n = S((rows[j] || [])[c + cn]); if (!r || !n || /crediti/i.test(r)) break;
      if (!/^[PDCA]$/i.test(r)) mantra = true; L.push([n.replace(/\s*\*$/, ''), +((rows[j] || [])[c + cc]) || 0, r.charAt(0).toUpperCase()]) }
    if (L.length) R[t] = L }));
  return Object.keys(R).length ? { R, mantra } : { R: typeof parseRose == 'function' ? parseRose(rows.map(w => (w || []).map(v => typeof v == 'string' ? legaTx(v) : v)), 40) : {}, mantra: false, pos: true } }
/* nel formato (2) il ruolo è dedotto dalla posizione (3 portieri, 8, 8, 6): se le statistiche conoscono il giocatore vale il loro.
   Chi non è nelle statistiche prende il ruolo di chi lo precede: le rose sono in ordine portieri, difensori, centrocampisti, attaccanti */
function legaRuoli(R) { const by = {}; LG.forEach(x => { const k = legaNz(x[0]); by[k] = by[k] === undefined || by[k] === x[2] ? x[2] : null });
  for (const t in R) { let last = 'P'; R[t].forEach(x => { const r = by[legaNz(x[0])]; last = x[2] = r || last }) } return R }
/* i nomi delle squadre del calendario come nelle rose; torna l'elenco di quelle che non si trovano */
function legaNomi(C, R) { const by = {}, no = new Set(); Object.keys(R).forEach(t => { const k = legaNz(t); if (k) by[k] = by[k] === undefined ? t : null });
  C.forEach(m => ['h', 'a'].forEach(k => { const t = R[m[k]] ? m[k] : by[legaNz(m[k])]; /* prima il nome uguale: «***» e «🔥» senza segni sarebbero vuoti */ if (t) m[k] = t; else no.add(m[k]) })); return [...no] }
/* gol della partita con le soglie della lega, quando nel file manca il risultato (rc = calcolato da noi: si rifà se cambiano le soglie) */
function legaGol(C, first, step) { const g = t => Math.max(0, Math.floor((t - first) / step) + 1); C.forEach(m => { if (m.ok && (m.rc || !/^\d+-\d+$/.test(m.res))) { m.res = g(m.hs) + '-' + g(m.as); m.rc = 1 } }); return C }
/* giornate con meno partite del previsto: qualcosa non è stato letto, meglio dirlo che avere una classifica sbagliata */
function legaBuchi(C) { const T = new Set(C.flatMap(m => [m.h, m.a])).size, n = {}; C.forEach(m => n[m.g] = (n[m.g] || 0) + 1); return Object.keys(n).filter(g => n[g] != Math.floor(T / 2)).map(Number) }
async function legaXls(file) { await loadXLSX(); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); return wb.SheetNames.map(s => XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: null })) }
async function legaRoseFile(file) { let b = null; for (const rows of await legaXls(file)) { const x = parseRoseX(rows); if (!b || Object.keys(x.R).length > Object.keys(b.R).length) b = x }
  if (b && b.mantra) throw new Error('è una lega Mantra: per ora l’app gestisce solo il Classic');
  if (!b || Object.keys(b.R).length < 2) throw new Error('non trovo le squadre. Usa l’Excel «Rose» esportato da Leghe Fantacalcio'); return b.pos ? legaRuoli(b.R) : b.R }
async function legaCalFile(file) { let b = []; for (const rows of await legaXls(file)) { const x = parseCalX(rows); if (x.length > b.length) b = x }
  if (!b.length) throw new Error('non trovo le giornate. Usa l’Excel «Calendario» esportato da Leghe Fantacalcio');
  if (b.some(m => !m.sa)) throw new Error('manca la giornata di Serie A accanto a quella di lega'); return b }

/* ---------- scelta della lega in alto (solo se ce n'è più di una) ---------- */
function legaBar() { const el = document.getElementById('lsel'); if (!el || !LEGHE.length) return; const on = LEGA ? LEGA.id : 'base';
  el.hidden = false; el.innerHTML = `<div class="lsw" role="group" aria-label="Lega">${[LEGA_B, ...LEGHE].map(l => `<button class="${l.id == on ? 'on' : ''}" aria-pressed="${l.id == on}" onclick="legaVai('${xesc(l.id)}')">${xesc(l.name)}</button>`).join('')}</div>` }
function legaVai(id) { if (id == (LEGA ? LEGA.id : 'base')) return; lgPut('lega_on', id); location.reload() }

/* ---------- le tue leghe: elenco, nuova, modifica ---------- */
function legaRow() { return `<button class="urow" onclick="${LEGHE.length ? 'legheSheet()' : 'legaForm(null)'}"><span><b>${LEGHE.length ? 'Le tue leghe' : 'Aggiungi un’altra lega'}</b><small>${LEGHE.length ? [LEGA_B, ...LEGHE].map(l => xesc(l.name)).join(' · ') : 'Se hai un secondo fantacalcio, lo gestisci da qui'}</small></span><i class="uch" aria-hidden="true">›</i></button>` }
const legaX = '<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button>';
function legheSheet() { const on = LEGA ? LEGA.id : 'base';
  $('#sh').innerHTML = `${legaX}<h2 class="uh">Le tue leghe</h2><div class="ugrp">${[LEGA_B, ...LEGHE].map(l => `<div class="urow lgr"><button class="lgn" onclick="legaVai('${xesc(l.id)}')"><b>${xesc(l.name)}</b><small>${xesc(l.my)}${l.id == on ? ' · aperta' : ''}</small></button>${l.id == 'base' ? '' : `<button class="upill" onclick="legaForm('${xesc(l.id)}')">Modifica</button>`}</div>`).join('')}
  <button class="urow" onclick="legaForm(null)"><span><b class="lgadd">+ Aggiungi una lega</b></span></button></div>
  <p class="umsg">Le leghe che aggiungi restano solo su questo telefono. Per averle su un altro: Modifica → Esporta file lega.</p>`;
  $('#sheet').classList.add('on') }
/* modificatore: punti per media da 6 / 6,25 / 6,5 / 6,75 / 7 */
const LG_MD = [6, 6.25, 6.5, 6.75, 7], LG_MOD = { no: ['Non c’è', null], std: ['Classico', [1, 1, 3, 3, 6]], b: ['Come la nostra', [1, 2, 3, 4, 5]], io: ['Altro', null] };
let LN = null;
function legaForm(id) { const l = id && LEGHE.find(x => x.id == id);
  if (l) { const r = lgRaw(l.id + ':rules', {}), u = lgRaw(l.id + ':ro_up', {}), mv = LG_MD.map(q => (r.mods || []).reduce((s, [t, p]) => q >= t ? p : s, 0)), mk = !r.mod ? 'no' : ['std', 'b'].find(k => LG_MOD[k][1].join() == mv.join()) || 'io';
    LN = { id: l.id, name: l.name, my: l.my, RO: u.RO, roName: u.name, CAL: l.CAL, calName: '', first: r.first, step: r.step, subs: r.subs, cs: r.cs !== 0, bud: r.bud || 500, home: r.home || 0, bench: r.bench || 0, cm: !!r.cm, mk, mv } }
  else LN = { id: null, name: '', my: '', RO: null, roName: '', CAL: null, calName: '', first: 66, step: 6, subs: 5, cs: true, bud: 500, home: 0, bench: 0, cm: false, mk: 'std', mv: LG_MOD.std[1].slice() };
  LN.no = []; legaDraw(); $('#sheet').classList.add('on') }
function legaDraw(msg) { const n = LN, T = n.RO ? Object.keys(n.RO) : [], C = n.CAL, opt = (L, v, f0) => (L.includes(v) ? L : L.concat(v).sort((a, b) => a - b)).map(x => `<option value="${x}" ${x == v ? 'selected' : ''}>${f0 ? f0(x) : String(x).replace('.', ',')}</option>`).join('');
  const gs = C ? [...new Set(C.map(m => m.g))] : [], pl = C ? new Set(C.filter(m => m.ok).map(m => m.g)).size : 0, step = (ok, k) => `<i class="lgk${ok ? ' ok' : ''}" aria-hidden="true">${ok ? '✓' : k}</i>`;
  const file = (k, t, s, ok, num0) => `<label class="urow">${step(ok, num0)}<span class="lgt"><b>${t}</b><small>${s}</small></span><i class="uch" aria-hidden="true">›</i><input type="file" accept="${k == 'lega' ? '.json,application/json' : '.xlsx,.xls'}" onchange="legaFile(this,'${k}')" hidden></label>`;
  const y = $('#sh').scrollTop || 0;
  $('#sh').innerHTML = `${legaX}<h2 class="uh">${n.id ? 'Modifica lega' : 'Nuova lega'}</h2>
  <p class="mut lgi">Resta su questo telefono, la lega ${xesc(LEGA_B.name)} non cambia.</p>
  ${window.WEBAPP && iOS() && !iHome() ? '<p class="umsg lge"><b>Prima mettila sulla schermata Home</b> (Condividi → Aggiungi alla schermata Home) e crea la lega da lì: quello che salvi in Safari, nell’app sulla Home non c’è.</p>' : ''}
  <label class="lgf"><span>Nome della lega</span><input type="text" maxlength="40" value="${xesc(n.name)}" placeholder="Come la chiami" oninput="LN.name=this.value;legaBtn()"></label>
  <div class="ulbl">File da Leghe Fantacalcio</div><div class="ugrp">
   ${file('rose', 'Rose', n.RO ? `${T.length} squadre lette` : 'Excel delle rose', !!n.RO, 1)}${file('cal', 'Calendario', C ? `${gs.length} giornate, ${pl} già giocate` : 'Excel del calendario', !!C, 2)}${file('lega', 'Oppure un file lega', n.id ? 'Sostituisce rose, calendario e regole' : 'Se te ne hanno mandato uno già pronto', false, '↓')}</div>
  <p class="umsg lgh">I due Excel si scaricano dal sito di Leghe Fantacalcio, nelle pagine Rose e Calendario della tua lega.</p>
  ${msg ? `<p class="umsg lge" role="alert">${xesc(msg)}</p>` : ''}
  ${T.length ? `<div class="ulbl">La tua squadra</div><div class="lgc">${T.map((t, i) => `<button class="${t == n.my ? 'on' : ''}" aria-pressed="${t == n.my}" onclick="LN.my=Object.keys(LN.RO)[${i}];legaDraw()">${xesc(t)}</button>`).join('')}</div>` : ''}
  <div class="ulbl">Regole</div><p class="umsg lgh lgh0">Controllale una per una su Leghe: da qui dipendono tutti i calcoli.</p><div class="ugrp">
   <label class="urow"><span><b>Primo gol a</b></span><select onchange="LN.first=+this.value">${opt([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72], n.first)}</select></label>
   <label class="urow"><span><b>Poi un gol ogni</b></span><select onchange="LN.step=+this.value">${opt([2, 3, 4, 5, 6, 7, 8, 9, 10], n.step, x => String(x).replace('.', ',') + ' punti')}</select></label>
   <label class="urow"><span><b>Cambi a partita</b></span><select onchange="LN.subs=+this.value">${opt([1, 2, 3, 4, 5, 6, 7, 11], n.subs, x => x >= 11 ? 'Senza limite' : x)}</select></label>
   <label class="urow"><span><b>Chi entra</b></span><select onchange="LN.cm=this.value=='1'"><option value="0" ${n.cm ? '' : 'selected'}>Solo stesso ruolo</option><option value="1" ${n.cm ? 'selected' : ''}>Anche cambio modulo</option></select></label>
   <label class="urow"><span><b>Riserve in panchina</b></span><select onchange="LN.bench=+this.value">${opt([0, 7, 8, 9, 10, 11, 12, 13, 14, 15], n.bench, x => x ? x : 'Tutte')}</select></label>
   <label class="urow"><span><b>Fattore campo</b></span><select onchange="LN.home=+this.value">${opt([0, 1, 1.5, 2, 2.5, 3], n.home, x => x ? '+' + String(x).replace('.', ',') : 'Non c’è')}</select></label>
   <label class="urow"><span><b>Porta inviolata +1</b></span><input class="xsw" type="checkbox" ${n.cs ? 'checked' : ''} onchange="LN.cs=this.checked"></label>
   <label class="urow"><span><b>Crediti dell’asta</b></span><select onchange="LN.bud=+this.value">${opt([250, 300, 350, 500, 1000], n.bud)}</select></label>
   <label class="urow"><span><b>Modificatore difesa</b></span><select onchange="legaMod(this.value)">${Object.keys(LG_MOD).map(k => `<option value="${k}" ${k == n.mk ? 'selected' : ''}>${LG_MOD[k][0]}</option>`).join('')}</select></label>
   ${n.mk == 'no' ? '' : `<div class="urow ustatic lgm">${LG_MD.map((q, i) => `<label><small>da ${String(q).replace('.', ',')}</small><input type="number" inputmode="numeric" min="0" max="10" step="0.5" value="${n.mv[i]}" ${n.mk == 'io' ? '' : 'disabled'} oninput="LN.mv[${i}]=+this.value||0"></label>`).join('')}</div>`}</div>
  <p class="umsg lgh">Vale per le leghe Classic a scontri diretti con i bonus normali. A pari punti in classifica conta il totale dei fantapunti. Non sono previsti il Mantra, gli altri modificatori e i bonus personalizzati.</p>
  <button class="ubig lgsv" id="lgsv" onclick="legaSave()">${n.id ? 'Salva' : 'Crea la lega'}</button><p class="umsg" id="lgmsg"></p>
  ${n.id ? `<div class="ubk lgb"><button class="upill" onclick="legaOut('${xesc(n.id)}')">Esporta file lega</button><button class="upill ured" onclick="legaDel('${xesc(n.id)}')">Elimina</button></div>` : ``}`;
  $('#sh').scrollTop = y; legaBtn() }
const legaMiss = () => { const n = LN; return !n.RO ? 'Manca l’Excel delle rose' : !n.CAL ? 'Manca l’Excel del calendario' : (n.no || []).length ? 'Rose e calendario non combaciano' : !n.my ? 'Scegli la tua squadra' : !n.name.trim() ? 'Scrivi il nome della lega' : '' };
function legaBtn() { const b = document.getElementById('lgsv'), m = legaMiss(); if (b) b.disabled = !!m; const p = document.getElementById('lgmsg'); if (p) p.textContent = m }
function legaMod(k) { LN.mk = k; if (LG_MOD[k] && LG_MOD[k][1]) LN.mv = LG_MOD[k][1].slice(); legaDraw() }
/* file lega ricevuto da un altro telefono: tengo solo i campi che servono, ripuliti */
function legaPulita(l) { const RO = {}, N = v => typeof v == 'number' && isFinite(v) ? v : null;
  for (const t in l.RO) RO[legaTx(t)] = (l.RO[t] || []).map(x => [legaTx(x[0]), +x[1] || 0, String(x[2]).toUpperCase()]).filter(x => x[0] && /^[PDCA]$/.test(x[2]));
  const CAL = l.CAL.map(m => ({ g: +m.g, sa: +m.sa, h: legaTx(m.h), a: legaTx(m.a), hs: N(m.hs), as: N(m.as), res: /^\d+-\d+$/.test(m.res) ? m.res : '-', ok: !!m.ok && N(m.hs) != null && N(m.as) != null, ...(m.rc ? { rc: 1 } : {}) })).filter(m => m.g && m.sa && m.h && m.a);
  if (Object.keys(RO).length < 2 || !CAL.length) throw new Error('mancano le rose o il calendario'); return { RO, CAL } }
async function legaFile(inp, k) { const fl = inp.files && inp.files[0]; if (!fl) return; let msg = '';
  try {
    if (k == 'rose') { LN.RO = await legaRoseFile(fl); LN.roName = fl.name; LN.roNew = 1; if (!LN.RO[LN.my]) LN.my = '' }
    else if (k == 'cal') { LN.CAL = await legaCalFile(fl); LN.calName = fl.name }
    else { const j = JSON.parse(await fl.text()), l = j.lega; if (j.app != 'chiavo-verona-fanta' || !l || !l.RO || !l.CAL) throw new Error('non è un file lega di questa app');
      const r = l.rules || {}, nr = (v, d, a, b) => { v = +v; return isFinite(v) && v >= a && v <= b ? v : d }, md = (Array.isArray(r.mods) ? r.mods : []).map(x => [+x[0], nr(x[1], 0, 0, 20)]).filter(x => isFinite(x[0])), mv = LG_MD.map(q => md.reduce((s, [t, p]) => q >= t ? p : s, 0));
      const cl = legaPulita(l); Object.assign(LN, { roNew: 1, name: legaTx(l.name), my: legaTx(l.my), RO: cl.RO, roName: legaTx(l.roName) || fl.name, CAL: cl.CAL, first: nr(r.first, 66, 50, 90), step: nr(r.step, 6, 1, 20), subs: nr(r.subs, 5, 0, 11), cs: r.cs !== 0, bud: nr(r.bud, 500, 1, 1e5), home: nr(r.home, 0, 0, 10), bench: nr(r.bench, 0, 0, 30), cm: !!r.cm, mv, mk: !r.mod ? 'no' : ['std', 'b'].find(q => LG_MOD[q][1].join() == mv.join()) || 'io' }) }
    LN.no = LN.RO && LN.CAL ? legaNomi(LN.CAL, LN.RO) : [];
    if (LN.no.length) msg = `Nel calendario ci sono squadre che nelle rose non trovo: ${LN.no.join(', ')}. I due file devono essere della stessa lega: se una squadra ha cambiato nome, carica di nuovo anche ${k == 'rose' ? 'il calendario' : 'le rose'}.`;
    else if (k != 'rose' && LN.CAL) { const b = legaBuchi(LN.CAL); if (b.length) msg = `Attenzione: ${b.length == 1 ? 'nella giornata ' + b[0] + ' manca' : 'nelle giornate ' + b.slice(0, 5).join(', ') + (b.length > 5 ? '…' : '') + ' mancano'} delle partite. Puoi andare avanti, ma controlla la classifica.` }
  } catch (e) { msg = 'File non letto: ' + (e && e.message || e) + '.' }
  legaDraw(msg) }
function legaSave() { const n = LN; if (legaMiss()) return; const id = n.id || 'l' + Date.now().toString(36), name = n.name.trim(), first = +n.first, step = +n.step;
  if (!n.RO[n.my]) { n.my = ''; legaDraw('Scegli la tua squadra.'); return }
  if (!n.CAL.some(m => m.h == n.my || m.a == n.my)) { legaDraw(n.my + ' non ha partite nel calendario: controlla i due file.'); return }
  const cnt = r => n.RO[n.my].filter(x => x[2] == r).length; if (!cnt('P') || cnt('D') < 3 || cnt('C') < 3 || !cnt('A')) { legaDraw('La rosa di ' + n.my + ' non ha abbastanza giocatori per fare una formazione: controlla il file delle rose.'); return }
  const rules = { first, step, subs: +n.subs, cs: n.cs ? 1 : 0, bud: +n.bud, home: +n.home || 0, bench: +n.bench || 0, cm: n.cm ? 1 : 0, mod: n.mk != 'no', mods: n.mk == 'no' ? [] : LG_MD.map((q, i) => [q, +n.mv[i] || 0]).filter(x => x[1]), v5: 1 };
  const l = { id, name, my: n.my, ts: Date.now(), CAL: legaGol(n.CAL, first, step) };
  try { const old = lgRaw(id + ':dati_lega', null); if (old && old.CALR) lgPut(id + ':dati_lega', { CALR: legaGol(old.CALR.filter(r => !n.CAL.some(m => m.ok && m.g == r.g && m.h == r.h && m.a == r.a)).map(r => ({ ...r, ok: 1, rc: 1 })), first, step).map(({ ok, rc, ...r }) => r) }); /* risultati scritti a mano: i gol si rifanno se cambiano le soglie */
    const u = lgRaw(id + ':ro_up', null); lgPut(id + ':ro_up', { ts: u && !n.roNew ? u.ts : Date.now(), name: n.roName, RO: n.RO }); lgPut(id + ':rules', rules);
    const L = lgRaw('leghe', []).filter(x => x.id != id); L.push(l); lgPut('leghe', L); lgPut('lega_on', id); localStorage.removeItem(id + ':web_chk');
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist() } catch (e) {} }
  catch (e) { legaDraw('Non riesco a salvare: la memoria del telefono per questa app è piena.'); return }
  location.reload() }
function legaDel(id) { const l = LEGHE.find(x => x.id == id); if (!l || !confirm(`Elimino la lega «${l.name}» da questo telefono, con formazioni e risultati? Non si può annullare.`)) return;
  Object.keys(localStorage).filter(k => k.startsWith(id + ':')).forEach(k => localStorage.removeItem(k)); lgPut('leghe', lgRaw('leghe', []).filter(x => x.id != id)); lgPut('lega_on', 'base'); location.reload() }
/* file lega: rose, calendario con i risultati e regole in un solo file, per passarla a un altro telefono */
function legaOut(id) { const l = LEGHE.find(x => x.id == id), u = lgRaw(id + ':ro_up', {}), R = (lgRaw(id + ':dati_lega', {}) || {}).CALR || [];
  const CAL2 = l.CAL.map(m => { const r = R.find(r => r.g == m.g && r.h == m.h && r.a == m.a); return r ? Object.assign({}, m, { hs: r.hs, as: r.as, res: r.res, ok: true }) : m });
  saveTxt('lega-' + legaNz(l.name).replace(/ /g, '-') + '.json', JSON.stringify({ app: 'chiavo-verona-fanta', tipo: 'lega', lega: { name: l.name, my: l.my, CAL: CAL2, RO: u.RO, roName: u.name, rules: lgRaw(id + ':rules', {}) } }), 'File lega') }
/* risultati di tutte le giornate in un colpo solo, ricaricando il calendario (solo nelle leghe aggiunte) */
function legaCalBtn() { return LEGA ? '<label class="btn wide lgcal">Carica l’Excel del calendario<input type="file" accept=".xlsx,.xls" onchange="legaCalUp(this)" hidden></label><p class="mut lgcal2">Prende i risultati di tutte le giornate. Oppure scrivili qui sotto.</p>' : '' }
async function legaCalUp(inp) { const fl = inp.files && inp.files[0]; if (!fl) return; setTimeout(() => { inp.value = '' }, 0); /* così lo stesso file si può riscegliere */
  try { const C = await legaCalFile(fl), no = legaNomi(C, RO); if (no.length) throw new Error('squadre diverse da quelle della lega (' + no.join(', ') + ')'); legaGol(C, RULES.first, RULES.step);
    const L = lgRaw('leghe', []), l = L.find(x => x.id == LEGA.id); l.CAL = C; lgPut('leghe', L); const o = lgRaw(LK('dati_lega'), null); if (o && o.CALR) lgPut(LK('dati_lega'), { CALR: o.CALR.filter(r => !C.some(m => m.ok && m.g == r.g && m.h == r.h && m.a == r.a)) });
    LS.set('upd_req', { k: 'ris', ts: Date.now() }); location.reload() }
  catch (e) { xtoast('Calendario non letto: ' + (e && e.message || e)) } }

if (typeof module != 'undefined') module.exports = { parseCalX, parseRoseX, legaNomi, legaGol, legaNz, legaBuchi, legaRuoli, legaPulita };
