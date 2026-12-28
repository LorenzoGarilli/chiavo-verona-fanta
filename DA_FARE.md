# Da fare — Chiavo Verona · Fanta

Lista delle cose rimaste in sospeso, con il motivo. Si aggiorna ogni volta che si chiude o si rimanda qualcosa.
Ultimo aggiornamento: 28 dicembre 2026.

## Bloccate (serve qualcosa prima)

| Cosa | Perché è ferma | Cosa serve per sbloccarla |
|---|---|---|
| **Seconda lega: prova con i file veri** | La lettura dei due Excel (rose e calendario) è provata su file ricostruiti, non su quelli della lega del secondo allenatore | Che lui carichi i suoi; se non li legge, i file o gli screenshot per preparargli un «file lega» |
| **Data dell'asta di riparazione** | Chiesta, mai comunicata | Serve per decidere quando preparare l'«asta dal vivo» |
| **Regole dell'asta di riparazione** | Non note | Quanti cambi si possono fare, se i crediti di chi va all'estero vengono restituiti e quanti crediti ci sono davvero (l'app calcola 12) |

## Da provare nel modello (28/12)

- **Voto di chi segna**: nei voti veri delle giornate 1–16 chi segna prende in media 7,11 di voto puro, gli altri 5,87 (+1,2); in `evt` il gol alza il voto solo di 0,5 (la media del giocatore resta giusta, ma le giornate da gol sono un po' troppo basse e quelle senza un po' troppo alte). Da correggere e ricontrollare sulle giornate passate prima di pubblicare.

## Mercato di gennaio (27/12)

- **Notizie**: le aggiorna un'attività programmata ogni mattina (`attivita_automatiche.md`, n. 4). Pubblicate con la v1.0.66; prima esecuzione il 28/12 riuscita (25 ricerche, circa 5 minuti). Legge solo i riassunti delle ricerche, perché i siti dei giornali sono bloccati dalla rete dell'ambiente. Da controllare: la prima esecuzione all'orario (29/12, 7:43), nei primi giorni che le percentuali abbiano senso, il 4 febbraio che si sia spenta da sola.
- Gli arrivi dall'estero non hanno un voto atteso: finché non giocano in Serie A non ci sono dati per stimarlo.
- Dopo la chiusura: controllare che fantacalcio.it dia la squadra nuova a chi si è mosso.

## Limiti noti della seconda lega (26/12)

- Solo Classic a scontri diretti: niente Mantra, niente altri modificatori (centrocampo, attacco, modulo), bonus diversi da quelli standard non modificabili (tranne porta inviolata). Fattore campo, panchina limitata e cambio modulo ci sono.
- A pari punti in classifica conta sempre il totale dei fantapunti.
- Per i giocatori che non sono nelle nostre 10 rose mancano xA e voti puri per il modificatore (si usano gli assist veri e la media del ruolo).

## Priorità dell'utente (11/12)

- Niente doppioni dell'app Leghe Fantacalcio: **live, parziali e notifiche della partita ci sono già lì** e sono fatte bene → non farli.
- Il valore dell'app è **l'analisi della squadra e il consiglio di formazione**: oggi l'utente lo giudica "fuffa". È la priorità numero uno: revisione profonda di modello e scheda Formazione.

## Da controllare sul telefono vero

- **Web app su iPhone** (online dal 23/12): mai provata su un iPhone vero né in Safari.
- Testo ingrandito nelle impostazioni del telefono (mai provato).
- Dopo il primo Aggiorna: ruoli e svincolati nella scheda DS, infortuni lunghi delle altre squadre.
- Correlazione tra compagni di squadra (0,35) e modificatore previsto contro preso: da rivedere con altre giornate nello Storico.
- Play Store: messo da parte dall'utente (12/12), per licenze dei dati e marchio.

## Proposte del 23/12 (non ancora approvate)

1. **Asta dal vivo**: durante l'asta segni chi viene preso e il piano si ricalcola.
2. **«E se…»**: provare una formazione o uno scambio e vedere subito la % che cambia.
3. **Calendario di Serie A nel DS**: chi ha le prossime partite più facili.
4. **La giornata rigiocata** (vedi sotto).
5. **Dati condivisi** con l'altro allenatore: i risultati di lega ci sono dal 23/12 (`tools/risultati_lega.json`, da aggiornare ogni giornata); mancano formazione avversaria e rose.

## Idee nuove (12/12, nell'ordine proposto)

1. **La giornata rigiocata** (nel dettaglio dello Storico, dopo la chiusura): con i voti veri rigiocare le scelte — l'altro modulo, la formazione perfetta col senno di poi, quanti punti ha dato/tolto la panchina, che risultato sarebbe uscito. Serve anche a tarare il modello.
2. **Per chi tifare** (durante la giornata): per ogni partita di Serie A ancora da giocare, gli eventi che spostano di più la tua % di vittoria (gol/assist dei tuoi e dei suoi, porta inviolata, s.v.) e la partita del weekend che conta di più. Con la simulazione condizionata (stessi numeri casuali).
3. ~~La classifica della fortuna~~: fatta il 17/12 (scheda Lega).
4. **Il grafico della giornata**: la % di vittoria dalla chiusura al fischio finale, salvata a ogni aggiornamento dei voti, con i momenti in cui è saltata e il perché.
5. **La cartolina per WhatsApp**: immagine prima (squadre, %, giocatore chiave) e dopo la partita (risultato, pagella), da condividere nel gruppo della lega.

Regola: niente doppioni dell'app Leghe (live, parziali, notifiche).

## Fatte di recente

- 27/12: mercato di gennaio nel DS (rischi, cosa comprare nei tre casi, arrivi, foglio Excel) e stato «assente» per chi non è più nelle probabili della sua squadra.
- 27/12: scartato il confronto fisso «consiglio contro scelta» (con pochi ballottaggi a giornata non dice niente di affidabile).
- 23/12: revisione totale (ruoli di Leghe, giocatori mancanti, modificatore nei punti del live, infortuni lunghi, apertura 3 volte più veloce) e grafica uniforme.
- 22/12: LEGAF solo di riserva, portieri della stessa squadra corretti nella simulazione.
- 21/12: verifica del modello sulle giornate 1–13, calendario completo di Serie A.
- 17/12: medie da fantacalcio.it, classifica con media e fortuna, Excel d'asta con crediti.
- 13/12 (v1.0.28-1.0.30): Santos non più fuori per un dato vecchio; modulo a parità per vittorie; Cambi dalla panchina nel live; gol successivi; Chi è più forte a testa; avvisi di Aggiorna; rose datate nel DS; compagni di squadra collegati; taratura del modificatore sui voti puri veri.
- **Storico delle giornate** (12/12): Altro → Storico, elenco con risultato e posizione, dettaglio con momenti chiave, previsto e fatto, classifica. Solo analisi che Leghe non dà.

- 12/12 (v1.0.21-1.0.26): DS solo con scambi credibili per l'altro allenatore; pannello Aggiorna rifatto; voti «55» = senza voto (causa dei 102 punti previsti, trovata col backup); +1 porta inviolata nei voti live; probabilità di avere un voto per le riserve; piano B dei moduli e avviso sul modulo scelto; chi non entra in campo fa scattare il cambio o il posto vuoto.
- xG e xA da xGstats.com in Aggiorna (12/12, v1.0.14), con credito in fondo al pannello.

- Aggiornamento automatico della parte web: **verificato sul telefono con la v1.0.18** (12/12). Le versioni 1.0.14-1.0.17 sono state installate a mano (mancava l'impronta SHA-256 richiesta dal plugin).

- Forza delle squadre di Serie A aggiornata dalla classifica LEGAF (gol fatti/subiti) e scheda Partita rifatta (11/12).

- «Controlla la mia formazione» (11/12): screenshot della formazione di Leghe → verdetto con errori, panchina, scambi e modulo. Provato sulla copia dello screenshot vero.

- Cartellini per giocatore (LEGAF) e rigoristi (fantacalcio.it, dal telefono) nel modello (11/12).

- Grafica più snella (11/12): Partita senza testi lunghi e senza Mister; Formazione senza "Da evitare", ballottaggi solo se davvero in bilico (max 2), "Perché questa formazione" in 3-4 righe, avvisi solo se servono; Altro → Rosa nuova e compatta (`vRosa`: rosa per reparto, infermeria, gol vs xG); DS con 3 svincolati e 2 scambi, nota finale corta.
- "Aggiorna" funziona sul telefono (confermato dall'utente l'11/12).

- Lettura screenshot gratuita sul telefono (11/12): formazione (tua o avversaria) e risultati di giornata. Da verificare con screenshot veri di Leghe.

- Revisione del consiglio di formazione (11/12): 11 scelti con i cambi automatici, modulo consigliato usato davvero, numeri coerenti tra pronostico/moduli/ballottaggi, riquadro "Perché questa formazione".

- Calendario con difficoltà (11/12): scheda Lega con le prossime 4 partite, colori e spiegazioni.

- v1.0.6 (11/12): DS rivisto — riserve e cambi automatici, infortuni contati solo per le giornate che salteranno, scambi 2×2 anche con ruoli misti, tetto 92% alla disponibilità.
- Porta inviolata +1 confermata: era già nel modello.
