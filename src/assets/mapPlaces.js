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
  ["Vornia", "citta", 717, 1393],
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
  ["Rovine di Topazia", "luogo", 513, 557],
  ["Tomba dei Supplizi", "luogo", 551, 740],
  ["Palazzo Subacqueo", "luogo", 200, 575],
  ["Rovine di Peristilia", "dungeon", 83, 662],
  ["Grande Tempio della Luna", "luogo", 855, 410],
  ["Piccolo Tempio del Sole", "luogo", 455, 757],
  ["Piccolo Tempio della Luna", "luogo", 636, 932],
  ["Rocca dei Sospiri", "luogo", 938, 697],
  ["Labirinto della Follia", "luogo", 1185, 775],
  ["Castello Grigiotesco", "luogo", 870, 938],
  ["Gran Cerchio Druidico", "luogo", 378, 968],
  ["Necropoli delle Radici", "luogo", 262, 1022],
  ["Forte Tronco", "luogo", 495, 1052],
  ["Tumuli della Contesa", "luogo", 728, 1058],
  ["Castello Dimenticato", "luogo", 788, 1108],
  ["Gran Ghianda", "luogo", 1025, 1050],
  ["Fossa Rossa", "dungeon", 537, 1232],
  ["Castello Fiorito", "luogo", 670, 1302],
  ["Tana Idra", "luogo", 750, 1330],
  ["Passo Pacato", "luogo", 740, 1345],
  ["Passo Ardito", "luogo", 585, 1450],
  ["Locus Amoenus", "luogo", 630, 1442],
  ["Grande Tempio del Sole", "luogo", 382, 1505],
  ["Rovine del Pantheon", "luogo", 797, 1497],
  ["Cascate Purificatrici", "luogo", 1195, 1358],
  ["Cripta del Visir", "luogo", 1325, 1658],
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
  "Fossa Rossa": "Il dungeon considerato l'accesso «ufficiale» al Subinferno, con tanto di Portone Satanico (si sapeva già dal Feudo di Cuori). Per le leggende ogni vulcano è un potenziale accesso al Suprinferno, da cui si può discendere al Subinferno.",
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

// Lore che non sta in un luogo preciso.
export const LORE = [
  ["Lingue del Magico Mondo", "Rovovoviese (la più diffusa, lingua franca). Latislantese (colta, ecclesiastica e civile di alto profilo). Gutturale (barbari delle Steppe). Sussurrale (Isola delle Nebbie). Blurbubbale (Regni Sommersi). Scintillante (Piccolo Popolo). Miceliale (segreta del Ducato di Funghi). Notturnale (segreta delle Vestali di alto rango e di alcuni circoli druidici). Traslucente (Impero-Miraggio, fuori mappa). Abissale (demoniaca, del subinferno). Teurgico (segreta casta dei Teurgi). Draconico (draghi). Bëstiale (uomini-bëstia). Potrebbero esistere altre 3-4 lingue segrete legate a caste, classi o specie particolari, ma per ora non se ne ha nozione."],
  ["Gerarchia del culto del Sole", "Sommo Gerofante del Sole: capo del Grande Tempio e del culto. Alto Gerofante del Sole: capo del Piccolo Tempio, secondo in carica almeno nominalmente (i templi sono organizzati a rete). Alto Sacerdote: sacerdote a capo di un tempio di una città almeno media, con altri sacerdoti e diaconi sotto di sé. Capo Sacerdote: a capo di un tempio di villaggio o minore di città, spesso senza sottoposti a parte sacrestani e perpetue."],
  ["Biblioteche e punti avanzamento", "Il Piccolo Tempio del Sole ha una biblioteca metafisica che dà 1 p.av. mistico; il Grande Tempio qualcosa di simile ma sul pool di punti magia. Per Vestali e Druidi è plausibile al Grande Tempio della Luna e al Gran Cerchio Druidico. Per Essenza, le maggiori biblioteche magiche sono nell'Accademia Latislanta."],
  ["Sei Grandi Feudi", "Tra i Sei Grandi Feudi: il Principato di Meduse (erede ideale di Peristilia, molto avanzato in magia) e il Ducato di Funghi (la cui sovrana è sorella minore della Principessa di Meduse), in tensione per l'Isola del Porto del Ferro; il Principato di Cuori (con Alitana). C'è poi il Tristo Signore."],
  ["Vendicatori di Mezzanotte", "250 anni fa sgominarono il Re Mago in quella che oggi è la Piana Vetrificata. Erano cinque ragazzini sui 11-12 anni; tra loro Lilitha, la Strega dell'Ultimo Crepuscolo, che fu anche Reggente sul Demoniaco Trono del Subinferno durante la Grande Avventura."],
  ["Subinferno e vulcani", "Per le leggende ogni vulcano è un potenziale accesso al Suprinferno, da cui si discende al Subinferno. L'accesso «ufficiale» è il dungeon della Fossa Rossa, con il Portone Satanico."],
  ["Lei della Bruma", "Grande Maestra degli Assassini. Si è ritirata e ha chiuso la Gilda, ma accetta ancora lavori singoli, con pagamenti anticipati e spropositati. Nell'omicidio segreto e a sangue freddo è considerata l'essere più letale al mondo. Il suo aspetto è ordinario, da avventuriera un po' robusta, non da personaggio di 18° livello: l'occultamento è permanente (antico rituale perduto) e nemmeno Vera Visione lo buca. Il 18° livello è legato alle misteriose Abilità Speciali Leggendarie, raggiunto da pochissimi. È in giro da molto prima del Tristo Signore."],
  ["Ziggurat del Mezzogiorno", "Cantiere immenso: lato del primo gradone circa 120 m; 12 gradoni previsti da 6 m (72 m in tutto), 8 fatti e il nono in costruzione; scalinate di pietra sui lati ovest e sud. Due piccole ziggurat già fatte a nord e sud (6 gradoni da 3 m, 24 m di lato, 18 m di altezza). Avrà camere interne collegate, e sarà in pietra, retta da pilastri di pietra. Pietra calcarea dalle cave sotto Blot; rivestimento in marmo bianco a venature gialle (finiti solo i primi tre gradoni; la parte centrale del lato est è rivestita fino all'ottavo), ottenuto smantellando Talamus. Molto legno per gru, paranchi, chiatte e carovane."],
  ["Consiglio dei Venti", "Tra gli elementi più loschi: il Baronetto Lupus de Roventhal e la Signora di Villa Porporina. Si sono fatti anche i nomi di Walpurgo Sgozzapreti e Jacobi Faccia-di-grinza. (Appunti del master: l'Altoprofondo, drago nero, torre sud.)"],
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
  [/tomba|tumul|necropoli|cripta/i, "⚰️"],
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
