import { AGUZZO_PIC, AGUZZO_FACE } from './_npcpics.js';

// NPC preparati dalle giocate: entrano una volta sola nell'area ufficiale, quando il master apre gli NPC.
// Se l'NPC c'è già (stesso nome) si riempiono solo i campi vuoti. Il repository è pubblico: qui stanno
// solo cose che i giocatori sanno già. Ciò che non si sa resta vuoto (la scheda è «vaga» per scelta).
export const SEED_NPCS = [
  {
    id: 'npcseed_20261224',
    list: [
      {
        name: 'Zenustra',
        record: { color: '#eab308' },
        sheet: {
          titles: 'Sommo Gerofante del Sole, Alto Gerofante',
          marks: 'Giovanissimo, volto angelico quasi da ragazzino. Bellissimo, semplice, di un’empatia smisurata. Dice sempre la verità (o fa molta fatica a evitarlo), specie sulla Ziggurat.',
          role: 'Sommo Gerofante del Sole',
          place: 'Grande Tempio del Sole, Ziggurat del Mezzogiorno',
          att: 'altro',
          other: 'Li considera suoi agenti',
          bg: [
            'Il nuovo e giovane Sommo Gerofante del Sole. Fa costruire la Sacra Ziggurat del Mezzogiorno: sarà finita in meno di un anno, sarà cava e conterrà un nuovo cuore del tempio. Al termine vi si faranno decine di sacrifici umani al giorno, «volontari».',
            'Le sei ragioni: 1) l’iniqua parità del culto della Luna; 2) i culti pagani di druidi e sciamani, a volte favoriti dai feudatari; 3) la piaga della laicità nelle città; 4) gli errori dei predecessori, che hanno reso il Grande Tempio un’istituzione passiva e lasciato al Piccolo il controllo dei dettami; 5) un Dio del Sole che non fa più paura e va reso severo e terrorizzante, specie con i regnanti civili; 6) ancora allo studio, legata alla caduta dei Falsi Dei e a una «molteplicità» del Dio da rendere più coesa e unica.',
            'Con il gruppo: ha ricevuto sulla Ziggurat i sacerdoti e Ottavia, ha tolto con un tocco la maledizione di vecchiaia ad Anselmo, li ha costretti a rivelarsi spie, ha dato loro il marchio del Sole e ha preso la loro impronta spirituale. Da allora compare nei sogni dei gemelli Isod, di Snart e di Balthasar. Sarulana aveva proposto di eliminarli: si è opposto «per almeno due ragioni». Davanti a tutti ha incenerito un’orfana con l’Apparato.',
            'Caramanus lo considerava il suo arcinemico. Anselmo, e Senty con la Porta dell’Alba, hanno giurato di abbatterlo.',
          ].join('\n\n'),
          powers: 'Toglie maledizioni con un tocco. Entra nei sogni di chi gli ha lasciato l’impronta spirituale. Individua all’istante chi si nasconde. Sulla Ziggurat è sempre attivo uno Staffile dei Bugiardi. Le sue capacità paiono tutte eccezionali.',
          gmNotes: 'Secondo Caramanus è il probabile mandante del suo primo omicidio.',
        },
        voice: {
          style: '> **«{testo}»**\n> *{nota}*',
          phrases: ['Per carità, venite fuori subito.', 'Legato al dito.', 'Esigo totale e assoluta sincerità.'],
        },
      },
      {
        name: 'Marchesa di Teschi',
        record: { color: '#111827' },
        sheet: {
          titles: 'Marchesa di Teschi',
          role: 'Signora del Marchesato di Teschi',
          place: 'Marchesato di Teschi',
          bg: [
            'Di lei il gruppo sa poco. Ha ordinato di trovare la Porta del Tramonto: i suoi cavalleggeri teschiati, guidati dal Colonnello Ombra (Revenant, non morto di 5° rango), l’hanno trovata tra le cose del gruppo nella Piana Vetrificata e se la sono presa. Il Colonnello la tiene addosso.',
            'I suoi soldati sono spietati, ma il gruppo è riuscito a trattare in modo cordiale: un bue e l’asino restano al gruppo, col tacito patto di non provare a riprendersi la Porta.',
            'Quando Piranesi ha riferito a Tilitiana che la Porta è finita alla Marchesa, Tilitiana ha giudicato la notizia «inattesa e molto importante».',
          ].join('\n\n'),
        },
        voice: { style: '📜 __{nome}__ scrive:\n> {testo}\n*{nota}*', phrases: [] },
      },
      {
        name: 'Aguzzo',
        record: { color: '#dc2626', cls: 'Giannizziere' },
        sheet: {
          titles: 'Aguzzo Shamalor',
          role: 'Giannizziere dell’Impero Miraggio',
          marks: 'Di scatto facile.',
          att: 'altro',
          other: 'Compagno di viaggio',
          bg: [
            'Viene dall’Impero Miraggio, un mitico luogo fuori mappa governato dalla leggendaria Imperatrice Velata.',
            'A Folat era tra chi voleva combattere il Re di Febbraio; nel rifugio tra le valli sperava di restare lì per sempre. Al Grande Tempio del Sole ha preso alloggio tra i visitatori di riguardo. Sulla via di Chiorgia, in uno scatto, ha ucciso il nano Orgolino.',
          ].join('\n\n'),
        },
      },
      {
        name: 'Agenore',
        record: { color: '#dc2626', cls: 'Cane' },
        sheet: {
          titles: 'Il Cane Bianco',
          role: 'Cane',
          marks: 'Pelo bianco.',
          bg: 'Era con il gruppo tra gli sconosciuti del risveglio nella Piana Vetrificata. Con «parlare animali» è un ottimo compagno da interrogare.',
          powers: 'Per un incantesimo può parlare comune e farsi capire.',
        },
        voice: { style: '{testo}\n-# *{nota}*', beast: 'Bau! Bau!\nWoof!\nGrrr…\nAuuuu!\nCai cai…\nSnif, snif…', phrases: [] },
      },
    ],
  },
  {
    // le vite passate: parlano dentro il PG che le ha reincarnate
    id: 'npcseed_20261224_reincarnazioni',
    list: [
      {
        name: 'Re Mago',
        record: { color: '#7c3aed' },
        sheet: {
          titles: 'Il Re Mago',
          role: 'Vita passata di Piranesi (reincarnazione)',
          att: 'altro',
          other: 'È dentro Piranesi',
          bg: [
            'Dominava il Magico Mondo prima di cadere, 250 anni fa: da quella caduta si contano gli anni (DCRM, Dopo la Caduta del Re Mago). Lo sconfissero i Vendicatori di Mezzanotte in quella che oggi è la Piana Vetrificata. Dopo di lui venne il Tristo Signore.',
            'Allo scoccare del 251 Piranesi lo ha reincarnato, senza nemmeno l’aiuto della Porta dell’Alba: la più temuta e arcana delle reincarnazioni. È l’antagonista di Lilitha e degli altri Vendicatori.',
          ].join('\n\n'),
        },
        voice: { style: '👑 *Una voce nella mente di **Piranesi**:*\n> **«{testo}»**\n> *{nota}*', phrases: [] },
      },
      {
        name: 'Lilitha',
        record: { color: '#be185d' },
        sheet: {
          titles: 'La Strega dell’Ultimo Crepuscolo',
          role: 'Vita passata di Yag Isod (reincarnazione)',
          att: 'altro',
          other: 'È dentro Yag Isod',
          bg: [
            'Una dei Vendicatori di Mezzanotte, i cinque ragazzini sugli 11-12 anni che 250 anni fa sgominarono il Re Mago. Fu anche Reggente sul Demoniaco Trono del Subinferno durante la Grande Avventura.',
            'Si è attivata il 30 novembre 250, dopo lo scontro nel tumulo: Yag Isod è la sua reincarnazione.',
          ].join('\n\n'),
        },
        voice: { style: '🌘 *Una voce nella mente di **Yag Isod**:*\n> **«{testo}»**\n> *{nota}*', phrases: [] },
      },
    ],
  },
  {
    // il ritratto di Aguzzo (solo se non ne ha già uno)
    id: 'npcseed_20261224_ritratto_aguzzo',
    list: [{ name: 'Aguzzo', record: { color: '#dc2626', cls: 'Giannizziere', img: AGUZZO_FACE }, sheet: { pic: AGUZZO_PIC } }],
  },
];
