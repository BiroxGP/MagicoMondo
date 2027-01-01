// Luoghi scritti sulla mappa del Magico Mondo (legenda e ricerca).
// Le coordinate sono in pixel sull'immagine di riferimento 1415 x 2000 (stesse proporzioni di quella vera);
// qui sotto diventano valori da 0 a 1, come quelli dei punti sulla mappa.
//
// Tipi: citta (città grandi, quadratini e stelle), villaggio (località minori), luogo (rovine, templi,
// castelli, tombe…), natura (foreste, monti, fiumi, pianure), mare (mari, isole, porti, vortici).

export const PLACE_TYPES = [
  ["citta", "Città", "#dc2626"],
  ["villaggio", "Villaggi", "#f97316"],
  ["luogo", "Luoghi di interesse", "#7c3aed"],
  ["natura", "Terre e acque", "#16a34a"],
  ["mare", "Mari e isole", "#0284c7"],
  ["dungeon", "Dungeon", "#b45309"],
];

const RAW = [
  // città
  ["Flobbanina", "citta", 490, 323],
  ["Shausiash", "citta", 330, 475],
  ["Henega", "citta", 888, 597],
  ["Shornia", "citta", 640, 888],
  ["Micelia", "citta", 225, 925],
  ["Pentia", "citta", 418, 880],
  ["Narvia", "citta", 790, 808],
  ["Alitana", "citta", 402, 1292],
  ["Vorvia", "citta", 717, 1393],
  ["Rusicia", "citta", 1250, 1390],
  ["Chiorgia", "citta", 247, 1520],
  ["Vecchio Cambio", "citta", 660, 1712],
  ["Latislanta", "citta", 178, 1650],
  ["Rovovovia", "citta", 1080, 1530],
  ["Estherazya", "citta", 1190, 455],

  // località minori
  ["Kloyka", "villaggio", 727, 372],
  ["Seyka", "villaggio", 680, 228],
  ["Decoy", "villaggio", 610, 392],
  ["Eny", "villaggio", 345, 380],
  ["Brey", "villaggio", 265, 412],
  ["Loyve", "villaggio", 230, 388],
  ["Soyt", "villaggio", 718, 450],
  ["Tof", "villaggio", 748, 490],
  ["Soylt", "villaggio", 918, 492],
  ["Hoyn", "villaggio", 895, 520],
  ["Morva", "villaggio", 757, 550],
  ["Agoth", "villaggio", 1068, 462],
  ["Noen", "villaggio", 1205, 408],
  ["Aklay", "villaggio", 355, 627],
  ["Malay", "villaggio", 413, 643],
  ["Coil", "villaggio", 322, 527],
  ["Buet", "villaggio", 105, 585],
  ["Lokilah", "villaggio", 222, 670],
  ["Sorbo", "villaggio", 430, 818],
  ["Tloth", "villaggio", 840, 785],
  ["Eltoy", "villaggio", 935, 757],
  ["Echo", "villaggio", 1113, 688],
  ["Agha", "villaggio", 1048, 870],
  ["Boyb", "villaggio", 750, 962],
  ["Nuug", "villaggio", 1143, 915],
  ["Norgh", "villaggio", 1185, 1015],
  ["Nuu", "villaggio", 542, 1015],
  ["Silva", "villaggio", 370, 1020],
  ["Ney", "villaggio", 610, 1107],
  ["Pedo", "villaggio", 680, 1177],
  ["Bluffi", "villaggio", 400, 1170],
  ["Sorbs", "villaggio", 1028, 1152],
  ["Etho", "villaggio", 1228, 1152],
  ["Ropita", "villaggio", 1065, 1228],
  ["Stoya", "villaggio", 1260, 1215],
  ["Roto", "villaggio", 765, 1205],
  ["Moy", "villaggio", 880, 1250],
  ["Lot", "villaggio", 825, 1292],
  ["Deo", "villaggio", 365, 1242],
  ["Eht", "villaggio", 580, 1280],
  ["Toto", "villaggio", 490, 1308],
  ["Euto", "villaggio", 440, 1335],
  ["Folta", "villaggio", 280, 1385],
  ["Blot", "villaggio", 490, 1420],
  ["Bocsi", "villaggio", 1000, 1425],
  ["Tocsi", "villaggio", 1210, 1438],
  ["Meyl", "villaggio", 1050, 1330],
  ["Folat", "villaggio", 700, 1500],
  ["Nuk", "villaggio", 968, 1503],
  ["Dey", "villaggio", 468, 1608],
  ["Caen", "villaggio", 895, 1580],
  ["Neel", "villaggio", 975, 1600],
  ["Vea", "villaggio", 565, 1675],
  ["Hoy", "villaggio", 710, 1783],
  ["Lolla", "villaggio", 210, 1613],
  ["Bobba", "villaggio", 320, 1618],
  ["Sertia", "villaggio", 170, 1730],
  ["Gldy", "villaggio", 250, 1960],
  ["Spinacerba", "villaggio", 1190, 1750],

  // luoghi di interesse
  ["Fortezza della Solitudine", "luogo", 240, 165],
  ["Torre Osservatorio", "luogo", 485, 230],
  ["Rovine di Rocca Diamanta", "luogo", 485, 490],
  ["Ziggurat di Opale", "luogo", 632, 462],
  ["Rovine di Topazia", "dungeon", 513, 557],
  ["Tomba dei Supplizi", "dungeon", 551, 740],
  ["Palazzo Subacqueo", "luogo", 200, 575],
  ["Rovine di Peristilia", "dungeon", 83, 662],
  ["Grande Tempio della Luna", "luogo", 855, 410],
  ["Casa Mondolini", "luogo", 256, 1530],
  ["Sepolcro di Sargagnano I°", "dungeon", 197, 1510],
  ["Piccolo Tempio del Sole", "luogo", 455, 757],
  ["Piccolo Tempio della Luna", "luogo", 636, 932],
  ["Rocca dei Sospiri", "luogo", 938, 697],
  ["Labirinto della Follia", "dungeon", 1185, 775],
  ["Castello Grigiotesco", "luogo", 870, 938],
  ["Gran Cerchio Druidico", "luogo", 378, 968],
  ["Necropoli delle Radici", "dungeon", 262, 1022],
  ["Forte Tronco", "luogo", 495, 1052],
  ["Tumuli della Contesa", "luogo", 728, 1058],
  ["Castello Dimenticato", "dungeon", 788, 1108],
  ["Gran Ghianda", "luogo", 1025, 1050],
  ["Fossa Rossa", "dungeon", 537, 1232],
  ["Castello Fiorito", "luogo", 670, 1302],
  ["Tana Idra", "luogo", 750, 1330],
  ["Passo Pacato", "luogo", 740, 1345],
  ["Passo Ardito", "luogo", 585, 1450],
  ["Locus Amoenus", "luogo", 630, 1442],
  ["Grande Tempio del Sole", "luogo", 382, 1505],
  ["Rovine del Pantheon", "dungeon", 797, 1497],
  ["Cascate Purificatrici", "luogo", 1195, 1358],
  ["Cripta del Visir", "dungeon", 1325, 1658],
  ["Santuario Teurgico", "luogo", 120, 1925],
  ["Tumulo sacra stirpe steppa", "luogo", 1205, 1880],

  // terre e acque
  ["Foresta Broceliande", "natura", 270, 1105],
  ["Foresta di Hor", "natura", 1075, 965],
  ["Monti Gessosi", "natura", 1040, 830],
  ["Picchi del Thel", "natura", 1075, 1128],
  ["Colline del Rame", "natura", 935, 1180],
  ["Monti Rosati", "natura", 940, 1293],
  ["Monti del Sole", "natura", 610, 1535],
  ["Piana Vetrificata", "natura", 735, 1580],
  ["Altopiano Tabù", "natura", 1330, 1550],
  ["Lago Vecchio", "natura", 835, 1215],
  ["Fiume Ailis", "natura", 495, 1370],
  ["Fiume Meholit", "natura", 1135, 1325],
  ["Fiume Talis", "natura", 370, 1668],
  ["Delta del Talis", "natura", 155, 1590],
  ["Pinete del Sud", "natura", 275, 1790],
  ["Gran Steppa", "natura", 720, 1960],
  ["Lago Salato", "natura", 1355, 1880],

  // mari, isole, porti, vortici
  ["Isola delle Nebbie", "mare", 150, 150],
  ["Isola Proibita", "mare", 1070, 245],
  ["Isola Tamantina", "mare", 200, 1503],
  ["Meloth", "mare", 250, 1265],
  ["Porto Nero", "mare", 118, 510],
  ["Porto del Ferro", "mare", 222, 822],
  ["Vortice del Kraken", "mare", 1185, 590],
  ["Vortice del Giudizio", "mare", 310, 715],
  ["Vortice dei Pirati", "mare", 170, 770],
  ["Vortice degli Stolti", "mare", 190, 1168],
  ["Mar Stellato", "mare", 925, 260],
  ["Mare dei Commerci", "mare", 65, 1160],
  ["Mar Oileo", "mare", 1350, 945],
];

// Scala della mappa: la barra viola in basso vale 100 km ed è larga 42 px sull'immagine 1415 x 2000
// (da x 907 a x 949). Quindi l'immagine intera è larga circa 3370 km e alta circa 4760 km.
export const KM_PER_PX = 100 / 42;
export const KM_W = 1415 * KM_PER_PX;
export const KM_H = 2000 * KM_PER_PX;
export const kmBetween = (a, b) => Math.hypot((a.x - b.x) * KM_W, (a.y - b.y) * KM_H);
export const fmtKm = (km) => (km < 10 ? Math.round(km * 10) / 10 : Math.round(km)).toLocaleString("it-IT") + " km";

// Cosa si sa dei luoghi: dal canale «Info & Regole / lore» (tutto ciò che è emerso in gioco).
const INFO = {
  "Piana Vetrificata": "Si ricorda che molto tempo fa qui ci fu uno scontro leggendario, quasi divino, che decise i destini del Magico Mondo. La terra è com'è per un poderoso incantesimo lanciato da una delle parti: un'esplosione larga oltre 200 km, capace di trasformare in vetro sabbia e terra. Dopo secoli la piana sta lentissimamente tornando normale, crepandosi. Fu 250 anni fa: qui i Vendicatori di Mezzanotte sconfissero il Re Mago.",
  "Rovine del Pantheon": "Luogo maledetto: gli spettri dei sacerdoti di antiche divinità bandite e cancellate dalla storia ancora bramano vendetta. In passato meta di tombaroli e avventurieri; pochi tornarono vivi, e nessuno trovò il leggendario PANTEI SANCTA SANCTORUM, dove si custodivano gli artefatti più sacri degli antichi dèi. Si dice sia protetto dalla SPHAIRA NUMEN, un'egregora nata dal risentimento degli dèi banditi. Secondo altri Sapienti fu saccheggiato (o scomparve) all'annientamento degli Antichi Dèi, e la leggenda serve solo a tenere la gente lontana da iscrizioni e statue con nozioni pericolose.",
  "Folat": "Da sempre un normale villaggio. Dopo l'immane esplosione magica di 250 anni fa si è formato qui l'ordine degli asceti «I Vetrificati»: per iniziarsi devono resistere almeno una settimana nella Piana Vetrificata, senza aiuti esterni né equipaggiamento portato da fuori. Pare che chi ci riesce ottenga Poteri Particolari, purché prima abbia il Sacro Sigillo di Folat.",
  "Blot": "Primo villaggio dove approdano i viaggiatori che scelgono il Passo Ardito: ci si rifornisce di cibo e cavalli freschi e si commercia con merci da Est. Per questo, pur piccolo, è benestante e ha una cinta di mura come una città più grande. Da quando il Passo Ardito ha superato il Passo Pacato è quasi ricco e attira gente da fuori. Qualcuno parla di rendersi indipendenti da Alitana, e i più provocatori persino di lasciare il Principato di Cuori per Latislanta: vorrebbe dire GUERRA, per ora solo discorsi. Le cave negli alti colli subito sotto Blot forniscono la pietra calcarea della Ziggurat del Mezzogiorno; i boschetti attorno a Blot e Dey sono stati in gran parte rasi al suolo per il cantiere.",
  "Dey": "I boschetti attorno a Dey (e a Blot) sono stati in gran parte rasi al suolo per il cantiere della Ziggurat del Mezzogiorno; ora il legname arriva con lunghe carovane dalle foreste attorno a Folta.",
  "Folta": "Le foreste attorno a Folta sono ora la fonte principale del legname per il cantiere della Ziggurat del Mezzogiorno, anche se il fabbisogno cala.",
  "Passo Ardito": "Il passo scelto dai viaggiatori da Est: il primo villaggio dopo il passo è Blot. Ha preso il sopravvento sul Passo Pacato.",
  "Passo Pacato": "Il Passo Ardito ha preso il sopravvento su questo passo.",
  "Alitana": "Città del Principato di Cuori. Blot, che si arricchisce, sogna di staccarsene (e magari di lasciare il Principato per Latislanta).",
  "Fossa Rossa": "Il dungeon considerato l'accesso «ufficiale» al Subinferno, con tanto di Portone Satanico (si sapeva già dal Feudo di Cuori). Per le leggende ogni vulcano è un potenziale accesso al Suprinferno, da cui si può discendere al Subinferno. Dungeons Advisor: la valutazione è generica, perché il Suprinferno è sconfinato; tesori e ricompense ce ne sono, ma è enorme, i demoni sono in numero incalcolabile e tutto dipende da dove ci si dirige.",
  "Rovine di Topazia": "Dungeons Advisor: oltre al dungeon va considerata la pericolosità dell'area attorno, la wasteland dove si trovano i Manieri dei Re del Calendario.",
  "Castello Dimenticato": "È dimenticato. Ma per Dungeons Advisor c'è un motivo per cui lo è, ed è importante per la storia; le stelle valutano il dungeon in sé.",
  "Rovine di Peristilia": "Un tempo la più grande e colta città del mondo, più grande di Rovovovia e più colta di Latislanta. Forse per l'ira di antichi dèi dimenticati fu divorata dalle acque. Le rovine fanno parte a ogni effetto del Principato di Meduse e sono abitate, ma sono un luogo decaduto e periglioso (in mappa col quadratino bianco dei dungeon, non quello nero delle città). Il Principato di Meduse è considerato la remota eco della sua civiltà, tra i più avanzati in magia dei Sei Grandi Feudi: si sospetta per conoscenze segrete risalenti a Peristilia. La sovrana è eccentrica, imprevedibile, grande esperta di arti magiche, e sorella maggiore della Duchessa di Funghi.",
  "Porto del Ferro": "Isola contesa. La Principessa di Meduse la rivendica: le antiche vestigia, per stile e simboli, appartenevano alla civiltà di Peristilia, di cui si ritiene erede. Ma geograficamente sta nel Ducato di Funghi e ha rilievo strategico per le rotte sud-nord e per le miniere: la Duchessa di Funghi se la tiene stretta. Tra i due feudi c'è tensione.",
  "Micelia": "Città-porto, di mare e di terra, paradiso (o inferno) dei gladiatori: 9 arene scavate a gradoni nella terra viva attorno al Pozzo Centrale. Su quei baratri di urla e sangue si erge un nome che terrorizza anche i veterani: Golgota Viola, il turbine massacratore di Henega.",
  "Henega": "Patria di Golgota Viola, il turbine massacratore, nome temuto nelle arene di Micelia.",
  "Piccolo Tempio del Sole": "Luogo della teoresi teologica del culto, con una biblioteca metafisica che, se consultata, dà 1 p.av. mistico (si dice esista anche un'ordinazione speciale che ne dà). Lo guida l'Alto Gerofante del Sole: secondo in carica a livello nominale, ma il Piccolo Tempio ha ruolo di studio e sviluppo dottrinale, non di governo sugli altri templi (che sono organizzati a rete): nei fatti è terzo o quarto dopo gli assistenti diretti del Sommo Gerofante.",
  "Grande Tempio del Sole": "Sede del Sommo Gerofante del Sole, capo del culto. Dovrebbe avere una biblioteca simile a quella del Piccolo Tempio, ma più orientata al pool di punti magia. Tra gli assistenti del Sommo Gerofante c'è l'Alta Sacerdotessa Sarulana.",
  "Grande Tempio della Luna": "Per Vestali e Druidi non si sa bene, ma è plausibile che qui esistano biblioteche o ordinazioni come quelle dei templi del Sole.",
  "Gran Cerchio Druidico": "Per i Druidi non si sa bene, ma è plausibile che qui esistano biblioteche o ordinazioni come quelle dei templi del Sole.",
  "Latislanta": "Lingua colta: il latislantese è usato anche in situazioni civili ed ecclesiastiche di alto profilo, un po' come il latino nel medioevo. Qui sta l'Accademia Latislanta, con le maggiori biblioteche magiche di Essenza. Nelle altre città, anche grandi, non ci sono accademie magiche da almeno due secoli e mezzo (le altre se le sono prese i Sei Grandi Feudatari e il Tristo Signore).",
  "Rovovovia": "Il rovovoviese è la lingua più diffusa e di solito la lingua franca.",
  "Isola delle Nebbie": "Qui si parla il sussurrale.",
  "Gran Steppa": "I barbari delle Steppe parlano il gutturale.",
  "Fiume Talis": "Presso le sue sorgenti sorgeva Talamus, antico castello maledetto (fino a pochi anni fa considerato dungeon, ora non più in mappa). Lo hanno bonificato e svuotato i Sacerdoti del Grande Tempio prima di smantellarlo: il suo marmo bianco a venature gialle riveste la Ziggurat del Mezzogiorno, trasportato in parte lungo il fiume con chiatte. Talamus era un castello lugubre su una rocca arditissima; il tetro signore vi gettava per noia i servi-ghoul. Fu costruito qualche centinaio d'anni prima da un antenato (umano, solitario e ostile): controllare le sorgenti del Talis forse contava per i commerci con Latislanta, dove il fiume sfocia.",
};

// Cosa ha vissuto il gruppo nei luoghi (dal «warp» del canale «Info & Regole», fino al 17 novembre 250):
// si aggiunge in coda al testo di serie del luogo, se c'è.
const VISSUTO = {
  "Piccolo Tempio del Sole": "Il gruppo è qui a cavallo tra il 250 e il 251, arrivato via mare sul «Tifone». Ci si arriva dall'Approdo del tempio, che quel giorno intimava con le bandiere di non sbarcare: muri tra le celebri colonne, sacerdoti espulsi, niente pellegrini né visitatori, archi puntati. Ha una biblioteca celeberrima, un orto botanico, i laboratori del cerusico, la sala del cenacolo e la Sala del Lavacro. Il 31 dicembre 250 l'Alto Sacerdote Caramanus ha affidato al gruppo la Porta dell'Alba (portatrice: Senty Leroyna) e a mezzanotte è stato ucciso nel lavacro, da Lei della Bruma. Il gruppo l'ha inseguita nei boschi a nordest con una squadra del tempio. Alle 4 del mattino, nel cenacolo, Leon d'Oro ha teso un'imboscata per riprendere la Porta dell'Alba (la giocata si è fermata a scontro in corso). Sotto il tempio c'è il Fulcro Centrale, un antico lastrone di marmo bianco con glifi solari e apparati aurei.",
  "Piana Vetrificata": "Qui il gruppo (12 PG più alcuni sconosciuti) si è svegliato senza memoria, nudo e ferito, nel 250. Vicino hanno ritrovato i carri di Ottavia e Snart, ribaltati e perquisiti. Il Marchesato di Teschi ha preso la Porta del Tramonto. Le visioni dello Yagé dicono che il Tristo Signore li aveva riuniti a Latislanta per spedirli a Rovovovia (forse all'Albero Motore) e che il trasferimento è stato interrotto da qualcuno.",
  "Folat": "Il gruppo ci è arrivato dopo una decina di giorni di marcia dalla Piana Vetrificata. Il piccolo Tempio del Sole, con 4 sacerdoti nel gruppo, li ha ospitati: sono rimasti per guarire (la sosta era di 22 giorni) e qualcuno ha lavorato come allevatore e coltivatore. Il diciottesimo giorno il villaggio si è chiuso in casa per il passaggio del Re di Febbraio, uno dei dodici Re del Calendario del Tristo Signore, e il gruppo è fuggito verso il Passo Ardito.",
  "Vorvia": "Dopo Folat il gruppo ci è arrivato per cercare equipaggiamento. Al Tempio del Sole ha saputo che il nuovo Alto Gerofante, il giovane Zenustra, costruisce la Ziggurat per sacrifici umani (il sacerdote Falthus li ha ospitati e dato la missione di indagare al Grande Tempio). Qui hanno trovato il Tempio Segreto della Luna e la Capo Vestale Agatuska, interessata alla doppia natura dei gemelli Isod. Piscitongo e Piranesi si sono battezzati al culto della Luna. Qui ha visto il labaro di Jóhan, Re di Febbraio, il cui arrivo era imminente.",
  "Passo Pacato": "Superato dal gruppo scegliendo di non passare dal Passo Ardito (carri poveri e sandali di corda). Lungo la strada una carica di cinghiali in fuga da un'idra, di cui hanno sentito solo i sospiri dalla tana.",
  "Passo Ardito": "Il gruppo lo ha scartato quando era povero e mal equipaggiato (sandali di corda e carri modesti) e ha preso il Passo Pacato.",
  "Castello Fiorito": "Città cinta da mura attorno alla cittadella dai torrioni coperti di maioliche a motivi di fiori: sede del Principe di Cuori, uno dei Sei Grandi Feudatari. La popolazione è in armi e si addestra di continuo (forse per la vicinanza della Fossa Rossa), ma il Principe è molto forte e non è un guerrafondaio; amministrazione molto liberale. Ha speciali destrieri da guerra e carri d'assalto. Il capo sacerdote del Tempio del Sole della «città aperta» è Tazio, che nega le voci sulla Ziggurat. Il gruppo ci è stato due settimane e ha visto il rientro dei Redentori dell'Ora di Merenda, avventurieri-bambini che hanno ripulito la Tomba dei 666 Tranelli. Poi si è unito a una carovana di mercanti di pollame e carne secca verso Blot, il Grande Tempio del Sole e Chiorgia.",
  "Blot": "Il gruppo ci è passato con la carovana: Senty ha incontrato la sua numerosa famiglia. Interi boschi attorno sono stati abbattuti per gru, carri e paranchi della Ziggurat; le sorelle sacerdotesse di Senty credono nel progetto.",
  "Grande Tempio del Sole": "Il gruppo ci è arrivato a fine settembre 250. Cantiere frenetico: la Ziggurat del Mezzogiorno sarà finita in meno di un anno, sarà cava e conterrà un nuovo cuore del tempio (e un dungeon). Il marchio del pellegrinaggio è dato solo alla gerarchia: accampamento di pellegrini scontenti. L'Alta Sacerdotessa Sarulana, giovanissima, li aspettava. Il Sommo Gerofante Zenustra, bello, empatico e sempre sincero sulla Ziggurat (c'è uno Staffile dei Bugiardi), ha ammesso che al termine vi si faranno decine di sacrifici umani al giorno, «volontari», e ha incenerito davanti a tutti una orfana con l'Apparato. I 4 sacerdoti e Ottavia hanno accettato la missione verso il Grande Tempio della Luna e il marchio; Zenustra ha preso la loro impronta spirituale e da quel giorno compare nei sogni dei gemelli Isod, di Snart e di Balthasar. Gli altri sono rimasti nell'accampamento (Vasella ha reclutato l'ex gladiatore Trunco Boga).",
  "Chiorgia": "Porto ricco e allegro del Principato di Cuori, un tempo vicino a Latislanta, pieno di avventurieri, mercanti e giocatori d'azzardo. La Gilda dei Mercanti (legata alla Gilda dei Teurghi di Latislanta) ha 4 bandi: la Città di Rame oltre il Mar dei Commerci; il dungeon di Sargagnano sull'isola Tamantina (70:30 sul tesoro); le gallerie murate Chiorgia-Latislanta da esplorare; la caccia ai draghi visti volare verso il vulcano Meloth. Il gruppo è arrivato a novembre 250 dopo un viaggio raddoppiato da una nebbia autunnale (due settimane in più): sei draconiani blu (tributo 20 tristoni d'argento) e i Tremendi della Pianura. Qui viveva il veggente Mondolini, morto da circa tre mesi (vedi Casa Mondolini); Polengus, della Gilda dei Mercanti, abita al Circolo dei Giocatori. La città è governata dal Consiglio dei Venti. Una finta bambina d'alto livello (8°, utente d'essenza) spia il gruppo. Il Tempio Segreto della Luna di Chiorgia, con la Vestale Tilitiana, è nelle sue profondità: il gruppo gli ha riferito della Ziggurat e gli ha donato il fulcretto di Mondolini in cambio dell'identificazione dei suoi resti nella fossa comune e di una parlata coi morti. Walpurgo e Jacobi, per conto di «sapete chi», offrono 10 tristoni d'argento subito e 20 fuori città per smettere di occuparsi del caso Mondolini. A dicembre 250 le autorità allestiscono labari col glicine che gocciola sangue: arriva Andrij, Re di Aprile. Il gruppo (11 dicembre 250) cerca un veliero con equipaggio per salpare.",
  "Casa Mondolini": "Casa del veggente Mondolini, mentore di Piranesi, a Chiorgia: chiusa e in quarantena, infestata da muffa letale ed esplosiva (il gruppo l'ha bonificata col fuoco). Secondo il fornaio e Polengus fu ucciso da qualcuno di fuori, corrotto nel Consiglio dei Venti; il corpo è scomparso (forse in una fossa comune). Al terzo piano il suo fulcro, danneggiato ma riparabile con oggetti magici, e un messaggio per Piranesi: non separarsi mai dalla Porta del Tramonto (può «rendervi padroni del vostro destino»), non andare a Latislanta. Il gruppo vi ha fatto i riti dello Yagé. Il testamento (lettera in «arcani scritti», allo studio notarile) lascia casa e beni a Piranesi, a patto che non si separi mai dalla Porta del Tramonto; Piranesi l'ha poi venduta a Lord Polengus per 10 Calendari d'Oro.",
  "Rovovovia": "Sede del Candido Tempio dei Quattro Monaci, che hanno lasciato il gruppo dopo Folat per tornarci. Al centro della città c'è l'Albero Motore, torre alta un chilometro, accesso vietato a tutti, legata all'Isola delle Nebbie e al Tristo Signore (che periodicamente la visita): secondo le visioni il gruppo, riunito a Latislanta, doveva essere spedito qui, forse proprio lì dentro.",
  "Isola Tamantina": "Qui è sepolto Sargagnano, guerriero sapiente, con i suoi oggetti: la Gilda dei Mercanti di Chiorgia offre equipaggiamento e viaggio per un 70:30 sul tesoro finale. Il gruppo ci è andato a fine novembre 250 con dei pescatori: il villaggio di pescatori sul lato sud è decimato da attacchi di non-morti (il facente funzione di capovillaggio è Rog). Trappole e acqua santa hanno fermato una trentina di ghoul, poi il gruppo ha ripulito il Sepolcro di Sargagnano I° e ucciso il necromante Sargagnano X°. Chi ha liberato il villaggio può fregiarsi del titolo di Salvatori del Villaggio dell'Isola Tamantina.",
  "Sepolcro di Sargagnano I°": "Tumulo in mezzo a una boscaglia sull'Isola Tamantina, tomba del guerriero-sapiente Sargagnano I°. In cima c'è una stanza-tempietto circolare con lavacro rituale e affreschi (era il luogo del funerale), che il gruppo ha bonificato e restituito al culto; sotto, almeno 4 livelli con scheletri, zombie, arti animati e capateschie e calderoni dove bollono ossa per la Gelatina Sepolcrale. Il discendente Sargagnano X° (ex allievo espulso dall'Accademia di Latislanta, mezzo zombificato) è stato ucciso. Un cerchio inciso con i glifi, attivato dalla Gelatina Sepolcrale, stabilizza un Portale casuale e lo indirizza al Piano Astrale (anche in una zona precisa; più stabile se si attiva l'Affresco della Minaccia), ma per aprire il portale serve la lista Portali, che il gruppo non ha. Il tesoro principale è nel Piano Astrale (filastrocca: il tesoro sostanziale è nascosto nell'astrale, gelatina sepolcrale reimbastisce lo portale). Un pozzo esterno scende al 2° o 3° livello.",
  "Forte Tronco": "Dimora del folletto impresario Klzrvzzbs, a cui Senty deve recapitare una missiva (missione di Claudius Filenus Marcellus Tratarapilli de Brock).",
  "Shornia": "Vi abita la sorella vestale di Piscitongo; è vicina al Piccolo Tempio della Luna dove Piranesi intende andare.",
};
for (const k in VISSUTO) INFO[k] = (INFO[k] ? INFO[k] + " " : "") + "Dal vissuto del gruppo: " + VISSUTO[k];

// Lore che non sta in un luogo preciso.
// Gli stemmi (immagini in public/images/stemmi). Si vedono sotto la voce di lore generale con quel titolo e nella scheda del luogo con quel nome,
// anche se il master ha riscritto il testo: le figure non dipendono dal testo salvato.
const ST = "/images/stemmi/";
const STEMMA_TRISTO = [ST + "tristo_signore.jpg", "Stemma del Tristo Signore: calderone che fuma su un lastricato, sotto un cielo con luna, sole e stelle"];
const STEMMA_APRILE = [ST + "re_aprile.jpg", "Stemma di Andrij, Re di Aprile: un grappolo di glicine dal ramo spezzato che gocciola sangue"];
const STEMMA_FEBBRAIO = [ST + "re_febbraio.jpg", "Labaro di Jóhan, Re di Febbraio: maschera da carnevale con una candela accesa e nastri"];
const STEMMA_CHIORGIA = [ST + "chiorgia.webp", "Stemma di Chiorgia: tre pesci d'argento in campo azzurro"];
const STEMMA_VORVIA = [ST + "vorvia.webp", "Stemma di Vorvia: un forno di mattoni acceso, su drappo color ruggine"];
const STEMMA_LATISLANTA = [ST + "latislanta.webp", "Stemma di Latislanta: una falce di luna sul mare di notte"];
const LABARO_SOLE = [ST + "tempio_sole.webp", "Labaro del Tempio del Sole: un sole d'oro su drappo bianco"];
const LABARO_GRANDE = [ST + "grande_tempio_sole.webp", "Nuovo labaro del Grande Tempio del Sole: il sole sopra una piramide a gradoni"];
const LABARO_PICCOLO = [ST + "piccolo_tempio_sole.webp", "Labaro del Piccolo Tempio del Sole: il sole che sorge da un libro aperto"];
// stelle di serie dei luoghi dungeon (difficoltà d, ricompensa r); quelle messe dal master sul sito vincono
export const STARS = {
  "Rovine del Pantheon": { d: 5, r: 5 },
  "Cripta del Visir": { d: 4, r: 4 },
  "Necropoli delle Radici": { d: 4, r: 3 },
  "Castello Dimenticato": { d: 3, r: 3 },
  "Tomba dei Supplizi": { d: 5, r: 3 },
  "Labirinto della Follia": { d: 5, r: 4 },
  "Rovine di Topazia": { d: 4, r: 5 },
  "Rovine di Peristilia": { d: 4, r: 3 },
  "Fossa Rossa": { d: 5, r: 2 },
};
export const LORE_IMG = {
  "La Porta del Tramonto": [["/images/artefatti/porta-tramonto.jpg", "La Porta del Tramonto"]],
  "La Porta dell'Alba": [["/images/artefatti/porta-alba.webp", "La Porta dell'Alba"]],
  "Gli stemmi del Tristo Signore e dei Re": [STEMMA_TRISTO, STEMMA_FEBBRAIO, STEMMA_APRILE],
  "Stemmi delle città": [STEMMA_CHIORGIA, STEMMA_VORVIA, STEMMA_LATISLANTA],
  "Labari del Sole": [LABARO_SOLE, LABARO_GRANDE, LABARO_PICCOLO],
};
export const PLACE_IMG = {
  "Chiorgia": [STEMMA_CHIORGIA, STEMMA_APRILE],
  "Latislanta": [STEMMA_LATISLANTA],
  "Grande Tempio del Sole": [LABARO_GRANDE, LABARO_SOLE],
  "Piccolo Tempio del Sole": [LABARO_PICCOLO, LABARO_SOLE],
  "Folat": [STEMMA_FEBBRAIO],
  "Vorvia": [STEMMA_VORVIA, STEMMA_FEBBRAIO],
};
export const LORE = [
  ["Gli stemmi del Tristo Signore e dei Re", "Tre stemmi noti. Tristo Signore: un calderone che fuma su un lastricato, sotto un cielo con luna, sole e stelle. Andrij, Re di Aprile: un grappolo di glicine dal ramo spezzato da cui cade una goccia di sangue (il gruppo l'ha visto sui labari montati nel porto di Chiorgia per il suo arrivo). Jóhan, Re di Febbraio: una maschera da carnevale a rombi colorati con una candela accesa e dei nastri (per il suo arrivo il villaggio di Folat si chiuse in casa; il gruppo ha visto il suo labaro a Vorvia, dove l'arrivo era imminente). Gli stemmi degli altri Re del Calendario non sono ancora noti."],
  ["Stemmi delle città", "Chiorgia: tre pesci d'argento in campo azzurro. Vorvia: un forno di mattoni acceso, su drappo color ruggine. Latislanta: una falce di luna sul mare di notte."],
  ["Labari del Sole", "Il Tempio del Sole porta un sole d'oro su drappo bianco. Il Grande Tempio ha un nuovo labaro, con il sole sopra una piramide a gradoni. Il Piccolo Tempio porta il sole che sorge da un libro aperto."],
  ["Lingue del Magico Mondo", "Rovovoviese (la più diffusa, lingua franca). Latislantese (colta, ecclesiastica e civile di alto profilo). Gutturale (barbari delle Steppe). Sussurrale (Isola delle Nebbie). Blurbubbale (Regni Sommersi). Scintillante (Piccolo Popolo). Miceliale (segreta del Ducato di Funghi). Notturnale (segreta delle Vestali di alto rango e di alcuni circoli druidici). Traslucente (Impero-Miraggio, fuori mappa). Abissale (demoniaca, del subinferno). Teurgico (segreta casta dei Teurgi). Draconico (draghi). Bëstiale (uomini-bëstia). Potrebbero esistere altre 3-4 lingue segrete legate a caste, classi o specie particolari, ma per ora non se ne ha nozione."],
  ["Gerarchia del culto del Sole", "Sommo Gerofante del Sole: capo del Grande Tempio e del culto. Alto Gerofante del Sole: capo del Piccolo Tempio, secondo in carica almeno nominalmente (i templi sono organizzati a rete). Alto Sacerdote: sacerdote a capo di un tempio di una città almeno media, con altri sacerdoti e diaconi sotto di sé. Capo Sacerdote: a capo di un tempio di villaggio o minore di città, spesso senza sottoposti a parte sacrestani e perpetue."],
  ["Biblioteche e punti avanzamento", "Il Piccolo Tempio del Sole ha una biblioteca metafisica che dà 1 p.av. mistico; il Grande Tempio qualcosa di simile ma sul pool di punti magia. Per Vestali e Druidi è plausibile al Grande Tempio della Luna e al Gran Cerchio Druidico. Per Essenza, le maggiori biblioteche magiche sono nell'Accademia Latislanta."],
  ["Sei Grandi Feudi", "Tra i Sei Grandi Feudi: il Principato di Meduse (erede ideale di Peristilia, molto avanzato in magia) e il Ducato di Funghi (la cui sovrana è sorella minore della Principessa di Meduse), in tensione per l'Isola del Porto del Ferro; il Principato di Cuori (con Alitana). C'è poi il Tristo Signore."],
  ["Vendicatori di Mezzanotte", "250 anni fa sgominarono il Re Mago in quella che oggi è la Piana Vetrificata. Erano cinque ragazzini sui 11-12 anni; tra loro Lilitha, la Strega dell'Ultimo Crepuscolo, che fu anche Reggente sul Demoniaco Trono del Subinferno durante la Grande Avventura."],
  ["Subinferno e vulcani", "Per le leggende ogni vulcano è un potenziale accesso al Suprinferno, da cui si discende al Subinferno. L'accesso «ufficiale» è il dungeon della Fossa Rossa, con il Portone Satanico."],
  ["Lei della Bruma", "Grande Maestra degli Assassini. Si è ritirata e ha chiuso la Gilda, ma accetta ancora lavori singoli, con pagamenti anticipati e spropositati. Nell'omicidio segreto e a sangue freddo è considerata l'essere più letale al mondo. Il suo aspetto è ordinario, da avventuriera un po' robusta, non da personaggio di 18° livello: l'occultamento è permanente (antico rituale perduto) e nemmeno Vera Visione lo buca. Il 18° livello è legato alle misteriose Abilità Speciali Leggendarie, raggiunto da pochissimi. È in giro da molto prima del Tristo Signore. Le ferite che infligge non guariscono mai: nemmeno una resurrezione le chiude. Preferisce non uccidere chi non è pagata per uccidere (la tariffa è 1000 Calendari d'Oro), non rivela mai i nomi di chi la ingaggia e non ruba mai, per un voto legato anche ai suoi poteri. Ha un suo rigido codice d'onore. Il 1° gennaio 251, per la prima volta dopo molti decenni, è stata cacciata invece di cacciare."],
  ["Il mandante dell'omicidio di Caramanus", "Dalle mezze parole di Lei della Bruma il mandante è quasi certamente Zenustra, come sospettava Caramanus. Per lui eliminare Caramanus veniva prima del possesso della calottina: deve quindi avere un modo perché la Porta dell'Alba prima o poi «venga a lui», forse legato alla natura anche solare dell'artefatto e a futuri poteri della Ziggurat del Mezzogiorno (ipotesi del gruppo)."],
  ["La successione al Piccolo Tempio", "Caramanus poteva indicare i successori «papabili», scelti per tradizione tra i Sacerdoti del Sole a capo dei templi di città di rilievo (in genere un esterno), ma la nomina deve passare dal Sommo Gerofante, cioè da Zenustra. Balthasar ipotizza che la lista l'abbia Tirintizio e che Caramanus rallentasse per affidare la Porta dell'Alba ad Anselmo (o a Snart, o a Balthasar) e con la sua autorità saltare la nomina: piano saltato con la scelta di una sciamana. Tirintizio forse tace per timore di alleati di Zenustra, o perché spera di succedere lui, e Leon d'Oro può averci giocato."],
  ["Gente del Piccolo Tempio", "Tirintizio: secondo di Caramanus, incerto, ha fatto da esca per l'imboscata e ha chiesto perdono. Folasca: la vecchia Sacerdotessa-Veggente, ha accompagnato Piranesi al Fulcro Centrale. Leon d'Oro: borioso e aggressivo, vuole togliere la Porta dell'Alba alle mani «sciamaniche» e guida l'imboscata. Conte Vloffo del Mar: cavaliere, col suo scudiero si è schierato con Leon d'Oro. Il tempio ha anche i Puma del Sole, col loro domatore, e una lista segreta con il «Prisma Radiante»."],
  ["Ziggurat del Mezzogiorno", "Cantiere immenso: lato del primo gradone circa 120 m; 12 gradoni previsti da 6 m (72 m in tutto), 8 fatti e il nono in costruzione; scalinate di pietra sui lati ovest e sud. Due piccole ziggurat già fatte a nord e sud (6 gradoni da 3 m, 24 m di lato, 18 m di altezza). Avrà camere interne collegate, e sarà in pietra, retta da pilastri di pietra. Pietra calcarea dalle cave sotto Blot; rivestimento in marmo bianco a venature gialle (finiti solo i primi tre gradoni; la parte centrale del lato est è rivestita fino all'ottavo), ottenuto smantellando Talamus. Molto legno per gru, paranchi, chiatte e carovane."],
  ["Consiglio dei Venti", "Tra gli elementi più loschi: il Baronetto Lupus de Roventhal e la Signora di Villa Porporina. Si sono fatti anche i nomi di Walpurgo Sgozzapreti e Jacobi Faccia-di-grinza. (Appunti del master: l'Altoprofondo, drago nero, torre sud.)"],
  ["Il Tristo Signore e i Re del Calendario", "Il Tristo Signore, un dittatore che a quanto pare ha una decina d'anni d'aspetto ma si insediò 170 anni fa nell'Isola delle Nebbie, invia i dodici Re del Calendario (uno per mese: si vede un Re ogni tanto, febbraio due volte) a riscuotere tributi, raccogliere oggetti magici e, in mancanza d'altro, rapire fanciulli nei Sei Grandi Feudi, nelle Due Nobili Capitali e anche nei villaggi indipendenti come Folat. Da allora la moneta si chiama «Calendario» (nessuno ricorda il vecchio nome). Si conta in DCRM: 250 anni Dopo la Caduta del Re Mago. Nelle visioni appare come un giovane moro, severo, con cappa nera a glifi aurei, sulla Torre-Fulcro a sud («L'Altoprofondo», trasporti, portali, evocazioni) delle quattro che circondano la Fortezza della Solitudine, con un giovane drago nero al suo comando."],
  ["La Porta del Tramonto", "Artefatto Maggiore: calotta di vellutino nero ricamata di stelle, soli e lune, con un buco in fronte. Mondolini la affidò a Piranesi: raccomandò di non separarsene mai («potrebbe determinare il vostro destino e rendervi padroni di esso») e di non portarla a Latislanta (molti occhi, 'Colui che guarda il ciel…'). Ora la tiene addosso il Colonnello Ombra, Revenant (non morto di 5° rango) del Marchesato di Teschi, che la cercava per ordine della Marchesa. Il Piccolo Tempio del Sole ha il gemello inverso, la Porta dell'Alba (bianca con soli dorati), portata dall'Alto Sacerdote Caramanus, che ha cercato disperatamente di contattare il gruppo in sogno. Le visioni: la Porta del Tramonto diventa la Porta dell'Alba e poi una calottina grigia ed eterea in cui una chiave di luce lattiginosa entra nel buco. I connettori rotti si riparano (indicazioni di Mondolini), non a Latislanta. Lo spirito di Mondolini ha detto che è tra i più potenti artefatti del mondo, con poteri di potenziamento personale, magici, protettivi e di interazione con fulcri, e che per il gruppo è preziosa perché può effettuare la Rotazione delle Reincarnazioni. Caramanus, ucciso (dicono per mano di Lei della Bruma, ingaggiata da «lui»), si è salvato con la Resurrezione del portatore della Porta dell'Alba, ma temeva di morire di nuovo stavolta per sempre: è successo a mezzanotte, all'inizio del 251 (vedi «L'Alto Sacerdote Caramanus» e «La Porta dell'Alba»)."],
  ["La Porta dell'Alba", "La santa calottina di Caramanus, gemella inversa della Porta del Tramonto. Ha molti poteri, anche del tutto scollegati dal Sole, e fa gola ai potenti più diversi; chi ha in sé Sole e Luna può attingerne un potere maggiore. Può attivare a piacere le reincarnazioni, perciò può essere decisiva per chi, come il gruppo della Piana Vetrificata, porta in sé quelle dei Vendicatori di Mezzanotte. Il 31 dicembre 250 Caramanus l'ha affidata al gruppo, contro il parere di tutti, confidando che ne usino il potere contro Zenustra: la porta Senty Leroyna, che ha giurato di difenderla a costo della vita (rifiutando però il battesimo al Sole). La notte stessa Leon d'Oro ha cercato di riprenderla con la forza."],
  ["Il «Tifone» e capitan Troncabracci", "Galeone con equipaggio e marinai navigati su cui il gruppo è partito da Chiorgia nel dicembre 250. Capitan Troncabracci, impressionato dalla traversata (spedita grazie agli incantesimi sul tempo atmosferico), ha proposto al gruppo di andare con lui all'Impero Miraggio: un'impresa finora sempre rifiutata per la lunghezza del viaggio."],
  ["L'Alto Sacerdote Caramanus", "Ha dedicato la lunga vita al culto del Sole; suo secondo è Tirintizio. Ferito al cuore da Lei della Bruma, resuscitato dalla Porta dell'Alba, restava in un lavacro di acqua incantata perché la ferita non guariva. Considerava Zenustra il suo arcinemico (e il probabile mandante del primo omicidio) e temeva che prima o poi avrebbe attaccato il Piccolo Tempio; la sua priorità assoluta era che la Porta dell'Alba non finisse nelle sue mani. Ucciso di nuovo allo scoccare del 251, nella Sala del Lavacro, con 12 pugnalate tutte identiche alla prima: nessuno ha visto né sentito niente."],
  ["Le reincarnazioni", "Una prima reincarnazione si è attivata a inizio dicembre 250: Yag Isod è la reincarnazione di Lilitha, la Strega dell'Ultimo Crepuscolo, dei Vendicatori di Mezzanotte. In quel momento Piranesi ha sentito «mancanza di qualcosa» e si è toccato la testa: con la Porta del Tramonto con loro Yag avrebbe potuto «dirigere» qualcosa. Sono tornati in ballo il Re Mago e gli altri eroi, le cui anime aleggiano in attesa di reincarnarsi (visione dello Yagé di Anselmo). Ottavia ha ricevuto da un vegliardo l'invito a reincarnarsi. Allo scoccare del 251 Piranesi ha reincarnato, senza l'aiuto della Porta dell'Alba, la più temuta e arcana delle reincarnazioni: il Re Mago, antagonista dei Vendicatori, che dominava il Magico Mondo prima di cadere (e del successivo avvento del Tristo Signore)."],
  ["Zenustra e le sei ragioni", "Il giovane Sommo Gerofante del Sole giustifica i sacrifici umani con 6 ragioni: iniqua parità del culto della Luna; perniciosa permanenza di culti pagani di druidi e sciamani a volte favoriti dai feudatari; piaga della laicità nelle città; errori dei predecessori che hanno reso il Grande Tempio un'istituzione passiva e lasciato al Piccolo il controllo dei dettami; Dio del Sole che non fa più paura e va reso severo e terrorizzante, specie con i regnanti civili; una sesta ancora allo studio, legata alla caduta dei Falsi Dei e a una «molteplicità» del Dio da rendere più coesa e unica. Zenustra dice sempre la verità, specie sulla Ziggurat. Caramanus lo indicava come arcinemico: Anselmo, e Senty con la Porta dell'Alba, hanno giurato di abbatterlo."],
  ["Il rito dello Yagé", "Rito sciamanico di Senty Leroyna: visioni potenziate nel fulcro di Mondolini; 15 px a chi lo fa (il Vero Yagé della giungla a Ovest, oltre il Mar dei Commerci, vale 50 px, 2 p.av., 2 pm/m, visioni più dettagliate e nuove liste sciamaniche ed è un rito diverso, anche se si è già fatto quello base). Svelato finora: Mondolini ucciso; il gruppo era stato trasferito da qualcuno (il Tristo Signore) e il transfert è stato interrotto da qualcuno; la nascita dei gemelli Isod fu annunciata dall'eclissi, che echeggia quella che annunciò la possibile caduta del Re Mago; le anime dei cinque eroi e del Re Mago aleggiano in attesa di reincarnarsi; Ottavia ha ricevuto da un vegliardo l'invito a reincarnarsi. Vasella ha fatto lo Yagé sulla propria Stirpe: l'Artefatto della Sacra Stirpe delle Steppe è un'arma impugnata da un antico re sepolto nel suo tumulo (posizione segnata sulla mappa). Cespazia lo farà dopo il dungeon (toglie punti corruzione) per cercare l'artefatto della sua stirpe."],
  ["Lamie", "Non-morti fantasmatici, parenti minori della Banshee: quasi invisibili, con un grido di donna in pericolo attirano i soccorritori e poi si materializzano e li divorano. Nascono quando una ragazza viene uccisa in modo brutale e lasciata senza sepoltura; dove c'è stato un eccidio di donne possono esserci gruppi, che lanciano un solo grido e aspettano smaterializzate."]
];

// L'icona di ogni luogo: la prima regola sul nome che combacia, altrimenti quella del tipo.
const ICON_RULES = [
  [/pantheon/i, "🏛️"],
  [/tempio del sole/i, "☀️"],
  [/tempio della luna/i, "🌙"],
  [/ziggurat/i, "🔺"],
  [/santuario/i, "⛩️"],
  [/cerchio druidico/i, "🌿"],
  [/ghianda/i, "🌰"],
  [/tana idra/i, "🐉"],
  [/locus amoenus/i, "🌸"],
  [/fossa rossa|meloth/i, "🌋"],
  [/labirinto/i, "🧩"],
  [/torre/i, "🗼"],
  [/palazzo subacqueo/i, "🐚"],
  [/sospiri/i, "👻"],
  [/tomba|tumul|necropoli|cripta|sepolcro/i, "⚰️"],
  [/castello|forte|fortezza/i, "🏰"],
  [/rovine|rocca/i, "🏚️"],
  [/passo/i, "🚩"],
  [/cascate/i, "💧"],
  [/lago/i, "🏞️"],
  [/fiume|delta/i, "〰️"],
  [/monti|picchi|colline|altopiano/i, "⛰️"],
  [/foresta|pinete/i, "🌲"],
  [/steppa|piana vetrificata/i, "🌾"],
  [/vortice/i, "🌀"],
  [/porto/i, "⚓"],
  [/isola/i, "🏝️"],
  [/^mar[e ]/i, "🌊"],
];
const TYPE_ICON = { citta: "🏙️", villaggio: "🏠", luogo: "🏚️", natura: "🌿", mare: "🌊", dungeon: "🕳️" };
export const iconOf = (p) => {
  if (p.t === "citta" || p.t === "villaggio") return TYPE_ICON[p.t];
  const r = ICON_RULES.find(([re]) => re.test(p.n));
  return r ? r[1] : TYPE_ICON[p.t] || "📍";
};

const flat = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export const defaultGeneral = () => LORE.map(([t, d], i) => ({ id: "lore_" + i, t, d }));
// in ordine alfabetico (legenda e risultati di ricerca)
export const PLACES = RAW.map(([n, t, x, y]) => ({ n, t, x: Math.round((x / 1415) * 10000) / 10000, y: Math.round((y / 2000) * 10000) / 10000, key: flat(n), d: INFO[n] || "", dkey: flat(INFO[n] || "") })).sort((a, b) => a.n.localeCompare(b.n, "it"));

// cerca per parole (anche parziali, senza accenti né maiuscole)
// loreOf(p) dà il testo attuale del luogo (può essere stato cambiato dal master)
// Il percorso fatto dal gruppo finora (dal «warp» del canale «Info & Regole»), tappa per tappa, con la cronologia di gioco.
// Le date sono quelle in gioco (anni 250-251 DCRM) e, dove il master non le scrive, restano «circa» o non indicate.
// Il tracciato è in linea d'aria tra un luogo e l'altro, non la strada vera. Da aggiornare a ogni nuovo warp: ultima tappa = dove sono ora.
const ROUTE_RAW = [
  ["Piana Vetrificata", "All'inizio (data non indicata)", [
    ["Inizio", "Si svegliano senza memoria, nudi e feriti, con alcuni sconosciuti (il Cane Bianco resta lì). Ritrovano i carri di Ottavia e Snart ribaltati e perquisiti, ma mancano i buoi e l'asino di Balthasar."],
    ["Inizio", "Gli uomini del Marchesato di Teschi, guidati dal Colonnello Ombra (Revenant), hanno preso la Porta del Tramonto. Accordo: il gruppo tiene un bue e l'asino."],
  ]],
  ["Folat", "Poco dopo (data non indicata)", [
    ["~10 giorni dopo", "Arrivano a piedi, feriti e affamati. Il Tempio del Sole li ospita."],
    ["22 giorni di sosta", "Guariscono e lavorano nel villaggio. Il 18° giorno coprifuoco: passa il Re di Febbraio. Parlano con l'alcalde, scartano l'idea di affrontarlo e fuggono verso il Passo Ardito."],
  ]],
  ["Vorvia", "Dopo Folat (data non indicata)", [
    ["Nelle valli", "Scartano il Passo Ardito (sandali di corda e carri poveri). Aspettano che passi la minaccia del Re di Febbraio in un luogo riparato: rito per ripristinare la memoria di Anselmo e Piranesi. I Quattro Monaci partono per Rovovovia."],
    ["A Vorvia", "Al Tempio del Sole sentono di Zenustra e della Ziggurat dei sacrifici (Falthus li ospita e li manda a indagare). Al Tempio Segreto della Luna conoscono Agatuska; Piscitongo e Piranesi si battezzano alla Luna."],
    ["A Vorvia", "Vedono il labaro di Jóhan, Re di Febbraio: il suo arrivo è imminente."],
  ]],
  ["Passo Pacato", "Dopo Vorvia (data non indicata)", [
    ["Traversata", "Evitano i pericoli, una carica di cinghiali in fuga da un'idra (ne sentono solo i sospiri dalla tana) e proseguono."],
  ]],
  ["Castello Fiorito", "Circa 23 agosto – 7 settembre 250", [
    ["Per due settimane", "Ospiti del Tempio del Sole (Tazio). Vedono i Redentori dell'Ora di Merenda tornare dalla Tomba dei 666 Tranelli. Si accordano con una carovana di mercanti di pollame e carne secca."],
    ["7 settembre", "Partono con la carovana verso Blot, il Grande Tempio del Sole e Chiorgia."],
  ]],
  ["Blot", "Settembre 250 (circa)", [
    ["Di passaggio", "Senty rivede la sua famiglia. Boschi interi abbattuti per i cantieri della Ziggurat."],
  ]],
  ["Grande Tempio del Sole", "Autunno 250 (data non indicata)", [
    ["All'arrivo", "Sarulana li aspettava. I non fedeli restano fuori coi pellegrini, i 4 sacerdoti e Ottavia salgono da Zenustra."],
    ["Sulla Ziggurat", "Scoprono che la costruzione servirà a decine di sacrifici umani al giorno. Si offrono come agenti del Tempio e ricevono il marchio del Sole. Zenustra prende la loro impronta spirituale."],
    ["Dopo", "Partono per Chiorgia, via mare per arrivare al Grande Tempio della Luna. Per strada: il nano Orgolino ucciso da Aguzzo; due settimane di nebbia in più; sei draconiani blu; i Tremendi della Pianura."],
  ]],
  ["Chiorgia", "Arrivo prima del 9 novembre 250", [
    ["Fino al 9 novembre", "Cercano Mondolini, il mentore di Piranesi: morto da circa tre mesi. Polengus conferma i sospetti. Una finta bambina d'alto livello li spia."],
    ["Tra il 9 e il 13 novembre", "Entrano in Casa Mondolini (muffa letale ed esplosiva), trovano il fulcro e il messaggio per Piranesi. Primi riti dello Yagé."],
    ["Entro il 17 novembre", "Altri riti dello Yagé: il Tristo Signore, la Porta, i gemelli. Walpurgo e Jacobi li cacciano da casa Mondolini."],
    ["Circa 20 novembre", "Tre giorni di mercato e guai. Riferiscono al Tempio della Luna (missione Vestali fatta). Vasella fa lo Yagé sulla propria Stirpe."],
  ]],
  ["Isola Tamantina", "Fine novembre – inizio dicembre 250", [
    ["~25 novembre", "Partono coi pescatori. Il villaggio è decimato da non-morti. Trappole e acqua santa fermano una trentina di ghoul."],
    ["29 novembre", "Entrano nel Sepolcro di Sargagnano I°. Bonificano la stanza del funerale (funerale per i pescatori)."],
    ["30 novembre", "Scontro nel tumulo. Compare Remsep. Uccidono il necromante Sargagnano X°. Yag si rivela la reincarnazione di Lilitha."],
    ["Fino al ~3 dicembre", "Tre giorni per bonificare il sepolcro. Caramanus, nel sogno, chiede aiuto. Tornano a Chiorgia in barca a remi."],
  ]],
  ["Chiorgia", "Mattina dell'11 dicembre 250", [
    ["Pochi giorni prima", "Arrivano mentre preparano l'accoglienza al Re di Aprile (Andrij). Portano il fulcretto al Tempio Segreto della Luna: ritrovano i resti di Mondolini e parlano con lo spirito."],
    ["11 dicembre", "Recuperano il testamento: Casa Mondolini va a Piranesi, che la vende a Polengus per 10 Calendari d'Oro. Cercano un veliero con equipaggio."],
    ["Poco dopo", "Si imbarcano sul galeone «Tifone» di capitan Troncabracci, con equipaggio e marinai navigati. Salpano subito nonostante il fortunale, grazie agli incantesimi di Anselmo per calmare il tempo."],
  ]],
  ["Piccolo Tempio del Sole", "31 dicembre 250 – 1 gennaio 251", [
    ["In mare", "Con un'altra combinazione di incantesimi sul tempo e molta fortuna il «Tifone» fila speditissimo, evitando un paio di incontri spiacevoli con altri vascelli. Arrivano prima che finisca l'anno: anche solo aspettare la fine del fortunale avrebbe potuto cambiare molto il loro destino. Troncabracci, impressionato, propone perfino di andare con lui all'Impero Miraggio, un'impresa finora sempre rifiutata per la lunghezza della traversata."],
    ["All'Approdo", "Con le bandiere marinaresche intimano di non approdare. Il tempio è in difficoltà: muri tirati su tra le celebri colonne, alcuni sacerdoti espulsi, pellegrini e visitatori non ricevuti, archi puntati."],
    ["31 dicembre 250", "Caramanus, prima di ricevere il gruppo, vuole conferire col solo Anselmo: degli altri diffida (chi è contaminato da energie demoniache, chi non ha in sé l'aspetto lunare, chi non compariva in vari suoi sogni). Lo trovano in un lavacro di acqua incantata, con la ferita di lama sul cuore che butta ancora sangue e siero."],
    ["31 dicembre 250", "Anselmo dice che Zenustra «deve essere fermato» e giura di difendere la Porta dell'Alba a costo della vita e di usarne il potere per abbatterlo. Caramanus gli affida la scelta: sarà il gruppo a decidere chi la porterà."],
    ["Intanto", "Gli altri, tra gli sguardi sospettosi dei sacerdoti, girano il tempio (biblioteca, orto botanico, laboratori del cerusico). Remsep è discriminato in quanto druido; Cespazia è cacciata a pedate dal cenacolo per le sue bestemmie."],
    ["La scelta", "Il gruppo indica Senty Leroyna, sciamana. Sgomento dei sacerdoti: rifiuta il battesimo al Sole, ma giura di difendere la Porta e di abbattere Zenustra. Caramanus si strappa la calottina dal capo, rischiando di morirne, e la posa sul suo. I quattro sacerdoti del gruppo, specie i gemelli dell'eclisse, sono pregati di vegliare su di lei."],
    ["Mezzanotte, comincia il 251", "Negli eventi della vita Piranesi reincarna, senza nemmeno l'aiuto della Porta dell'Alba: è il Re Mago, l'antagonista dei Vendicatori di Mezzanotte."],
    ["Mezzanotte", "Un grido: «Hanno ucciso Caramanus!». È nel lavacro, freddato con 12 pugnalate identiche a quella che l'aveva ucciso la prima volta. Nessuno ha visto né sentito niente, e molti guardano il gruppo con sospetto o ostilità."],
    ["Subito dopo", "Senty lancia «Presenze» (successo critico e 3 raise) e individua qualcuno che nel subbuglio si allontana in modo troppo «non sospetto»: poco più di trenta metri in linea d'aria, qualche stanza più in là, al piano di sopra."],
  ]],
  ["Piccolo Tempio del Sole", "1 gennaio 251 · dove sono ora", [
    ["L'inseguimento", "Con un messaggio mentale Senty si finge la Sacerdotessa-Veggente Folasca e intima a due diaconi di bloccare chi va verso la finestra. Vasella e il Conte Vloffo del Mar corrono di sopra (Vasella si fa seguire anche da Leon d'Oro): trovano i due diaconi decapitati, senza le teste, in piedi come statue, mentre qualcuno salta giù dalla finestra."],
    ["L'Impronta", "Piranesi prende l'Impronta Spirituale della fuggiasca: è proprio «Lei della Bruma». Remsep le lancia «Definizione», senza TS, e la rende luminosa: ora si può inseguire nel bosco."],
    ["La caccia", "Con Tirintizio si mette su una squadra: 4 arcieri, 4 sacerdoti combattenti e 6 guardie, su 14 cavalli insieme al gruppo; Balthasar la esalta con «Serrare i ranghi». Tirintizio resta al Tempio e Leon d'Oro, stranamente, non viene. Piranesi, con Folasca, dal Fulcro Centrale la colpisce con vari malus tramite l'Impronta."],
    ["La radura", "Nel cuore della notte la circondano in una piccola radura: minaccia di ucciderli tutti e ventotto. Snart con un raggiro le fa trapelare dei non detti: il mandante è quasi certamente Zenustra. Lei chiama i prossimi bersagli, Anselmo e Balthasar; il gruppo si accontenta di quanto capito e torna indietro."],
    ["Le 4:00 del mattino", "Nel cenacolo Tirintizio è agitato, forse mendace. Balthasar lo invita a liberarsi del peso: crolla e invoca il suo perdono. Aveva fatto da esca."],
    ["L'imboscata", "Irrompe Leon d'Oro con arcieri, sacerdoti, Puma del Sole e anche il Conte Vloffo del Mar col suo scudiero: «Uccideteli tutti!», e riprendete la Porta dell'Alba. Risparmiare solo Balthasar, l'unico sacerdote «puro». Nessuno dei suoi è tra quelli scelti per la caccia."],
    ["Lo scontro", "Cespazia e Vasella feriscono Vloffo e il «sacerdote lucente»; Ottavia balza sulla balconata; Remsep placa i puma che mordono Balthasar; Piranesi para un «Prisma Radiante» con uno «Scudo anti-luce». La Custode della Porta dell'Alba si nasconde sotto un tavolo (manovra tattica). Leon d'Oro colpisce Snart al bacino con un dardo avvelenato: 31 danni. La giocata si ferma qui."],
  ]],
];
// Tratti fatti in nave: punti di passaggio (pixel) per arrivare alla tappa con quell'indice, al largo della costa.
const SEA_LEGS = {
  // da Chiorgia al Piccolo Tempio del Sole sul «Tifone»
  10: [[170, 1495], [135, 1420], [140, 1300], [125, 1175], [135, 1060], [145, 940], [165, 855], [205, 805], [295, 785], [390, 778]],
};
// Immagini delle giocate, per tappa (indice): file in public/images/percorso, con la miniatura «-mini».
const STAGE_PICS = {
  0: [["aguzzo-piana", "Aguzzo Shamalor nella Piana Vetrificata"]],
  2: [["johan-labaro", "Il labaro di Jóhan, Re di Febbraio, visto a Vorvia"]],
  10: [
    ["tifone-approdo", "Il «Tifone» all'Approdo del Piccolo Tempio"],
    ["anselmo-caramanus", "Anselmo a colloquio con Caramanus"],
    ["porta-dell-alba", "La Porta dell'Alba passa a Senty"],
    ["re-mago", "Piranesi reincarna il Re Mago"],
  ],
};
export const ROUTE = ROUTE_RAW.map(([n, when, ev], i) => {
  const p = PLACES.find((q) => q.n === n);
  const sea = (SEA_LEGS[i] || []).map(([x, y]) => ({ x: x / 1415, y: y / 2000 }));
  const pics = (STAGE_PICS[i] || []).map(([f, cap]) => ({ src: "/images/percorso/" + f + ".jpg", mini: "/images/percorso/" + f + "-mini.jpg", cap }));
  return { i, n, when, ev, sea, pics, x: p ? p.x : 0, y: p ? p.y : 0 };
});
export const ROUTE_KM = ROUTE.reduce((a, s, i) => {
  if (!i) return 0;
  const path = [ROUTE[i - 1], ...s.sea, s];
  return path.reduce((t, q, k) => (k ? t + kmBetween(path[k - 1], q) : t), a);
}, 0);

export function searchPlaces(q, type, loreOf, list) {
  const all = list || PLACES;
  const words = flat(q).split(/\s+/).filter(Boolean);
  const ok = (p) => !type || p.t === type;
  const byName = all.filter((p) => ok(p) && words.every((w) => p.key.includes(w)));
  if (!words.length) return byName;
  // poi i luoghi che nominano la parola nel loro lore (prima quelli col nome)
  const byLore = all.filter((p) => {
    if (!ok(p) || byName.indexOf(p) >= 0) return false;
    const dk = flat(loreOf ? loreOf(p) : p.d);
    return words.every((w) => p.key.includes(w) || dk.includes(w));
  });
  return byName.concat(byLore);
}
