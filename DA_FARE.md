# Da fare — Chiavo Verona · Fanta

Lista delle cose rimaste in sospeso, con il motivo. Si aggiorna ogni volta che si chiude o si rimanda qualcosa.
Ultimo aggiornamento: 11 dicembre 2026 (app v1.0.6).

## Bloccate (serve qualcosa prima)

| Cosa | Perché è ferma | Cosa serve per sbloccarla |
|---|---|---|
| **Statistiche da fantacalcio.it** (cartellini, rigori, assist per giocatore) in "Aggiorna" | Dall'ambiente cloud fantacalcio.it è bloccato: senza vedere le pagine vere non si scrive il lettore | Consentire `www.fantacalcio.it` (e `legaf.it`) nell'ambiente cloud, oppure lavorarci dal PC |
| **Rigoristi: verificare sul telefono** | Il lettore è fatto ma provato solo su testo finto (fantacalcio.it rifiuta il server cloud) | Dopo «Aggiorna», controllare in Altro → Rosa → Rigoristi → Tutte le squadre |
| **xG aggiornati e xA (assist attesi)** | xgstats.com li ha aggiornati ma le condizioni vietano la copia automatica senza permesso; playerstats.football idem; understat chiuso; statz.ai/fbref rifiutano il server | Permesso scritto da xgstats (email preparata l'11/12). Pesano poco sulla formazione (stessa formazione con e senza xG), di più sul DS |
| **API-Football** (infortuni, statistiche) | Mai fornita la chiave; non verificato se c'è ancora un piano gratuito | Chiave gratuita dell'utente (da mettere nelle impostazioni, mai nel codice) e dominio `v3.football.api-sports.io` consentito |

## Priorità dell'utente (11/12)

- Niente doppioni dell'app Leghe Fantacalcio: **live, parziali e notifiche della partita ci sono già lì** e sono fatte bene → non farli.
- Il valore dell'app è **l'analisi della squadra e il consiglio di formazione**: oggi l'utente lo giudica "fuffa". È la priorità numero uno: revisione profonda di modello e scheda Formazione.

## Da fare (nessun blocco, solo tempo)

- **Formazione, seconda parte**: taratura del modificatore e del voto atteso con dati veri delle giornate passate (servono formazioni e voti delle giornate 1-11, o almeno i modificatori presi), correlazione tra compagni di squadra.

- **Calendario Serie A oltre la giornata successiva**: nel calendario di lega gli incroci di Serie A ci sono solo per questa giornata e la prossima (servirebbe il calendario completo da fantacalcio.it, bloccato dall'ambiente cloud). Usarlo anche nel DS.
- **xG aggiornati in automatico** nell'app (oggi restano quelli del file iniziale).
- **Taratura del modificatore**: confrontare con i modificatori veri presi nelle ultime giornate.
- **Correlazione tra compagni di squadra** nella simulazione (oggi i voti sono indipendenti).
- **Crediti nel DS**: oggi gli svincolati sono proposti senza sapere quanti crediti hai.
- **Lettura screenshot: verificare la velocità sul telefono vero** (v1.0.9 restava ferma: Android rinominava ita.traineddata.gz; dalla v1.0.10 il file è già scompattato).

## Fatte di recente

- Aggiornamento automatico della parte web senza reinstallare l'APK (v1.0.13). Da verificare alla prima versione successiva (v1.0.14).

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
