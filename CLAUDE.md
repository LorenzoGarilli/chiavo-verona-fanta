# Chiavo Verona · Fanta — pacchetto di passaggio

App di supporto al fantacalcio per la squadra **Chiavo Verona**, lega **Fantanta roba 2.0** su Leghe Fantacalcio (10 squadre). Rispondi sempre in **italiano**, in modo semplice: l'utente vuole poche informazioni chiare, grafica da app (stile chiaro e minimal, tipo Apple) e consigli che abbiano senso calcistico.

Aggiornato al 9 dicembre 2026, giornata di lega 12 (chiusura formazione ven 11/12 ore 20:40).

## Dove vive oggi

- Un unico file `index.html` (HTML + CSS + JS, ~220 KB), pubblicato come artifact su claude.ai:
  - link: https://claude.ai/artifact/2EzFrgYYCi5Tgnij1wnXA2
  - slug: `0a0d17d0-7aa6-450b-9dd9-86257ef176ab`
  - capability dichiarate: `{"sample":{"images":true},"db":{"rules":[{"path":"","read":"view","write":"owner"}]}}`
- Il file in questa cartella è la copia live al 9/12 sera (versione `1796843515-4b05`). **Le attività automatiche ripubblicano i dati ogni giorno**: prima di modificare la versione online rileggila (read_artifact / get_artifact) e pubblica con `edit_version` usando come ancore pezzi di codice, non i dati.
- Il CSP dell'artifact blocca fetch verso altri siti e immagini remote: per questo i dati sono costanti dentro lo script e li aggiornano le attività automatiche (Claude che cerca sul web).

## Regole della lega (importanti per i calcoli)

- Leghe Fantacalcio classico. Gol: prima soglia 66, poi ogni 6 (`RULES.first=66, step=6`).
- **5 cambi** a partita, solo nello stesso ruolo (niente cambio modulo). `RULES.subs=5` (migrazione `RULES.v5`).
- **Modificatore difesa della lega**: si applica schierando almeno 4 difensori; media del voto puro (senza bonus) di portiere + 3 migliori difensori: da 6 → +1, da 6,25 → +2, da 6,5 → +3, da 6,75 → +4, da 7 → +5 (`MODS`). Nel codice serve il portiere a voto e almeno 3 difensori a voto.
- Bonus: gol +3, assist +1, amm. −0,5, esp. −1, rigore sbagliato −3, rigore parato +3, gol subito −1 (portiere), **porta inviolata +1** (confermato dall'utente l'11/12). La fantamedia LEGAF dei portieri include già porta inviolata e rigori parati ma non i gol subiti (per questo `FMR`).
- Moduli: `FORM` (3-4-3, 3-5-2, 4-3-3, 4-4-2, 4-5-1, 5-3-2, 5-4-1). Preferenza utente salvata in `modPref`.

## Vincoli di progetto (dall'utente, valgono sempre)

- Non promettere API private/non documentate di Leghe Fantacalcio.
- Mai presentare dati stimati come dati reali verificati: le stime vanno dette come stime.
- Nessuna credenziale in chiaro nel codice (le chiavi API vanno nelle attività automatiche o nelle impostazioni del dispositivo, mai nel file).
- Conferma esplicita prima di qualunque invio definitivo della formazione; c'è sempre un fallback manuale (copia formazione).
- Varela è "sempre titolare" (lista `MUST`, modificabile dalla scheda giocatore): si toglie solo se infortunato o squalificato.

## Struttura del codice (tutto in `<script>` di index.html)

### Dati (costanti aggiornate dalle attività automatiche)
- `CURG` giornata di lega, `DLS` chiusura formazione, `ENDS` fine giornata, `NEXTDLS`
- `RO` rose delle 10 squadre `{squadra:[[nome, costo, ruolo]]}`; `MY='Chiavo Verona'`
- `CAL` calendario di lega (h, a, g, sa = giornata di Serie A, ok/hs/as/res), `HIST` storico punteggi
- `SF` partite di Serie A della giornata, `FX` derivato (squadra → avversario, casa, orario)
- `LG` statistiche LEGAF: `[nome, squadra, ruolo, presenze, gol (portieri: subiti negativi), assist, mv, fm, [ultimi fantavoti]]`
  - attenzione: per i portieri `fm` NON sottrae i gol subiti → si usa `FMR()` per mostrarla corretta
- `LGX` giocatori che LEGAF non ha ancora (stesso formato, aggiunti in coda a LG; oggi Diego Carlos)
- `LMAP` nome in rosa → indice LG; `XGD` indice LG → [minuti, xG] (statz.ai); `XS` xG di squadra (StatMuse)
- `PCT` % titolarità fantacalcio.it; `INJ`, `INJN` (stato: infortunato/dubbio/ballottaggio/titolare/squalificato), `NOTE`, `INFO`
- `VOTES` voti di giornata `{nome:{v,fv,s,n}}`, `VUPD`, `DUPD`; `LUD`
- `LIVE=true`: dopo `DEADLINE` la home diventa il live con voti ufficiali

### Modello
- `tech(r,lg,li,t,fx)` → valore atteso del giocatore (`xp`): fantamedia "ristretta" verso la media di ruolo (6 partite fittizie), forma (`fa`, peso 0,25), correzione xG (`luck`, già scalata per non contare due volte la regressione), effetto avversario (`fix`, ammorbidito del 30%), casa/fuori (`hm`). Per i portieri: gol attesi subiti `lam` e porta inviolata.
- Probabilità di giocare `pv`: PCT > OVR (scelta manuale) > INJN > INFO > presenze (riserve: max(0,02, 0,8·pres/14)); dubbio con poche presenze = 0,15.
- `evPar/evt`: simulazione a eventi per giocatore (gol, assist, cartellini, rigori; portieri con gol subiti Poisson e rigore parato).
- `vmod()`: voto per il modificatore schiacciato verso il 6 (i voti puri sono molto meno dispersi delle fantamedie).
- `side(xi,n,rng,bench)`: Monte Carlo di una squadra con panchina (primo dello stesso ruolo in ordine di panchina che gioca, max 5 cambi, altrimenti 0) e modificatore.
- `runSim()`: partita (6.000 simulazioni) + metà peso dallo storico in lega prima della chiusura (`sim.w` = mescolata, `sim.pr` = solo partita, `sim.ph` = storico).
- `best(o,cus,NN)`: formazione migliore per xfp (= xp·pv), con intoccabili (`isMust`), panchina bilanciata.
- `opN()`: modulo stimato dell'avversario = il suo più forte (indipendente dal nostro) finché non c'è la sua formazione vera (`LUX.op`).
- `modRank()`: tutti i moduli simulati (6.000) con la loro panchina; `w` mescolata, `ws` solo partita; a quasi parità sceglie il modulo con più vittorie (vedi Revisione 13/12).
- `balPairs()`: ballottaggi simulati (4.000, stessi numeri casuali) titolare↔riserva stesso ruolo e scambi tra ruoli che cambiano modulo; mostra fino a 4.
- `season()`, `alarms()` (svincolati), `bestMove()` (mercato), `partial()` (parziale live), `review()`.

### Viste (tab in basso)
- `g` Formazione (`vOggi` → `vPre2` prima della chiusura, `vLive2` dopo): campo, modulo consigliato/da evitare + "Tutti i moduli", ballottaggi, giocatori in dubbio, copia formazione.
- `p` Partita (`vMatch`, solo prima della chiusura): pronostico con doppia percentuale, reparto per reparto, pericolosi, assenti, sua formazione + caricamento screenshot, mister (`vCoach`).
- `m` Mercato (`vMerc`), `c` Classifica (`vClass`), `x` Altro (`vDet2`: Rosa `vS`, Statistiche `vT`, Lega `vL`).
- Scheda giocatore `openP(i)`: disponibilità manuale (`setOvr`), ★ Sempre titolare (`togMust`).

### Persistenza
- localStorage (`LS.get/LS.set`): `xi_g<CURG>`, `modPref`, `rules`, `ovr`, `must`, `lux_g<CURG>`, `ro_up`, `tab`, `det`.
- DB dell'artifact (`claude.use('db')`): `sync/lux` = `{g, ts, op:{xi,bench}, me:{xi,bench}}` (formazioni caricate da screenshot), `sync/rose` = `{ts, name, RO}`. Le attività automatiche li leggono con db_get.
- Screenshot formazione: `claude.use('sample')` con immagini (`shotLU`).

## Attività automatiche (scheduled tasks su claude.ai, fuso Europe/Rome)

Vedi `attivita_automatiche.md` per il testo completo dei prompt.
1. **Prepara la giornata Fanta Dashboard** (`trig_01MNpEnye5VEwwk2NYutu3wu`) ogni giorno 9:40: cambio giornata, calendario, LG/LGX/XS/XGD, PCT, infortuni, messaggio riassuntivo.
2. **Voti Fanta Dashboard dopo le partite** (`trig_01CsTi12Xxri65fq7aAS9U8A`) 9:35, 15:35, 18:35, 21:35, 23:35: voti ufficiali in VOTES.
3. **Aggiorna Fanta Dashboard Chiavo Verona** (`trig_01VJrx9kVsLu4RUxKkHMdLn1`) 23:10: voti, infortuni, probabili formazioni.

Se cambi nomi di funzioni o costanti usate nei prompt (modRank, balPairs, winPlan, chk, alarms, season, partial, runSim, review, VOTES, PCT, INJN, LGX…), aggiorna anche i prompt.

## Test

```bash
python3 tools/ext.py index.html rev.js   # estrae lo script principale
node --check rev.js
node tools/rev_test.js                   # rende tutte le viste in 5 stati (prima/dopo chiusura, live, formazione avversaria, formazione personalizzata) e cerca undefined/NaN
node tools/probe_giocatori.js            # tabella dei valori attesi giocatore per giocatore, tua squadra vs avversario
```
`rev_test.js` ha date e nomi della giornata 11 scritti a mano: aggiornali (giornata 12, chiusura 11/12 20:40, formazioni in `tools/formazioni_g12.json`).

## Stato della giornata 12 (per controllo)
- Avversario: **Paris Saint Madottain**, 3-5-2 caricato (Maignan; Mangas, Jimenez A., Di Lorenzo; Isaksen, Frattesi, Mastantuono, Alajbegovic, Cambiaghi; Berardi, Ramos G.).
- Formazione utente 4-4-2: Caprile; Hermoso, Diego Carlos, Zè Pedro, Cambiaso; Paz N., Calò, Konè M., Koopmeiners; Malen, Varela G. Panchina: Falcone, Bleve, Gallo, Correia T., Dodò, Ostigard, Pasalic, Gaetano, Cancellieri, Baldanzi, Adams C., Kevin Carlos, Vitinha O., Santos A.
- Simulazione: 71,8 vs 71,4 punti attesi; solo partita 40% V / 26% P / 34% S; con lo storico ~50%.

## App Android (dal 10 dicembre 2026)

Repository pubblico: https://github.com/LorenzoGarilli/chiavo-verona-fanta — ogni push su `main` esegue i test, compila l'APK firmato e lo pubblica nelle Release (`v1.0.<numero build>`). L'utente lo scarica dal telefono e lo installa sopra la versione precedente.
- `www/index.html`: l'app (stesso codice dell'artifact, con le correzioni sotto). `CURG/DLS/ENDS/NEXTDLS`, `VUPD`, `DUPD`, `VOTES` ora sono `let`; dopo le costanti chiama `applyDati()` e prima di LGX `applyLGX()`.
- `www/aggiorna.js`: "Aggiorna". fantacalcio.it (probabili formazioni → PCT, INJN, NOTE, INJ, SF/DLS/ENDS e cambio giornata; voti `/voti-fantacalcio-serie-a/<stagione>/<giornata Serie A>` → VOTES) e legaf.it (`/serie-a/<slug>` → righe di LG aggiornate senza cambiare l'ordine, quindi LMAP/XGD restano validi). Tutto finisce in `localStorage.dati_app`. xG/xA: vedi xGstats sotto.
- `www/extra.js`: promemoria (LocalNotifications, 1 h e 15 min prima di DLS), avviso titolare incerto dopo un aggiornamento, aggiornamento automatico all'apertura (> 3 h), "Formazione pronta" (`readyRow`), backup/ripristino di tutto il localStorage, avviso nuova versione (GitHub Releases API), risultati di lega a mano (`openRis` → `dati_app.CALR`).
- Revisione del consiglio di formazione (11/12):
  - `best()` sceglie gli 11 reparto per reparto con `roleEV` (valore atteso con i cambi automatici: titolari xp·pv + riserve dello stesso ruolo in ordine di panchina quando un titolare non gioca), provando tutte le combinazioni; a parità quasi esatta preferisce chi è sicuro (+0,1·pv). Panchina per ruolo in ordine di xp (`benchOrd`), chi non gioca quasi mai in fondo.
  - `adjXP`: per chi gioca sotto il 75% il voto atteso quando gioca si avvicina al 6 (spesso gioca poco o entra a partita in corso): `xp = xp0 − (xp0−6)·(1−pv)·0,5`. Va richiamato se cambia `pv` (lo fa `setOvr`).
  - Modulo: se l'utente non l'ha scelto (`modPref` vuoto) si usa il consigliato da `modRank` (`autoMod`); prima restava il 3-4-3 di partenza. `setMod('auto')` torna al consigliato.
  - Un solo peso simulazione/storico `SIMK=0,8` in `runSim`, `modRank`, `balRow` (prima moduli e ballottaggi usavano 50/50 e i numeri non tornavano con il pronostico).
  - `whyXI()`: riquadro "Perché questa formazione" (modulo con % e modificatore medio, scelta al limite per reparto con i numeri, titolari incerti e chi entra, partite di Serie A più pesanti). `readyCheck` non segnala più come errore un titolare incerto con un cambio sicuro.
- Correzioni del modello: `runSim` 80% partita / 20% storico (prima 50/50); `season()` con incertezza sulla forza delle squadre (SU=2,5); guadagno del mercato smorzato (`season(m.g*.6)`); classifica vera nella scheda Classifica.
- `www/ds.js`: scheda **DS** (Direttore sportivo) al posto di Mercato (`vDS`, `dsBuild`, `dsPlan`): diagnosi per reparto, svincolati utili, scambi 1×1 e 2×2 stesso ruolo vantaggiosi per entrambi, merce di scambio, piano della settimana. `season(adj,n,am)` accetta il guadagno delle altre squadre (`am`).
  - Valore DS (revisione dell'11/12): ogni giocatore ha `b` (valore quando gioca = `tech().neu`) e `a` (probabilità che giochi una giornata del resto della stagione, `dsAvN`): quota di presenze (`dsPR`), titolare 0,9, riserva ×0,5, tetto 0,92 (`DS_AMAX`); gli infortunati perdono solo le giornate che salteranno (`dsMiss`: data di rientro letta da `INJ` con `dsRet`, altrimenti 2 giornate o 6 se in `LONG`) su quelle che restano (`dsLeft`). Gli stati di una sola settimana (dubbio, ballottaggio, squalifica) non contano.
  - Valore di una rosa (`dsTeamVal`/`dsRole`): per ogni reparto i giocatori in ordine di `b`; ciascuno porta `b·a·P(davanti a lui ne giocano meno di quanti servono)` (come i cambi automatici); miglior modulo. Forza per reparto = punti per posto con le riserve. `dsSwap` ricalcola solo i reparti toccati (serve alla velocità: dsBuild ~0,2 s).
  - Scambi: 1×1 stesso ruolo (quasi sempre a somma zero) e 2×2 con gli stessi ruoli in tutto, anche misti (es. D+A per D+A): lì nascono gli scambi utili a entrambi. Filtri: `dsFair` ≥ 0,9, fantamedia non peggiore di 0,15, lui non perde più di 0,05, tu guadagni ≥ 0,15 (1×1) / 0,2 (2×2); mostrati solo se `acc ≥ 2`. **Scambi credibili** (12/12, `dsReal`): l'altro allenatore giudica a occhio, quindi valore percepito = fantamedia + 0,4·(quota del costo d'asta nel ruolo − 0,5) (`dsPerc`, `DS_CQ`): ciò che dai deve valere almeno quanto ciò che chiedi (tolleranza 0,1) e il più forte che chiedi non può superare di oltre 0,3 di fantamedia il più forte che dai. La scheda mostra «Fantamedia: dai X, ricevi Y». Il piano somma le due mosse ricalcolando la rosa (non sommando i guadagni). **Non usare PCT nel DS**: c'è solo per la tua squadra e l'avversario. Svincolati ordinati dando precedenza ai reparti deboli (6° posto o peggio). I crediti non sono considerati; il costo d'asta solo nel valore percepito. Sonda: `node tools/probe_ds.js`.
- `www/calendario.js`: scheda **Lega** (tab `c`, `vCal`, al posto di Classifica: tolto "Chi vince la lega"). Probabilità di vincere la lega, **prossime 4 partite** con difficoltà a colori (`CAL_LV` su P vittoria − P sconfitta: Facile, Abbordabile, Equilibrata, Difficile, Molto difficile) e i perché (rosa, media in lega, forma ultime 3, reparti forti/deboli, infortunati, incroci di Serie A dell'11 tipo con `tech` quando si conoscono: `SF` per la giornata in corso, `NEXTSF` per la successiva, andata), poi la classifica. Forza squadre = `lgPar()` (estratta da `season()`); per la giornata in corso prima della chiusura usa `sim` della scheda Partita.
- `www/pagella.js`: **Pagella** in Altro (al posto di Lega). `pgSave()` (chiamata da `draw`) salva prima della chiusura la previsione e dopo la chiusura i voti veri in `localStorage.pagella`; `vPag()` confronta punti, esito, modificatore e giocatori. Parte dalla giornata 12: non ci sono previsioni salvate per le giornate precedenti.
- Grafica snella (11/12): `vRosa()` sostituisce `vS()` in Altro → Rosa (`vS` resta perché `bestMove` lo usa per `MK`); niente Mister né "Da evitare"; "In bilico" solo ballottaggi con differenza < 1,2% (max 2); `whyXI()` compatto con `subOf(p,bench)` (chi entra se salta), percentuali mescolate (`w`) come la testata; `readyRow` mostra solo avvisi veri; DS: 3 svincolati, 2 scambi.
- Cartellini e rigoristi (11/12): `legafCards` legge la colonna «Cart.» delle pagine squadra LEGAF → `lg[9]=[gialli,rossi]` (in `matchLegaf`; `D.LGv=2` forza una rilettura). `parseRigoristi(text, LG, squadre)` legge fantacalcio.it (`/rigoristi-serie-a`, poi `/serie-a/rigoristi`) dal telefono, senza dipendere dall'HTML: dopo il nome di ogni squadra cerca i suoi giocatori in ordine → `RIG={squadra:[1°,2°,3°]}` (`dati_app.RIG`, una volta al giorno). Provato solo su testo finto: fantacalcio.it rifiuta le richieste dal server cloud. Modello `cardPen(p)` (prima di `adjXP`): tasso cartellini del giocatore (4 partite fittizie) → `p.cy/p.cr` usati da `evPar`; rigori 0,16 a partita × (0,78·3 − 0,22·3) = 0,27 punti per chi li tira tutti, quote 85/10/5%, si aggiunge solo la parte che la regressione della fantamedia toglie (6/(pres+6)), più al 2° la quota del 1° se rischia di non giocare (`p.penx`). Effetti piccoli (cartellini ~0,01-0,05; 1° rigorista ~+0,07; 2° con il 1° fuori fino a +0,23). Mostrati in Rosa (sezione Rigoristi + elenco di tutte le squadre da controllare) e nella scheda giocatore (`cpLine`). Dal 12/12 anche il DS: `cpSeason(lg,r)` (cartellini + quota rigori, senza il bonus settimanale del 2° rigorista) → `p.cps`, `dsB = base + cps`, svincolati `Tq.neu + cpSeason`. Gli xA erano già nel DS tramite `tech().neu`.
- **Controlla la mia formazione** (`www/controlla.js`, 11/12): in Formazione prima della chiusura (`chkCard` sopra `readyRow`). Screenshot della formazione messa su Leghe → `ocrWords`/`ocrLineup` con la tua rosa → `localStorage.chk_g<CURG>`; senza screenshot controlla `LUX.me`. `chkEval`: titolari che non giocano (pv ≤ 0,05) o incerti (< 60%) con chi entra (primo dello stesso ruolo in panchina che gioca), ordine della panchina, confronto con `best(MY,null,modulo tuo)` simulato con `chkWin` (4.000, contro `OP`), scambi con guadagno simulato (max 3), modulo migliore da `modRank` se vince ≥ 2% in più. Verdetto: Tutto a posto / Si può migliorare (≥ 0,2 punti o avvisi) / Da cambiare (non gioca o ≥ 0,6). «Salvala come tua» → `LUX.me` (il live dopo la chiusura usa quella), «Correggi» → `editLU('me')`.
- Forza squadre aggiornata (11/12): `parseClassifica` legge la classifica di `/serie-a` (LEGAF, colonne PG/GF/GS) → `dati_app.TAB`; `applyDati` aggiorna `XS[t]` (partite, gol fatti, gol subiti) e riscala xG/xGA del file sulle partite giocate, così `TR` = metà gol veri, metà xG per partita. `D.LGv=3` forza la rilettura.
- Scheda Partita rifatta (11/12, classi `m2*`): testata con squadre, 3 percentuali grandi, barra, punti attesi e risultato più probabile; «Chi è più forte» con barre a due lati per reparto e modificatore (tocca per i giocatori, `<details>`); 3 pericolosi in riquadri; «Gli mancano» come etichette (tocca per il motivo); pulsante per inserire la sua formazione sopra il campo; media in lega e precedenti in riquadri; una riga sul peso 80/20.
- **xG e xA da xGstats.com** (12/12, uso autorizzato dal sito per email all'utente, a patto di citarli con link): in `aggiorna.js` passo 3b. Classifica `/leagues/serie-a` (`parseXgsLeague` → `D.XGS.T`, xG fatti/subiti delle squadre → `XS[t][3..4]` riscalati sulle partite) e 20 pagine squadra ogni 12 h (`parseXgsTeam`: minuti, gol, assist veri, xG, link giocatore; `matchXgs` abbina a LG con lettere speciali, nomi doppi, iniziale, fine del nome; il sito segna per errore alcuni giocatori come GK: vale GK solo senza xG/gol/assist) → `D.XGS.v["nome|squadra"]=[min,xG,assist,url]`. xA dalla pagina di ogni giocatore delle 10 rose (`parseXgsXA(doc, stagione)`, dal DOM: nel testo i numeri sono attaccati), max 60 pagine per Aggiorna, prima tua squadra e avversario, rilette se sono cambiati i minuti (dopo 2 giorni) o dopo 7 giorni → `D.XA[url]=[xA,ts,min]`. `applyXGS(LG,XGD)` in index.html dopo l'unione di LGX: `XGD[i]=[min,xG,xA,assist,url]` (sostituisce i vecchi statz.ai del file). In `tech()`: `ax=.6·(xA−assist veri)`, `luck` include `AV[r]·ax`, `att` usa `lg[5]+ax`. Effetti tipici ±0,1-0,2. **Credito solo in fondo al pannello ↻ Aggiorna** (`updFonti`, link con `xgsLink`): l'utente non lo vuole altrove. Rispetta il sito: niente `/api/` (vietato in robots.txt), non aumentare il numero di pagine.
- Partita live rifatta (12/12): `vLive2` = testata (gol, punti, %), `lvGoal` (barra punti/soglia del prossimo gol per te e lui, quanti devono giocare, punti previsti a fine giornata e risultato più probabile, «Come le calcolo» in `<details>`; sostituisce `oddsWhy` che ripeteva tutti i nomi), `lvNext` (Da giocare: partita per partita, tuoi a sinistra e suoi a destra, IN CORSO), campo con selettore Tu/avversario (`.lvseg`).
- Revisione grafica (12/12): **un solo % di vittoria** ovunque (`mwAdj(R)` allinea i % di `modRank` al pronostico `sim.w` della testata; tolti «partita X%» e la colonna «solo partita»); **colori**: tu = `--acc`, avversario = `--ink` grigio scuro (barre, Chi è più forte, Lega), rosso solo per avvisi; **Formazione**: `prepCard()` (controlla.js) = un solo riquadro «Prima di chiudere» al posto di whyXI + chkCard + readyRow (avvisi senza ripetere un giocatore, «Perché questa formazione» in `<details>`, screenshot da controllare); legenda sotto il campo (`.p2leg`); nomi lunghi più piccoli (`.p2n.sm`); **live**: partite finite senza voti = «Finita · voti in arrivo»; **Lega**: le 4 schede piccole sono pulsanti (`CAL_SEL`), si mostra il dettaglio di una sola, max 3 motivi.
- Pannello ↻ Aggiorna rifatto (12/12, `updPanel(R,UNM)` in extra.js, chiamato da `openUpd`): riquadro con stato dei dati (pallino verde < 3 h, giallo < 12 h, rosso), tre date (voti, formazioni, statistiche), pulsante grande «Aggiorna adesso» con rotellina (`.ubig`, `reqUpd` scrive in `.ubt`) e `#updmsg`; poi elenchi raggruppati Lega (risultati, rose) e Impostazioni (stile, promemoria, backup); in fondo versione e fonti con il credito xGstats (`.ufonti`).
- Porta inviolata nei voti live (12/12): fantacalcio.it non la mette nel fantavoto; `csBonus(VOTES)` in `applyDati` aggiunge +1 ai portieri (nomi con ruolo P in `RO`/`ro_up`) con voto e senza «gol subiti» nella nota (`cs:1`, nota «porta inviolata +1»). Limiti di sicurezza in `evPar`/`evt` (gol attesi ≤ 1,2, assist ≤ 0,8, effetto avversario 0,5–1,8, xp 4–9 senza statistiche) dopo un live con 102 punti previsti. **Causa vera** (trovata col backup dell'utente): fantacalcio.it scrive **55 per «senza voto»**; un riservista con 55 entrava nella simulazione con 55 punti. Ora `vok` (voto valido 1–10) in `parseVoti` e `fixSV(VOTES)` in `applyDati` per i voti già salvati.
- **Stato vecchio del file** (13/12, `staleInfo(D.INJN)` in applyDati): `INFO` nel file ha stati fermi al 9/12; se Aggiorna non dà più un giocatore infortunato/in dubbio/squalificato il suo stato in `INFO` diventa «sconosciuto» (prima Alisson Santos restava fuori pur con PCT 55).
- **Cambi già decisi nel live** (13/12, `outNow(p)`/`lvOut` in index.html): dopo la chiusura, se la partita del titolare non è iniziata, non ha voto e le notizie di Aggiorna gli danno pv ≤ 0,05, `partial` fa già entrare il primo della panchina (voto contato se c'è, `outs`), `toPlay` non lo conta più e il live mostra il riquadro «Cambi dalla panchina» (`lvOut`: tutti i cambi, anche per chi è rimasto senza voto, con il motivo; stima solo per chi «non gioca» dalle notizie). La simulazione lo faceva già con pv 0.
- **Compagni di squadra collegati** (13/12, `tzOf/tzN` + `evt(p,r,z)` + `side` in index.html): in ogni simulazione ogni squadra di Serie A ha una «giornata» z normale (sua − metà dell'avversario, /1,118), uguale per tutti i suoi giocatori tuoi e avversari e per lo stesso indice di simulazione (numeri da hash, non da rng). Voto puro +0,35·z (rumore individuale 0,48, totale invariato), gol e assist ×exp(0,35·z), gol subiti del portiere ×exp(−0,35·z), medie invariate. Effetto: correlazione tra due juventini ~0,05 sui punti, incertezza +3%. `prepCard` avvisa con 3+ titolari della stessa squadra.
- **Taratura del modificatore** (13/12): Aggiorna legge i voti puri di tutte le giornate passate di fantacalcio.it (`/voti-fantacalcio-serie-a/<stagione>/<g>`, max 6 pagine per volta, poi una a settimana) e tiene per portieri e difensori delle rose `D.MV.p[nome]=[n, somma, somma²]` (`mvAdd`); `applyDati` → `MVP` e `MVR=mvStats()` (media e deviazione vera per ruolo). `vmod` con ≥ 150 voti nel ruolo: media vera del giocatore (5 voti fittizi verso il ruolo) + 0,3·(xp−neu) + scarto simulato × (sd vera / 0,6). Senza dati resta la formula vecchia. Riga «Modificatore tarato sui voti veri di N giornate» in Partita. Non provato sul sito vero (fantacalcio.it rifiuta il server cloud): stesso parser dei voti live.
- **Revisione 13/12 (2)**: «Chi è più forte» confronta punti attesi **a testa** (con «3 contro 5»); `updWarn` nel pannello Aggiorna mostra cosa non è stato letto l'ultima volta (`D.WARN`, anche per l'aggiornamento automatico); probabili con < 100 giocatori o voti vuoti con partite finite = avviso, i dati di prima restano; DS: riga «Rose del …» in alto (bordo giallo se file iniziale o > 14 giorni, tocca → Aggiorna), i due scambi mostrati non usano lo stesso giocatore (`DS_TR2`).
- **Gol successivi nel live** (13/12, `more()` in `lvGoal`): se il prossimo gol è ≥ 80%, si mostrano anche i successivi con soglia e % (max 3 in più, finché il precedente resta ≥ 80%).
- **Revisione 13/12**: `modRank` a quasi parità (<0,02 punti in classifica attesi) sceglie il modulo con più vittorie (prima quello con più attaccanti: dava il 4-3-3 al 51% sopra il 4-4-2 al 52%); `prepCard` aggiunge il miglior ballottaggio se vale ≥ 1% (niente «Tutto a posto» in quel caso); in Rosa «In dubbio» solo per problema fisico (`st=='dubbio'`), altrimenti Panchina (non nei titolari delle probabili, `PSTR`) / Ballottaggio / Riserva; tolto «(partita X%)» dai ballottaggi.
- **Probabilità di avere un voto** (12/12, `pctPv(n,pct,vr)` in aggiorna.js): la % di fantacalcio.it per chi parte dalla panchina conta anche gli ingressi a fine partita (spesso senza voto). Aggiorna salva i titolari delle probabili (`D.PCT.s` → `PSTR`); per chi non è titolare `pv = pct·(0,55 + 0,45·k)` con `k` da presenze a voto / partite della squadra (`vr`: 0,3 → 0, 0,8 → 1), così chi prende quasi sempre voto (es. Vitinha) non perde niente e chi rientra da un infortunio resta prudente. Senza `PSTR` (dati vecchi) il taglio è 0,75 sotto il 65%. Scheda giocatore: «di prendere un voto ~X% (stima)».
- **Piano B dei moduli** (12/12, `modPlanB()` in controlla.js, in cima a «Prima di chiudere»): se hai scelto tu (`modPref`) un modulo diverso dal consigliato e vinci almeno 0,5% in meno, avviso con i due % e chi entra se salta un titolare incerto (pv < 0,75) in ciascun modulo, link «Usa il …» (`setMod('auto')`); altrimenti, se i due moduli migliori sono entro 5%, la stessa riga di confronto. Nato dal 4-3-3 della giornata 12: con Varela in dubbio nel 4-4-2 entrava Adams, nel 4-3-3 una riserva.
- **Chi non entra in campo** (12/12, `noVote(p)`/`toPlay(p)`/`votedTeams()` in index.html): la pagina voti di fantacalcio.it elenca solo chi ha giocato. Partita finita + voti della sua squadra usciti + nessuna riga (o s.v.) = senza voto: in `side` e `partial` scatta il cambio (primo dello stesso ruolo in panchina con voto, max 5) o il posto vuoto a 0, e non conta più tra «da giocare». I voti salvati hanno anche `t` (squadra); per i dati vecchi la squadra si ricava dalle rose.
- **Storico** (12/12, `www/storico.js`, Altro → Storico al posto di Pagella; `vPag` resta ma non è più in un pulsante): elenco delle giornate (`stoMatch`: risultato dal calendario, altrimenti stima dai voti della pagella; giornata in corso = LIVE e solo la previsione), posizione in classifica dopo ogni giornata con freccia (`stoStand(G)`/`stoPos`). Dettaglio in un foglio (`stoOpen`): testata con risultato e % date prima della chiusura, **momenti chiave** (`stoMoments`: soglie sfiorate entro 2 punti che cambiano il risultato, tuo punteggio contro tutta la lega quel giorno, senza voto ed entrati), «Previsto e fatto» (`pgRound`), classifica. Riassunto del modello in cima (`pgSum`, estratto da `vPag`). **Niente formazioni con tutti i voti: sono già nell'app di Leghe** (richiesta dell'utente). La pagella ora salva anche `subs` e `sv` (`pgReal`).
- `www/stile.css` + `applyStile/setStile` in extra.js: stili **a** Chiaro gialloblù (predefinito), **b** Notte da stadio, **o** Originale; si sceglie in ↻ Aggiorna → Stile (`localStorage.stile`). Testata partita `mband()` in cima a Formazione.
- Nell'APK non ci sono `claude.use('db')` e `claude.use('sample')`: niente mister IA. **Lettura screenshot gratuita sul telefono** (`www/ocr.js`, dal 11/12): Tesseract.js in italiano, file in `www/vendor/ocr` (copiati da `npm run vendor`, ~13 MB). `shotLU` (formazione, nella scheda di inserimento: cerca i nomi della rosa di quella squadra, sopra «Panchina» titolari, sotto riserve) e `shotRis` (risultati di giornata in `openRis`: nomi delle squadre + fantapunti più vicini). Compila la scheda, l'utente controlla e salva. La vecchia lettura con IA è `shotLUai` (inutilizzata). Funzioni pure provate in `run_tests.js`; provato su una copia fedele dello screenshot vero di Leghe (due colonne, «Panchina» al centro): 25/25 per entrambe le squadre. Dal 11/12 sera: avanzamento a schermo (fase, %, secondi), tempi massimi (90 s preparazione, 120 s per immagine) con messaggio d'errore, immagini > 1300 px rimpicciolite a 1100 (`ocrScale`), motore avviato al tocco del pulsante (`ocrWarm`).
- **Aggiornamento automatico** (dalla v1.0.13): plugin `@capgo/capacitor-updater` in modalità manuale (`autoUpdate:false`, `statsUrl:""`: niente servizi esterni). La build pubblica nella Release anche `web-<versione>-n<APK minimo>-<sha256>.zip` (tutta `www/`; l'impronta SHA-256 nel nome è obbligatoria: senza `checksum` il plugin rifiuta il download con «Failed to download from», scoperto con la v1.0.16). All'apertura `checkVersion` (ogni 3 h) → `liveUpdate`: se il build dell'APK installato (`App.getInfo().build`) è ≥ APK minimo, scarica il pacchetto e lo imposta con `next()` (attivo alla riapertura; «Attiva ora» → `liveNow`); altrimenti avviso «Scarica» l'APK. `notifyAppReady()` all'avvio di extra.js (se manca, il plugin torna alla versione precedente). **Quando cambi la parte nativa** (plugin Capacitor nuovi, `capacitor.config.json`, permessi) metti in `native_min` il numero della build che la contiene.
- Firma: chiave in `_firma/` (fuori dal repository, da conservare) e nei segreti GitHub `KEYSTORE_B64`, `KEYSTORE_PASSWORD`. Se si perde, gli aggiornamenti non si installano sopra.
- Test: `npm test` (scenari giornata 12 + funzioni di Aggiorna). Caratteri e libreria Excel sono in `www/fonts` e `www/vendor` (`npm run vendor`).

## Piano originale dell'APK (storico)

Richiesta dell'utente: un'app installabile sul telefono che con "Aggiorna" si prende da sola i dati, senza claude.ai.
Piano proposto (da confermare con l'utente):
1. Repository GitHub con il codice diviso in moduli (dati, modello, viste) e test automatici.
2. Guscio **Capacitor** (riusa HTML/JS) con `CapacitorHttp` per leggere i siti senza limiti CORS.
3. Build dell'APK con **GitHub Actions** (lì ci sono già gli strumenti Android; da questo ambiente dl.google.com/maven.google.com/gradle sono bloccati).
4. "Aggiorna" nell'app: probabili formazioni e % titolarità (fantacalcio.it), voti (fantacalcio.it / SOS Fanta), statistiche (LEGAF), xG (statz.ai). Parser fragili: se un sito cambia, va sistemato.
5. Infortuni/notizie e lettura screenshot: facoltativi con chiave API Anthropic inserita dall'utente nelle impostazioni dell'app (mai nel codice); altrimenti disponibilità manuale.
6. Rose e calendario Leghe: niente API pubblica → import da screenshot/Excel (c'è già `loadXLSX`/`parseRose`) o a mano.
7. Tenere le attività automatiche attive finché l'app non è affidabile.

## Cose aperte

La lista aggiornata (con motivo del blocco) è in **`DA_FARE.md`**: tienila allineata quando chiudi o rimandi qualcosa.

- **Screenshot nell'APK** (rimandato dall'utente il 10/12): leggere da screenshot la formazione avversaria e i risultati di giornata delle altre squadre, lasciando sempre anche l'inserimento a mano. Due strade proposte, da scegliere: chiave API Anthropic inserita dall'utente nelle impostazioni (solo sul telefono, esclusa dal backup, ~1 centesimo a screenshot) oppure lettura del testo sul telefono (gratis, meno affidabile).
- API-Football: serviva che l'utente consentisse il dominio `v3.football.api-sports.io` e fornisse una chiave gratuita (mai fatto).
- Taratura del modificatore: confrontare con i modificatori reali presi nelle ultime giornate.
- I voti dei giocatori nella simulazione sono indipendenti tra loro (niente correlazione tra compagni di squadra).
