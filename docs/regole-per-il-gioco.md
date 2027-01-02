# Magico Mondo – regole e appunti per il gioco tattico

Documento di passaggio fra il sito (`Magico mondo - Generatore di PG`) e il gioco tattico, che sarà un progetto separato. Il gioco **legge** questo file; non lo modifica. Quando una regola cambia nel sito o al tavolo, si aggiorna qui e si aggiunge una riga al registro.

## Registro modifiche (le più recenti in alto)

| Data | Cosa è cambiato |
|---|---|
| 2027-01-02 (ultima) | L'incantesimo si perde se l'attacco di opportunità fa subire danno. |
| 2027-01-02 (pomeriggio) | La DCV 1 dura fino alla fine del giro; la schivata si dichiara prima del tiro; l'attacco di opportunità può far perdere l'incantesimo. Colpo in mischia, schivata, DCV 1 da lancio e ingaggio valgono **solo per il gioco**: sul sito decide il master. |
| 2027-01-02 (sera) | Regola del colpo in mischia (d20 ≤ 10 + OCV − DCV), quando vale la DCV 1, schivata. |
| 2027-01-02 | Prima stesura. Aggiunte le regole di combattimento gestite a voce dal master (DCV 1 mentre si lancia, ingaggio, attacchi di opportunità) e il requisito delle altezze. |

## Come leggere le etichette

- **[SITO]** regola già applicata nel sito: il codice fa fede.
- **[TAVOLO]** regola che oggi gestisce il master a voce: il sito non la applica e non va aggiunta al sito; il gioco deve farlo.
- **[DA DECIDERE]** manca la regola: chiedere, non inventare.

Fonti: manuale Magico Mondo 8.6 e libro degli incantesimi «rev 2026 finale 2.0». Dove il master o il gruppo hanno deciso diversamente, vale quanto scritto qui.

## L'idea del gioco

- Gioco tattico a turni, vero gioco e non un'estensione del sito.
- **Esplorazione in prima persona** a quadretti (genere dungeon crawler classico), con i PG sempre visibili ai lati.
- **Combattimento visto dall'alto o in isometrica** sulla stessa mappa, con le **altezze**.
- Grafica, nomi e livelli originali.
- L'IA inserisce storie, lore e contenuti **solo come dati** (mappe, stanze, incontri presi da un bestiario, dialoghi, bottino): mai regole. Un controllo automatico scarta ciò che non torna e il master approva prima che entri in gioco.
- I PG giocano come **copie**: nulla torna sulle schede vere.
- **[DA DECIDERE]** un giocatore solo che guida il gruppo, oppure ognuno il suo PG, collegati insieme.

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
- Ingombro: −3 / −6 / −9 a skill, iniziativa, tiri a distanza e DCV.
- Ferite (vale il livello più grave segnato): Lieve +2 e Grave +1 **solo sul TS fisico**; Critica 0; da Mortale 0 a Mortale 6, −2 −3 −4 −5 −6 −7 −8 a tutti i tiri.

## Turni e iniziativa [SITO]

- Iniziativa: d10 (col 10 si ritira e si somma) + INI.
- A parità si ritira allo stesso modo finché c'è un ordine.
- Un quadretto vale **1,5 m**.
- **[DA DECIDERE]** quante azioni per turno, quanto movimento insieme a un'azione, unità del MOV in combattimento.

## Attacco in mischia

- [SITO] OCV = (DEX + skill + BIL) / 2, per difetto. DCV = lo stesso + DFB.
- [SITO] d20: critico da 1 a CRI (critici del PG + quelli dell'arma), 20 = fallimento critico.
- [TAVOLO] **Si colpisce con d20 ≤ 10 + OCV − DCV** (a OCV e DCV pari è il 50%). Vale con i modificatori di ferite, ingombro ed effetti su OCV e DCV. 20 fallisce sempre, 1 colpisce sempre.
- **[DA DECIDERE]** un tiro entro il CRI ma sopra la soglia colpisce? (A distanza oggi il sito lo fa colpire solo se il d20 è 1.)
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
- Distanza, ostacoli e luce: malus messi a mano dal master.

## Regole di ingaggio

Dette dal gruppo il 2027-01-02. [TAVOLO]

1. Chi **ha già lanciato un incantesimo** o **tirato con un'arma da lancio o a distanza** (anche la fionda) ha **DCV 1**. Chi **non ha ancora mosso** può scegliere di usare la sua DCV normale, ma allora la sua mossa non potrà essere lanciare un incantesimo né attaccare a distanza. Dura **fino alla fine del giro** di iniziativa di tutti.
2. Chi è **ingaggiato** non può staccarsi senza subire un **attacco di opportunità**.
3. Chi **lancia un incantesimo mentre è in combattimento**, o **tira con l'arco**, subisce un **attacco di opportunità**.
4. L'attacco di opportunità è sempre un **attacco base, senza mosse**.
5. Se dall'attacco di opportunità si **subisce danno** (ne passa almeno 1 oltre le protezioni), **l'incantesimo è perso**. L'attacco si risolve quindi prima che l'incantesimo abbia effetto. Essere colpiti senza subire danno non basta.

**[DA DECIDERE]**
- Quando si è «ingaggiati» (quadretto adiacente? anche in diagonale? con le armi lunghe?).
- Il punto 3 vale anche per balestra, fionda e armi da lancio?
- Quanti attacchi di opportunità può fare uno stesso personaggio in un giro.
- Gli incantesimi instant provocano l'attacco di opportunità?

## Schivata [TAVOLO]

- **Qualsiasi attacco** può essere schivato: **+3 DCV**. Si dichiara **prima del tiro**.
- Contro un attacco a distanza, che non usa la DCV, il +3 diventa **−3 alla soglia di chi tira** (interpretazione da confermare).
- Chi schiva **salta il suo prossimo turno**.
- Molti hanno bonus alla schivata, da sommare al +3: archetipo Snello (+2 DCV dall'8°, altri +3 dal 14°), abilità di classe, talento Maestro della Schivata (se vieni colpito comunque, 3 danni in meno), incantesimi (es. «Evitare»). Il sito li elenca solo come promemoria (`mmDodgeNotes`).
- Alcune abilità permettono di schivare senza perdere il turno (es. una volta al giorno come instant): vale il testo dell'abilità.
- Chi è svenuto, addormentato, immobilizzato o paralizzato non schiva (da confermare).

**[DA DECIDERE]**
- Il +3 vale contro quell'attacco solo o contro tutti fino al turno saltato?

## Danni e difese

- [SITO] Dove colpisci: **3d6** — 3–5 testa, 6 mani, 7–8 braccia, 9 spalle, 10–11 petto, 12 tronco, 13 bacino, 14 cosce, 15–16 gambe, 17–18 piedi. Per le zone doppie d2 (1 sinistra, 2 destra).
- [SITO] Alla testa raddoppiano **i dadi dell'arma**.
- [SITO] Ogni zona ha la sua VP, che si toglie dal danno.
- [SITO] Tipi di danno: **Normale** (VP intera), **AP** (VP a metà, per difetto; una protezione «annulla AP» la lascia intera), **RND** (la VP non conta), **NND** (nessuna difesa).
- [SITO] Ferite a caselle, da Lieve a Mortale 6; quante caselle per livello dipende dalla classe.
- [TAVOLO] I danni si segnano a mano: il sito non li applica da solo.

## Stati [SITO]

- Stordito: DCV −2, 1 round. Svenuto: 7 round.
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
