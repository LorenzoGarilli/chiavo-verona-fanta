# Da fare — Chiavo Verona · Fanta

Lista delle cose rimaste in sospeso, con il motivo. Si aggiorna ogni volta che si chiude o si rimanda qualcosa.
Ultimo aggiornamento: 12 dicembre 2026 (app v1.0.26).

## Bloccate (serve qualcosa prima)

| Cosa | Perché è ferma | Cosa serve per sbloccarla |
|---|---|---|
| **Statistiche da fantacalcio.it** (cartellini, rigori, assist per giocatore) in "Aggiorna" | Dall'ambiente cloud fantacalcio.it è bloccato: senza vedere le pagine vere non si scrive il lettore | Consentire `www.fantacalcio.it` (e `legaf.it`) nell'ambiente cloud, oppure lavorarci dal PC |
| **Rigoristi: verificare sul telefono** | Il lettore è fatto ma provato solo su testo finto (fantacalcio.it rifiuta il server cloud) | Dopo «Aggiorna», controllare in Altro → Rosa → Rigoristi → Tutte le squadre |
| **API-Football** (infortuni, statistiche) | Mai fornita la chiave; non verificato se c'è ancora un piano gratuito | Chiave gratuita dell'utente (da mettere nelle impostazioni, mai nel codice) e dominio `v3.football.api-sports.io` consentito |

## Priorità dell'utente (11/12)

- Niente doppioni dell'app Leghe Fantacalcio: **live, parziali e notifiche della partita ci sono già lì** e sono fatte bene → non farli.
- Il valore dell'app è **l'analisi della squadra e il consiglio di formazione**: oggi l'utente lo giudica "fuffa". È la priorità numero uno: revisione profonda di modello e scheda Formazione.

## Adesso: 1-2 giornate di prova (dal 12/12)

- Usare l'app per le giornate 12-13 e raccogliere tutto quello che non torna nel live e alla chiusura (screenshot o backup da ↻ Aggiorna → Backup → Esporta).
- Dopo il primo Aggiorna sul telefono: controllare che i voti delle giornate passate siano letti (pannello Aggiorna senza avvisi, riga «Modificatore tarato…» in Partita) e confrontare il modificatore previsto con quelli veri nello Storico.
- Correlazione tra compagni di squadra: intensità 0,35 scelta a occhio (~0,05 di correlazione sui punti tra due compagni); da rivedere con i dati veri.
- A fine giornata controllare la **Pagella**: dove il modello sbaglia (modificatore, % delle riserve, voto atteso).
- Pubblicazione sul Play Store: messa da parte dall'utente (12/12). Ostacoli: licenze dei dati (fantacalcio.it, LEGAF, xGstats), marchio «Fantacalcio», rose senza API. Passo intermedio proposto: versione per gli altri 9 allenatori della lega (regole configurabili, scelta della squadra, rosa da Excel).

## Idee nuove (12/12, nell'ordine proposto)

1. **La giornata rigiocata** (nel dettaglio dello Storico, dopo la chiusura): con i voti veri rigiocare le scelte — l'altro modulo, la formazione perfetta col senno di poi, quanti punti ha dato/tolto la panchina, che risultato sarebbe uscito. Serve anche a tarare il modello.
2. **Per chi tifare** (durante la giornata): per ogni partita di Serie A ancora da giocare, gli eventi che spostano di più la tua % di vittoria (gol/assist dei tuoi e dei suoi, porta inviolata, s.v.) e la partita del weekend che conta di più. Con la simulazione condizionata (stessi numeri casuali).
3. **La classifica della fortuna**: ogni giornata il tuo punteggio contro tutte e 9 le squadre (classifica senza calendario), punti attesi contro punti veri, chi è il più fortunato/sfortunato della lega. Bastano i risultati di giornata (`CALR`).
4. **Il grafico della giornata**: la % di vittoria dalla chiusura al fischio finale, salvata a ogni aggiornamento dei voti, con i momenti in cui è saltata e il perché.
5. **La cartolina per WhatsApp**: immagine prima (squadre, %, giocatore chiave) e dopo la partita (risultato, pagella), da condividere nel gruppo della lega.

Regola: niente doppioni dell'app Leghe (live, parziali, notifiche).

## Da fare (nessun blocco, solo tempo)


- **Calendario Serie A oltre la giornata successiva**: nel calendario di lega gli incroci di Serie A ci sono solo per questa giornata e la prossima (servirebbe il calendario completo da fantacalcio.it, bloccato dall'ambiente cloud). Usarlo anche nel DS.
- **Crediti nel DS**: oggi gli svincolati sono proposti senza sapere quanti crediti hai.
- **Lettura screenshot: verificare la velocità sul telefono vero** (v1.0.9 restava ferma: Android rinominava ita.traineddata.gz; dalla v1.0.10 il file è già scompattato).

## Fatte di recente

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
