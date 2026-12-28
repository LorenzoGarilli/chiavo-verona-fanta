/* mercato.js — il mercato di gennaio dentro il Direttore sportivo (dal 28/12/2026).
   Dice chi della tua rosa rischia di cambiare squadra o di lasciare la Serie A, quanto ti costerebbe, cosa comprare nei due casi
   e chi arriva. Le percentuali sono STIME fatte da Claude leggendo le notizie: MERC è la copia di partenza, poi si aggiorna da sola ogni giorno
   (vedi «notizie aggiornate da sole» più sotto e CLAUDE.md).

   MERC.g['nome di fantacalcio.it'] = {
     t   squadra di oggi (se fantacalcio.it lo dà in un'altra squadra di Serie A, è già passato)
     ita probabilità che passi a un'altra squadra di Serie A · to dove · tit quota di partite da titolare che avrebbe lì
     est probabilità che lasci la Serie A · toE dove
     ok  'ita' | 'est' | 'resta' quando è ufficiale (vale 1, il resto si ignora)
     tx  una frase · src [[testata, indirizzo]] }
   MERC.in = arrivi da fuori: { n, r, da, a, s: 'fatta' | 'vicina' | 'voce', tx, src } */
const MERC = {
  ts: '2026-12-27', open: '2026-12-28T08:00:00+01:00', close: '2027-02-01T20:00:00+01:00', end: '2027-03-01T00:00:00+01:00',
  g: {
    /* la nostra rosa */
    'Varela G.': { t: 'Monza', ita: .25, to: 'Napoli', tit: .45, est: .10, tx: 'Il Monza vorrebbe venderlo a gennaio e tenerlo fino a giugno. L’Inter lo aspetterebbe, il Napoli lo vuole subito: lì davanti c’è Hojlund.',
      src: [['DAZN', 'https://www.dazn.com/it-IT/news/calcio/il-monza-puo-cedere-varela-a-gennaio-e-tenerlo-fino-a-giugno/1r2xzk3c1ysa21wb5ator7w4em'], ['Azzurrissimo', 'https://azzurrissimo.it/attacco-il-napoli-prova-laffondo-su-varela-ma-occhio-allinter/'], ['Forza Monza', 'https://www.forzamonza.it/2026/12/21/monza-mercato-bloccato-mancano-15-milioni/']] },
    'Dodò': { t: 'Fiorentina', ita: .40, to: 'Napoli, Milan o Juventus', tit: .55, est: .35, toE: 'Atlético Madrid', tx: 'Contratto in scadenza a giugno: la Fiorentina vuole venderlo adesso per non perderlo gratis.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/fiorentina-dodo-resta-caso-scadenza-gennaio-vuole-partire-punto-2293261'], ['Mondo Napoli', 'https://www.mondonapoli.it/calciomercato/2026/12/04/napoli-dodo-fiorentina-mercato-gennaio/']] },
    'Vitinha O.': { t: 'Genoa', ita: .45, to: 'Cagliari', tit: .60, est: .05, tx: 'Il Genoa sta per prendere Lucca e il Cagliari cerca una punta: lì giocherebbe di più.',
      src: [['Telenord', 'https://telenord.it/genoa-ballottaggio-lucca-dovbyk-lattacco-vitinha-mirino-113044'], ['TuttoCagliari', 'https://www.tuttocagliari.net/mercato/genoa-prepara-colpo-attacco-via-vitinha-lucca-dovbyk-191743']] },
    'Cancellieri': { t: 'Lazio', ita: .15, to: 'Parma, Fiorentina o Torino', tit: .55, est: .10, toE: 'Olympiacos', tx: 'Contratto in scadenza a giugno. Ma la Lazio ha il mercato in entrata bloccato: se lo cede non lo sostituisce.',
      src: [['LazioNews24', 'https://www.lazionews24.com/cancellieri-possibile-cessione-gennaio-possibile-formula/']] },
    'Konè M.': { t: 'Roma', est: .10, toE: 'Premier League o PSG', tx: 'Il Chelsea si è tirato indietro e la Roma non vuole venderlo adesso: più facile in estate.',
      src: [['Voce Giallorossa', 'https://www.vocegiallorossa.it/calciomercato/calciomercato-roma-kone-gennaio-chelsea-real-madrid-70-milioni-288557'], ['Forzaroma', 'https://www.forzaroma.info/calciomercato-as-roma/mercato-roma-dallinghilterra-il-chelsea-esclude-offerte-per-kone-e-gittens-va-verso-la-permanenza/']] },
    'Koopmeiners': { t: 'Juventus', est: .10, tx: 'In autunno era in vendita, poi Spalletti l’ha recuperato e la Juventus ora punta su di lui.',
      src: [['TuttoJuve', 'https://www.tuttojuve.com/calciomercato/juve-acquisto-centrocampo-gennaio-bianconeri-puntano-koopmeiners-804273'], ['Virgilio', 'https://www.virgilio.it/sport/juventus-spalletti-ha-rigenerato-koopmeiners-e-aspetta-scamacca-bomber-pigro-che-ha-tutto-983389']] },
    'Cambiaso': { t: 'Juventus', est: .10, toE: 'Barcellona o Manchester United', tx: 'Se ne parlava in autunno, nessuna offerta ufficiale. A dicembre niente di nuovo.',
      src: [['TuttoJuve', 'https://www.tuttojuve.com/calciomercato/juventus-barcellona-torna-cambiaso-offerta-25-scambio-balde-posizione-bianconeri-800251']] },
    'Adams C.': { t: 'Torino', est: .07, ita: .03, tit: .6, tx: 'Contratto in scadenza a giugno: il Torino lavora al rinnovo.',
      src: [['Calcionews24', 'https://www.calcionews24.com/torino-che-adams-punta-rientro-tema-rinnovo-mercato/']] },
    'Malen': { t: 'Roma', est: .05, toE: 'Manchester United', tx: 'Lo United lo segue, ma la Roma lo ritiene incedibile e prepara il rinnovo.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/roma-prepara-rinnovo-malen-pagato-rosa-sfondo-united-2306656'], ['Siamo la Roma', 'https://www.siamolaroma.it/2026/12/22/malen-idea-del-manchester-united-ma-la-roma-fa-muro-e-spinge-per-il-rinnovo-il-punto/']] },
    'Caprile': { t: 'Cagliari', est: .05, toE: 'Premier League', tx: 'Piace all’estero, ma a gennaio il Cagliari difficilmente lo lascia partire.',
      src: [['CagliariNews24', 'https://www.cagliarinews24.com/lai-caprile-cessione-gennaio-analisi/']] },
    'Santos A.': { t: 'Napoli', est: .03, tx: 'Il Napoli ha detto no a 30 milioni: a gennaio non si muove.',
      src: [['Il Napolista', 'https://www.ilnapolista.it/2026/11/alisson-santos-incedibile-napoli-30-milioni-gennaio/']] },
    'Paz N.': { t: 'Como', est: .02, tx: 'Il Real può riprenderlo solo in estate: a gennaio resta al Como.',
      src: [['SOS Fanta', 'https://www.sosfanta.com/squadra/como/fabrizio-romano-nico-paz-voci-realmadrid-tutta-la-verita-gennaio-come-funziona-recompra-cifre-dettagli-mercato-como-fantacalcio/']] },
    /* svincolati utili */
    'Zalewski': { t: 'Atalanta', ita: .15, to: 'Milan o Napoli', tit: .45, est: .05, tx: 'Con Sarri non è sempre titolare e Milan e Napoli lo seguono, ma l’Atalanta chiede 35-40 milioni.',
      src: [['Pianeta Milan', 'https://www.pianetamilan.it/calciomercato/news-calciomercato/calciomercato-milan-sfida-al-napoli-per-zalewski-atalanta/'], ['TuttoAtalanta', 'https://www.tuttoatalanta.com/primo-piano/esclusiva-ta-zalewski-margini-sarri-gennaio-porta-uscita-138638']] },
    /* le altre squadre della lega */
    'Lucca': { t: 'Napoli', ita: .85, to: 'Genoa', tit: .70, tx: 'Prestito fino a giugno a un passo: al Genoa De Rossi lo vuole titolare.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/napoli-lucca-genoa-apertura-finestra-invernale-esposito-sostituzione-2307262']] },
    'Esposito Se.': { t: 'Sassuolo', ita: .40, to: 'Napoli', tit: .25, tx: 'Il Napoli lo vuole al posto di Lucca: farebbe la riserva di Hojlund.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/napoli-lucca-genoa-apertura-finestra-invernale-esposito-sostituzione-2307262']] },
    'Rrahmani': { t: 'Napoli', ita: .30, to: 'Inter', tit: .60, est: .15, tx: 'In uscita dal Napoli, l’Inter ci pensa per la difesa.',
      src: [['Spazio Napoli', 'https://www.spazionapoli.it/2026/12/21/calciomercato-napoli-gennaio-2027-da-rrahmani-a-neres-il-piano-di-manna/'], ['Spazio Inter', 'https://www.spaziointer.it/2026/12/22/calciomercato-inter-gennaio-2027-da-rrahmani-a-luis-henrique-il-piano-di-chivu/']] },
    'De Bruyne': { t: 'Napoli', est: .20, toE: 'PSV', tx: 'Può partire: il PSV ha offerto poco e il Napoli per ora ha detto no.',
      src: [['Spazio Napoli', 'https://www.spazionapoli.it/2026/12/12/calciomercato-napoli-gennaio-2027/']] },
    'Neres': { t: 'Napoli', est: .50, toE: 'Palmeiras', tx: 'Il Napoli ascolta offerte, il Palmeiras è interessato.',
      src: [['Spazio Napoli', 'https://www.spazionapoli.it/2026/12/21/calciomercato-napoli-gennaio-2027-da-rrahmani-a-neres-il-piano-di-manna/']] },
    'Lang': { t: 'Napoli', est: .15, ita: .05, tit: .6, tx: 'Il Napoli prenderebbe un altro esterno solo se parte lui.',
      src: [['Napolissimo', 'https://napolissimo.it/napoli-esterni-allegri']] },
    'Thorstvedt': { t: 'Sassuolo', ita: .25, to: 'Napoli', tit: .40, tx: 'È sulla lista del Napoli per il centrocampo.',
      src: [['Spazio Napoli', 'https://www.spazionapoli.it/2026/12/21/calciomercato-napoli-gennaio-2027-da-rrahmani-a-neres-il-piano-di-manna/']] },
    'Tiago Gabriel': { t: 'Lecce', ita: .35, to: 'Milan', tit: .50, tx: 'Primo nome del Milan per la difesa: 20 milioni offerti, il Lecce ne chiede 30.',
      src: [['Stadiosport', 'https://www.stadiosport.it/calciomercato-gennaio-2027-le-trattative-calde-andre-al-napoli-varela-allinter-yildiz-e-il-milan-a-caccia-di-un-bomber-371106/']] },
    'Scamacca': { t: 'Atalanta', ita: .20, to: 'Juventus', tit: .50, tx: 'Piace a Spalletti, ma l’Atalanta vuole venderlo subito e la Juventus lo vorrebbe in prestito.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/scamacca-atalanta-calciomercato-juve-como-milan-sarri-bergamo-serie-a-2307193']] },
    'Dovbyk': { t: 'Bologna', ita: .35, to: 'Genoa o Cagliari', tit: .60, est: .10, tx: 'Ai margini, il Bologna gli cerca una squadra.',
      src: [['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/bologna-mercato-puzzle-raimondo-dovbyk-mosse-centrocampo-2307134']] },
    'Stones': { t: 'Inter', est: .30, toE: 'Premier League', tx: 'Possibile uscita dall’Inter, che cerca un altro difensore.',
      src: [['Spazio Inter', 'https://www.spaziointer.it/2026/12/22/calciomercato-inter-gennaio-2027-da-rrahmani-a-luis-henrique-il-piano-di-chivu/']] },
    'Cacciamani': { t: 'Torino', ita: .15, to: 'Napoli', tit: .30, tx: 'È tra i nomi seguiti dal Napoli.',
      src: [['Stadiosport', 'https://www.stadiosport.it/calciomercato-napoli-gennaio-2027-de-bruyne-cacciamani-varela-370550/']] } },
  in: [
    { n: 'Paulos Abraham', r: 'A', da: 'Hammarby', a: 'Frosinone', s: 'fatta', tx: 'Visite mediche fatte, manca l’annuncio. Si gioca il posto con Raimondo e Ghedjemis.', src: ['Di Marzio', 'https://www.gianlucadimarzio.com/news-calcio/frosinone-abraham-visite-mediche-video-501071'] },
    { n: 'André', r: 'C', da: 'Corinthians', a: 'Napoli', s: 'vicina', tx: 'Accordo vicino per circa 10 milioni. Ha 20 anni e nel Napoli la concorrenza è tanta.', src: ['Mondo Napoli', 'https://www.mondonapoli.it/calciomercato/2026/12/27/andre-napoli-corinthians-intesa-10-milioni/'] },
    { n: 'Sorloth', r: 'A', da: 'Atlético Madrid', a: 'Juventus', s: 'voce', tx: 'Il primo nome per l’attacco della Juventus. Se arriva è il colpo da guardare.', src: ['Juve News', 'https://www.juvenews.eu/calciomercato/juve-quattro-nomi-per-il-centravanti-di-gennaio/'] },
    { n: 'Endrick', r: 'A', da: 'Real Madrid', a: 'Milan', s: 'voce', tx: 'Il Milan lo vuole, il Real per ora non lo lascia.', src: ['Affaritaliani', 'https://www.affaritaliani.it/sport/milan-cardinale-apre-la-cassaforte-70-milioni-per-il-bomber-e-altri-30-per-rifare-la-squadra-a-gennaio.html'] },
    { n: 'Camello', r: 'A', da: 'Rayo Vallecano', a: 'Como', s: 'voce', tx: 'Il Como cerca un vice Douvikas: in lista anche Zirkzee.', src: ['TuttoMercatoWeb', 'https://www.tuttomercatoweb.com/serie-a/como-zirkzee-camello-attacco-piace-ivanovic-arrivare-estate-2306916'] },
    { n: 'Dorgu', r: 'D/C', da: 'Manchester United', a: 'Roma o Juventus', s: 'voce', tx: 'Lo United per ora non lo dà in prestito. Il ruolo lo decide fantacalcio.it.', src: ['Sky Sport', 'https://sport.sky.it/calciomercato/2026/12/24/juventus-calciomercato-gennaio-news'] },
    { n: 'Simakan', r: 'D', da: 'dall’estero', a: 'Inter', s: 'voce', tx: 'Uno dei nomi per la difesa dell’Inter, con Le Normand.', src: ['Corriere dello Sport', 'https://www.corrieredellosport.it/news/calcio/calcio-mercato/inter/2026/12/27-153531560/le_mosse_del_mercato_inter_per_il_2027_da_simakan_e_le_normand_a_calhanoglu'] }]
};

/* ---------- notizie aggiornate da sole ----------
   Un'attività automatica di Claude cerca le notizie ogni giorno e scrive mercato.json nel ramo «dati-mercato» del repository (solo quel file:
   l'app non viene toccata). I telefoni lo leggono all'apertura, al massimo ogni 3 ore. MERC qui sopra è la copia di partenza: vale la più recente.
   Il file lo scrive un'attività senza nessuno che controlla, quindi qui si accettano solo dati fatti bene: le voci sbagliate si scartano. */
const MERC_BR = 'dati-mercato', MK_URL = /^https:\/\/[^\s'"<>\\`]{4,400}$/;
function mercClean(d, teams, now, bad) {
  const no = m => { if (bad) bad.push(m); return null }, tx = (s, n) => typeof s == 'string' && s.trim() && s.length <= n && !/[<>]/.test(s), pr = v => typeof v == 'number' && v >= 0 && v <= 1;
  const srcOk = z => Array.isArray(z) && tx(z[0], 50) && MK_URL.test(z[1]);
  if (!d || typeof d != 'object' || !d.g || typeof d.g != 'object') return no('manca l’elenco dei giocatori (g)');
  const t = Date.parse(d.ts); if (!(t > Date.parse('2026-12-20')) || t > now + 36 * 3600e3) return no('data (ts) non valida: ' + d.ts);
  const g = {}; Object.keys(d.g).slice(0, 150).forEach(n => { const x = d.g[n] || {}, e = m => no(n + ': ' + m), ita = x.ita || 0, est = x.est || 0;
    if (!tx(n, 40)) return e('nome non valido'); if (!teams.includes(x.t)) return e('squadra «' + x.t + '» non trovata');
    if (x.ok != null && !['ita', 'est', 'resta'].includes(x.ok)) return e('ok può essere solo ita, est o resta');
    if (!pr(ita) || !pr(est) || ita + est > 1.001) return e('probabilità non valide'); if (x.tit != null && !(pr(x.tit) && x.tit >= .05 && x.tit <= .95)) return e('tit deve stare tra 0,05 e 0,95');
    if (ita && x.tit == null) return e('con ita serve tit'); if (x.to != null && !tx(x.to, 60) || x.toE != null && !tx(x.toE, 60)) return e('destinazione non valida');
    if (!tx(x.tx, 260)) return e('frase (tx) mancante o più lunga di 260 caratteri'); const src = (Array.isArray(x.src) ? x.src : []).filter(srcOk).slice(0, 3); if (!src.length) return e('manca una fonte valida');
    const y = { t: x.t, tx: x.tx, src }; ['ok', 'to', 'toE', 'tit'].forEach(k => { if (x[k] != null) y[k] = x[k] }); if (ita) y.ita = ita; if (est) y.est = est; g[n] = y });
  if (Object.keys(g).length < 8) return no('meno di 8 giocatori validi: file non credibile');
  const arr = (Array.isArray(d.in) ? d.in : []).slice(0, 20).filter(x => x && tx(x.n, 40) && ['P', 'D', 'C', 'A', 'D/C'].includes(x.r) && tx(x.da, 50) && tx(x.a, 50) && ['fatta', 'vicina', 'voce'].includes(x.s) && tx(x.tx, 260) && srcOk(x.src) || no('arrivo non valido: ' + (x && x.n)))
    .map(({ n, r, da, a, s, tx, src }) => ({ n, r, da, a, s, tx, src }));
  return { ts: d.ts, g, in: arr } }
/* cosa è cambiato davvero (almeno 5 punti di probabilità di restare, o un trasferimento ufficiale) */
function mercDiff(A, B) { const r = x => x ? x.ok ? x.ok == 'resta' ? 1 : 0 : 1 - (x.ita || 0) - (x.est || 0) : 1, out = {};
  new Set(Object.keys(A).concat(Object.keys(B))).forEach(n => { const a = A[n], b = B[n], ok = b && b.ok && b.ok != (a && a.ok) ? b.ok : ''; if (ok || Math.abs(r(a) - r(b)) >= .0499) out[n] = [r(a), r(b), ok] }); return out }
function mercUse(d) { MERC.ts = d.ts; MERC.g = d.g; MERC.in = d.in || [] }
/* copia già scaricata su questo telefono (uguale per tutte le leghe) */
if (typeof xget == 'function') { const m = xget('merc', null); if (m && m.g && m.in && Date.parse(m.ts) > Date.parse(MERC.ts)) mercUse(m) }
let MK_ING = false;
async function mercPull(force) {
  if (MK_ING || !mkOn() || navigator.onLine === false || (!force && Date.now() - xget('merc_chk', 0) < 3 * 3600e3)) return false; MK_ING = true;
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${window.APP_REPO}/${MERC_BR}/mercato.json`, { cache: 'no-store' }); xset('merc_chk', Date.now()); if (!r.ok) return false;
    const d = mercClean(await r.json(), Object.keys(XS), Date.now()); if (!d || Date.parse(d.ts) <= Date.parse(MERC.ts)) return false;
    const was = P.map(p => mkGone(p.n)), df = mercDiff(MERC.g, d.g); mercUse(d); xset('merc', d); if (Object.keys(df).length) xset('merc_new', { ts: Date.now(), v: df });
    mkSync(was); const sheet = document.querySelector('#sheet.on'), nw = mkNew(); if (tab == 'm' && !sheet) draw();
    else if (nw && Object.keys(df).length) xtoast('Mercato: ' + nw.replace(/<[^>]+>/g, ''), 'Vedi', () => { closeSheet(); tab = 'm'; draw(); scrollTo(0, 0) }, 9000);
    return true } catch (e) { return false } finally { MK_ING = false } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) mercPull() });
/* dopo un cambio di stato (notizia o scelta tua) chi ha lasciato la Serie A esce subito anche dalla formazione, e torna se era un errore */
function mkSync(was) { let ch = 0;
  P.forEach((p, i) => { const g = mkGone(p.n); if (g == was[i]) return; ch = 1; if (OVR[p.n] && !g) { p.st = OVR[p.n]; p.pct = null; p.pv = AVL[p.st] } else autoSt(p); adjXP(p); p.xfp = p.xp * p.pv });
  MK_P = null; DSR = null; SEAS = null; if (ch) { MODK = ''; BALK = ''; WINK = ''; sim = null; recalc() } return ch }
/* novità sui tuoi giocatori degli ultimi 3 giorni, in una riga */
function mkNew() { const N = xget('merc_new', null); if (!N || !N.v || Date.now() - N.ts > 3 * 864e5) return '';
  return P.filter(p => p.o == MY).map(p => { const lg = mkLg(p.n), d = N.v[lg ? lg[0] : p.n]; if (!d) return ''; const nm = `<b>${xesc(sn(p.n))}</b> `;
    return nm + (d[2] ? d[2] == 'est' ? 'lascia la Serie A (ufficiale)' : d[2] == 'ita' ? 'cambia squadra (ufficiale)' : 'resta (ufficiale)' : `resta ${mkPc(d[1])} (prima ${mkPc(d[0])})`) }).filter(Boolean).slice(0, 4).join(' · ') }

/* ---------- stato di un giocatore ---------- */
const mkT = k => new Date(MERC[k]).getTime();
const mkOn = () => Date.now() < mkT('end') && Date.now() > mkT('ts') - 7 * 864e5;
const mkClosed = () => Date.now() >= mkT('close');
/* quello che sai tu vale più delle notizie: { nome: { s: 'resta' | 'ita' | 'est', tit } } (uguale per tutte le leghe) */
let MK_OV = null; const mkOv = () => MK_OV || (MK_OV = LS.get('mkt', {}) || {});
const mkLg = n => typeof LMAP != 'undefined' && LMAP[n] != null && typeof LG != 'undefined' ? LG[LMAP[n]] : null;
const mkD = n => { const lg = mkLg(n); return (lg && MERC.g[lg[0]]) || MERC.g[n] || null };
/* { pr, pi, pe } = resta, altra squadra di Serie A, via dalla Serie A. sure = non è una stima. null = nessuna notizia */
function mkState(n, t) {
  const o = mkOv()[n], d = mkD(n), S = (pi, pe, x) => Object.assign({ d, pi, pe, pr: Math.max(0, 1 - pi - pe) }, x);
  if (o && o.s) return S(o.s == 'ita' ? 1 : 0, o.s == 'est' ? 1 : 0, { sure: 1, by: 'tu', tit: o.tit });
  if (!d) return null;
  if (d.ok == 'est') return S(0, 1, { sure: 1, by: 'ufficiale' });
  /* dopo qualche settimana la nuova squadra si vede già da presenze e minuti: la stima non serve più */
  if (!mkOn()) return null;
  const lg = mkLg(n), T = t || (lg && lg[1]);
  if (d.ok == 'ita' || (T && T != d.t && XS[T])) return S(1, 0, { sure: 1, by: 'ufficiale', now: T != d.t ? T : null });
  if (d.ok == 'resta') return S(0, 0, { sure: 1, by: 'ufficiale' });
  /* a mercato chiuso chi non si è mosso è rimasto */
  if (mkClosed()) return S(0, 0, { due: mkT('ts') < mkT('close') && (d.ita || 0) + (d.est || 0) >= .1 });
  return S(d.ita || 0, d.est || 0, {}) }
/* MK_RAW: valore «se resta» anche per chi è già andato via (serve per dire quanto hai perso) */
let MK_RAW = 0; const mkRaw = fn => { const k = MK_RAW; MK_RAW = 1; try { return fn() } finally { MK_RAW = k } };
const mkGone = n => { const o = mkOv()[n]; if (o && o.s) return o.s == 'est'; const d = mkD(n); return !!(d && d.ok == 'est') };

/* ---------- quanto vale nei tre casi ----------
   In un'altra squadra di Serie A: gioca da titolare nella quota tit delle partite; nelle altre entra ogni tanto (MK_SUB) per 25 minuti.
   Meno minuti = meno gol e assist: la parte del suo voto atteso sopra il 6 scende in proporzione ai minuti a presenza. È una stima. */
const MK_SUB = { P: .02, D: .25, C: .4, A: .5 }, MK_FULL = { P: 90, D: 88, C: 80, A: 80 };
function mkIta(x, tit) {
  const t = x.p && x.p.t || x.t, G = dsTG(t), pres = (x.p && x.p.pres) || (x.lg && x.lg[3]) || 0, li = x.p && x.p.li != null ? x.p.li : x.i, X = li != null ? XGD[li] : null;
  const now = X && X[0] && pres ? Math.max(20, Math.min(88, X[0] / pres)) : MK_FULL[x.r] - 5, sub = MK_SUB[x.r];
  const T = tit != null ? tit : Math.min(.9, X && X[0] ? X[0] / (G * 85) : pres / G), v = T + (1 - T) * sub;
  const m = (T * MK_FULL[x.r] + (1 - T) * sub * 25) / Math.max(.01, v), k = x.r == 'P' ? 1 : Math.max(.3, Math.min(1.3, m / now));
  const st = x.p && x.p.st || x.st || '', L = dsLeft();
  return { T, a: Math.min(DS_AMAX, v) * Math.max(0, 1 - mkRaw(() => dsMiss(x.n, st)) / L), b: x.b0 > 6 ? 6 + (x.b0 - 6) * k : x.b0 } }
/* sc: null = media pesata dei tre casi (se le giornate sono indipendenti dà gli stessi punti attesi); altrimenti quel caso preciso */
function mkAdj(x, sc) {
  if (x.b0 == null) { x.b0 = x.b; x.a0 = x.a }
  const s = mkState(x.n, x.p && x.p.t || x.t), y = Object.assign({}, x, { b: x.b0, a: x.a0 });
  if (!s && !sc) return y;
  const pi = sc ? (sc == 'ita' ? 1 : 0) : s.pi, pe = sc ? (sc == 'est' ? 1 : 0) : s.pe, pr = Math.max(0, 1 - pi - pe);
  if (pi || pe) { const I = pi ? mkIta(x, s && s.tit != null ? s.tit : s && s.d ? s.d.tit : null) : { a: 0, b: x.b0 }, a = pr * x.a0 + pi * I.a;
    y.b = a > 0 ? (pr * x.a0 * x.b0 + pi * I.a * I.b) / a : x.b0; y.a = a }
  y.v = y.a * y.b; return y }

/* i tuoi: quanto perdi (−) o guadagni (+) a giornata se cambia squadra o se va all'estero, rispetto a quando resta */
function mkMine(R) {
  const M = R.T[MY], S = dsPrep(M), val = (x, sc) => dsSwap(S, [x], [mkAdj(x, sc)]);
  return M.map(x => { const s = mkState(x.n, x.p.t); if (!s) return { x, s: null };
    const r = val(x, 'resta'), di = val(x, 'ita') - r, de = val(x, 'est') - r, d = s.d || {};
    /* q = probabilità che si muovesse: a mercato chiuso, finché non sai com'è finita, restano quelle delle notizie */
    const pi = s.due ? d.ita || 0 : s.pi, pe = s.due ? d.est || 0 : s.pe; return { x, s, di, de, q: pi + pe, ev: pi * di + pe * de } }) }

/* ---------- vista ---------- */
let MK_SC = null, MK_P = null; /* caso scelto nel piano: 'resta' | 'ita' | 'est' */
const mkPc = v => Math.round(v * 100) + '%', mkSg = v => Math.abs(v) < .05 ? 'quasi uguale' : sg(v);
const mkDay = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
const mkLink = (x, cls) => `<a class="${cls || ''}" href="${x[1]}" target="_blank" rel="noopener" onclick="openUrl('${x[1]}');return false">${xesc(x[0])}</a>`;
const mkTag = n => { const s = mkOn() ? mkState(n) : null; return !s || s.sure || s.pi + s.pe < .15 ? '' : s.pe > s.pi ? 'può lasciare la Serie A' : 'può cambiare squadra' };
/* testo breve per l'Excel */
const mkTxtS = s => s.sure ? s.pe ? 'ha lasciato la Serie A' : s.pi ? 'ha cambiato squadra' : 'resta' : 'mercato chiuso: controlla com’è finita';
const mkTxt = n => { const s = mkState(n); if (!s) return ''; if (s.sure || s.due) return mkTxtS(s);
  const a = []; if (s.pi >= .02) a.push(mkPc(s.pi) + ' altra italiana' + (s.d.to ? ' (' + s.d.to + ')' : '')); if (s.pe >= .02) a.push(mkPc(s.pe) + ' estero' + (s.d.toE ? ' (' + s.d.toE + ')' : '')); return a.join(', ') };
/* riga nella scheda del giocatore */
function mkLine(p) { const s = mkOn() ? mkState(p.n, p.t) : null; if (!s || (!s.sure && !s.due && s.pi + s.pe < .02)) return '';
  return `<button class="mkln" onclick="mkOpen(${p.i})"><span>Mercato di gennaio</span><b>${s.sure ? s.pe ? 'via dalla Serie A' : s.pi ? 'ha cambiato squadra' : 'resta' : s.due ? 'com’è finita?' : `resta ${mkPc(s.pr)} (stima)`}</b>${CHEV}</button>` }
const mkBar = s => `<span class="mkbar" aria-hidden="true"><i class="r" style="flex:${s.pr}"></i><i class="i" style="flex:${s.pi}"></i><i class="e" style="flex:${s.pe}"></i></span>`;
function mkRow(o) {
  const { x, s } = o, d = s.d || {}, st = s.sure ? s.pe ? ['via dalla Serie A', 'k-bad'] : s.pi ? ['nuova squadra', 'k-warn'] : ['resta', 'k-ok'] : s.due ? ['com’è finita?', 'k-warn'] : null;
  const eff = [s.pi >= .02 || (s.sure && s.pi) ? `<span><i class="i"></i>${s.sure ? '' : mkPc(s.pi) + ' '}altra italiana <b>${mkSg(o.di)}</b></span>` : '', s.pe >= .02 ? `<span><i class="e"></i>${s.sure ? '' : mkPc(s.pe) + ' '}estero <b>${mkSg(o.de)}</b></span>` : ''].filter(Boolean).join('');
  return `<button class="mkr" onclick="mkOpen(${x.p.i})"><span class="mkh"><b>${xesc(sn(x.n))}</b> <span class="mut">${xesc(s.now || x.p.t || '')}</span>${st ? `<span class="pill ${st[1]}">${st[0]}</span>` : `<span class="mkp">resta <b>${mkPc(s.pr)}</b></span>`}${CHEV}</span>
    ${st ? '' : mkBar(s)}<span class="mke">${eff}</span></button>` }
/* fa = i cambi con gli svincolati (ds.js): se c'è il riquadro «Cosa comprare» stanno lì dentro da aprire, senza ripetere le stesse coppie */
function mkCard(R, fa) {
  if (!mkOn()) return '';
  const L = mkMine(R), risk = mkRisk(R, L);
  /* in evidenza chi può muoversi davvero (almeno 1 volta su 5) o pesa molto; chi quasi sicuramente resta in una riga di etichette */
  const top = risk.filter(o => o.s.sure || o.q >= .2 || o.ev <= -.15 || (o.s.due && o.ev <= -.05)), low = risk.filter(o => !top.includes(o)), none = L.filter(o => !risk.includes(o));
  const c = mkT('close'), now = Date.now(), days = Math.round((new Date(c).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5), old = now - mkT('ts') > 4 * 864e5 && !mkClosed(), nw = mkNew();
  const head = mkClosed() ? (mkT('ts') < c ? 'Mercato chiuso. Tocca chi era a rischio e segna com’è finita: il piano d’asta si aggiorna.' : 'Mercato chiuso: qui trovi com’è finita.')
    : now < mkT('open') ? `Apre ${mkDay(mkT('open'))}, chiude lunedì 1 febbraio alle 20. Se potete, fate l’asta dopo.` : `Chiude lunedì 1 febbraio alle 20: ${days < 1 ? 'è l’ultimo giorno' : days == 1 ? 'manca un giorno' : 'mancano ' + days + ' giorni'}. Se potete, fate l’asta dopo.`;
  const chips = xs => xs.map(o => `<button class="mkc" onclick="mkOpen(${o.x.p.i})">${xesc(sn(o.x.n))}${o.s && !o.s.sure && !o.s.due && o.s.pr < .995 ? ` <span class="mut">${mkPc(o.s.pr)}</span>` : ''}</button>`).join('');
  /* stelle prima: ordine per quanto perderesti se andassero via */
  low.sort((a, b) => a.de - b.de); none.sort((a, b) => 'PDCA'.indexOf(a.x.r) - 'PDCA'.indexOf(b.x.r) || b.x.v - a.x.v);
  const mine = `<div class="card2 lst mkcard"><p class="mkl">${head}</p>${nw ? `<p class="mkl mknw">Novità: ${nw}.</p>` : ''}${top.map(mkRow).join('') || `<p class="mut" style="margin:4px 8px 10px">${LEGA ? 'Nessuna voce sui tuoi giocatori tra le notizie raccolte. Per questa lega non li ho cercati uno per uno: se sai qualcosa, tocca il nome e segnalo.' : 'Nessuna voce importante sui tuoi giocatori.'}</p>`}
    ${low.length ? `<div class="mklow"><p class="mkl mut">${mkClosed() ? 'Quasi sicuramente sono rimasti: controlla' : 'Se ne parla, ma quasi sicuramente restano'}</p><div class="mkcs">${chips(low)}</div></div>` : ''}
    ${none.length ? `<details class="dsmore"><summary>${LEGA ? 'Segna una novità' : risk.length ? 'Nessuna voce sugli altri ' + none.length : 'I tuoi ' + none.length}</summary><div class="mkcs">${chips(none)}</div></details>` : ''}
    <p class="hint" style="margin:8px">Percentuali stimate leggendo le notizie del ${mkDay(mkT('ts'))}${old ? ' (possono essere vecchie)' : ''}: non sono dati ufficiali. I numeri con + e − sono i punti a giornata della tua rosa, rispetto a se resta.</p></div>`;
  return `<div class="lbl">MERCATO DI GENNAIO</div>${mine}${mkPlanH(R, risk, fa)}${mkInH(R)}` }

/* piano A e piano B: per chi pesa di più, le mosse migliori se resta, se cambia squadra italiana, se va all'estero */
function mkPlanCalc(R, x, sc) {
  const k = [R.k || dsKey(), x.n, sc].join('|'); if (MK_P && MK_P[k]) return MK_P[k];
  const M = R.T[MY], y = mkAdj(x, sc), base = M.map(z => z === x ? y : z), stay = dsTeamVal(M.map(z => z === x ? mkAdj(x, 'resta') : z));
  const C = dsCand().filter(c => c.a > 0 && !LONG.includes(c.n)), top = []; ['P', 'D', 'C', 'A'].forEach(r => top.push(...C.filter(c => c.r == r).sort((a, b) => b.v - a.v).slice(0, 18)));
  /* chi lascia la Serie A va comunque sostituito: è la prima mossa */
  const PL = dsMoves(base, top, 3, sc == 'est' ? y : null), r = { plan: PL.plan, now: dsTeamVal(base) - stay, end: PL.V - stay };
  (MK_P = MK_P || {})[k] = r; return r }
/* il giocatore che pesa di più tra quelli ancora incerti (o che è già andato via) */
const mkKey = risk => risk.filter(o => Math.min(o.di, o.de) <= -.3 && (o.s.sure ? o.s.pi || o.s.pe : o.q >= .15)).sort((a, b) => a.ev - b.ev)[0];
function mkPlanH(R, risk, fa) {
  const o = mkKey(risk); if (!o) return ''; const { x, s } = o, nm = xesc(sn(x.n));
  const sc = s.sure ? (s.pe ? 'est' : 'ita') : MK_SC || 'ita', r = mkPlanCalc(R, x, sc);
  const seg = s.sure ? '' : `<div class="lvseg mkseg" role="group" aria-label="Cosa succede a ${nm}">${[['resta', 'Resta'], ['ita', 'Altra italiana'], ['est', 'Estero']].map(([k, l]) => `<button class="${sc == k ? 'on' : ''}" aria-pressed="${sc == k}" onclick="MK_SC='${k}';draw()">${l}</button>`).join('')}</div>`;
  const rows = r.plan.map(m => `<div class="dsp"><div class="dmain"><div class="dsio"><span class="ico o">↓</span><span><b>${xesc(sn(m.y.n))}</b> <span class="mut">${m.y.r}</span></span></div><div class="dsio"><span class="ico i">↑</span><span><b>${xesc(m.x.n)}</b> <span class="mut">${xesc(m.x.t)}</span>${sc != 'resta' && m.x.t == x.p.t && m.x.r == x.r ? `<small>senza ${nm} può giocare di più</small>` : ''}${mkTag(m.x.n) ? `<small>${mkTag(m.x.n)}</small>` : ''}${m.alt[0] ? `<small>se te lo soffiano: ${xesc(m.alt[0].x.n)}</small>` : ''}</span></div></div><span class="dg">+${f(m.g, 1)}</span></div>`).join('');
  const sum = sc == 'resta' ? `Con queste mosse la rosa vale <b>${sg(r.end)}</b> punti a giornata.`
    : `Senza mosse perdi <b>${f(Math.abs(r.now), 1)}</b> punti a giornata. Con queste ${r.end >= .05 ? `torni sopra, a <b>${sg(r.end)}</b>` : r.end > -.05 ? 'torni <b>alla pari</b>' : `la perdita ${Math.abs(r.end) < Math.abs(r.now) - .05 ? 'scende a' : 'resta'} <b>${f(Math.abs(r.end), 1)}</b>`}.`;
  const cost = +x.p.cost || 0, cr = sc == 'est' && cost >= 5 ? ` L’hai pagato ${cost}: se la lega restituisce i crediti di chi va all’estero, aggiungili sotto in «Tuoi crediti».` : '';
  return `<div class="lbl">${s.sure ? s.pe ? `COSA COMPRARE SENZA ${nm.toUpperCase()}` : 'COSA COMPRARE ADESSO' : `COSA COMPRARE: DIPENDE DA ${nm.toUpperCase()}`}</div><div class="card2 lst mkcard">${seg}${r.plan.length ? rows : '<p class="mut" style="margin:10px 8px">Nessuno svincolato ti migliora in questo caso.</p>'}<p class="mkl">${sum}${cr}</p>${fa && R.faTop.length ? `<details class="dsmore mkoth"><summary>Tutti i cambi con gli svincolati (${R.faTop.length + (R.faMore || []).length})</summary>${fa}</details>` : ''}</div>` }

/* per l'Excel: piano B sotto il piano d'asta, e il foglio «Mercato di gennaio» */
const mkRisk = (R, L) => (L || mkMine(R)).filter(o => o.s && (o.s.sure ? o.s.pi || o.s.pe : o.q >= .02)).sort((a, b) => a.ev - b.ev);
function mkPlanX(R) {
  if (!mkOn()) return []; const o = mkKey(mkRisk(R)); if (!o || o.s.sure) return []; const r2 = v => Math.round(v * 100) / 100, nm = sn(o.x.n), out = [];
  [['resta', 'SE ' + nm.toUpperCase() + ' RESTA'], ['ita', 'SE ' + nm.toUpperCase() + ' VA IN UN’ALTRA SQUADRA DI SERIE A'], ['est', 'SE ' + nm.toUpperCase() + ' VA ALL’ESTERO']].forEach(([sc, l]) => { const r = mkPlanCalc(R, o.x, sc);
    out.push([l, 'Ruolo', 'Svincola', 'Prendi', 'Squadra', '', '', 'Punti in più a giornata (stima)', '', '', '2ª scelta', '3ª scelta']);
    r.plan.forEach((m, k) => out.push([k + 1, MK_R[m.x.r], m.y.n, m.x.n, m.x.t, '', '', r2(m.g), '', '', m.alt[0] ? m.alt[0].x.n : '', m.alt[1] ? m.alt[1].x.n : '']));
    out.push(['', '', '', '', '', '', 'Rispetto a oggi', r2(r.end), '', sc == 'resta' ? 'con queste mosse' : 'con queste mosse; senza mosse ' + r2(r.now)], []) }); return out }
function mkSheet(R) {
  if (!mkOn()) return null; const r2 = v => Math.round(v * 100) / 100, pc = v => v >= .005 ? mkPc(v) : '', src = d => (d.src || []).map(z => z[0]).join(', ');
  const H = ['Giocatore', 'Squadra', 'Resta', 'Altra italiana', 'Estero', 'Punti a giornata se cambia squadra', 'Punti a giornata se va all’estero', 'Notizia', 'Fonte'];
  const st = s => s.sure || s.due ? [mkTxtS(s), '', ''] : [pc(s.pr), pc(s.pi), pc(s.pe)];
  return [['Percentuali stimate leggendo le notizie del ' + mkDay(mkT('ts')) + ': non sono dati ufficiali. Punti a giornata rispetto a se resta.'], [], ['I TUOI'], H,
    ...mkRisk(R).map(o => { const d = o.s.d || {}; return [o.x.n, o.s.now || o.x.p.t || '', ...st(o.s), r2(o.di), r2(o.de), d.tx || '', src(d)] }), [],
    ['CHI ARRIVA IN SERIE A'], ['Giocatore', 'Ruolo', 'Stato', 'Da', '', 'A', '', 'Nota', 'Fonte'], ...MERC.in.map(x => [x.n, MK_R[x.r] || x.r, MK_S[x.s][0], x.da, '', x.a, '', x.tx, x.src[0]]), [],
    ['LE ALTRE SQUADRE DELLA LEGA'], ['Giocatore', 'Di chi è', 'Resta', 'Altra italiana', 'Estero', 'Verso', '', 'Notizia', 'Fonte'],
    ...mkOth(R).map(o => { const d = o.s.d || {}; return [o.x.n, o.t, ...st(o.s), o.s.pe > o.s.pi ? d.toE || 'estero' : d.to || '', '', d.tx || '', src(d)] })] }

/* arrivi: solo fatti e una riga di contesto. Senza partite in Serie A non c'è un voto atteso da mostrare */
const MK_S = { fatta: ['fatta', 'k-ok'], vicina: ['vicina', 'k-warn'], voce: ['voce', 'k-mut'] }, MK_R = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante', 'D/C': 'esterno' };
function mkInH(R) {
  const L = MERC.in.filter(x => !mkClosed() || x.s != 'voce'), oth = mkOthH(R); if (!L.length && !oth) return '';
  const row = x => `<div class="mki"><span class="mkh"><b>${xesc(x.n)}</b> <span class="mut">${MK_R[x.r] || x.r}</span><span class="pill ${MK_S[x.s][1]}">${MK_S[x.s][0]}</span></span><small>${xesc(x.da)} → <b>${xesc(x.a)}</b>. ${xesc(x.tx)} ${mkLink(x.src, 'mks')}</small></div>`;
  const n = Math.max(2, Math.min(3, L.filter(x => x.s != 'voce').length + 1));
  return `<div class="lbl">CHI ARRIVA IN SERIE A</div><div class="card2 lst mkcard">${L.length ? '' : '<p class="mut" style="margin:8px">Nessun arrivo certo.</p>'}${L.slice(0, n).map(row).join('')}${L.length > n ? `<details class="dsmore"><summary>Altri ${L.length - n} nomi</summary>${L.slice(n).map(row).join('')}</details>` : ''}<p class="hint" style="margin:8px">Sono scommesse: finché non giocano in Serie A non ho numeri per stimarli. Offri poco, meglio se parte titolare.</p>${oth}</div>` }

/* le altre squadre della lega: chi rischia di perdere qualcuno cercherà un sostituto all'asta */
function mkOth(R) { const out = []; TEAMS.forEach(t => { if (t != MY) R.T[t].forEach(x => { const s = mkState(x.n, x.p.t); if (s && !s.due && s.pi + s.pe >= .15) out.push({ t, x, s }) }) }); return out.sort((a, b) => b.s.pi + b.s.pe - a.s.pi - a.s.pe) }
function mkOthH(R) {
  const L = mkOth(R).slice(0, 12); if (!L.length) return '';
  return `<details class="dsmore mkoth"><summary>Chi possono perdere le altre squadre della lega (${L.length})</summary>${L.map(o => { const d = o.s.d || {}, e = o.s.pe > o.s.pi;
    return `<div class="mki"><span class="mkh"><b>${xesc(sn(o.x.n))}</b> <span class="mut">${xesc(o.t)}</span><span class="pill ${o.s.sure ? 'k-warn' : 'k-mut'}">${o.s.sure ? 'fatta' : mkPc(o.s.pi + o.s.pe)}</span></span><small>${xesc(o.s.now || o.x.p.t || '')}${e ? ' → <b>' + xesc(d.toE || 'estero') + '</b>' : d.to ? ' → <b>' + xesc(d.to) + '</b>' : ''}. ${xesc(d.tx || '')} ${d.src ? mkLink(d.src[0], 'mks') : ''}</small></div>` }).join('')}
    <p class="hint" style="margin:8px">La % è la probabilità stimata che si muova. Chi perde un giocatore cercherà un sostituto nello stesso ruolo.</p></details>` }

/* scheda di mercato di un tuo giocatore (o di un altro): i tre casi, la notizia, e «cosa sai tu» */
function mkOpen(i) {
  const p = P[i], R = DSR && DSR.k == dsKey() ? DSR : Object.assign(dsBuild(), { k: dsKey() }), mine = p.o == MY, x = R.T[p.o].find(z => z.n == p.n), s = mkState(p.n, p.t), d = mkD(p.n) || {}, ov = mkOv()[p.n] || {};
  const S = dsPrep(R.T[p.o]), val = sc => dsSwap(S, [x], [mkAdj(x, sc)]), r = val('resta'), di = val('ita') - r, de = val('est') - r;
  const est = !ov.s && s && !s.sure && !s.due, row = (c, l, pr, v, note) => `<div class="mk3"><i class="${c}"></i><span><b>${l}</b>${note ? `<small>${note}</small>` : ''}</span><span class="mkn">${est ? mkPc(pr) : ''}</span><span class="mkv">${v}</span></div>`;
  let sost = ''; if (mine) { const C = dsCand().filter(c => c.r == p.r && c.a > 0 && !LONG.includes(c.n)); let b = null; C.forEach(c => { const g = dsSwap(S, [x], [c]) - r; if (!b || g > b.g) b = { g, c } });
    if (b && b.g > de + .05) sost = `Se lo perdi, il miglior svincolato è <b>${xesc(b.c.n)}</b> (${xesc(b.c.t)}): ${b.g < -.05 ? `la perdita scende a ${f(Math.abs(b.g), 1)}` : 'non perdi niente'}.` }
  const T = [['', 'Non so'], ['resta', 'Resta'], ['ita', 'Altra italiana'], ['est', 'Estero']], Q = [[.85, 'titolare'], [.5, 'a metà'], [.2, 'riserva']], tit = ov.tit != null ? ov.tit : d.tit != null ? d.tit : null;
  $('#sh').innerHTML = `<button class="x" onclick="closeSheet()" aria-label="Chiudi">×</button><h2 style="margin-bottom:2px">${xesc(p.n)}</h2><div class="mut">Mercato di gennaio · ${xesc((s && s.now) || p.t || 'squadra non trovata')}</div>
    ${d.tx ? `<p style="margin:12px 0 4px">${xesc(d.tx)}</p><p class="mut" style="margin:0 0 12px;font-size:13px">Controllato il ${mkDay(mkT('ts'))}. Fonti: ${d.src.map(z => mkLink(z, 'mks')).join(' · ')}</p>` : `<p class="mut" style="margin:12px 0">${mine && !LEGA ? 'Nessuna voce di mercato trovata su di lui.' : 'Su di lui non ho cercato notizie.'}</p>`}
    <div class="mk3s">${row('r', 'Resta', s ? s.pr : 1, 'come ora')}${row('i', 'Altra squadra di Serie A', s ? s.pi : 0, mkSg(di), [d.to ? xesc(d.to) : '', `ipotesi: titolare ${mkPc(mkIta(x, tit).T)} delle partite`].filter(Boolean).join(' · '))}${row('e', 'Lascia la Serie A', s ? s.pe : 0, mkSg(de), d.toE ? xesc(d.toE) : '')}</div>
    <p class="hint" style="margin:8px 2px 0">${est ? 'Percentuali stimate dalle notizie. ' : ''}A destra i punti a giornata ${mine ? 'della tua rosa' : 'per ' + xesc(p.o)} rispetto a se resta (stima).${sost ? ' ' + sost : ''}</p>
    <h3 style="margin:18px 0 8px">Cosa sai tu</h3><div class="seg mkq">${T.map(([k, l]) => `<button class="${(ov.s || '') == k ? 'on' : ''}" aria-pressed="${(ov.s || '') == k}" onclick="mkSet(${i},'${k}')">${l}</button>`).join('')}</div>
    ${ov.s == 'ita' ? `<p class="mut" style="margin:12px 0 6px">Nella nuova squadra sarà</p><div class="seg mkq">${Q.map(([v, l]) => `<button class="${ov.tit == v ? 'on' : ''}" aria-pressed="${ov.tit == v}" onclick="mkSet(${i},'ita',${v})">${l}</button>`).join('')}</div>` : ''}
    <p class="hint" style="margin:8px 2px 0">${ov.s ? 'Uso questo al posto della stima, nel DS e nell’Excel.' + (ov.s == 'est' ? ' Non lo metto più in formazione.' : '') : 'Quando è ufficiale segnalo qui: i consigli si aggiornano subito.'}</p>`;
  $('#sheet').classList.add('on') }
function mkSet(i, s, tit) {
  const n = P[i].n, o = Object.assign({}, mkOv()), was = P.map(p => mkGone(p.n)); if (s) o[n] = tit != null ? { s, tit } : { s }; else delete o[n];
  LS.set('mkt', o); MK_OV = null; MK_SC = null; mkSync(was);
  draw(); mkOpen(i) }

(function () {
  const s = document.createElement('style');
  s.textContent = `
.mknw{background:var(--bg);border-radius:12px;padding:10px 12px}.mkl{margin:8px 8px 6px;font-size:14px;line-height:1.4}.mkcard .lvseg{margin:10px 8px 4px}
.mkr{display:block;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:12px 8px;font:inherit;color:inherit;cursor:pointer}
.mkh{display:flex;align-items:center;gap:6px}.mkh>.mut{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mkp{color:var(--mut);font-size:13px}.mkp b{color:var(--ink);font-size:15px}.mkh .pill{flex:none}
.mkbar{display:flex;gap:2px;height:6px;border-radius:3px;overflow:hidden;margin:9px 0 8px}.mkbar i{min-width:0;border-radius:1px}
i.r{background:var(--ok)}i.i{background:var(--warn2,#F08C00)}i.e{background:var(--bad)}
.mke{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--mut)}.mke i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}.mke b{color:var(--ink)}
.mklow,.mkoth{border-top:1px solid var(--line)}.mkcs{display:flex;flex-wrap:wrap;gap:6px;margin:0 8px 8px}.mkc{border:0;background:var(--bg);color:inherit;font:500 13px/1 Inter,system-ui,sans-serif;border-radius:999px;padding:10px 13px;min-height:36px;cursor:pointer}
.mki{padding:11px 8px;border-bottom:1px solid var(--line)}.mki small{display:block;color:var(--mut);margin-top:3px;font-size:13px;line-height:1.4}.mki small b{color:var(--ink)}.mks{color:var(--acc,#123E85);white-space:nowrap}
.mk3s{border-radius:16px;background:var(--bg);padding:2px 14px}.mk3{display:flex;align-items:center;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.mk3:first-child{border-top:0}.mk3>i{width:10px;height:10px;border-radius:50%;flex:none}.mk3>span:nth-child(2){flex:1;min-width:0}.mk3 small{display:block;color:var(--mut);font-size:12.5px;line-height:1.35}.mkn{color:var(--mut);font-size:14px}.mkv{min-width:74px;text-align:right;font-weight:600;font-size:14px}
.seg.mkq{margin:0;display:flex;flex-wrap:nowrap}.mkq>button{flex:1 1 auto;padding:6px 8px}
.mkln{display:flex;align-items:center;gap:8px;width:100%;background:var(--bg);border:0;border-radius:14px;padding:11px 12px;margin:4px 0 10px;font:inherit;font-size:14px;color:inherit;cursor:pointer}.mkln span{flex:1;text-align:left}`;
  document.head.appendChild(s) })();

if (typeof module != 'undefined') module.exports = { MERC, mercClean, mercDiff };
