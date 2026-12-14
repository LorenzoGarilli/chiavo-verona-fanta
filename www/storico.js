/* storico.js — Storico delle giornate (Altro → Storico, al posto di Pagella).
   Solo quello che l'app di Leghe non dice (niente formazioni con tutti i voti):
   quanto ti dava il modello, le soglie sfiorate, il tuo punteggio contro tutta la lega,
   previsto contro fatto (pagella) e come si è mossa la classifica.
   Giornate 1-11: dal calendario (punteggi di tutte le squadre). Dalla 12: anche la pagella salvata da pgSave. */

/* classifica dopo la giornata G (stesse regole di standings: punti, poi fantapunti) */
function stoStand(G) {
  const T = {}; TEAMS.forEach(t => T[t] = { t, pt: 0, fp: 0 });
  CAL.filter(m => m.ok && m.g <= G && m.res).forEach(m => {
    const [x, y] = m.res.split('-').map(Number), A = T[m.h], B = T[m.a]; if (!A || !B) return;
    A.fp += m.hs; B.fp += m.as; if (x > y) A.pt += 3; else if (x < y) B.pt += 3; else { A.pt++; B.pt++ } });
  return Object.values(T).sort((a, b) => b.pt - a.pt || b.fp - a.fp) }
function stoPos(G) { const S = stoStand(G), i = S.findIndex(x => x.t == MY); return i < 0 ? null : { pos: i + 1, pt: S[i].pt } }

/* la mia partita della giornata g: dal calendario se c'è il risultato, altrimenti dai voti salvati (stima) */
function stoMatch(g) {
  const m = CAL.find(x => x.g == g && (x.h == MY || x.a == MY)); if (!m) return null;
  const home = m.h == MY, opn = home ? m.a : m.h, e = (pgLoad() || {})[g];
  if (m.ok && m.hs != null) { const me = home ? m.hs : m.as, op = home ? m.as : m.hs; return { g, opn, home, me, op, uff: true, e } }
  if (e && e.real) return { g, opn, home, me: e.real.me.tot, op: e.real.op.tot, uff: false, live: !e.real.fin, e };
  return null }
const stoK = (a, b) => a > b ? 'w' : a == b ? 'd' : 'l';

/* i momenti chiave, massimo 4 righe */
/* fortuna: punti veri contro punti previsti prima della chiusura, per te e per lui.
   Sopra/sotto le attese solo da 4 punti (una giornata normale balla di ±7-8). Verdetto sulla differenza netta (tua − sua)
   e su cosa sarebbe successo con i punti previsti. */
function stoLuck(M) {
  const e = M.e; if (!e || !e.pred || e.pred.ma == null) return null;
  const dm = M.me - e.pred.ma, dop = M.op - e.pred.mo, net = dm - dop;
  const how = d => Math.abs(d) < 4 ? 'in linea con le attese' : d >= 10 ? 'molto sopra le attese' : d > 0 ? 'sopra le attese' : d <= -10 ? 'molto sotto le attese' : 'sotto le attese';
  const sg2 = d => (d >= 0 ? '+' : '−') + f(Math.abs(d), 1);
  const k = stoK(gol(M.me), gol(M.op)), k0 = stoK(gol(e.pred.ma), gol(e.pred.mo)), ord = { l: 0, d: 1, w: 2 };
  /* il verdetto guarda prima il risultato: migliore di quello che davano i punti previsti = fortunato, peggiore = sfortunato;
     stesso esito: conta solo lo scarto netto, ma senza effetto sul risultato */
  const v = ord[k] > ord[k0] ? ['Fortunato', 'k-ok'] : ord[k] < ord[k0] ? ['Sfortunato', 'k-bad']
    : net >= 6 ? ['Un po’ fortunato, ma non è servito', 'k-mut'] : net <= -6 ? ['Un po’ sfortunato, ma non è costato', 'k-mut'] : ['Né fortuna né sfortuna', 'k-mut'];
  const res = { w: 'vinta', d: 'pareggiata', l: 'persa' };
  const chg = k == k0 ? `Con i punti previsti sarebbe finita ${gol(e.pred.ma)}-${gol(e.pred.mo)}: stesso esito, la fortuna non ha cambiato il risultato.`
    : `Con i punti previsti sarebbe finita ${gol(e.pred.ma)}-${gol(e.pred.mo)} (${res[k0]}): ${ord[k] > ord[k0]
      ? (net < 0 ? 'in punti è andata peggio del previsto, ma le soglie dei gol ti hanno dato una mano' : 'gli scarti ti hanno dato una mano')
      : (net > 0 ? 'in punti è andata meglio del previsto, ma le soglie dei gol ti hanno girato contro' : 'gli scarti ti hanno tolto qualcosa')}.`;
  return { v, rows: [['Tu', M.me, e.pred.ma, dm, how(dm)], ['Lui', M.op, e.pred.mo, dop, how(dop)]], sg2, chg,
    est: !(M.uff || (e.real && e.real.opVera)) } }

function stoMoments(M) {
  const F = RULES.first, S = RULES.step, out = [], a = gol(M.me), b = gol(M.op), k = stoK(a, b);
  const res = (x, y) => ({ w: 'avresti vinto', d: 'sarebbe finita pari', l: 'avresti perso' })[stoK(x, y)];
  /* soglie sfiorate: a meno di 2 punti dal gol in più o da quello in meno, per te e per lui, solo se cambiano il risultato */
  const upMe = F + S * a - M.me, dnMe = a > 0 ? M.me - (F + S * (a - 1)) : 99, upOp = F + S * b - M.op, dnOp = b > 0 ? M.op - (F + S * (b - 1)) : 99;
  if (upMe <= 2 && stoK(a + 1, b) != k) out.push(`Ti sono mancati <b>${f(upMe)}</b> punti per il ${a + 1}° gol: ${res(a + 1, b)}.`);
  if (dnOp <= 2 && stoK(a, b - 1) != k) out.push(`Lui ha fatto il ${b}° gol per <b>${f(dnOp)}</b> punti: senza ${res(a, b - 1)}.`);
  if (dnMe <= 2 && stoK(a - 1, b) != k) out.push(`Hai fatto il ${a}° gol per <b>${f(dnMe)}</b> punti: senza ${res(a - 1, b)}.`);
  if (upOp <= 2 && stoK(a, b + 1) != k) out.push(`A lui sono mancati <b>${f(upOp)}</b> punti per il ${b + 1}° gol: ${res(a, b + 1)}.`);
  /* il tuo punteggio contro tutta la lega quel giorno */
  const day = CAL.filter(x => x.g == M.g && x.ok && x.hs != null).flatMap(x => [[x.h, x.hs], [x.a, x.as]]);
  if (M.uff && day.length >= 6) {
    const others = day.filter(x => x[0] != MY), beat = others.filter(x => gol(x[1]) < a).length, draw = others.filter(x => gol(x[1]) == a).length, rk = day.filter(x => x[1] > M.me).length + 1;
    const luck = k == 'l' && beat >= others.length / 2 ? ': hai trovato l’avversario sbagliato' : k == 'w' && beat < others.length / 2 ? ': ti è andata bene con l’avversario' : '';
    out.push(`Il tuo punteggio è il <b>${rk}°</b> su ${day.length} della giornata: ${beat ? `avresti battuto ${beat} squadre su ${others.length}` : 'non avresti battuto nessuno'}${draw ? `${beat ? ' e pareggiato con' : ', pareggiato con'} ${draw}` : ''}${luck}.`) }
  /* dalla pagella: chi è rimasto senza voto e chi è entrato (il modificatore è già in «Previsto e fatto») */
  const e = M.e;
  if (e && e.pred && e.real && e.real.me) {
    const sv = e.real.me.sv || []; if (sv.length) out.push(`Senza voto: ${sv.map(n => xesc(sn(n))).join(', ')}${(e.real.me.subs || []).length ? ` · entrati ${e.real.me.subs.map(x => xesc(x.split(' per ')[0])).join(', ')}` : ''}.`) }
  return out.slice(0, 4) }

function vSto() {
  const D = pgLoad() || {}, G = [...new Set(CAL.filter(m => m.h == MY || m.a == MY).map(m => m.g))].sort((a, b) => b - a), L = G.map(stoMatch).filter(Boolean);
  const F = Object.keys(D).map(Number).filter(g => D[g].pred && D[g].real && D[g].real.fin);
  if (!L.length) return '<div class="card2"><p class="mut" style="margin:4px 8px">Nessuna giornata giocata.</p></div>';
  const row = M => { const a = gol(M.me), b = gol(M.op), k = stoK(a, b), P = M.uff ? stoPos(M.g) : null, P0 = M.uff ? stoPos(M.g - 1) : null, mv = P && P0 && M.g > 1 ? P0.pos - P.pos : 0;
    return `<button class="strow" onclick="stoOpen(${M.g})"><span class="stg">G${M.g}</span><span class="stm"><b>${xesc(M.opn)}</b><small>${M.live ? 'in corso' : f(M.me) + ' – ' + f(M.op) + (M.uff ? '' : ' · stima')}${P ? ` · ${P.pos}° posto${mv ? ` <i class="${mv > 0 ? 'up' : 'dn'}">${mv > 0 ? '↑' : '↓'}${Math.abs(mv)}</i>` : ''}` : ''}</small></span>${M.live ? '<span class="str lv">LIVE</span>' : `<span class="str ${k}">${a}-${b}</span>`}<i class="uch" aria-hidden="true">›</i></button>` };
  return `${F.length ? `<div class="lbl" style="margin-top:6px">IL MODELLO</div>${pgSum(D, F)}` : ''}<div class="lbl" style="margin-top:6px">GIORNATE</div><div class="card2 stl">${L.map(row).join('')}</div>
  ${F.length ? '' : '<div class="hint">Dalla giornata 12 lo storico ha anche la pagella del modello: quanto prevedeva e com’è andata.</div>'}` }

/* un solo riquadro: previsto → fatto (punti, risultato, modificatore) + giudizio sulla fortuna in una frase */
function stoPF(M) {
  const e = M.e; if (!e || !e.pred) return '';
  const p = e.pred, L = stoLuck(M), sg = d => (d >= 0 ? '+' : '−') + f(Math.abs(d), 1), q = stoSc(e), a = gol(M.me), b = gol(M.op);
  const ln = (k, x, y, d) => `<div class="stpf"><span>${k}</span><span class="mut">${x}</span><i>→</i><b>${y}</b><em class="${d == null || Math.abs(d) < 4 ? '' : d > 0 ? 'up' : 'dn'}">${d == null ? '' : sg(d)}</em></div>`;
  const est = L && L.est;
  return `<div class="ulbl">Previsto e fatto</div><div class="card2 stlk">
    <div class="stpf sth"><span></span><span>previsto</span><i></i><b>fatto</b><em></em></div>
    ${ln('I tuoi punti', f(p.ma), f(M.me), M.me - p.ma)}
    ${ln('I suoi punti', f(p.mo), f(M.op) + (est ? '*' : ''), M.op - p.mo)}
    ${q ? ln('Risultato', q, a + ' – ' + b + (q == a + ' – ' + b ? ' ✓' : ''), null) : ''}
    ${e.real && e.real.me ? ln('Modificatore', '+' + f(p.md), '+' + f(e.real.me.m || 0), null) : ''}
    ${L ? `<div class="stverd"><span class="pill ${L.v[1]}">${L.v[0]}</span><p>${L.chg}</p></div>` : ''}
    ${est ? '<div class="hint" style="margin:6px 0 0">* stima dai voti: non c’è la sua formazione vera né il risultato inserito.</div>' : ''}</div>` }
/* i tuoi giocatori: chi è andato sopra o sotto il voto atteso, e chi in panchina avrebbe fatto meglio */
function stoPl(e) {
  if (!e || !e.pred || !e.real || !e.real.fv) return '';
  const p = e.pred, r = e.real, xp = Object.fromEntries(p.xi.map(x => [x[0], x[2]]));
  const dif = r.xi.filter(n => r.fv[n] != null && xp[n] != null).map(n => ({ n, d: r.fv[n] - xp[n], fv: r.fv[n] })).sort((a, b) => b.d - a.d);
  const up = dif.filter(x => x.d >= 1).slice(0, 3), dn = dif.filter(x => x.d <= -1).slice(-3).reverse();
  const miss = (r.bench || []).map(([n, ro]) => ({ n, ro, fv: r.fv[n] })).filter(x => x.fv != null).map(x => {
    const w = r.xi.filter(n => r.fv[n] != null && (p.xi.find(y => y[0] == n) || [])[1] == x.ro).sort((a, b) => r.fv[a] - r.fv[b])[0];
    return w && x.fv - r.fv[w] >= 1.5 ? { ...x, w, g: x.fv - r.fv[w] } : null }).filter(Boolean).sort((a, b) => b.g - a.g)[0];
  if (!up.length && !dn.length && !miss) return '';
  const chip = (x, c) => `<span class="pgp ${c}">${xesc(sn(x.n))} <b>${f(x.fv)}</b> <small>${x.d > 0 ? '+' : '−'}${f(Math.abs(x.d))}</small></span>`;
  return `<div class="ulbl">I tuoi giocatori</div><div class="card2 stlk"><div class="mut" style="font-size:13px">Fantavoto e differenza dal voto che mi aspettavo.</div>
    ${up.length ? `<div class="stplr"><span>Meglio del previsto</span><div class="pgs">${up.map(x => chip(x, 'up')).join('')}</div></div>` : ''}
    ${dn.length ? `<div class="stplr"><span>Peggio del previsto</span><div class="pgs">${dn.map(x => chip(x, 'dn')).join('')}</div></div>` : ''}
    ${miss ? `<div class="stplr"><span>Dalla panchina</span><p style="margin:4px 0 0;font-size:14px">${xesc(sn(miss.n))} ha preso <b>${f(miss.fv)}</b>, ${xesc(sn(miss.w))} che giocava al suo posto <b>${f(r.fv[miss.w])}</b>.</p></div>` : ''}</div>` }
const stoSc = e => { const q = e && e.pred && typeof pgSc == 'function' ? pgSc(e.pred) : null; return q ? q.s.replace('-', ' – ') : null };
function stoOpen(g) {
  const M = stoMatch(g); if (!M) return; const a = gol(M.me), b = gol(M.op), k = stoK(a, b), e = M.e, P = M.uff ? stoPos(g) : null, P0 = M.uff && g > 1 ? stoPos(g - 1) : null;
  const lab = { w: 'Vinta', d: 'Pareggiata', l: 'Persa' }[k], pc = v => Math.round(v * 100) + '%';
  const pr = e && e.pred ? { w: e.pred.w, d: e.pred.d, l: Math.max(0, 1 - e.pred.w - e.pred.d) } : null;
  if (M.live) { $('#sh').innerHTML = `<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button>
    <div class="sthd"><small>Giornata ${g} · ${M.home ? 'in casa' : 'fuori casa'}</small><div class="sts"><span><b>${xesc(MY)}</b></span><em>–</em><span><b>${xesc(M.opn)}</b></span></div></div>
    ${pr ? `<div class="stcl">Prima della chiusura ti davo <b>${pc(pr.w)}</b> vinta · ${pc(pr.d)} pari · ${pc(pr.l)} persa, con ${f(e.pred.ma)} punti attesi contro ${f(e.pred.mo)}${stoSc(e) ? `: risultato più probabile <b>${stoSc(e)}</b>` : ''}.</div>` : ''}
    <p class="hint" style="margin-top:14px">Giornata in corso: per il live c’è la scheda Partita. Qui arrivano momenti chiave, pagella e classifica a fine giornata.</p>`;
    $('#sheet').classList.add('on'); return }
  const mo = stoMoments(M);
  $('#sh').innerHTML = `<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button>
  <div class="sthd"><small>Giornata ${g} · ${M.home ? 'in casa' : 'fuori casa'}</small>
    <div class="sts"><span><b>${xesc(MY)}</b></span><em class="${k}">${a} – ${b}</em><span><b>${xesc(M.opn)}</b></span></div>
    <div class="stp"><span>${f(M.me)}</span><small>punti${M.uff ? '' : ' (stima dai voti)'}</small><span>${f(M.op)}</span></div>
    <div class="stv"><span class="pill ${k == 'w' ? 'k-ok' : k == 'l' ? 'k-bad' : 'k-mut'}">${lab}</span>${pr ? ` <span class="mut">prima della chiusura ti davo ${pc(pr.w)} vinta · ${pc(pr.d)} pari · ${pc(pr.l)} persa</span>` : ''}</div>
    </div>
  ${stoPF(M)}
  ${mo.length ? `<div class="ulbl">Momenti chiave</div><ul class="stmo">${mo.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}
  ${stoPl(e)}
  ${P ? `<div class="ulbl">Classifica</div><div class="stcl">Dopo la giornata ${g}: <b>${P.pos}°</b> con ${P.pt} punti${P0 ? (P0.pos != P.pos ? ` (${P0.pos > P.pos ? 'su' : 'giù'} di ${Math.abs(P0.pos - P.pos)} da ${P0.pos}°)` : ' (stessa posizione)') : ''}.</div>` : ''}
  ${!e && g >= 12 ? '' : !e ? '<p class="hint" style="margin-top:14px">Per questa giornata c’è solo il risultato: la pagella del modello parte dalla giornata 12.</p>' : ''}`;
  $('#sheet').classList.add('on') }

(function () {
  if (typeof document == 'undefined' || !document.createElement) return;
  const s = document.createElement('style');
  s.textContent = `
.stl{padding:0;overflow:hidden}.strow{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.stl .strow:first-child{border-top:0}.stg{font-weight:700;color:var(--mut);width:34px;flex:none;font-variant-numeric:tabular-nums}.stm{flex:1;min-width:0}.stm b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stm small{color:var(--mut);font-size:13px}.stm i{font-style:normal;font-weight:700}.stm i.up{color:var(--ok,#1C8A4C)}.stm i.dn{color:var(--bad,#C2372B)}
.str{font:700 18px/1 "Barlow Condensed",sans-serif;padding:6px 9px;border-radius:9px;background:var(--line);min-width:42px;text-align:center}.str.w{background:color-mix(in srgb,var(--ok,#1C8A4C) 16%,transparent);color:var(--ok,#1C8A4C)}.str.lv{font:700 12px/1 Inter,system-ui,sans-serif;letter-spacing:.06em;color:var(--bad,#C2372B);padding:9px 8px}.str.l{background:color-mix(in srgb,var(--bad,#C2372B) 13%,transparent);color:var(--bad,#C2372B)}
.stlk{padding:14px 16px}.stlr{display:grid;grid-template-columns:44px 1fr auto;gap:2px 10px;align-items:baseline;margin-top:8px}.stlr small{grid-column:2/4;color:var(--mut);font-size:12px}.stlr b{font-variant-numeric:tabular-nums}.stlr b.up{color:var(--ok,#1C8A4C)}.stlr b.dn{color:var(--bad,#C2372B)}.stprev{margin-top:8px;font-size:15px;color:var(--mut)}.stprev b{color:var(--ink);font-size:17px}.sthd{text-align:center;margin:4px 0 6px}.sthd>small{color:var(--mut);font-weight:600}.sts{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;margin:10px 0 4px}.sts span{font-size:14px;line-height:1.2}
.sts em{font:700 44px/1 "Barlow Condensed",sans-serif;font-style:normal}.sts em.w{color:var(--acc,#123E85)}.stp{display:grid;grid-template-columns:1fr auto 1fr;align-items:baseline;gap:10px;font-variant-numeric:tabular-nums}.stp span{font-weight:700;font-size:17px}.stp small{color:var(--mut)}
.stv{margin-top:10px;font-size:13px}.stv .mut{display:block;margin-top:6px}
.stmo{margin:0;padding:12px 14px 12px 30px;background:var(--bg);border-radius:16px}.stmo li{margin:5px 0}
.stpg .pgc{margin:0;background:var(--bg);box-shadow:none}.stpg .pgc .dsh{display:none}.stpg .pgg{margin-top:0}
.stcl{background:var(--bg);border-radius:16px;padding:12px 14px}
.stpf{display:grid;grid-template-columns:1fr 54px 14px 54px 48px;gap:6px;align-items:baseline;padding:8px 0;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}.stpf.sth{border:0;padding:0 0 2px;font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}.stpf.sth b{font-weight:600}
.stpf .mut,.stpf b{text-align:right}.stpf i{font-style:normal;color:var(--mut);text-align:center}.stpf em{font-style:normal;font-size:13px;font-weight:700;text-align:right;color:var(--mut)}.stpf em.up{color:var(--ok,#1C8A4C)}.stpf em.dn{color:var(--bad,#C2372B)}
.stverd{border-top:1px solid var(--line);padding-top:12px;margin-top:2px}.stverd p{margin:6px 0 0;font-size:14px;line-height:1.4}
.stplr{margin-top:12px}.stplr>span{font-size:12px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}.stplr .pgs{margin-top:6px}.pgp b{font-weight:700}`;
  document.head && document.head.appendChild(s) })();
