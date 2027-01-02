# Magico Mondo – regole e appunti per il gioco tattico

Documento di passaggio fra il sito (`Magico mondo - Generatore di PG`) e il gioco tattico, che sarà un progetto separato. Il gioco **legge** questo file; non lo modifica. Quando una regola cambia nel sito o al tavolo, si aggiorna qui e si aggiunge una riga al registro.

## Registro modifiche (le più recenti in alto)

| Data | Cosa è cambiato |
|---|---|
| 2027-01-02 (danni) | Nei danni inflitti, dal d6 in su ogni dado che fa il massimo si ritira e si somma. Vale per armi e incantesimi. |
| 2027-01-02 (dal gioco) | Riportate le decisioni della prima versione: gruppo, misure e turno, ingaggio, tiri a distanza, schivata, MV, critici. **Corretti:** l'ingombro toglie −1/−2/−3 a OCV e DCV (non −3/−6/−9); le ferite non toccano la DCV. |
| 2027-01-02 (ultima) | L'incantesimo si perde se l'attacco di opportunità fa subire danno. |
| 2027-01-02 (pomeriggio) | La DCV 1 dura fino alla fine del giro; la schivata si dichiara prima del tiro; l'attacco di opportunità può far perdere l'incantesimo. Colpo in mischia, schivata, DCV 1 da lancio e ingaggio valgono **solo per il gioco**: sul sito decide il master. |
| 2027-01-02 (sera) | Regola del colpo in mischia (d20 ≤ 10 + OCV − DCV), quando vale la DCV 1, schivata. |
| 2027-01-02 | Prima stesura. Aggiunte le regole di combattimento gestite a voce dal master (DCV 1 mentre si lancia, ingaggio, attacchi di opportunità) e il requisito delle altezze. |

## Come leggere le etichette

- **[SITO]** regola già applicata nel sito: il codice fa fede.
- **[TAVOLO]** regola che oggi gestisce il master a voce: il sito non la applica e non va aggiunta al sito; il gioco deve farlo.
- **[GIOCO]** decisa per il gioco tattico: non riguarda il sito e non va aggiunta al sito.
- **[DA DECIDERE]** manca la regola: chiedere, non inventare.

Fonti: manuale Magico Mondo 8.6 e libro degli incantesimi «rev 2026 finale 2.0». Dove il master o il gruppo hanno deciso diversamente, vale quanto scritto qui.

## L'idea del gioco

- Gioco tattico a turni, vero gioco e non un'estensione del sito.
- **Esplorazione in prima persona** a quadretti (genere dungeon crawler classico), con i PG sempre visibili ai lati.
- **Combattimento visto dall'alto o in isometrica** sulla stessa mappa, con le **altezze**.
- Grafica, nomi e livelli originali.
- L'IA inserisce storie, lore e contenuti **solo come dati** (mappe, stanze, incontri presi da un bestiario, dialoghi, bottino): mai regole. Un controllo automatico scarta ciò che non torna e il master approva prima che entri in gioco.
- I PG giocano come **copie**: nulla torna sulle schede vere.
- [GIOCO] Un giocatore guida tutto il gruppo, di quattro PG. Il gioco in rete si potrà aggiungere dopo.

## Da dove prendere i PG

1. **PG del generatore:** file JSON di «Esporta PG in formato JSON» (`<nome>_magico_mondo.json`, o `<nome>_gioco_magico_mondo.json` dalla pagina Gioca).
2. **PG ufficiali:** lettura pubblica, senza password.
   - `GET https://magico-mondo.vercel.app/api/pg` → `{ list: [{ id, name, player, level, primaryClassId, secondaryClassId, archetypeRace, … }] }`
   - `GET https://magico-mondo.vercel.app/api/pg?id=<id>` → `{ character, rev }`
   - Solo lettura. Il gioco non deve scrivere sul sito.

Campi principali di `character`: `attributes` (`STR COS TEC DEX FRE EMP INT PRO ENE KAR`), `level`, `primaryClassId`, `secondaryClassId`, `archetypeRace`, `age`, `skills` (`name`, `value`, `category`), `proskills`, `talents`, `powers`, `weapons` (`name`, `skill`, `kind`, `bil`, `ibv`, `dfb`, `cri`, `damage`, `type`), `combatStyles`, `armors`, `bodyProtections`, `protectionItems`, `magicItems`, `equipmentItems`, `knownSpellIds`, `secondaryKnownSpellIds`, `wounds`, `tempFx`, `soulDeci`.

Molti valori **non sono salvati**: si calcolano da caratteristiche, classe, archetipo, talenti, poteri, oggetti ed effetti. La logica sta in `src/assets/legacy-app.js` (funzione `kbBase` e seguenti), che è compresso e difficile da leggere: conviene riscriverla come motore di regole pulito e confrontarne i risultati con le schede vere.

## Caratteristiche e valori derivati [SITO]

Bonus di caratteristica (`b`): ≤1 → −3; 2–3 → −2; 4 → −1; 5–6 → 0; da 7 → (valore − 5) / 2 per difetto. L'età modifica le caratteristiche (dai 50 anni).

| Valore | Formula di base |
|---|---|
| Iniziativa | DEX + PRO (più il valore dell'arma, IBV) |
| Movimento | 3 + DEX + bCOS |
| TS fisico | 6 + COS + bFRE |
| TS malattie, TS veleni | COS × 2 |
| TS riflessi | 3 + PRO + bDEX |
| TS magico | 3 + ENE + bFRE |
| TS mistico | 3 + KAR + bFRE |
| Critici (CRI) | 1 + bTEC, minimo 1 |

Archetipo, talenti, poteri e oggetti li modificano.

## Tiri [SITO]

- Prove e TS: **d20 ≤ valore**. 1 = successo critico, 20 = insuccesso critico.
- Abilità: caratteristica + skill. Skill non posseduta: si può tirare con −2.
- Ingombro, per soglia superata (1ª, 2ª, 3ª): **−1 / −2 / −3 a OCV e DCV**; **−3 / −6 / −9** a iniziativa, movimento, tiri a distanza, atletica, correre, nuotare, cadere e tiri per gli incantesimi.
- Ferite (vale il livello più grave segnato): Lieve +2 e Grave +1 **solo sul TS fisico**; Critica 0; da Mortale 0 a Mortale 6, −2 −3 −4 −5 −6 −7 −8 a TS, azioni e stabilizzazione. **Non toccano la DCV.**

## Turni, iniziativa e movimento

- [SITO] Iniziativa: d10 (col 10 si ritira e si somma) + INI.
- [SITO] A parità si ritira allo stesso modo finché c'è un ordine.
- [GIOCO] **1 quadretto = 1 metro**, MOV in metri. (Sulla Lavagna del sito un quadretto vale 1,5 m.)

[GIOCO] Muovere e poi agire, dal manuale:

| Movimento | Malus all'azione | Malus al tiro a distanza |
|---|---|---|
| Fino a ¼ del MOV | nessuno | −3 (−1 con tiro su Correre riuscito) |
| Fino a ½ del MOV | −2 (nessuno con tiro su Correre riuscito) | −6 (−4 con tiro su Correre riuscito) |
| MOV pieno | −2, e serve il tiro su Correre | – |

- [GIOCO] Attaccare e **poi** muovere provoca un attacco di opportunità.

## Attacco in mischia

- [SITO] OCV = (DEX + skill + BIL) / 2, per difetto. DCV = lo stesso + DFB.
- [SITO] d20: critico da 1 a CRI (critici del PG + quelli dell'arma), 20 = fallimento critico.
- [TAVOLO] **Si colpisce con d20 ≤ 10 + OCV − DCV** (a OCV e DCV pari è il 50%). Contano le ferite di chi attacca (non quelle di chi si difende), l'ingombro e gli effetti su OCV e DCV. 20 fallisce sempre, 1 colpisce sempre.
- [GIOCO] Un tiro entro il CRI ma sopra la soglia colpisce **solo con l'1**. (A distanza il sito fa già così.)
- [GIOCO] **Accerchiamento:** +2 OCV a tutti per ogni attaccante dopo il primo, senza tetto: lo limita lo spazio. (Il manuale 8.6 dice +2 per il secondo e +1 per ogni altro.)
- [SITO] Due armi: −3 primaria, −5 secondaria (ambidestro −3/−3). Talenti e abilità possono ridurre il malus.
- [SITO] Doppio colpo (lettera F) −3, triplo colpo (lettera I) −5: il triplo sostituisce il doppio; DCV −3 / −5.
- [SITO] Ordine: primaria, secondaria, ripetizioni nello stesso ordine, attacchi extra (morso, testata…).
- [SITO] Si può mirare a una zona, con un malus.
- [SITO] Forza minima: il campo «Range / StM» dell'arma indica «StM n»; senza quella Forza l'arma non si usa.

## Attacco a distanza [SITO]

- Arco, balestra, fionda (due mani) e armi da lancio (anche in coppia).
- Tiro diretto: **d20 ≤ caratteristica + skill + BIL**. Niente OCV. Con 1 colpisce sempre.
- Bonus di Forza ai danni solo con le armi da lancio.
- Chi tira ha **DCV 1** (vedi sotto quando vale), migliorabile da talenti, abilità ed effetti; mai sotto 1.
- Distanza, ostacoli e luce: sul sito li sceglie chi tira o il master.

[GIOCO]

- **Distanza**, in metri, dal manuale:

| Metri | 1–4 | 5–7 | 8–10 | 11–13 | 14–17 | 18–21 | 22–25 |
|---|---|---|---|---|---|---|---|
| Malus | 0 | −1 | −2 | −3 | −4 | −5 | −6 |

  Oltre: 26–29 −7, 30–34 −8, 35–40 −9, 41–47 −10, 48–54 −11, 55–61 −12, 62–70 −13, 71–82 −14, 83–95 −15, 96–120 −16, 121–145 −17, 146–180 −18, 181–230 −19, 231–300 −20.
- **Persone davanti al bersaglio:** −2 ciascuna, fino a −4. Nessun malus tirando dall'alto con il bersaglio in vista (quando ci saranno le altezze).
- Questi malus non valgono per gli incantesimi.

## Regole di ingaggio

Dette dal gruppo il 2027-01-02. [TAVOLO]

1. Chi **ha già lanciato un incantesimo** o **tirato con un'arma da lancio o a distanza** (anche la fionda) ha **DCV 1**. Chi **non ha ancora mosso** può scegliere di usare la sua DCV normale, ma allora la sua mossa non potrà essere lanciare un incantesimo né attaccare a distanza. Dura **fino alla fine del giro** di iniziativa di tutti.
2. Chi è **ingaggiato** non può staccarsi senza subire un **attacco di opportunità**.
3. Chi **lancia un incantesimo mentre è in combattimento**, o **tira con l'arco**, subisce un **attacco di opportunità**.
4. L'attacco di opportunità è sempre un **attacco base, senza mosse**.
5. Se dall'attacco di opportunità si **subisce danno** (ne passa almeno 1 oltre le protezioni), **l'incantesimo è perso**. L'attacco si risolve quindi prima che l'incantesimo abbia effetto. Essere colpiti senza subire danno non basta.

Precisazioni [GIOCO]

- Ingaggia chi è in un quadretto **adiacente, anche in diagonale**. Le **armi lunghe** arrivano a 2 quadretti, anche da dietro un compagno.
- Il punto 3 vale anche per **balestre, fionde e armi da lancio**. Gli incantesimi **instant non provocano** l'attacco di opportunità.
- Ogni personaggio può fare **un attacco di opportunità a giro**.

## Schivata [TAVOLO]

- **Qualsiasi attacco** può essere schivato: **+3 DCV**. Si dichiara **prima del tiro**.
- Contro un attacco a distanza, che non usa la DCV, il +3 diventa **−3 alla soglia di chi tira** [GIOCO].
- Chi schiva **salta il suo prossimo turno**. Il +3 vale contro **tutti gli attacchi fino al turno saltato** [GIOCO].
- Molti hanno bonus alla schivata, da sommare al +3: archetipo Snello (+2 DCV dall'8°, altri +3 dal 14°), abilità di classe, talento Maestro della Schivata (se vieni colpito comunque, 3 danni in meno), incantesimi (es. «Evitare»). Il sito li elenca solo come promemoria (`mmDodgeNotes`).
- Alcune abilità permettono di schivare senza perdere il turno (es. una volta al giorno come instant): vale il testo dell'abilità.
- Chi è svenuto, addormentato, immobilizzato o paralizzato non schiva (da confermare).

## Danni e difese

- [SITO] Dove colpisci: **3d6** — 3–5 testa, 6 mani, 7–8 braccia, 9 spalle, 10–11 petto, 12 tronco, 13 bacino, 14 cosce, 15–16 gambe, 17–18 piedi. Per le zone doppie d2 (1 sinistra, 2 destra).
- [SITO] **Il massimo si ritira:** nei danni inflitti, con armi o incantesimi, ogni dado **dal d6 in su** che fa il massimo si ritira e si somma, finché continua a fare il massimo. Ogni dado per conto suo; i numeri fissi si sommano una volta. Es. 1d6+2: 6, 6, 1 = 13, +2 = 15. Non vale per d2, d3 e d4, né per cure, durate e dadi tolti (−1d6).
- [SITO] Alla testa raddoppiano **i dadi dell'arma**.
- [SITO] Ogni zona ha la sua VP, che si toglie dal danno.
- [SITO] Tipi di danno: **Normale** (VP intera), **AP** (VP a metà, per difetto; una protezione «annulla AP» la lascia intera), **RND** (la VP non conta), **NND** (nessuna difesa).
- [GIOCO] **MV dell'arma** = penetrazione: ogni punto di MV ignora un punto di VP. Con danno AP si toglie prima l'MV, poi si dimezza la VP rimasta.
- [SITO] Ferite a caselle, da Lieve a Mortale 6; quante caselle per livello dipende dalla classe.
- [TAVOLO] I danni si segnano a mano: il sito non li applica da solo.

## Critici [GIOCO]

Dal manuale 8.6, pag. 8. Il sito dice solo se il colpo è critico; tabelle ed effetti li gestisce il master. Le tabelle del gioco stanno nel suo progetto (`docs/tabelle-critici-e-fumble.md`) e sono una **bozza da provare**.

- Il critico **si attiva solo se passano almeno 3 danni**.
- **Lettera dal margine:** 0 = A, 1 = B, 2 = C, 3 = D, 4 o più = E.
- Margine = CRI − d20 (**interpretazione da confermare**). Con CRI 3: un 3 è A, un 2 è B, un 1 è C.
- L'MV non entra nel margine.
- **+1 in tabella critici** (talenti, mosse, abilità) = +5 al d100.
- **Amputazioni:** da 15 danni puri mano o piede, da 21 braccio o gamba.
- La **zona** è quella già uscita col 3d6 del colpo. La **tabella** la decide il tipo di arma: taglio, punta, botta, proiettili, mani nude.
- Per gli **incantesimi** la lettera è scritta nel testo; la zona si tira col 3d6.

## Stati [SITO]

- Stordito: DCV −2, 1 round; [GIOCO] perde anche la mossa successiva (è nel manuale, sul sito lo gestisce il master). Svenuto: 7 round.
- Svenuto, addormentato, immobilizzato, paralizzato: DCV 0.
- Uno stato perde un round alla **fine del turno di chi lo subisce**.
- Un effetto temporaneo (incantesimo, pozione, erba) perde un round quando tocca a **chi l'ha dato**, e lo perdono insieme tutti i beneficiari.

## Magia [SITO]

- Punti Avanzamento Magici (P.Av. Magici) = comprano le liste. **PM / punti magia** = si spendono per lanciare. Non confonderli.
- Liste a scaglioni: 1–3, 4–6, 7–8, 9–10; i livelli 11–15 si prendono uno alla volta.
- Tiro: d20 ≤ roll magico (Essenza) o mistico (Flusso) − livello dell'incantesimo − 2 per ogni raise.
  - Roll magico = 6 + livello + ENE + bINT (se positivo).
  - Roll mistico = 6 + livello + KAR + bEMP (se positivo).
- Si può lanciare un incantesimo appreso di un livello superiore al proprio: 3 raise obbligati, se fallisce è fumble.
- I PM si scalano sempre. Fumble: lo gestisce il master.
- Tipi di lancio: normale, concentrazione, instant (anche nel turno altrui, **massimo uno per turno**).
- Concentrazione: **una sola** alla volta.
- Durata prevista ma non scritta: 3d6 round.
- «TS: No» = nessun tiro salvezza; un numero = malus al TS del bersaglio.
- Non esiste il lancio potenziato a livello superiore (upcast).

## Altezze [DA DECIDERE]

Richieste per la vista dall'alto o isometrica. Il sito non le ha.

- Bonus o malus a colpire dall'alto o dal basso.
- Costo in movimento per salire e scendere; uso del valore di salto.
- Linea di vista e copertura.
- Danni da caduta.

## Nel progetto del gioco

Da mettere nel `CLAUDE.md` del nuovo progetto:

```
Prima di lavorare su regole, PG o combattimento leggi per intero
C:\Users\gabri\Magico mondo - Generatore di PG\docs\regole-per-il-gioco.md
È in sola lettura: le regole si cambiano dal progetto del sito.
Controlla il «Registro modifiche» in cima e applica le novità.
Le voci [DA DECIDERE] vanno chieste, non inventate.
```

Se il gioco viene sviluppato su un altro computer, lo stesso file è pubblico su
`https://raw.githubusercontent.com/BiroxGP/MagicoMondo/main/docs/regole-per-il-gioco.md`.
