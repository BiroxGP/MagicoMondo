// Lavagna condivisa: la vedono tutti, la modifica solo il master (GM_PASSWORD, o quella che il master si è scelto).
//  - lo stato della lavagna attiva sta in una sola chiave (mm:board_public): chi guarda
//    la legge con 1 comando e la risposta resta in cache sulla rete di Vercel per 2 secondi,
//    quindi il numero di spettatori non fa salire il consumo del database
//  - la mappa (immagine ridotta dal browser) è separata e si scarica una volta sola
//  - un solo master alla volta: un nuovo accesso master prende il controllo e il vecchio passa in sola lettura
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { AsyncLocalStorage } from 'node:async_hooks';
import { hGetAll, hGet, hSet, hDel, kGet, kGetMany, kSet, storeKind, testRoom, get as getPg, getAll } from './_store.js';
import { isDev, isMaster as isMasterPassword, setMasterPassword, validTestPass } from './_test.js';
import { SEED_NPCS } from './_npcseed.js';
import { toAbs, parseDate, validDate, parseRecovery } from './_calendar.js';
import { rollHook, ROLL_HOOK_KEY } from './_hooks.js';
import { roundsOf, tick, apply } from '../src/assets/mmFxRounds.js';

const scrypt = promisify(crypto.scrypt);

// Il master collegato manda un segnale ogni 30 secondi: se non ne arrivano da 100 secondi
// consideriamo che non ci sia nessuno e chi guarda smette di chiedere aggiornamenti di continuo.
const LIVE_MS = 100_000;
// Due "stanze" separate: quella ufficiale e quella di prova (?room=prova). Hanno lavagne, mappe,
// stato attivo e accesso master propri: quello che si fa in prova non tocca nulla di ufficiale.
const roomKeys = (prefix) => ({
  BOARDS: prefix + 'boards',
  IMGS: prefix + 'board_imgs',
  PUBLIC: prefix + 'board_public',
  REV: prefix + 'board_rev',
  LIVE: prefix + 'board_live',
  LOCK: prefix + 'board_lock',
  DEVLOCK: prefix + 'board_devlock',
  NPC: prefix + 'board_npcs',
  NPCSHEET: prefix + 'npc_sheets',
  NPCVOICE: prefix + 'npc_voices',
  NPCHOOK: prefix + 'npc_hook',
  NPCHOOKGEN: prefix + 'npc_hook_gen',
  NPCFACE: prefix + 'npc_faces',
  NPCSEED: prefix + 'npc_seeded',
  CHEST: prefix + 'chest',
  PGFX: prefix + 'pgfx:',
  FXCLOCK: prefix + 'fxclock',
  FXWIPE: prefix + 'fxwipe',
  FXSET: prefix + 'fxset',
  MAP: prefix + 'map',
  DATE: prefix + 'date',
  DATELOG: prefix + 'datelog',
  ASSIST: prefix + 'assist',
  PMLOG: prefix + 'pmlog',
});
const ROOMS = { official: roomKeys('mm:'), prova: roomKeys('mm:prova_') };
const roomCtx = new AsyncLocalStorage();
const K = () => roomCtx.getStore() || ROOMS.official;
const MAX_BOARDS = 20;
const MAX_NPCS = 150;
const MAX_SHEET_CHARS = 90_000;
const MAX_IMG_CHARS = 3_400_000;
const MAX_STATE_CHARS = 600_000;
const JPEG_PREFIX = 'data:image/jpeg;base64,';
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const ID_RE = /^[A-Za-z0-9_-]{4,60}$/;

const hits = new Map();
const fails = new Map();

function limited(map, key, max, windowMs) {
  const now = Date.now();
  const recent = (map.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  map.set(key, recent);
  if (map.size > 500) {
    for (const [k, times] of map) {
      if (!times.some((t) => now - t < windowMs)) map.delete(k);
    }
  }
  return recent.length > max;
}

const num = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

const DEFAULT_GRID = { show: true, size: 50, ox: 0, oy: 0, color: '#000000', opacity: 0.35, scale: 1.5, unit: 'm', snap: true };

function cleanGrid(g) {
  const src = g && typeof g === 'object' ? g : {};
  return {
    show: src.show !== false,
    size: num(src.size, 10, 400, DEFAULT_GRID.size),
    ox: num(src.ox, -400, 400, 0),
    oy: num(src.oy, -400, 400, 0),
    color: COLOR_RE.test(src.color || '') ? src.color : DEFAULT_GRID.color,
    opacity: num(src.opacity, 0.05, 1, DEFAULT_GRID.opacity),
    scale: num(src.scale, 0.1, 1000, DEFAULT_GRID.scale),
    unit: text(src.unit, 8) || 'm',
    snap: src.snap !== false,
  };
}

// Quello che sa solo il master di una pedina (danni veri, OCV, DCV, appunti): ai giocatori non viene mai mandato.
const GM_WOUNDS = ['lieveBoxes', 'graveBoxes', 'criticaBoxes', 'mortale0Boxes', 'mortale1Boxes', 'mortale2Boxes', 'mortale3Boxes', 'mortale4Boxes', 'mortale5Boxes', 'mortale6Boxes'];
function cleanGm(src) {
  if (!src || typeof src !== 'object') return null;
  const out = {};
  for (const k of ['ocv', 'dcv']) {
    if (src[k] !== undefined && src[k] !== null && src[k] !== '' && Number.isFinite(Number(src[k]))) out[k] = Math.round(num(src[k], -99, 999, 0));
  }
  const dmg = text(src.dmg, 40);
  if (dmg) out.dmg = dmg;
  const note = text(src.note, 200);
  if (note) out.note = note;
  if (src.pm !== undefined && src.pm !== null && src.pm !== '' && Number.isFinite(Number(src.pm))) out.pm = Math.round(num(src.pm, 0, 9999, 0)); // punti magia di questa pedina
  const w = {};
  for (const k of GM_WOUNDS) {
    const n = Math.round(num(src.w && src.w[k], 0, 99, 0));
    if (n > 0) w[k] = n;
  }
  if (Object.keys(w).length) out.w = w;
  return Object.keys(out).length ? out : null;
}

// Stati ed effetti sulle pedine (icone): chiave, round che restano, nota; h = lo vede solo il master.
const STATE_KEYS = ['buff', 'debuff', 'shield', 'conc', 'invis', 'stun', 'ko', 'sleep', 'par', 'imm', 'blind', 'fear', 'calm', 'poison', 'sick', 'bleed', 'fire', 'other'];
function cleanStates(src) {
  if (!Array.isArray(src)) return null;
  const seen = new Set();
  const out = [];
  for (const s of src.slice(0, STATE_KEYS.length)) {
    if (!s || !STATE_KEYS.includes(s.k) || seen.has(s.k)) continue;
    seen.add(s.k);
    const r = Math.round(num(s.r, 0, 99, 0));
    const n = text(s.n, 60);
    // w: c'era già quando è iniziato il turno della pedina, quindi alla fine del turno scala
    out.push({ k: s.k, ...(r > 0 ? { r } : {}), ...(n ? { n } : {}), ...(s.h === true ? { h: true } : {}), ...(r > 0 && s.w === true ? { w: true } : {}) });
  }
  return out.length ? out : null;
}

function cleanTokens(list) {
  if (!Array.isArray(list)) return [];
  let withImg = 0;
  return list.slice(0, 150).map((t, n) => {
    const tk = t && typeof t === 'object' ? t : {};
    const out = {
      id: text(tk.id, 40) || 't' + n,
      name: text(tk.name, 40),
      color: COLOR_RE.test(tk.color || '') ? tk.color : '#2563eb',
      // mezza casella (0,5, quella di partenza) oppure da 1 a 6 caselle
      size: num(tk.size, 0.5, 6, 0.5) < 1 ? 0.5 : Math.round(num(tk.size, 0.5, 6, 0.5)),
      shape: tk.shape === 'square' ? 'square' : 'circle',
      x: num(tk.x, -5000, 20000, 0),
      y: num(tk.y, -5000, 20000, 0),
    };
    if (tk.pgId) out.pgId = text(tk.pgId, 60);
    if (typeof tk.npcId === 'string' && /^npc_[a-f0-9]{6,20}$/.test(tk.npcId)) out.npcId = tk.npcId;
    // scheda NPC agganciata dalla lavagna: a differenza di npcId non fa vedere la pedina attraverso la nebbia
    if (typeof tk.sheet === 'string' && /^npc_[a-f0-9]{6,20}$/.test(tk.sheet)) out.sheet = tk.sheet;
    if (tk.hid === true) out.hid = true;
    // sfumata: seminascosta, in furtività o sotto qualcosa (la vedono tutti)
    if (tk.fade === true) out.fade = true;
    // ha già usato l'instant in questo round
    if (tk.inst === true) out.inst = true;
    const instAt = Math.round(num(tk.instAt, 0, 9e15, 0));
    if (instAt > 0) out.instAt = instAt;
    const concAt = Math.round(num(tk.concAt, 0, 9e15, 0));
    if (concAt > 0) out.concAt = concAt;
    const gm = cleanGm(tk.gm);
    if (gm) out.gm = gm;
    const st = cleanStates(tk.st);
    if (st) out.st = st;
    // effetti temporanei del PG, copiati dalla sua scheda (il vecchio campo «fx», con oggetti e poteri, si scarta)
    if (out.pgId && Array.isArray(tk.tfx)) {
      const fx = tk.tfx.slice(0, 4).map((a) => ({ k: a && a.k, n: text(a && a.n, 80) })).filter((a) => ['conc', 'buff', 'debuff', 'magic'].includes(a.k) && a.n);
      if (fx.length) out.tfx = fx;
    }
    // solo icona: sulla mappa non si scrive il nome
    if (tk.noName === true) out.noName = true;
    if (typeof tk.cls === 'string' && tk.cls.trim()) out.cls = text(tk.cls.trim(), 40);
    if (tk.mov !== undefined && tk.mov !== null && tk.mov !== '' && Number.isFinite(Number(tk.mov))) out.mov = Math.round(num(tk.mov, 0, 999, 0) * 10) / 10;
    if (typeof tk.wl === 'string' && tk.wl.trim()) out.wl = text(tk.wl.trim(), 24);
    const iniAt = Math.round(num(tk.iniAt, 0, 9e15, 0));
    if (iniAt > 0) out.iniAt = iniAt;
    const syncAt = Math.round(num(tk.syncAt, 0, 9e15, 0));
    if (syncAt > 0) out.syncAt = syncAt;
    const pv = Math.round(num(tk.pv, 0, 1e9, 0));
    if (pv > 0) out.pv = pv;
    if (tk.ini !== undefined && tk.ini !== null && tk.ini !== '' && Number.isFinite(Number(tk.ini))) out.ini = Math.round(num(tk.ini, -999, 9999, 0));
    // spareggio di iniziativa: la INI con cui si tira e i tiri (valgono finché l'iniziativa resta quella)
    if (tk.iniB !== undefined && tk.iniB !== null && tk.iniB !== '' && Number.isFinite(Number(tk.iniB))) out.iniB = Math.round(num(tk.iniB, -999, 999, 0));
    if (tk.tb && Array.isArray(tk.tb.r) && tk.tb.r.length && Number.isFinite(Number(tk.tb.i))) {
      out.tb = { i: Math.round(num(tk.tb.i, -999, 9999, 0)), r: tk.tb.r.slice(0, 12).map((v) => Math.round(num(v, -999, 9999, 0))) };
    }
    const wound = Math.round(num(tk.wound, 0, 3, 0));
    if (wound > 0) out.wound = wound;
    if (typeof tk.img === 'string' && tk.img.startsWith('data:image/') && tk.img.length <= 9000 && withImg < 40) {
      out.img = tk.img;
      withImg++;
    }
    return out;
  });
}

// Turni di combattimento: l'ordine tra pedine con la stessa iniziativa, chi ha il turno e il round.
// Se un giocatore ha mandato iniziativa o ferite dopo l'ultima lettura del master, il salvataggio del master non le cancella.
function keepNewer(incoming, stored) {
  const old = new Map((stored || []).map((x) => [x.id, x]));
  return incoming.map((t) => {
    const o = old.get(t.id);
    if (!o || !t.pgId) return t;
    const r = { ...t };
    if ((o.pv || 0) > (t.pv || 0)) {
      r.pv = o.pv;
      r.x = o.x;
      r.y = o.y;
    }
    if ((o.iniAt || 0) > (t.iniAt || 0)) {
      r.iniAt = o.iniAt;
      if (o.ini !== undefined) r.ini = o.ini;
      if (o.iniB !== undefined) r.iniB = o.iniB;
    }
    // concentrazione iniziata o finita dalla scheda dopo l'ultima lettura del master
    if ((o.concAt || 0) > (t.concAt || 0)) {
      r.concAt = o.concAt;
      const fx = [...(o.tfx || []).filter((a) => a.k === 'conc'), ...(t.tfx || []).filter((a) => a.k !== 'conc')];
      if (fx.length) r.tfx = fx;
      else delete r.tfx;
    }
    // instant lanciato dal giocatore dopo l'ultima lettura del master
    if ((o.instAt || 0) > (t.instAt || 0)) {
      r.instAt = o.instAt;
      if (o.inst) r.inst = true;
      else delete r.inst;
    }
    if ((o.syncAt || 0) > (t.syncAt || 0)) {
      r.syncAt = o.syncAt;
      for (const k of ['wound', 'wl', 'cls', 'mov']) {
        if (o[k] !== undefined) r[k] = o[k];
        else delete r[k];
      }
    }
    return r;
  });
}

// staff = false: la password developer non vale (serve per la lavagna)
async function pgPasswordOk(rec, password, staff = true) {
  const pw = String(password || '');
  if (!pw || !rec) return false;
  if (testRoom.getStore() && validTestPass(pw)) return true;
  if (staff && isDev(pw)) return true;
  if (rec.salt && rec.hash) {
    const key = await scrypt(pw, rec.salt, 32);
    const stored = Buffer.from(rec.hash, 'hex');
    if (stored.length === key.length && crypto.timingSafeEqual(stored, key)) return true;
  }
  return isMasterPassword(pw);
}

// NPC fissi: pedine salvate dal master, richiamabili su ogni lavagna (solo aspetto, classe e movimento).
// ---- Cassa comune e spartizione del bottino ----
// Un solo record per stanza: oggetti (in cassa / in spartizione / di qualcuno), gruppo di persone
// (PG ufficiali, PNG della lavagna o nomi liberi), utenti abilitati alla spartizione, punteggi e storico.
const GRADES = { normale: 1, incantato: 1, magico: 3, 'artefatto minore': 5, 'artefatto maggiore': 8 };
const W_KEYS = ['kind', 'skill', 'mv', 'bil', 'ibv', 'dfb', 'cri', 'damage', 'type', 'ocvBonus', 'dcvBonus', 'notes'];
const PERSON_TYPES = new Set(['pg', 'npc', 'name']);
// valutazione a stelline prima della spartizione: di serie solo gli artefatti maggiori, gli altri li decide chi gestisce
const rateable = (it) => (typeof it.rate === 'boolean' ? it.rate : it.grade === 'artefatto maggiore');
// da metà al doppio del valore della qualità
const rateRange = (it) => {
  const base = GRADES[it.grade] || 1;
  return { min: Math.max(1, Math.ceil(base / 2)), max: base * 2 };
};
// media dei voti dati (0 = «non valuto»), null se nessuno ha votato
const rateAvg = (st, id) => {
  const v = Object.values((st.ratings || {})[id] || {}).filter((n) => n > 0);
  return v.length ? { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), n: v.length } : null;
};
// il giro di voti è chiuso quando tutti i PG partecipanti hanno votato o detto «non valuto» (PNG e nomi liberi: facoltativi)
function rateProgress(st, id) {
  const voters = st.people.filter((p) => p.share !== false && p.type === 'pg');
  const done = voters.filter((p) => ((st.ratings || {})[id] || {})[p.id] !== undefined).length;
  return { done, need: voters.length, complete: voters.length > 0 && done >= voters.length };
}
const rid = (p) => p + crypto.randomBytes(5).toString('hex');
// priorità di ognuno, decise una volta sola su tutto il bottino: order = voluti (1 = il più voluto), no = rifiutati
function normPrefs(p) {
  const out = {};
  if (!p || typeof p !== 'object') return out;
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(v)) out[k] = { order: v.map(String), no: [] };
    else if (v && typeof v === 'object') out[k] = { order: (Array.isArray(v.order) ? v.order : []).map(String), no: (Array.isArray(v.no) ? v.no : []).map(String) };
  }
  return out;
}
// soldi: rame, argento, oro (100 rame = 1 argento, 10 argento = 1 oro)
const COIN = ['r', 'a', 'o'];
const cleanMoney = (m) => Object.fromEntries(COIN.map((k) => [k, Math.round(num(m && m[k], 0, 99999999, 0))]));
const moneyEmpty = (m) => !COIN.some((k) => m[k] > 0);
const moneyTxt = (m) => [m.r && m.r + ' rame', m.a && m.a + ' argento', m.o && m.o + ' oro'].filter(Boolean).join(', ');
// i soldi dati a una persona restano un «oggetto» Monete finché non li mette nella scheda (si uniscono tra loro)
function creditOwner(st, person, m) {
  const cur = st.items.find((x) => x.kind === 'denaro' && x.where === 'owner' && x.owner && x.owner.id === person.id && !x.onSheet);
  if (cur) {
    for (const k of COIN) cur.m[k] = (Number(cur.m[k]) || 0) + m[k];
    return;
  }
  st.items.unshift({
    id: rid('it_'), name: 'Monete', kind: 'denaro', grade: 'normale', value: 0, desc: '', powerName: '', power: '', w: null, p: null, qty: null, herb: null,
    m: { ...m }, where: 'owner', owner: { id: person.id, name: person.name, type: person.type }, onSheet: false, at: Date.now(),
  });
}
// Mappa del mondo: dove siamo e i punti segnati dal master (coordinate da 0 a 1 sull'immagine)
const MAX_MAP_POINTS = 150;
const MAX_MAP_NOTES = 150;
// i giocatori possono mettere UN solo punto di interesse (con la nota del loro personaggio); le note personali restano sul dispositivo
const MAX_NOTES_PER_DEVICE = 1;
const PLACE_TYPE_KEYS = ['citta', 'villaggio', 'luogo', 'natura', 'mare', 'dungeon'];
// i punti del master possono essere missioni: stato aperta / incorso / completata / fallita («» = punto normale)
const MIS_STATES = ['aperta', 'incorso', 'completata', 'fallita'];
// ... oppure dungeon: inesplorato / esplorando / ripulito
const DUN_STATES = ['inesplorato', 'esplorando', 'ripulito'];
// Punti messi dall'app una sola volta nella mappa ufficiale (poi il master li cambia o toglie come vuole: non tornano)
const SEED_POINTS = [
  {
    id: 'm_balthasar',
    x: 0.1343,
    y: 0.631,
    label: 'Missione personale: Balthasar lo Storpio',
    note: 'Ricordi che Frate Ansaldo ti aveva chiesto di indagare su un luogo particolare, dove, in occasione dell’Eclisse di 26 anni fa, si verificarono “strani fenomeni”. Si tratta del Monte Acuminato, a sinistra del vulcano Meloth: sicuramente la gente più attempata ne reca ancora memoria…',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_isod',
    x: 0.2085,
    y: 0.895,
    label: 'Missione personale: Yag Isod',
    note: 'Analizzare i reperti dell’Eclisse Precedente, quella di 250 anni fa, in particolare alcune statue-stele disseminate nelle Pinete del Sud.',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  // missioni personali date dal master il 2026-12-17 (coordinate = luoghi di mapPlaces.js diviso 1415 x 2000, quindi approssimate)
  {
    id: 'm_remsep',
    x: 0.841,
    y: 0.875,
    label: 'Missione personale: Remsep Yasadigo',
    note: 'Vedere le pratiche degli asceti di Spinacerba, che pare siano influenzati da antiche discipline riportate dall’estremo oriente da eroici druidi viaggiatori.',
    color: '#f59e0b',
    size: 25,
    stato: 'aperta',
  },
  {
    id: 'm_cespazia',
    x: 0.7597,
    y: 0.4525,
    label: 'Missione personale: Cespazia - Sorry',
    note: 'Divorare viva una marmotta bianca (pare sia deliziosa). Si trovano solo nel nord della Foresta di Hor.',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_anselmo',
    x: 0.2509,
    y: 0.3135,
    label: 'Missione personale: Anselmo Isod',
    note: 'Analizzare i reperti dell’Eclisse Precedente, quella di 250 anni fa, in particolare alcuni affreschi del refettorio del Tempio del Sole del villaggio di Aklay.',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_snart',
    x: 0.7866,
    y: 0.344,
    label: 'Missione personale: Snart Isod - issarri',
    note: 'Analizzare i reperti dell’Eclisse Precedente, quella di 250 anni fa, in particolare alcuni affreschi contenuti nel refettorio del Tempio Segreto della Luna nei pressi del villaggio di Echo.',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_senty',
    x: 0.212,
    y: 0.336,
    label: 'Missione personale: Senty Leroyna',
    note: 'Ritrovare l’alga con cui ti narcotizzarono i contrabbandieri e analizzarne le proprietà psicotrope. Si reperisce nelle insenature a nord del Golfo del Giudizio (vedi Vortice omonimo).',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_piranesi',
    x: 0.4494,
    y: 0.466,
    label: 'Missione personale: Piranesi',
    note: 'Vedere il sotterraneo Salone dell’Enigma al Piccolo Tempio della Luna. Per qualche motivo pensi che possa avere qualcosa a che fare con la tua Casa, o forse chissà solo ricordarla nell’architettura…',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_ottavia',
    x: 0.841,
    y: 0.2275,
    label: 'Missione personale: Ottavia della Notte',
    note: 'Visitare l’ineguagliata Gilda degli Artigiani di Estherazya e vedere se tra gli specialisti in protesi qualcuno ha un occhio di vetro «speciale».',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    id: 'm_vasella',
    x: 0.9399,
    y: 0.775,
    label: 'Missione personale: Vasella',
    note: 'Da sempre tra i popoli delle steppe, il cui sangue ti scorre nelle vene, vi è un tabù: l’altopiano rossastro che da sempre domina il panorama delle steppe, non a caso denominato da millenni “Altopiano Tabù”. Si mormora che un tempo gli antichi re delle stirpi – e solo loro – vi andassero per conferire col loro antico dio, che risiedeva nei cieli. La tua missione è sederti sulla pietra di quell’altopiano, e da lì guardare alle stirpi sotto.',
    color: '#f59e0b',
    size: 30,
    stato: 'aperta',
  },
  {
    // passaggio sotterraneo della missione della Gilda, a metà strada tra Chiorgia e Latislanta
    id: 'd_passaggio',
    x: 0.15,
    y: 0.7925,
    label: 'Passaggio sotterraneo (chiuso)',
    note: 'Passaggio sotterraneo chiuso tra Chiorgia e Latislanta: vedi la missione della Gilda.',
    color: '#f59e0b',
    stato: 'ripulito',
    diff: 3,
    rew: 1,
  },
];
// Correzioni ai punti di serie già entrati nella mappa ufficiale: si applicano una volta e solo se il master non li ha toccati
const SEED_FIXES = [
  {
    // «Siamo qui» da Chiorgia al Piccolo Tempio del Sole (giocata del 31/12/250), se nessuno l'ha già spostato
    id: 'fix_20261224_qui',
    run(map) {
      const h = map.here;
      if (h && h.x === 0.1673 && h.y === 0.7607) {
        h.x = 0.3216;
        h.y = 0.3785;
      }
    },
  },
  {
    // Cespazia: la marmotta bianca sta a nord della Foresta di Hor (il fungo era un errore): si rimette dov'era, se nessuno l'ha spostata
    id: 'fix_20261219',
    run(map) {
      const c = map.points.find((p) => p.id === 'm_cespazia');
      if (c && c.x === 0.3095 && c.y === 0.5375) {
        c.x = 0.7597;
        c.y = 0.4525;
      }
    },
  },
  {
    // Cespazia: il punto va sul grande fungo disegnato sulla mappa, non a nord della Foresta di Hor
    id: 'fix_20261217b',
    run(map) {
      const c = map.points.find((p) => p.id === 'm_cespazia');
      if (c && c.x === 0.7597 && c.y === 0.4525) {
        c.x = 0.3095;
        c.y = 0.5375;
      }
    },
  },
  {
    id: 'fix_20261217',
    run(map) {
      const bal = map.points.find((p) => p.id === 'm_balthasar');
      if (bal && bal.size === 25) bal.size = 30;
      const isod = map.points.find((p) => p.id === 'm_isod');
      if (isod && isod.label === 'Missione personale: Yag e Anselmo Isod' && isod.size === 25) {
        isod.label = 'Missione personale: Yag Isod';
        isod.size = 30;
      }
    },
  },
];
const MAX_LORE_PLACES = 250;
const MAX_LORE_GENERAL = 60;
// lore dei luoghi e lore generale, modificabili dal master (places: nome luogo -> testo, «» = nessuna notizia;
// general: null = quella di serie nell'app, altrimenti l'elenco scritto dal master)
const stars5 = (v) => Math.min(5, Math.max(0, Math.round(Number(v) || 0)));
function cleanLore(src) {
  const s = src && typeof src === 'object' ? src : {};
  const places = {};
  if (s.places && typeof s.places === 'object') {
    for (const k of Object.keys(s.places).slice(0, MAX_LORE_PLACES)) {
      const name = text(k, 60).trim();
      if (name) places[name] = text(s.places[k], 4000).trim();
    }
  }
  // tipo dei luoghi cambiato dal master (nome luogo -> tipo)
  const types = {};
  if (s.types && typeof s.types === 'object') {
    for (const k of Object.keys(s.types).slice(0, MAX_LORE_PLACES)) {
      const name = text(k, 60).trim();
      if (name && PLACE_TYPE_KEYS.indexOf(String(s.types[k])) >= 0) types[name] = String(s.types[k]);
    }
  }
  // stelle dei luoghi dungeon cambiate dal master (nome luogo -> {d,r})
  const stars = {};
  if (s.stars && typeof s.stars === 'object') {
    for (const k of Object.keys(s.stars).slice(0, MAX_LORE_PLACES)) {
      const name = text(k, 60).trim();
      const v = s.stars[k] || {};
      if (name && (stars5(v.d) || stars5(v.r))) stars[name] = { d: stars5(v.d), r: stars5(v.r) };
    }
  }
  let general = null;
  if (Array.isArray(s.general)) {
    general = s.general
      .slice(0, MAX_LORE_GENERAL)
      .map((g) => ({ id: ID_RE.test(String((g && g.id) || '')) ? String(g.id) : rid('l_'), t: text(g && g.t, 80).trim(), d: text(g && g.d, 4000).trim() }))
      .filter((g) => g.t || g.d);
  }
  return { places, types, stars, general };
}
function cleanMap(src) {
  const s = src && typeof src === 'object' ? src : {};
  const c01 = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 10000) / 10000;
  const pin = (p) => {
    const o = p && typeof p === 'object' ? p : {};
    return {
      id: ID_RE.test(String(o.id || '')) ? String(o.id) : rid('m_'),
      x: c01(o.x),
      y: c01(o.y),
      label: text(o.label, 40).trim(),
      note: text(o.note, 700).trim(),
      color: COLOR_RE.test(String(o.color || '')) ? String(o.color) : '#f59e0b',
      // dimensione del segnaposto in pixel (0 = quella normale)
      size: Number(o.size) > 0 ? Math.round(Math.min(48, Math.max(6, Number(o.size)))) : 0,
      stato: MIS_STATES.concat(DUN_STATES).indexOf(String(o.stato || '')) >= 0 ? String(o.stato) : '',
      // dungeon: stelle da 1 a 5 per difficoltà e per ricompensa (0 = non indicato)
      diff: stars5(o.diff),
      rew: stars5(o.rew),
    };
  };
  // le note le scrive chiunque: ognuna ricorda il dispositivo che l'ha messa (dev) e la firma (by)
  const note = (p) => ({ ...pin(p), by: text(p && p.by, 24).trim(), dev: ID_RE.test(String((p && p.dev) || '')) ? String(p.dev) : '', at: Number(p && p.at) || 0 });
  return {
    rev: Number(s.rev) || 0,
    seeded: (Array.isArray(s.seeded) ? s.seeded : []).filter((x) => ID_RE.test(String(x))).slice(0, 50).map(String),
    here: s.here && typeof s.here === 'object' ? pin(s.here) : null,
    points: (Array.isArray(s.points) ? s.points : []).slice(0, MAX_MAP_POINTS).map(pin),
    notes: (Array.isArray(s.notes) ? s.notes : []).slice(0, MAX_MAP_NOTES).map(note),
    lore: cleanLore(s.lore),
  };
}
// a chi guarda non si mandano gli identificativi dei dispositivi: solo se la nota è sua (o se è il master)
function viewMap(map, dev, master) {
  return { ...map, notes: map.notes.map(({ dev: d, ...n }) => ({ ...n, mine: !!master || (!!dev && d === dev), own: !!dev && d === dev })) };
}
async function loadMap() {
  try {
    const raw = await kGet(K().MAP);
    const map = cleanMap(raw ? JSON.parse(raw) : null);
    // i punti di serie entrano una volta sola, e solo nella mappa ufficiale
    const official = K() === ROOMS.official;
    const pending = official ? SEED_POINTS.filter((p) => map.seeded.indexOf(p.id) < 0) : [];
    const fixes = official ? SEED_FIXES.filter((f) => map.seeded.indexOf(f.id) < 0) : [];
    if (pending.length || fixes.length) {
      // prima le correzioni ai punti già presenti, poi i punti nuovi (che hanno già i valori giusti)
      for (const f of fixes) {
        f.run(map);
        map.seeded.push(f.id);
      }
      const add = cleanMap({ points: pending }).points;
      map.points = map.points.concat(add).slice(0, MAX_MAP_POINTS);
      map.seeded = map.seeded.concat(pending.map((p) => p.id));
      map.rev += 1;
      try {
        await kSet(K().MAP, JSON.stringify(map));
      } catch {
        /* sarà riprovato alla prossima richiesta */
      }
    }
    return map;
  } catch {
    return cleanMap(null);
  }
}
async function loadChest() {
  let st = null;
  try {
    const raw = await kGet(K().CHEST);
    st = raw ? JSON.parse(raw) : null;
  } catch {
    st = null;
  }
  st = st && typeof st === 'object' ? st : {};
  return {
    rev: Number(st.rev) || 0,
    items: Array.isArray(st.items) ? st.items : [],
    money: cleanMoney(st.money),
    people: Array.isArray(st.people) ? st.people : [],
    sharers: Array.isArray(st.sharers) ? st.sharers : [],
    scores: st.scores && typeof st.scores === 'object' ? st.scores : {},
    prefs: normPrefs(st.prefs),
    ratings: st.ratings && typeof st.ratings === 'object' ? st.ratings : {},
    keeper: st.keeper && typeof st.keeper === 'object' && st.keeper.id ? { id: String(st.keeper.id), name: String(st.keeper.name || '').slice(0, 40), type: PERSON_TYPES.has(st.keeper.type) ? st.keeper.type : 'name' } : null,
    log: Array.isArray(st.log) ? st.log : [],
  };
}
async function saveChest(st) {
  // le priorità valgono solo per gli oggetti che il master ha messo in spartizione e per chi partecipa
  const live = new Set(st.items.filter((x) => x.where === 'spartizione').map((x) => x.id));
  const who = new Set(st.people.filter((p) => p.share !== false).map((p) => p.id));
  for (const pid of Object.keys(st.prefs || {})) {
    const e = st.prefs[pid];
    if (!who.has(pid) || !e || !Array.isArray(e.order)) delete st.prefs[pid];
    else {
      e.order = e.order.filter((id) => live.has(id));
      e.no = (e.no || []).filter((id) => live.has(id) && !e.order.includes(id));
    }
  }
  for (const [iid, votes] of Object.entries(st.ratings || {})) {
    if (!live.has(iid)) delete st.ratings[iid];
    else for (const pid of Object.keys(votes)) if (!who.has(pid)) delete votes[pid];
  }
  st.rev = (st.rev || 0) + 1;
  st.log = st.log.slice(0, 200);
  await kSet(K().CHEST, JSON.stringify(st));
}
// effetti veri di un potere dell'oggetto: valori fissi (chiave, valore, etichetta) e punti magia in più
function cleanFx(f) {
  if (!f || typeof f !== 'object') return null;
  const mods = (Array.isArray(f.mods) ? f.mods : []).slice(0, 30)
    .map((m) => ({ k: text(m && m.k, 40).trim(), v: Math.round(num(m && m.v, -999, 999, 0) * 100) / 100, l: text(m && m.l, 60) }))
    .filter((m) => m.k && m.v !== 0);
  const pmF = Math.round(num(f.pmF, 0, 99, 0));
  const pmE = Math.round(num(f.pmE, 0, 99, 0));
  // «permanente»: toglierlo dà un malus, quindi le sue caratteristiche contano al passaggio di livello
  return mods.length || pmF || pmE ? { mods, pmF, pmE, ...(typeof f.perm === 'boolean' ? { perm: f.perm } : {}) } : null;
}
function cleanItem(src) {
  const s = src && typeof src === 'object' ? src : {};
  const kind = ['arma', 'generico', 'protezione', 'consumabile', 'erba', 'gemma'].includes(s.kind) ? s.kind : 'generico';
  const grade = Object.prototype.hasOwnProperty.call(GRADES, s.grade) ? s.grade : 'normale';
  const given = s.value === undefined || s.value === null || s.value === '' ? GRADES[grade] : Number(s.value);
  const w = {};
  if (kind === 'arma') {
    const ws = s.w && typeof s.w === 'object' ? s.w : {};
    for (const k of W_KEYS) w[k] = text(String(ws[k] === undefined || ws[k] === null ? '' : ws[k]), 60);
  }
  return {
    name: text(s.name, 80).trim(),
    kind,
    grade,
    value: Math.round(num(given, 0, 999, GRADES[grade])),
    desc: text(s.desc, 600),
    powerName: text(s.powerName, 60),
    power: text(s.power, 600),
    cursed: s.cursed === true,
    fx: cleanFx(s.fx),
    w: kind === 'arma' ? w : null,
    // consumabile / erba: dosi o cariche; erba: numero nell'elenco delle erbe del manuale (le caratteristiche le prende l'app da lì)
    qty: kind === 'consumabile' || kind === 'erba' || kind === 'gemma' ? Math.round(num(s.qty, 1, 999, 1)) : null,
    // pietra preziosa: valore di una in rame/argento/oro
    ...(kind === 'gemma' ? { m: cleanMoney(s.m) } : {}),
    herb: kind === 'erba' ? Math.round(num(s.herb, 0, 300, 0)) : null,
    // protezione: VP, ingombro, % alla testa e zone coperte (nomi come nella scheda); se manca qualcosa è «incompleta»
    p:
      kind === 'protezione'
        ? (() => {
            const ps = s.p && typeof s.p === 'object' ? s.p : {};
            return {
              vp: text(String(ps.vp === undefined || ps.vp === null ? '' : ps.vp), 6).replace(/\D/g, ''),
              enc: text(String(ps.enc === undefined || ps.enc === null ? '' : ps.enc), 8).replace(/[^0-9.,]/g, ''),
              pct: text(String(ps.pct === undefined || ps.pct === null ? '' : ps.pct), 8).replace(/[^0-9.,]/g, ''),
              locs: (Array.isArray(ps.locs) ? ps.locs : []).slice(0, 20).map((l) => text(String(l), 40)).filter(Boolean),
              // extra degli artefatti: annulla AP, anima per indossarla, slot usabile, promemoria per gli spell di Flusso
              ...(ps.ap === true ? { ap: true } : {}),
              ...(num(ps.soul, 0, 10, 0) > 0 ? { soul: Math.round(num(ps.soul, 0, 10, 0)) } : {}),
              ...(text(ps.slot, 80).trim() ? { slot: text(ps.slot, 80).trim(), ...(ps.slotUsed === true ? { slotUsed: true } : {}) } : {}),
              ...(text(ps.flusso, 200).trim() ? { flusso: text(ps.flusso, 200).trim() } : {}),
              // liste contenute nell'oggetto (blocchi 0-3) e il suo serbatoio di PM
              ...(ps.pool && typeof ps.pool === 'object' ? { pool: { base: Math.round(num(ps.pool.base, 0, 99, 0)), stat: ps.pool.stat === 'ENE' ? 'ENE' : '' } } : {}),
              ...(Array.isArray(ps.lists) && ps.lists.length
                ? { lists: ps.lists.slice(0, 8).map((l) => ({ id: text(String((l && l.id) || ''), 60), blocks: (Array.isArray(l && l.blocks) ? l.blocks : []).map(Number).filter((b) => [0, 1, 2, 3].includes(b)) })).filter((l) => l.id && l.blocks.length) }
                : {}),
            };
          })()
        : null,
  };
}
async function chestWho(body, ip) {
  if (body.token && (await isMaster(body.token))) return { master: true };
  const pgId = String(body.pgId || '');
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId)) return null;
  if ((fails.get(ip) || []).filter((x) => Date.now() - x < 600_000).length >= 10) return { limited: true };
  const pg = await getPg(pgId);
  if (!pg || !(await pgPasswordOk(pg, body.password))) {
    limited(fails, ip, 1000, 600_000);
    return null;
  }
  return { pgId, name: text((pg.character && pg.character.name) || '', 40) };
}
async function resolvePerson(st, to) {
  const t = to && typeof to === 'object' ? to : {};
  const id = String(t.id || '');
  const known = st.people.find((p) => p.id === id);
  if (known) return known;
  const type = PERSON_TYPES.has(t.type) ? t.type : 'name';
  let person = null;
  if (type === 'pg' && /^[A-Za-z0-9_-]{6,60}$/.test(id)) {
    const pg = await getPg(id);
    if (pg) person = { id, name: text((pg.character && pg.character.name) || 'PG', 40), type: 'pg', share: true };
  } else if (type === 'npc' && /^npc_[a-f0-9]{6,20}$/.test(id)) {
    const raw = await hGet(K().NPC, id);
    if (raw) {
      try {
        person = { id, name: text(JSON.parse(raw).name, 40) || 'PNG', type: 'npc', share: true };
      } catch {
        person = null;
      }
    }
  } else if (type === 'name') {
    const name = text(t.name, 40).trim();
    if (name) person = { id: rid('n_'), name, type: 'name', share: false };
  }
  if (person && st.people.length < 100) st.people.push(person);
  return person;
}

function cleanNpc(src, id) {
  const t = cleanTokens([{ ...(src && typeof src === 'object' ? src : {}), id: 'x' }])[0];
  const out = { id, name: t.name.trim(), color: t.color, size: t.size, shape: t.shape };
  if (t.img) out.img = t.img;
  if (t.cls) out.cls = t.cls;
  if (t.mov !== undefined) out.mov = t.mov;
  if (t.noName) out.noName = true;
  // «sized»: grandezza salvata dalla pedina. Senza, un NPC 1×1 è di quelli di prima e va sulla lavagna a 0,5
  if (src && src.sized === true) out.sized = true;
  return out;
}

// ---- schede NPC (solo master): l'aspetto sta nel record della pedina, tutto il resto in un archivio a parte ----
const NPC_ID_RE = /^npc_[a-f0-9]{6,20}$/;
const NPC_ATTR = ['STR', 'COS', 'TEC', 'DEX', 'FRE', 'EMP', 'INT', 'PRO', 'ENE', 'KAR'];
const NPC_TS = ['tsGenerale', 'tsVeleni', 'tsMalattie', 'tsRiflesso', 'tsMagico', 'tsMistico'];
const NPC_WOUNDS = ['lieveBoxes', 'graveBoxes', 'criticaBoxes', 'mortale0Boxes', 'mortale1Boxes', 'mortale2Boxes', 'mortale3Boxes', 'mortale4Boxes', 'mortale5Boxes', 'mortale6Boxes'];
const NPC_ATT = ['alleato', 'amico', 'gradisce', 'neutrale', 'ignora', 'sgradito', 'odia', 'nemico', 'altro'];
// numero facoltativo: vuoto = «non si sa»
const optNum = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? '' : Math.round(num(v, -999, 9999, 0)));
const rows = (list, max, make) =>
  (Array.isArray(list) ? list : [])
    .slice(0, max)
    .map((r) => make(r && typeof r === 'object' ? r : {}))
    .filter((r) => r.n);
const rowName = (r) => text(String(r.n ?? r.name ?? ''), 80).trim();

function cleanSheet(src) {
  const s = src && typeof src === 'object' ? src : {};
  const attr = s.attr && typeof s.attr === 'object' ? s.attr : {};
  const ts = s.ts && typeof s.ts === 'object' ? s.ts : {};
  const wounds = s.wounds && typeof s.wounds === 'object' ? s.wounds : {};
  const out = {
    titles: text(s.titles, 300),
    marks: text(s.marks, 600),
    role: text(s.role, 120),
    level: optNum(s.level),
    place: text(s.place, 120),
    att: NPC_ATT.includes(s.att) ? s.att : 'neutrale',
    other: text(s.other, 40),
    bg: text(s.bg, 8000),
    gmNotes: text(s.gmNotes, 4000),
    powers: text(s.powers, 4000),
    spells: text(s.spells, 4000),
    attr: Object.fromEntries(NPC_ATTR.map((k) => [k, optNum(attr[k])])),
    ts: Object.fromEntries(NPC_TS.map((k) => [k, optNum(ts[k])])),
    ini: optNum(s.ini),
    dcv: optNum(s.dcv),
    vdd: optNum(s.vdd),
    crit: optNum(s.crit),
    rollMagico: optNum(s.rollMagico),
    rollMistico: optNum(s.rollMistico),
    pm: optNum(s.pm),
    pmMax: optNum(s.pmMax),
    wounds: Object.fromEntries(NPC_WOUNDS.map((k) => [k, Math.round(num(wounds[k], 0, 99, 0))])),
    skills: rows(s.skills, 60, (r) => ({ n: rowName(r), v: optNum(r.v ?? r.value) })),
    attacks: rows(s.attacks, 20, (r) => ({ n: rowName(r), v: optNum(r.v ?? r.value), dmg: text(String(r.dmg ?? r.damage ?? ''), 80), note: text(r.note, 200) })),
    prot: rows(s.prot, 30, (r) => ({
      n: rowName(r),
      vp: optNum(r.vp),
      locs: (Array.isArray(r.locs) ? r.locs : []).slice(0, 20).map((l) => text(String(l), 40)).filter(Boolean),
      ...(r.ap === true ? { ap: true } : {}),
      ...(r.off === true ? { off: true } : {}),
    })),
    inv: rows(s.inv, 80, (r) => ({ n: rowName(r), q: optNum(r.q ?? r.qty), note: text(r.note, 200) })),
  };
  if (typeof s.pic === 'string' && s.pic.startsWith(JPEG_PREFIX) && s.pic.length <= 60_000) out.pic = s.pic;
  return out;
}

const parseJson = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// elenco per la pagina NPC: record, poche informazioni della scheda e le pedine non ancora diventate NPC
async function npcOverview() {
  const sheets = await hGetAll(K().NPCSHEET);
  const npcs = (await listNpcs()).map((n) => {
    const sh = parseJson(sheets[n.id]);
    return { ...n, info: sh ? { role: sh.role, level: sh.level, place: sh.place, att: sh.att, other: sh.other, titles: sh.titles } : null };
  });
  const known = new Set(npcs.map((n) => n.name.trim().toLowerCase()));
  const loose = new Map();
  for (const rec of Object.values(await hGetAll(K().BOARDS)).map(parseJson)) {
    for (const t of (rec && rec.tokens) || []) {
      const name = String(t.name || '').trim();
      if (!name || t.pgId || t.npcId || t.sheet || name === 'Pedina' || known.has(name.toLowerCase())) continue;
      const cur = loose.get(name) || { name, color: t.color, boards: [] };
      if (!cur.boards.includes(rec.name)) cur.boards.push(rec.name);
      loose.set(name, cur);
    }
  }
  return { npcs, loose: [...loose.values()].slice(0, 100) };
}

async function npcFull(id) {
  const npc = parseJson(await hGet(K().NPC, id));
  if (!npc) return null;
  const chest = parseJson(await kGet(K().CHEST));
  const items = ((chest && chest.items) || [])
    .filter((x) => x.where === 'owner' && x.owner && x.owner.id === id)
    .map((x) => ({ id: x.id, name: x.name, kind: x.kind, qty: x.qty, desc: x.desc, w: x.w, p: x.p, m: x.m }));
  return { npc, sheet: parseJson(await hGet(K().NPCSHEET, id)), items };
}

// ---- voci Discord degli NPC: un canale unico, ogni voce ha il suo stile di scrittura ----
// Ogni NPC ha la sua voce da sé; le voci «vc_…» sono personaggi che esistono solo su Discord.
// Di serie scrivono nel canale dei tiri (DISCORD_WEBHOOK_URL); il master può indicarne un altro, che si
// salva qui e non viene mai rimandato al browser.
const VOICE_ID_RE = /^vc_[a-f0-9]{10}$/;
const HOOK_RE = /^https:\/\/((ptb|canary)\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const MAX_VOICES = 40;
const FACE_RE = /^data:image\/(jpeg|png|webp);base64,/;

function cleanVoice(src) {
  const s = src && typeof src === 'object' ? src : {};
  const out = {
    name: text(s.name, 80).trim(),
    style: text(s.style, 600),
    caps: s.caps === true,
    // versi di chi non si fa capire (animali): uno per riga
    beast: text(s.beast, 400),
    phrases: (Array.isArray(s.phrases) ? s.phrases : []).map((p) => text(p, 500).trim()).filter(Boolean).slice(0, 40),
  };
  if (typeof s.pic === 'string' && s.pic.startsWith(JPEG_PREFIX) && s.pic.length <= 30_000) out.pic = s.pic;
  return out;
}

// l'area di prova non usa mai da sola il canale vero: lì serve un canale indicato apposta
const voiceHook = async () => (await kGet(K().NPCHOOK)) || (K() === ROOMS.official && (await rollHook())) || '';
// secondo canale, «Generale»: per le scene d'ambiente. Si scrive lì solo se il master l'ha collegato.
const generalHook = async () => (await kGet(K().NPCHOOKGEN)) || '';

async function voiceList() {
  const stored = await hGetAll(K().NPCVOICE);
  const npcs = await listNpcs();
  const voices = npcs.map((n) => {
    const v = parseJson(stored[n.id]) || {};
    return { id: n.id, npc: true, npcName: n.name, name: v.name || '', style: v.style || '', caps: !!v.caps, beast: v.beast || '', phrases: v.phrases || [], img: n.img || '', color: n.color };
  });
  const extra = Object.entries(stored)
    .filter(([id]) => VOICE_ID_RE.test(id))
    .map(([id, raw]) => {
      const v = parseJson(raw) || {};
      return { id, npc: false, name: v.name || '', style: v.style || '', caps: !!v.caps, beast: v.beast || '', phrases: v.phrases || [], img: v.pic || '', color: '#475569' };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  return { voices: [...voices, ...extra], hook: !!(await voiceHook()), custom: !!(await kGet(K().NPCHOOK)), general: !!(await generalHook()), rolls: K() === ROOMS.official && !!(await rollHook()) };
}

// manda un messaggio nel canale degli NPC con il nome e il volto della voce
async function voiceSay(req, id, content, where) {
  const hook = await (where === 'gen' ? generalHook() : voiceHook());
  if (!hook) return { status: 400, error: 'no_hook' };
  const voice = parseJson(await hGet(K().NPCVOICE, id)) || {};
  const npc = NPC_ID_RE.test(id) ? parseJson(await hGet(K().NPC, id)) : null;
  if (!npc && !(VOICE_ID_RE.test(id) && voice.name)) return { status: 404, error: 'not_found' };
  // Discord rifiuta i nomi che contengono «discord» o «clyde»
  const username = String(voice.name || (npc && npc.name) || 'PNG').replace(/discord|clyde/gi, '—').slice(0, 80);
  const payload = { username, content, allowed_mentions: { parse: [] } };
  const sheet = npc ? parseJson(await hGet(K().NPCSHEET, id)) : null;
  const face = npc ? (sheet && sheet.pic) || npc.img : voice.pic;
  const host = String(req.headers.host || '');
  // Discord scarica il volto da un indirizzo pubblico: si pubblicano solo le immagini di chi ha parlato
  if (face && FACE_RE.test(face) && host && !/^(localhost|127\.|\[::1\])/.test(host)) {
    const key = crypto.createHash('sha1').update(face).digest('hex').slice(0, 24);
    await hSet(K().NPCFACE, key, face);
    const room = String((req.query || {}).room || '') === 'prova' ? '&room=prova' : '';
    payload.avatar_url = 'https://' + host + '/api/board?face=' + key + room;
  }
  try {
    const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return r.ok ? { status: 200 } : { status: 502, error: 'discord_error', code: r.status };
  } catch {
    return { status: 502, error: 'discord_unreachable' };
  }
}

// NPC preparati dalle giocate (api/_npcseed.js): una volta sola; di quelli già presenti si riempiono i vuoti
async function seedNpcs() {
  if (K() !== ROOMS.official) return;
  try {
    const done = parseJson(await kGet(K().NPCSEED)) || [];
    for (const batch of SEED_NPCS) {
      if (done.includes(batch.id)) continue;
      const npcs = await listNpcs();
      for (const e of batch.list) {
        let cur = npcs.find((n) => String(n.name).trim().toLowerCase() === e.name.toLowerCase());
        if (!cur) {
          cur = cleanNpc({ name: e.name, ...e.record }, rid('npc_'));
          await hSet(K().NPC, cur.id, JSON.stringify(cur));
        } else if (e.record.img && !cur.img) {
          cur = cleanNpc({ ...cur, img: e.record.img }, cur.id);
          await hSet(K().NPC, cur.id, JSON.stringify(cur));
        }
        const have = parseJson(await hGet(K().NPCSHEET, cur.id)) || {};
        const blank = (k) => have[k] === undefined || have[k] === '' || (k === 'att' && have[k] === 'neutrale') || (k === 'other' && !have.other);
        const add = Object.fromEntries(Object.entries(e.sheet).filter(([k]) => blank(k)));
        await hSet(K().NPCSHEET, cur.id, JSON.stringify(cleanSheet({ ...have, ...add })));
        if (e.voice && !(await hGet(K().NPCVOICE, cur.id))) await hSet(K().NPCVOICE, cur.id, JSON.stringify(cleanVoice(e.voice)));
      }
      done.push(batch.id);
      await kSet(K().NPCSEED, JSON.stringify(done));
    }
  } catch (e) {
    console.error(e); // si riprova alla prossima apertura
  }
}

async function listNpcs() {
  return Object.values(await hGetAll(K().NPC))
    .map((r) => {
      try {
        return JSON.parse(r);
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'it'));
}

// La pedina di turno, solo se il combattimento è davvero in corso: esiste ancora ed è nell'ordine di iniziativa.
function turnHolder(rec) {
  const id = (rec.turn && rec.turn.active) || '';
  return id && (rec.tokens || []).some((t) => t.id === id && Number.isFinite(t.ini)) ? id : '';
}

// Quando sulla lavagna attiva arriva il turno di un PG, va avanti il suo orologio degli effetti.
// turn.got = ultimo round in cui ogni pedina ha avuto il turno; «ticked» quello già contato: annullando e
// rifacendo un turno non si scala due volte, e due «Turno» ravvicinati non ne saltano nessuno.
async function tickFxClock(rec, next) {
  const turn = next.turn || {};
  const got = turn.got || {};
  const same = rec.ticked && typeof rec.ticked === 'object' && (rec.fight || 0) === (turn.fight || 0);
  const ticked = same ? { ...rec.ticked } : {};
  const add = {};
  for (const t of next.tokens || []) {
    const r = got[t.id];
    if (!r || r <= (ticked[t.id] || 0)) continue;
    const n = ticked[t.id] ? Math.min(5, r - ticked[t.id]) : 1;
    ticked[t.id] = r;
    if (t.pgId) add[t.pgId] = Math.max(add[t.pgId] || 0, n);
  }
  next.ticked = ticked;
  next.fight = turn.fight || 0;
  if (!Object.keys(add).length) return;
  let active = null;
  try {
    active = JSON.parse(await kGet(K().PUBLIC)).id;
  } catch {
    active = null;
  }
  if (active !== next.id) return;
  const clocks = await hGetAll(K().FXCLOCK);
  for (const [id, n] of Object.entries(add)) {
    await hSet(K().FXCLOCK, id, String((Number(clocks[id]) || 0) + n));
  }
}

function cleanTurn(t) {
  const src = t && typeof t === 'object' ? t : {};
  const order = [];
  for (const id of Array.isArray(src.order) ? src.order.slice(0, 150) : []) {
    const v = text(id, 40);
    if (v && !order.includes(v)) order.push(v);
  }
  const got = {};
  for (const [id, r] of Object.entries(src.got && typeof src.got === 'object' ? src.got : {}).slice(0, 150)) {
    const v = Math.round(num(r, 0, 999, 0));
    if (v) got[text(id, 40)] = v;
  }
  const fight = Math.round(num(src.fight, 0, 9e15, 0));
  return { order, active: text(src.active, 40), round: Math.round(num(src.round, 1, 999, 1)), ...(Object.keys(got).length ? { got } : {}), ...(fight ? { fight } : {}) };
}

// Effetti di gioco (aree di spell, ecc.): cerchi o quadrati con un testo, grandi quanto vuole il master.
function cleanEffects(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 80).map((e, n) => {
    const ef = e && typeof e === 'object' ? e : {};
    return {
      id: text(ef.id, 40) || 'e' + n,
      label: text(ef.label, 40),
      shape: ef.shape === 'square' ? 'square' : 'circle',
      color: COLOR_RE.test(ef.color || '') ? ef.color : '#ef4444',
      opacity: num(ef.opacity, 0.05, 0.9, 0.35),
      radius: num(ef.radius, 0.2, 500, 3),
      x: num(ef.x, -5000, 20000, 0),
      y: num(ef.y, -5000, 20000, 0),
    };
  });
}

// Disegni a mano libera: ogni tratto è una spezzata di punti [x1,y1,x2,y2,...] in pixel della mappa.
function cleanDrawings(list) {
  if (!Array.isArray(list)) return [];
  let budget = 40000;
  const out = [];
  for (const d of list.slice(0, 300)) {
    const src = d && typeof d === 'object' ? d : {};
    const arr = Array.isArray(src.p) ? src.p.slice(0, 2000) : [];
    const pts = [];
    for (let k = 0; k + 1 < arr.length; k += 2) {
      pts.push(Math.round(num(arr[k], -5000, 20000, 0)), Math.round(num(arr[k + 1], -5000, 20000, 0)));
    }
    if (pts.length < 4) continue;
    if (budget - pts.length < 0) break;
    budget -= pts.length;
    out.push({
      id: text(src.id, 40) || 'd' + out.length,
      color: COLOR_RE.test(src.color || '') ? src.color : '#dc2626',
      width: Math.round(num(src.width, 1, 40, 4)),
      p: pts,
    });
  }
  return out;
}

// Nebbia di guerra: la mappa è tutta coperta, i tratti "rivela" (r) la scoprono e quelli "nascondi" (h) la ricoprono.
// Ogni tratto è un pennello (w = spessore, p = spezzata di punti) oppure, con t:'r', un rettangolo p = [x1,y1,x2,y2].
const FOG_BUDGET = 30000;
const EMPTY_FOG = { on: false, strokes: [] };

function cleanFog(f) {
  const src = f && typeof f === 'object' ? f : {};
  let budget = FOG_BUDGET;
  const strokes = [];
  for (const s of (Array.isArray(src.strokes) ? src.strokes : []).slice(0, 500)) {
    const o = s && typeof s === 'object' ? s : {};
    const m = o.m === 'h' ? 'h' : 'r';
    const arr = Array.isArray(o.p) ? o.p.slice(0, 2000) : [];
    if (o.t === 'r') {
      if (arr.length < 4 || budget < 4) continue;
      const v = arr.slice(0, 4).map((n) => Math.round(num(n, -5000, 20000, 0)));
      budget -= 4;
      strokes.push({ m, t: 'r', p: [Math.min(v[0], v[2]), Math.min(v[1], v[3]), Math.max(v[0], v[2]), Math.max(v[1], v[3])] });
      continue;
    }
    const pts = [];
    for (let k = 0; k + 1 < arr.length; k += 2) {
      pts.push(Math.round(num(arr[k], -5000, 20000, 0)), Math.round(num(arr[k + 1], -5000, 20000, 0)));
    }
    if (pts.length < 4 || budget - pts.length < 0) continue;
    budget -= pts.length;
    strokes.push({ m, w: Math.round(num(o.w, 6, 600, 60)), p: pts });
  }
  return { on: src.on === true, strokes };
}

function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx - px;
  const cy = ay + t * dy - py;
  return cx * cx + cy * cy;
}

// Il punto è scoperto se l'ultimo tratto che lo tocca è un "rivela".
function fogRevealed(strokes, x, y) {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (s.t === 'r') {
      if (x >= s.p[0] && x <= s.p[2] && y >= s.p[1] && y <= s.p[3]) return s.m === 'r';
      continue;
    }
    const r2 = (s.w / 2) * (s.w / 2);
    for (let k = 0; k + 3 < s.p.length; k += 2) {
      if (segDist2(x, y, s.p[k], s.p[k + 1], s.p[k + 2], s.p[k + 3]) <= r2) return s.m === 'r';
    }
  }
  return false;
}

// Simboli e testi sulla mappa: t = 's' simbolo (k = nome del simbolo) oppure 'x' testo. x,y in pixel della mappa.
function cleanMarks(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 400)
    .map((m, n) => {
      const o = m && typeof m === 'object' ? m : {};
      const tt = o.t === 'x' ? 'x' : 's';
      const out = {
        id: text(o.id, 40) || 'm' + n,
        t: tt,
        x: num(o.x, -5000, 20000, 0),
        y: num(o.y, -5000, 20000, 0),
        s: Math.round(num(o.s, 0.25, 12, 1) * 100) / 100,
        r: Math.round(num(o.r, 0, 359, 0)),
        color: COLOR_RE.test(o.color || '') ? o.color : '#111827',
      };
      if (tt === 's') out.k = /^[a-z0-9_]{1,30}$/.test(String(o.k || '')) ? String(o.k) : 'porta';
      if (typeof o.text === 'string' && o.text.trim()) out.text = text(o.text.trim(), tt === 'x' ? 200 : 60);
      if (o.hid === true) out.hid = true;
      return out;
    })
    .filter((m) => m.t === 's' || m.text);
}

const publicOf = (rec) => ({
  id: rec.id,
  name: rec.name,
  rev: rec.rev,
  updatedAt: rec.updatedAt,
  bg: rec.bg || null,
  grid: rec.grid,
  tokens: rec.tokens,
  effects: rec.effects || [],
  drawings: rec.drawings || [],
  turn: rec.turn || { order: [], active: '', round: 1 },
  fog: rec.fog || EMPTY_FOG,
  marks: rec.marks || [],
  symLabels: rec.symLabels !== false,
});

// Quello che vedono i giocatori: le pedine nascoste o coperte dalla nebbia NON vengono nemmeno inviate
// (i PG ufficiali restano sempre visibili, a meno che il master non li nasconda a mano).
function playerOf(rec) {
  const pub = publicOf(rec);
  // un turno rimasto su una pedina tolta (o uscita dall'iniziativa) non blocca nessuno
  if (pub.turn && pub.turn.active && !turnHolder(rec)) pub.turn = { ...pub.turn, active: '' };
  const gs = (rec.grid && rec.grid.size) || DEFAULT_GRID.size;
  pub.tokens = (rec.tokens || []).filter((t) => {
    if (t.hid) return false;
    if (!pub.fog.on || t.pgId || t.npcId) return true;
    const half = (gs * t.size) / 2;
    return fogRevealed(pub.fog.strokes, t.x + half, t.y + half);
  });
  // danni veri e valori del master restano fuori
  pub.tokens = pub.tokens.map(({ gm, st, iniB, ...t }) => {
    const open = (st || []).filter((s) => !s.h);
    return open.length ? { ...t, st: open } : t;
  });
  // simboli e testi: via quelli nascosti dal master e quelli sotto la nebbia
  pub.marks = (rec.marks || []).filter((m) => {
    if (m.hid) return false;
    if (!pub.fog.on) return true;
    const half = m.t === 'x' ? 0 : (gs * m.s) / 2;
    return fogRevealed(pub.fog.strokes, m.x + half, m.y + half);
  });
  return pub;
}

// Scrive la lavagna attiva e il suo "numero di versione": chi guarda legge solo quello (pochi byte)
// e scarica lo stato completo soltanto quando il numero cambia.
async function publish(rec) {
  await kSet(K().PUBLIC, rec ? JSON.stringify(playerOf(rec)) : '');
  await kSet(K().REV, rec ? rec.id + ':' + rec.rev : '');
}

// ---- data di gioco ----
// Un solo record per stanza: {y, m, d, at, src, msg, syncedAt}. La imposta il master a mano oppure la legge dall'ultimo
// messaggio con una data nel canale Discord della data (serve un bot: DISCORD_BOT_TOKEN e DISCORD_DATE_CHANNEL_ID).
const DATE_SYNC_MS = 60_000;
const discordDateOn = () => !!(process.env.DISCORD_BOT_TOKEN && /^\d{5,25}$/.test(String(process.env.DISCORD_DATE_CHANNEL_ID || '')));
async function loadDate() {
  try {
    const r = JSON.parse((await kGet(K().DATE)) || 'null');
    return r && validDate(r.y, r.m, r.d) ? r : null;
  } catch {
    return null;
  }
}
async function syncDateFromDiscord(cur) {
  const r = await fetch('https://discord.com/api/v10/channels/' + process.env.DISCORD_DATE_CHANNEL_ID + '/messages?limit=30', {
    headers: { Authorization: 'Bot ' + process.env.DISCORD_BOT_TOKEN },
  });
  if (!r.ok) throw new Error('discord_' + r.status);
  const msgs = await r.json();
  let next = cur ? { ...cur } : { y: 0, m: 1, d: 1, at: 0, src: '', msg: '' };
  let found = false;
  // dal messaggio più recente: il primo che contiene una data vale
  for (const m of Array.isArray(msgs) ? msgs : []) {
    // il master a volte corregge il messaggio invece di mandarne un altro: conta anche l'ora della modifica
    const at = Math.max(Date.parse(m.timestamp) || 0, Date.parse(m.edited_timestamp) || 0);
    const dt = parseDate(String(m.content || ''), cur);
    if (!dt) continue;
    found = true;
    // un messaggio più vecchio di quello già letto, o di una data messa a mano dopo, non cambia niente
    if (!cur || at > (cur.at || 0)) next = { ...dt, at, src: 'discord', msg: String(m.id), rec: parseRecovery(String(m.content || '')) };
    break;
  }
  if (!found && !cur) return null;
  return next;
}
// Giorni passati e tipo di recupero di ciascun salto di data: [{from, to, rec}] (from/to = numero progressivo del giorno).
// Serve alle schede per sapere cosa recuperare (ferite, punti magia) e quanti giorni valgono per l'addestramento.
async function loadList(key) {
  try {
    const l = JSON.parse((await kGet(key)) || '[]');
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}
const WOUND_KEYS = ['lieveBoxes', 'graveBoxes', 'criticaBoxes', 'mortale0Boxes', 'mortale1Boxes', 'mortale2Boxes', 'mortale3Boxes', 'mortale4Boxes', 'mortale5Boxes', 'mortale6Boxes'];
const woundCount = (pg) => WOUND_KEYS.reduce((a, k) => a + (Number(((pg && pg.character && pg.character.wounds) || {})[k]) || 0), 0);
async function logAdvance(prev, next) {
  const a = prev ? toAbs(prev.y, prev.m, prev.d) : 0;
  const b = toAbs(next.y, next.m, next.d);
  let list = await loadList(K().DATELOG);
  const keep = list.filter((e) => e && e.to <= b);
  if (prev && b > a && b - a <= 400) {
    const rec = next.rec === 'half' || next.rec === 'none' || next.rec === 'full' ? next.rec : '';
    // anno sbagliato e poi corretto nello stesso messaggio (stesso giorno e mese): non è passato un anno, solo l'ultima notte
    const yearFix = !!prev.msg && prev.msg === next.msg && prev.m === next.m && prev.d === next.d && next.y === prev.y + 1;
    if (yearFix) keep.push({ from: a, to: b - 1, rec: 'none', at: Date.now() });
    keep.push({ from: yearFix ? b - 1 : a, to: b, rec, at: Date.now() });
  }
  list = keep.slice(-80);
  await kSet(K().DATELOG, JSON.stringify(list));
}
async function dateState(force) {
  let cur = await loadDate();
  let syncError = '';
  if (discordDateOn() && (force || !cur || Date.now() - (cur.syncedAt || 0) > DATE_SYNC_MS)) {
    try {
      const next = await syncDateFromDiscord(cur);
      if (next) {
        const moved = !cur || toAbs(next.y, next.m, next.d) !== toAbs(cur.y, cur.m, cur.d);
        if (moved) await logAdvance(cur, next);
        cur = { ...next, syncedAt: Date.now() };
        await kSet(K().DATE, JSON.stringify(cur));
      }
    } catch (e) {
      syncError = String((e && e.message) || 'errore');
      // riprova tra un minuto, non a ogni richiesta
      if (cur) {
        cur = { ...cur, syncedAt: Date.now() };
        await kSet(K().DATE, JSON.stringify(cur));
      }
    }
  }
  const log = (await loadList(K().DATELOG)).slice(-60);
  const assist = (await loadList(K().ASSIST)).slice(-120);
  return { date: cur ? { y: cur.y, m: cur.m, d: cur.d, abs: toAbs(cur.y, cur.m, cur.d), src: cur.src || 'master', at: cur.at || 0, rec: cur.rec || '' } : null, log, assist, discord: discordDateOn(), syncError };
}

// Più finestre (o dispositivi) insieme: restano validi gli ultimi accessi entrati, per ciascun ruolo.
const MAX_SESSIONS = 6;
function sessionsOf(raw) {
  try {
    const v = JSON.parse(raw);
    // il formato vecchio era un accesso solo
    return (Array.isArray(v.list) ? v.list : [v]).filter((x) => x && typeof x.token === 'string' && x.token);
  } catch {
    return [];
  }
}
const sessionsRec = (list) => (list.length ? JSON.stringify({ list }) : '');

// Chi ha questo accesso: 'master', 'dev' o nessuno. I due hanno posti separati, così il developer non butta fuori il master.
async function tokenRole(token) {
  if (!token) return null;
  const [master, dev] = await kGetMany([K().LOCK, K().DEVLOCK]);
  const b = Buffer.from(String(token));
  for (const [raw, role] of [[master, 'master'], [dev, 'dev']]) {
    if (!raw) continue;
    for (const s of sessionsOf(raw)) {
      const a = Buffer.from(s.token);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) return role;
    }
  }
  return null;
}

const isMaster = async (token) => !!(await tokenRole(token));

// azioni che leggono o cambiano le lavagne: solo del master
const BOARD_ONLY = new Set(['create', 'get', 'save', 'setBg', 'clearBg', 'activate', 'delete', 'npcFromToken']);

async function getBoard(id) {
  const raw = id && ID_RE.test(String(id)) ? await hGet(K().BOARDS, String(id)) : null;
  return raw ? JSON.parse(raw) : null;
}

async function saveBoard(rec) {
  await hSet(K().BOARDS, rec.id, JSON.stringify(rec));
}

async function publishIfActive(rec) {
  const raw = await kGet(K().PUBLIC);
  let activeId = null;
  try {
    activeId = raw ? JSON.parse(raw).id : null;
  } catch {
    activeId = null;
  }
  if (activeId === rec.id) await publish(rec);
}

export default function handler(req, res) {
  const prova = String((req.query || {}).room || '') === 'prova';
  // la stanza di prova usa anche i PG dell'area di prova
  return testRoom.run(prova, () => roomCtx.run(prova ? ROOMS.prova : ROOMS.official, () => main(req, res)));
}

async function main(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const query = req.query || {};
  const method = req.method;

  if (storeKind() === 'none') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'not_configured' });
  }

  try {
    // ---- lettura libera ----
    if (method === 'GET') {
      if (query.face) {
        const key = String(query.face);
        const data = /^[a-f0-9]{24}$/.test(key) ? await hGet(K().NPCFACE, key) : null;
        const head = data && data.match(FACE_RE);
        if (!head) return res.status(404).json({ error: 'not_found' });
        const buf = Buffer.from(data.slice(head[0].length), 'base64');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/' + head[1]);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Content-Length', String(buf.length));
        return res.end(buf);
      }
      if (query.img) {
        const id = String(query.img);
        if (!ID_RE.test(id)) return res.status(404).json({ error: 'not_found' });
        const data = await hGet(K().IMGS, id);
        if (!data || !data.startsWith(JPEG_PREFIX)) return res.status(404).json({ error: 'not_found' });
        const buf = Buffer.from(data.slice(JPEG_PREFIX.length), 'base64');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Content-Length', String(buf.length));
        return res.end(buf);
      }
      if (query.poll) {
        const [revRaw, liveRaw] = await kGetMany([K().REV, K().LIVE]);
        let k = revRaw;
        const live = Date.now() - Number(liveRaw || 0) < LIVE_MS;
        if (!k) {
          // lavagne create prima dell'introduzione del numero di versione: lo ricava e lo salva
          const rawPublic = await kGet(K().PUBLIC);
          if (rawPublic) {
            const cur = JSON.parse(rawPublic);
            k = cur.id + ':' + cur.rev;
            await kSet(K().REV, k);
          }
        }
        // master collegato: risposta condivisa per 3 secondi; non collegato: per 10, così chi guarda non consuma quasi nulla
        res.setHeader('Cache-Control', live ? 'public, s-maxage=3, stale-while-revalidate=3' : 'public, s-maxage=10, stale-while-revalidate=10');
        return res.status(200).json({ k: k || '', live });
      }
      if (query.id) {
        res.setHeader('Cache-Control', 'no-store');
        const rec = await getBoard(query.id);
        if (!rec) return res.status(404).json({ error: 'not_found' });
        return res.status(200).json(playerOf(rec));
      }
      const raw = await kGet(K().PUBLIC);
      res.setHeader('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=3');
      return res.status(200).json(raw ? JSON.parse(raw) : { empty: true });
    }

    res.setHeader('Cache-Control', 'no-store');
    if (limited(hits, ip, 300, 60_000)) return res.status(429).json({ error: 'rate_limited' });

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = null;
      }
    }
    body = body && typeof body === 'object' ? body : {};

    const origin = req.headers.origin;
    if (origin) {
      let same = false;
      try {
        same = new URL(origin).host === req.headers.host;
      } catch {
        same = false;
      }
      if (!same) return res.status(403).json({ error: 'forbidden_origin' });
    }
    if (method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

    const action = body.action;

    // ---- accesso master ----
    if (action === 'login') {
      if (!process.env.GM_PASSWORD) return res.status(503).json({ error: 'no_master' });
      if ((fails.get(ip) || []).filter((t) => Date.now() - t < 600_000).length >= 10) {
        return res.status(429).json({ error: 'rate_limited' });
      }
      // le Impostazioni sono solo dello sviluppatore: con un'altra password non si apre nessuna sessione
      if (body.devOnly && !isDev(body.password)) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      // nella stanza di prova basta il pass di prova, senza riscrivere la password
      const head = (await isMasterPassword(body.password)) || (!!testRoom.getStore() && validTestPass(body.password));
      if (!head && !isDev(body.password)) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      const token = crypto.randomBytes(16).toString('hex');
      const lockKey = head ? K().LOCK : K().DEVLOCK;
      await kSet(lockKey, sessionsRec(sessionsOf(await kGet(lockKey)).concat({ token, at: Date.now() }).slice(-MAX_SESSIONS)));
      if (head) await kSet(K().LIVE, String(Date.now()));
      return res.status(200).json({ token, role: head ? 'master' : 'dev' });
    }

    // ---- PM ripristinati per riposo personale: il giocatore li segna, il master li vede nella sua pagina ----
    if (action === 'pmRest') {
      const pgId = String(body.pgId || '');
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId)) return res.status(400).json({ error: 'bad_request' });
      if ((fails.get(ip) || []).filter((x) => Date.now() - x < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      const pg = await getPg(pgId);
      if (!pg || !(await pgPasswordOk(pg, body.password))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      const num = (v) => Math.round(Math.min(9999, Math.max(0, Number(v) || 0)) * 100) / 100;
      const items = (Array.isArray(body.items) ? body.items : [])
        .slice(0, 4)
        .map((x) => ({ label: text(x && x.label, 60).trim(), add: num(x && x.add), to: num(x && x.to), max: num(x && x.max) }))
        .filter((x) => x.label && x.add > 0);
      if (!items.length) return res.status(400).json({ error: 'bad_request' });
      const st = await dateState(false);
      const game = st.date ? { y: st.date.y, m: st.date.m, d: st.date.d } : null;
      const entry = { id: rid('r_'), at: Date.now(), pgId, who: text((pg.character && pg.character.name) || '', 80), full: body.full === true, note: text(body.note, 200).trim(), game, items };
      const list = await loadList(K().PMLOG);
      await kSet(K().PMLOG, JSON.stringify(list.concat(entry).slice(-100)));
      return res.status(200).json({ ok: true });
    }
    if (action === 'pmLog') {
      if ((await tokenRole(body.token)) !== 'master') return res.status(403).json({ error: 'not_master' });
      if (body.clear === true) await kSet(K().PMLOG, '[]');
      return res.status(200).json({ ok: true, log: (await loadList(K().PMLOG)).slice().reverse() });
    }

    // ---- registro dei tiri (solo master): ultimi tiri mandati a Discord da tutti ----
    if (action === 'rollLog') {
      if ((await tokenRole(body.token)) !== 'master') return res.status(403).json({ error: 'not_master' });
      if (body.clear === true) await kSet('mm:rolllog', '[]');
      let list = [];
      try {
        list = JSON.parse((await kGet('mm:rolllog')) || '[]');
      } catch {
        list = [];
      }
      return res.status(200).json({ ok: true, log: Array.isArray(list) ? list.slice(-100).reverse() : [] });
    }

    // ---- data di gioco: la vedono tutti (serve per i giorni degli addestramenti), la imposta il master ----
    if (action === 'dateGet' || action === 'dateSet') {
      const role = await tokenRole(body.token);
      const master = !!role;
      if (action === 'dateSet') {
        if (role !== 'master') return res.status(403).json({ error: 'not_master' });
        const y = Number(body.y);
        const m = Number(body.m);
        const d = Number(body.d);
        if (!validDate(y, m, d)) return res.status(400).json({ error: 'bad_date' });
        const rec = body.rec === 'half' || body.rec === 'none' ? body.rec : 'full';
        const prev = await loadDate();
        const nextRec = { y, m, d, at: Date.now(), src: 'master', msg: '', syncedAt: Date.now(), rec };
        if (!prev || toAbs(prev.y, prev.m, prev.d) !== toAbs(y, m, d)) await logAdvance(prev, nextRec);
        await kSet(K().DATE, JSON.stringify(nextRec));
      }
      const st = await dateState(master && body.sync === true && action === 'dateGet');
      return res.status(200).json({ ok: true, ...st, master, role });
    }

    // ---- un PG assiste un altro (+1/2 recupero a chi è assistito; chi assiste non si addestra): password del PG che assiste ----
    if (action === 'assistSet') {
      const pgId = String(body.pgId || '');
      const to = body.to ? String(body.to) : '';
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId) || (to && (!/^[A-Za-z0-9_-]{6,60}$/.test(to) || to === pgId))) return res.status(400).json({ error: 'bad_request' });
      if ((fails.get(ip) || []).filter((x) => Date.now() - x < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      const pg = await getPg(pgId);
      if (!pg || !(await pgPasswordOk(pg, body.password))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      const st = await dateState(false);
      if (!st.date) return res.status(400).json({ error: 'no_date' });
      const target = to ? await getPg(to) : null;
      if (to && !target) return res.status(404).json({ error: 'not_found' });
      // chi non ha ferite non ha bisogno di essere assistito
      if (to && woundCount(target) === 0) return res.status(400).json({ error: 'already_healthy' });
      const abs = st.date.abs;
      let list = await loadList(K().ASSIST);
      // chiude l'assistenza aperta di questo PG; se era iniziata oggi non ha coperto nessun giorno e sparisce
      list = list.map((e) => (e && e.by === pgId && (e.until === null || e.until === undefined) ? { ...e, until: abs } : e)).filter((e) => e && !(e.by === pgId && e.until !== null && e.until <= e.from));
      if (to) list.push({ by: pgId, to, from: abs, until: null });
      await kSet(K().ASSIST, JSON.stringify(list.slice(-200)));
      return res.status(200).json({ ok: true, assist: list.slice(-120) });
    }

    // ---- il PG assistito è guarito: l'assistenza finisce da sola (password del PG assistito; abs = giorno in cui è guarito) ----
    if (action === 'assistEnd') {
      const pgId = String(body.pgId || '');
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId)) return res.status(400).json({ error: 'bad_request' });
      if ((fails.get(ip) || []).filter((x) => Date.now() - x < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      const pg = await getPg(pgId);
      if (!pg || !(await pgPasswordOk(pg, body.password))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      const st = await dateState(false);
      if (!st.date) return res.status(200).json({ ok: true, assist: [] });
      const at = Number.isFinite(Number(body.abs)) ? Math.min(st.date.abs, Math.round(Number(body.abs))) : st.date.abs;
      let list = await loadList(K().ASSIST);
      list = list.map((e) => (e && e.to === pgId && (e.until === null || e.until === undefined) ? { ...e, until: Math.max(e.from, at) } : e)).filter((e) => e && !(e.until !== null && e.until !== undefined && e.until <= e.from));
      await kSet(K().ASSIST, JSON.stringify(list.slice(-200)));
      return res.status(200).json({ ok: true, assist: list.slice(-120) });
    }

    // ---- mappa del mondo: la vedono tutti, la modifica solo il master ----
    if (action === 'mapGet' || action === 'mapSet' || action === 'mapNote' || action === 'mapLore') {
      const master = await isMaster(body.token);
      const dev = ID_RE.test(String(body.dev || '')) ? String(body.dev) : '';
      let map = await loadMap();
      if (action === 'mapSet') {
        if (!master) return res.status(403).json({ error: 'not_master' });
        const next = cleanMap({ here: body.here, points: body.points, notes: map.notes, lore: map.lore, seeded: map.seeded });
        next.rev = map.rev + 1;
        await kSet(K().MAP, JSON.stringify(next));
        map = next;
      }
      if (action === 'mapLore') {
        // lore: solo il master. Un luogo alla volta (place + text; reset = torna a quella di serie) oppure l'elenco generale intero
        if (!master) return res.status(403).json({ error: 'not_master' });
        const lore = map.lore;
        if (body.place && typeof body.place === 'object') {
          const name = text(body.place.name, 60).trim();
          if (!name) return res.status(400).json({ error: 'bad_request' });
          if (body.place.reset) delete lore.places[name];
          else if (Object.keys(lore.places).length < MAX_LORE_PLACES || name in lore.places) lore.places[name] = text(body.place.text, 4000).trim();
          else return res.status(400).json({ error: 'too_many_notes' });
        } else if (body.ptype && typeof body.ptype === 'object') {
          const name = text(body.ptype.name, 60).trim();
          const t = String(body.ptype.type || '');
          if (!name) return res.status(400).json({ error: 'bad_request' });
          if (!t) delete lore.types[name];
          else if (PLACE_TYPE_KEYS.indexOf(t) >= 0) lore.types[name] = t;
          else return res.status(400).json({ error: 'bad_request' });
        } else if (body.stars && typeof body.stars === 'object') {
          const name = text(body.stars.name, 60).trim();
          if (!name) return res.status(400).json({ error: 'bad_request' });
          const d = stars5(body.stars.d);
          const r = stars5(body.stars.r);
          if (!d && !r) delete lore.stars[name];
          else lore.stars[name] = { d, r };
        } else if (body.general === null || Array.isArray(body.general)) {
          lore.general = body.general === null ? null : cleanLore({ general: body.general }).general;
        } else return res.status(400).json({ error: 'bad_request' });
        map.lore = cleanLore(lore);
        map.rev += 1;
        await kSet(K().MAP, JSON.stringify(map));
      }
      if (action === 'mapNote') {
        // note per tutti: le aggiunge chiunque, le cambia o toglie chi le ha scritte (o il master)
        const op = String(body.op || '');
        const src = body.note && typeof body.note === 'object' ? body.note : {};
        const id = String(src.id || '');
        const at = map.notes.findIndex((n) => n.id === id);
        if (op === 'add') {
          if (!dev) return res.status(400).json({ error: 'bad_request' });
          if (map.notes.length >= MAX_MAP_NOTES || map.notes.filter((n) => n.dev === dev).length >= MAX_NOTES_PER_DEVICE) return res.status(400).json({ error: 'too_many_notes' });
          const n = cleanMap({ notes: [{ ...src, id: '', dev, at: Date.now() }] }).notes[0];
          if (!n.label && !n.note) return res.status(400).json({ error: 'bad_request' });
          map.notes.push(n);
        } else if (op === 'update' || op === 'del') {
          if (at < 0) return res.status(404).json({ error: 'not_found' });
          if (!master && !(dev && map.notes[at].dev === dev)) return res.status(403).json({ error: 'not_yours' });
          if (op === 'del') map.notes.splice(at, 1);
          else {
            const n = cleanMap({ notes: [{ ...map.notes[at], ...src, id, dev: map.notes[at].dev, at: map.notes[at].at }] }).notes[0];
            if (!n.label && !n.note) return res.status(400).json({ error: 'bad_request' });
            map.notes[at] = n;
          }
        } else return res.status(400).json({ error: 'bad_request' });
        map.rev += 1;
        await kSet(K().MAP, JSON.stringify(map));
      }
      return res.status(200).json({ ok: true, map: viewMap(map, dev, master), master });
    }

    // ---- effetti temporanei dei PG: il master li vede tutti e può annullare quelli a tempo ----
    if (action === 'fxList' || action === 'fxWipe' || action === 'fxSet') {
      if (!(await isMaster(body.token))) return res.status(403).json({ error: 'not_master' });
      const pgs = await getAll();
      const wipes = await hGetAll(K().FXWIPE);
      const clocks = Object.fromEntries(Object.entries(await hGetAll(K().FXCLOCK)).map(([k, v]) => [k, Number(v) || 0]));
      const patches = await hGetAll(K().FXSET);
      const patchOf = (id) => {
        try {
          return JSON.parse(patches[id] || '{}');
        } catch {
          return {};
        }
      };
      // il master corregge i round di un effetto: nella posta direttamente, sulla scheda lo prende quando si apre
      if (action === 'fxSet') {
        const id = String(body.pg || '');
        const fx = text(String(body.id || ''), 40);
        const rnd = Math.floor(Number(body.rnd));
        if (!pgs[id] || !fx || !(rnd >= 1 && rnd <= 999)) return res.status(400).json({ error: 'bad_request' });
        if (body.key) {
          const key = String(body.key).slice(0, 120);
          const raw = await hGet(K().PGFX + id, key);
          if (!raw) return res.status(404).json({ error: 'not_found' });
          const e = JSON.parse(raw);
          if (!e.by) e.by = (e.from && e.from.id) || id;
          delete e.noRnd;
          await hSet(K().PGFX + id, key, JSON.stringify({ ...e, rnd, r0: clocks[e.by] || 0 }));
        } else {
          const own = (pgs[id].character.tempFx || []).find((e) => e && e.id === fx);
          if (!own) return res.status(404).json({ error: 'not_found' });
          const patch = patchOf(id);
          patch[fx] = { rnd, r0: clocks[own.by || id] || 0, n: Date.now() };
          await hSet(K().FXSET, id, JSON.stringify(patch));
        }
        return res.status(200).json({ ok: true });
      }
      const wipeOf = (id) => {
        try {
          return JSON.parse(wipes[id] || '[]');
        } catch {
          return [];
        }
      };
      if (action === 'fxList') {
        const list = [];
        const pgName = (id) => (pgs[id] && pgs[id].character && text(pgs[id].character.name, 40)) || '';
        for (const [id, rec] of Object.entries(pgs)) {
          const c = rec.character || {};
          const clock = clocks[id] || 0;
          const items = [];
          const add = (e, extra) => {
            const by = e.by || id;
            const rnd = roundsOf(e);
            const dur = String(e.dur || '');
            items.push({
              id: String(e.id),
              name: text(e.name, 60) || 'Effetto',
              dur: text(dur, 60),
              rnd,
              conc: e.conc === true || /^concentrazione/i.test(dur),
              // «a tempo»: ha dei round o una durata scritta, e non è permanente né a concentrazione
              timed: (rnd > 0 || (!!dur && !/permanente|concentrazione/i.test(dur))) && e.conc !== true,
              // di chi è il turno che lo fa scalare, se non è il suo
              by: rnd > 0 && by !== id ? pgName(by) : '',
              ...extra,
            });
          };
          const own = (Array.isArray(c.tempFx) ? c.tempFx : []).filter(Boolean);
          for (const e of apply(own, { wipe: wipeOf(id), patch: patchOf(id), clock, clocks }).list) add(e, e.off ? { onOthers: true } : {});
          const inbox = [];
          for (const [key, value] of Object.entries(await hGetAll(K().PGFX + id))) {
            try {
              const e = JSON.parse(value);
              if (!e.heal && !e.gift && !e.pm) inbox.push({ ...e, by: e.by || (e.from && e.from.id) || id, key });
            } catch {
              /* voce illeggibile: ignorata */
            }
          }
          for (const e of tick(inbox, clock, clocks).list) add(e, { key: e.key, from: (e.from && e.from.name) || '' });
          if (items.length) list.push({ pg: id, name: text(c.name, 40) || 'PG', items });
        }
        list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
        return res.status(200).json({ ok: true, list });
      }
      const add = {};
      let removed = 0;
      for (const it of (Array.isArray(body.items) ? body.items : []).slice(0, 500)) {
        const id = String((it && it.pg) || '');
        const fx = text(String((it && it.id) || ''), 40);
        if (!pgs[id] || !fx) continue;
        removed++;
        if (it.key) {
          const key = String(it.key).slice(0, 120);
          await hDel(K().PGFX + id, key);
          // chi l'aveva lanciato lo toglie anche dalla propria scheda (il campo è mittente~effetto)
          const from = key.split('~')[0];
          if (pgs[from] && from !== id) (add[from] = add[from] || []).push(fx);
        } else (add[id] = add[id] || []).push(fx);
      }
      for (const [id, ids] of Object.entries(add)) {
        await hSet(K().FXWIPE, id, JSON.stringify([...new Set([...wipeOf(id), ...ids])].slice(-200)));
      }
      return res.status(200).json({ ok: true, removed });
    }

    // ---- punti magia di un PG tolti o aggiunti dal master: finiscono nella sua posta e li applica la sua scheda ----
    if (action === 'pmGive') {
      if (!(await isMaster(body.token))) return res.status(403).json({ error: 'not_master' });
      const id = String(body.pg || '');
      const k = String(body.k || '').slice(0, 90);
      const d = Math.round(num(body.d, -999, 999, 0) * 100) / 100;
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(id) || !/^pm(Current|Item_)/.test(k) || !d) return res.status(400).json({ error: 'bad_request' });
      if (!(await getPg(id))) return res.status(404).json({ error: 'not_found' });
      const waiting = Object.keys(await hGetAll(K().PGFX + id)).filter((x) => x.startsWith('master~pm_')).length;
      if (waiting >= 60) return res.status(400).json({ error: 'too_many' });
      // giorno di gioco: se la scheda deve ancora prendere il recupero di quel giorno, lo prende prima di questa modifica
      const st = await dateState(false);
      const abs = st.date ? st.date.abs : 0;
      const fx = rid('pm_');
      await hSet(K().PGFX + id, 'master~' + fx, JSON.stringify({ id: fx, name: 'Punti magia', dur: '', mods: [], pm: { k, d, ...(abs ? { abs } : {}) }, from: { id: 'master', name: 'Master' }, at: Date.now() }));
      return res.status(200).json({ ok: true });
    }

    // ---- cassa comune e spartizione: master (token) oppure un giocatore con la password del suo PG ----
    if (typeof action === 'string' && action.startsWith('chest')) {
      const me = await chestWho(body, ip);
      if (me && me.limited) return res.status(429).json({ error: 'rate_limited' });
      if (!me) return res.status(401).json({ error: 'chest_auth' });
      const st = await loadChest();
      const canShare = !!(me.master || (me.pgId && st.sharers.includes(me.pgId)));
      const by = me.master ? 'Master' : me.name || 'Giocatore';
      // scelte e stelline di ognuno le vedono tutti quelli che entrano; le cambia solo il master o il diretto interessato
      const view = () => {
        const prefs = {};
        const prefSet = {};
        const prefOpen = {};
        const inShare = st.items.filter((x) => x.where === 'spartizione');
        const live = inShare.map((x) => x.id);
        const toRate = inShare.filter(rateable);
        for (const p of st.people) {
          const e = (st.prefs || {})[p.id];
          prefSet[p.id] = !!e;
          // manca qualcosa se non ha scelto, oppure (solo i PG) se non ha ancora dato la sua valutazione
          prefOpen[p.id] = live.filter((id) => !e || (!e.order.includes(id) && !e.no.includes(id)) || (p.type === 'pg' && toRate.some((x) => x.id === id) && ((st.ratings || {})[id] || {})[p.id] === undefined)).length;
          if (e) prefs[p.id] = e;
        }
        const ratings = {};
        const rateInfo = {};
        for (const it of toRate) {
          ratings[it.id] = (st.ratings || {})[it.id] || {};
          const pr = rateProgress(st, it.id);
          const a = rateAvg(st, it.id);
          rateInfo[it.id] = { ...rateRange(it), ...pr, avg: a ? a.avg : null };
        }
        return { ...st, prefs, prefSet, prefOpen, ratings, rateInfo };
      };
      const reply = (extra) =>
        res.status(200).json({
          ok: true,
          state: view(),
          me: { master: !!me.master, pgId: me.pgId || '', name: me.name || '', canShare },
          ...(extra || {}),
        });
      const logAdd = (e) => st.log.unshift({ id: rid('l_'), at: Date.now(), by, rolls: [], value: 0, to: '', toName: '', ...e });
      const findItem = () => st.items.find((x) => x.id === String(body.id || ''));
      const needMaster = () => !me.master && res.status(403).json({ error: 'not_master' });
      // chi ha davvero l'oggetto in mano: il prestatario se è in prestito, altrimenti il proprietario
      const poss = (it) => it.holder || (it.where === 'owner' ? it.owner : null);
      const heldByMe = (it) => !!(me.pgId && poss(it) && poss(it).id === me.pgId);

      if (action === 'chestGet') return reply();

      if (action === 'chestItem') {
        const src = body.item && typeof body.item === 'object' ? body.item : {};
        const clean = cleanItem(src);
        if (!clean.name) return res.status(400).json({ error: 'bad_request' });
        const cur = src.id ? st.items.find((x) => x.id === String(src.id)) : null;
        if (cur) {
          // in cassa lo cambia chiunque; un oggetto già assegnato lo cambia solo chi lo possiede (o il master)
          const ownerEdit = cur.where === 'owner' && me.pgId && cur.owner && cur.owner.id === me.pgId;
          if (!me.master && cur.where !== 'cassa' && !ownerEdit) return res.status(403).json({ error: 'forbidden' });
          Object.assign(cur, clean);
        } else {
          if (st.items.length >= 300) return res.status(400).json({ error: 'too_many' });
          const made = { id: rid('it_'), ...clean, where: 'cassa', owner: null, at: Date.now() };
          st.items.unshift(made);
          logAdd({ how: 'aggiunto', item: clean.name, value: clean.value });
          // dalla scheda: «lo do a qualcuno» invece che in cassa
          const dest = body.to ? await resolvePerson(st, body.to) : null;
          if (dest) {
            made.where = 'owner';
            made.onSheet = false;
            made.owner = { id: dest.id, name: dest.name, type: dest.type };
            logAdd({ how: 'diretto', item: clean.name, value: clean.value, to: dest.id, toName: dest.name });
          }
        }
        await saveChest(st);
        return reply();
      }

      // importazione di molti oggetti in un colpo (solo master): ognuno può avere un proprietario (nome, PG, PNG)
      if (action === 'chestImport') {
        if (needMaster()) return;
        const src = (Array.isArray(body.items) ? body.items : []).slice(0, 200);
        const mon = cleanMoney(body.money);
        if (!src.length && moneyEmpty(mon)) return res.status(400).json({ error: 'bad_request' });
        if (st.items.length + src.length > 300) return res.status(400).json({ error: 'too_many' });
        let imported = 0;
        const bad = [];
        for (let ix = src.length - 1; ix >= 0; ix--) {
          const raw = src[ix] && typeof src[ix] === 'object' ? src[ix] : {};
          const clean = cleanItem(raw);
          if (!clean.name) {
            bad.push(ix + 1);
            continue;
          }
          let owner = null;
          const o = raw.owner;
          if (typeof o === 'string' && o.trim()) {
            const nm = o.trim().toLowerCase();
            owner = st.people.find((p) => p.name.toLowerCase() === nm) || (await resolvePerson(st, { type: 'name', name: o }));
          } else if (o && typeof o === 'object') {
            const nm = String(o.name || '').trim().toLowerCase();
            owner = st.people.find((p) => p.id === String(o.id || '')) || (o.type === 'name' && nm && st.people.find((p) => p.type === 'name' && p.name.toLowerCase() === nm)) || (await resolvePerson(st, o));
          }
          const item = { id: rid('it_'), ...clean, where: owner ? 'owner' : 'cassa', owner: owner ? { id: owner.id, name: owner.name, type: owner.type } : null, onSheet: false, at: Date.now() };
          st.items.unshift(item);
          logAdd(owner ? { how: 'diretto', item: clean.name, value: clean.value, to: owner.id, toName: owner.name } : { how: 'aggiunto', item: clean.name, value: clean.value });
          imported++;
        }
        if (!moneyEmpty(mon)) {
          for (const k of COIN) st.money[k] += mon[k];
          logAdd({ how: 'soldi', item: '💰 +' + moneyTxt(mon) });
        }
        await saveChest(st);
        return reply({ imported, bad, money: !moneyEmpty(mon) });
      }

      // soldi della cassa: aggiungi/togli (chiunque sia collegato), dai a una persona, dividi tra i partecipanti
      if (action === 'chestMoney') {
        const d = body.delta && typeof body.delta === 'object' ? body.delta : {};
        const delta = Object.fromEntries(COIN.map((k) => [k, Math.round(num(d[k], -99999999, 99999999, 0))]));
        if (!COIN.some((k) => delta[k] !== 0)) return res.status(400).json({ error: 'bad_request' });
        if (COIN.some((k) => st.money[k] + delta[k] < 0)) return res.status(400).json({ error: 'not_enough' });
        for (const k of COIN) st.money[k] += delta[k];
        const plus = Object.fromEntries(COIN.map((k) => [k, Math.max(0, delta[k])]));
        const minus = Object.fromEntries(COIN.map((k) => [k, Math.max(0, -delta[k])]));
        if (!moneyEmpty(plus)) logAdd({ how: 'soldi', item: '💰 +' + moneyTxt(plus) });
        if (!moneyEmpty(minus)) logAdd({ how: 'soldi', item: '💰 −' + moneyTxt(minus) });
        await saveChest(st);
        return reply();
      }

      if (action === 'chestMoneyGive') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        const amt = cleanMoney(body.amt);
        if (moneyEmpty(amt)) return res.status(400).json({ error: 'bad_request' });
        if (COIN.some((k) => st.money[k] < amt[k])) return res.status(400).json({ error: 'not_enough' });
        const person = await resolvePerson(st, body.to);
        if (!person) return res.status(400).json({ error: 'bad_request' });
        for (const k of COIN) st.money[k] -= amt[k];
        creditOwner(st, person, amt);
        logAdd({ how: 'soldi', item: '💰 ' + moneyTxt(amt), to: person.id, toName: person.name });
        await saveChest(st);
        return reply();
      }

      if (action === 'chestMoneySplit') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        const members = st.people.filter((p) => p.share !== false);
        if (!members.length) return res.status(400).json({ error: 'bad_request' });
        const each = Object.fromEntries(COIN.map((k) => [k, Math.floor(st.money[k] / members.length)]));
        if (moneyEmpty(each)) return res.status(400).json({ error: 'not_enough' });
        for (const p of members) {
          creditOwner(st, p, each);
          for (const k of COIN) st.money[k] -= each[k];
        }
        logAdd({ how: 'soldi', item: '💰 divisi in parti uguali: ' + moneyTxt(each) + ' a testa (' + members.length + ' persone)' });
        await saveChest(st);
        return reply();
      }

      // chi ha l'oggetto in prestito lo perde / lo usa / lo cancella dalla scheda: sparisce anche dalla cassa (mai duplicato). Silenzioso se non è più suo.
      if (action === 'chestLost') {
        const it = findItem();
        if (!it || !poss(it)) return reply();
        if (!me.master && !heldByMe(it)) return reply();
        st.items = st.items.filter((x) => x !== it);
        logAdd({ how: 'perso', item: it.name, value: it.value, to: poss(it).id, toName: poss(it).name });
        await saveChest(st);
        return reply();
      }

      // dosi rimaste di un consumabile in mano a chi lo ha (a zero sparisce anche dalla cassa)
      if (action === 'chestQty') {
        const it = findItem();
        if (!it || (it.kind !== 'consumabile' && it.kind !== 'gemma') || it.where !== 'owner') return reply();
        if (!me.master && !(me.pgId && it.owner && it.owner.id === me.pgId)) return reply();
        if (body.qty === undefined || !Number.isFinite(Number(body.qty))) return reply();
        const q = Math.round(num(body.qty, 0, 999, it.qty));
        if (q <= 0) {
          st.items = st.items.filter((x) => x !== it);
          logAdd({ how: 'perso', item: it.name, value: it.value, to: it.owner ? it.owner.id : '', toName: it.owner ? it.owner.name : '' });
        } else {
          it.qty = q;
        }
        await saveChest(st);
        return reply();
      }

      if (action === 'chestDel') {
        const it = findItem();
        if (!it) return res.status(404).json({ error: 'not_found' });
        if (!me.master && it.where !== 'cassa') return res.status(403).json({ error: 'forbidden' });
        st.items = st.items.filter((x) => x !== it);
        logAdd({ how: 'eliminato', item: it.name, value: it.value });
        await saveChest(st);
        return reply();
      }

      // chi detiene fisicamente la cassa (scelto tra tutti): lo cambia il master o chi ha la stella
      if (action === 'chestKeeper') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        if (!body.to) st.keeper = null;
        else {
          const person = await resolvePerson(st, body.to);
          if (!person) return res.status(400).json({ error: 'bad_request' });
          st.keeper = { id: person.id, name: person.name, type: person.type };
        }
        logAdd({ how: 'custode', item: st.keeper ? 'la cassa è in mano a ' + st.keeper.name : 'nessun custode della cassa' });
        await saveChest(st);
        return reply();
      }

      // prestito: l'oggetto resta di chi lo possiede (o della cassa) ma lo ha in mano un altro. Per tutti.
      if (action === 'chestLend') {
        const it = findItem();
        if (!it || (it.where !== 'cassa' && it.where !== 'owner')) return res.status(404).json({ error: 'not_found' });
        if (!['arma', 'protezione', 'generico'].includes(it.kind)) return res.status(400).json({ error: 'bad_request' });
        if (it.where === 'owner' && !me.master && !canShare && !heldByMe(it) && !(me.pgId && it.owner && it.owner.id === me.pgId)) return res.status(403).json({ error: 'forbidden' });
        const person = await resolvePerson(st, body.to);
        if (!person) return res.status(400).json({ error: 'bad_request' });
        const cur = poss(it);
        if (cur && cur.id === person.id) return reply();
        if (it.where === 'owner' && it.owner && it.owner.id === person.id) it.holder = null;
        else it.holder = { id: person.id, name: person.name, type: person.type };
        it.onSheet = false;
        logAdd({ how: it.holder ? 'prestito' : 'restituito', item: it.name, value: it.value, to: person.id, toName: person.name });
        await saveChest(st);
        return reply();
      }

      if (action === 'chestLoanReturn') {
        const it = findItem();
        if (!it || !it.holder) return reply();
        const ownerMe = !!(me.pgId && it.owner && it.owner.id === me.pgId);
        if (!me.master && !canShare && !heldByMe(it) && !ownerMe) return res.status(403).json({ error: 'forbidden' });
        logAdd({ how: 'restituito', item: it.name, value: it.value, to: it.holder.id, toName: it.holder.name });
        it.holder = null;
        it.onSheet = false;
        await saveChest(st);
        return reply();
      }

      if (action === 'chestGive') {
        const it = findItem();
        if (!it) return res.status(404).json({ error: 'not_found' });
        const mine = it.where === 'owner' && me.pgId && it.owner && it.owner.id === me.pgId && !it.onSheet;
        if (!me.master && it.where !== 'cassa' && !mine) return res.status(403).json({ error: 'forbidden' });
        // dalla cassa «Dai» (passaggio fisico e definitivo) solo il master e chi ha la stella; il prestito è per tutti
        if (it.where === 'cassa' && !canShare) return res.status(403).json({ error: 'forbidden' });
        const person = await resolvePerson(st, body.to);
        if (!person) return res.status(400).json({ error: 'bad_request' });
        it.holder = null;
        it.where = 'owner';
        it.onSheet = false;
        it.owner = { id: person.id, name: person.name, type: person.type };
        logAdd({ how: 'diretto', item: it.name, value: it.value, to: person.id, toName: person.name });
        await saveChest(st);
        return reply();
      }

      if (action === 'chestReturn') {
        const it = findItem();
        // chi ha l'oggetto in prestito non lo può «mandare» altrove: lo restituisce a chi glielo ha prestato
        if (it && it.holder && me.pgId && it.holder.id === me.pgId) {
          logAdd({ how: 'restituito', item: it.name, value: it.value, to: it.holder.id, toName: it.holder.name });
          it.holder = null;
          it.onSheet = false;
          await saveChest(st);
          return reply();
        }
        if (!it || it.where !== 'owner') return res.status(404).json({ error: 'not_found' });
        if (!me.master && !(me.pgId && it.owner && it.owner.id === me.pgId)) return res.status(403).json({ error: 'forbidden' });
        if (it.kind === 'denaro') {
          for (const k of COIN) st.money[k] += Number(it.m && it.m[k]) || 0;
          st.items = st.items.filter((x) => x !== it);
          logAdd({ how: 'soldi', item: '💰 ' + moneyTxt(it.m || {}) + ' tornano in cassa', to: it.owner ? it.owner.id : '', toName: '' });
          await saveChest(st);
          return reply();
        }
        // un consumabile torna in cassa con le dosi che gli restano (a zero sparisce)
        if ((it.kind === 'consumabile' || it.kind === 'gemma') && body.qty !== undefined && Number.isFinite(Number(body.qty))) {
          const q = Math.round(Number(body.qty));
          if (q <= 0) {
            st.items = st.items.filter((x) => x !== it);
            logAdd({ how: 'eliminato', item: it.name, value: it.value });
            await saveChest(st);
            return reply();
          }
          it.qty = Math.min(999, q);
        }
        const dest = body.to ? await resolvePerson(st, body.to) : null;
        if (dest) {
          // dalla scheda direttamente a un altro
          logAdd({ how: 'diretto', item: it.name, value: it.value, to: dest.id, toName: dest.name });
          it.owner = { id: dest.id, name: dest.name, type: dest.type };
          it.holder = null;
          it.onSheet = false;
          await saveChest(st);
          return reply();
        }
        logAdd({ how: 'cassa', item: it.name, value: it.value, to: it.owner ? it.owner.id : '', toName: it.owner ? it.owner.name : '' });
        it.where = 'cassa';
        it.onSheet = false;
        it.holder = null;
        it.owner = null;
        await saveChest(st);
        return reply();
      }

      // il proprietario ha copiato l'oggetto nella propria scheda (Gioca): resta in elenco come «in scheda»
      if (action === 'chestSheet') {
        const it = findItem();
        if (!it || !poss(it)) return res.status(404).json({ error: 'not_found' });
        if (!me.master && !heldByMe(it)) return res.status(403).json({ error: 'forbidden' });
        if (it.kind === 'denaro' && body.on) {
          st.items = st.items.filter((x) => x !== it);
          logAdd({ how: 'scheda', item: '💰 ' + moneyTxt(it.m || {}), value: 0, to: it.owner.id, toName: it.owner.name });
          await saveChest(st);
          return reply();
        }
        it.onSheet = !!body.on;
        if (it.onSheet) logAdd({ how: 'scheda', item: it.name, value: it.value, to: poss(it).id, toName: poss(it).name });
        await saveChest(st);
        return reply();
      }

      if (action === 'chestShareSet') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        const it = findItem();
        if (!it || it.where === 'owner') return res.status(404).json({ error: 'not_found' });
        it.where = body.on ? 'spartizione' : 'cassa';
        it.holder = null;
        await saveChest(st);
        return reply();
      }

      // chi gestisce la spartizione decide quali oggetti passano dal giro di stelline
      if (action === 'chestRateFlag') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        const it = findItem();
        if (!it || it.where !== 'spartizione') return res.status(404).json({ error: 'not_found' });
        it.rate = !!body.on;
        await saveChest(st);
        return reply();
      }

      // la propria valutazione (stars 0 = «non valuto»); a giro chiuso la cambia solo il master
      if (action === 'chestRate') {
        const pid = String(body.person || '');
        if (!st.people.some((x) => x.id === pid && x.share !== false)) return res.status(404).json({ error: 'not_found' });
        if (!me.master && !(me.pgId && me.pgId === pid)) return res.status(403).json({ error: 'forbidden' });
        const it = findItem();
        if (!it || it.where !== 'spartizione' || !rateable(it)) return res.status(404).json({ error: 'not_found' });
        if (!me.master && rateProgress(st, it.id).complete) return res.status(403).json({ error: 'rate_closed' });
        const { min, max } = rateRange(it);
        const stars = Math.round(Number(body.stars));
        if (!(stars === 0 || (stars >= min && stars <= max))) return res.status(400).json({ error: 'bad_request' });
        st.ratings[it.id] = { ...(st.ratings[it.id] || {}), [pid]: stars };
        await saveChest(st);
        return reply();
      }

      // ognuno mette in fila gli oggetti che vuole (1 = il più voluto)
      if (action === 'chestPrefs') {
        const pid = String(body.person || '');
        if (!st.people.some((x) => x.id === pid && x.share !== false)) return res.status(404).json({ error: 'not_found' });
        if (!me.master && !(me.pgId && me.pgId === pid)) return res.status(403).json({ error: 'forbidden' });
        const live = new Set(st.items.filter((x) => x.where === 'spartizione').map((x) => x.id));
        // un PG sceglie solo dopo aver dato la sua valutazione (le scelte già fatte restano)
        const prev = st.prefs[pid] || { order: [], no: [] };
        const isPg = st.people.some((x) => x.id === pid && x.type === 'pg');
        const ready = (id) => !isPg || prev.order.includes(id) || prev.no.includes(id) || !rateable(st.items.find((x) => x.id === id)) || (st.ratings[id] || {})[pid] !== undefined;
        const order = [];
        for (const id of (Array.isArray(body.order) ? body.order : []).slice(0, 300).map(String)) {
          if (live.has(id) && !order.includes(id) && ready(id)) order.push(id);
        }
        const no = [];
        for (const id of (Array.isArray(body.no) ? body.no : []).slice(0, 300).map(String)) {
          if (live.has(id) && !order.includes(id) && !no.includes(id) && ready(id)) no.push(id);
        }
        st.prefs[pid] = { order, no };
        await saveChest(st);
        return reply();
      }

      // turni di scelta: tocca a chi ha il punteggio più basso (a pari punteggio d20) e prende il suo oggetto più in alto ancora libero
      if (action === 'chestRun') {
        if (!canShare) return res.status(403).json({ error: 'forbidden' });
        const members = st.people.filter((p) => p.share !== false);
        const nameOf = (id) => (members.find((p) => p.id === id) || {}).name || '?';
        const score = (id) => (st.scores[id] ? Number(st.scores[id].score) || 0 : 0);
        const left = st.items.filter((x) => x.where === 'spartizione').reverse();
        const wants = {};
        for (const p of members) wants[p.id] = st.prefs[p.id] ? st.prefs[p.id].order : [];
        const results = [];
        for (;;) {
          const free = (id) => wants[id].find((iid) => left.some((x) => x.id === iid));
          const cands = members.map((p) => p.id).filter((id) => free(id));
          if (!cands.length) break;
          const min = Math.min(...cands.map(score));
          let pool = cands.filter((id) => score(id) === min);
          // il d20 serve solo tra chi vuole lo stesso oggetto: chi a pari punteggio punta a un altro oggetto non tira
          if (pool.length > 1) {
            const target = free(pool[0]);
            pool = pool.filter((id) => free(id) === target);
          }
          const how = cands.length === 1 ? 'solo' : pool.length === 1 ? 'punteggio' : 'd20';
          const rolls = [];
          while (pool.length > 1) {
            const round = pool.map((id) => ({ id, name: nameOf(id), r: crypto.randomInt(1, 21) }));
            const best = Math.max(...round.map((x) => x.r));
            for (const x of round) rolls.push({ name: x.name, r: x.r });
            pool = round.filter((x) => x.r === best).map((x) => x.id);
          }
          const win = pool[0];
          const iid = free(win);
          const rank = wants[win].indexOf(iid) + 1;
          const it = left.splice(left.findIndex((x) => x.id === iid), 1)[0];
          // se è stato valutato, il suo valore diventa la media delle stelline
          const voted = rateable(it) ? rateAvg(st, it.id) : null;
          if (voted) it.value = voted.avg;
          // i PNG (e i nomi liberi) contano il valore doppio: il loro punteggio sale del doppio
          const mult = ((members.find((p) => p.id === win) || {}).type || 'name') === 'pg' ? 1 : 2;
          st.scores[win] = { name: nameOf(win), score: score(win) + it.value * mult };
          it.where = 'owner';
          it.holder = null;
          it.onSheet = false;
          it.owner = { id: win, name: nameOf(win), type: (members.find((p) => p.id === win) || {}).type || 'name' };
          logAdd({ how, item: it.name, value: it.value, ...(voted ? { voted: voted.n } : {}), ...(mult > 1 ? { mult } : {}), to: win, toName: nameOf(win), rolls, rank });
          results.push(st.log[0]);
        }
        for (const it of left) {
          it.where = 'cassa';
          logAdd({ how: 'nessuno', item: it.name, value: it.value });
          results.push(st.log[0]);
        }
        await saveChest(st);
        return reply({ results });
      }

      // da qui solo il master
      if (action === 'chestPeople') {
        if (needMaster()) return;
        const keep = new Map(st.people.map((p) => [p.id, p]));
        const list = [];
        for (const src of (Array.isArray(body.people) ? body.people : []).slice(0, 100)) {
          const id = String((src && src.id) || '');
          if (!ID_RE.test(id) || list.some((p) => p.id === id)) continue;
          const type = PERSON_TYPES.has(src.type) ? src.type : 'name';
          const name = text(src.name, 40).trim() || (keep.get(id) || {}).name;
          if (!name) continue;
          list.push({ id, name, type, share: src.share !== false });
        }
        st.people = list;
        st.sharers = st.sharers.filter((id) => list.some((p) => p.id === id && p.type === 'pg'));
        await saveChest(st);
        return reply();
      }
      if (action === 'chestSharers') {
        if (needMaster()) return;
        const ids = (Array.isArray(body.ids) ? body.ids : []).map(String);
        st.sharers = st.people.filter((p) => p.type === 'pg' && ids.includes(p.id)).map((p) => p.id);
        await saveChest(st);
        return reply();
      }
      if (action === 'chestScore') {
        if (needMaster()) return;
        const p = st.people.find((x) => x.id === String(body.id || ''));
        if (!p) return res.status(404).json({ error: 'not_found' });
        const cur = st.scores[p.id] ? Number(st.scores[p.id].score) || 0 : 0;
        st.scores[p.id] = { name: p.name, score: Math.round(num(cur + Number(body.delta || 0), -9999, 99999, cur)) };
        await saveChest(st);
        return reply();
      }
      if (action === 'chestReset') {
        if (needMaster()) return;
        st.scores = {};
        st.prefs = {};
        st.ratings = {};
        st.log = [];
        await saveChest(st);
        return reply();
      }
      return res.status(400).json({ error: 'bad_request' });
    }

    // ---- un giocatore manda iniziativa / ferite / classe / movimento della sua pedina (password del suo PG) ----
    if (action === 'pgSync') {
      const pgId = String(body.pgId || '');
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId)) return res.status(400).json({ error: 'bad_request' });
      if ((fails.get(ip) || []).filter((x) => Date.now() - x < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      const pg = await getPg(pgId);
      if (pg && isDev(body.password) && !(await pgPasswordOk(pg, body.password, false))) return res.status(403).json({ error: 'master_only' });
      if (!pg || !(await pgPasswordOk(pg, body.password, false))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      const upd = {};
      if (body.ini !== undefined && Number.isFinite(Number(body.ini))) upd.ini = Math.round(num(body.ini, -999, 9999, 0));
      if (upd.ini !== undefined && body.iniB !== undefined && Number.isFinite(Number(body.iniB))) upd.iniB = Math.round(num(body.iniB, -999, 999, 0));
      if (body.wound !== undefined) upd.wound = Math.round(num(body.wound, 0, 3, 0));
      if (typeof body.wl === 'string') upd.wl = text(body.wl.trim(), 24);
      if (typeof body.cls === 'string') upd.cls = text(body.cls.trim(), 40);
      if (body.mov !== undefined && Number.isFinite(Number(body.mov))) upd.mov = Math.round(num(body.mov, 0, 999, 0) * 10) / 10;
      // instant usato e concentrazione: valgono per quello che si sta giocando, quindi solo sulla lavagna attiva
      if (body.inst === true) upd.inst = true;
      if (typeof body.conc === 'string') upd.conc = text(body.conc.trim(), 80);
      const liveOnly = upd.inst === true || upd.conc !== undefined;
      let activeId = null;
      if (liveOnly) {
        try {
          activeId = JSON.parse(await kGet(K().PUBLIC)).id;
        } catch {
          activeId = null;
        }
      }
      const now = Date.now();
      let updated = 0;
      for (const raw of Object.values(await hGetAll(K().BOARDS))) {
        let b;
        try {
          b = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!(b.tokens || []).some((x) => x.pgId === pgId)) continue;
        if (liveOnly && b.id !== activeId) continue;
        b.tokens = b.tokens.map((x) => {
          if (x.pgId !== pgId) return x;
          const n = { ...x };
          if (upd.conc !== undefined) {
            const rest = (n.tfx || []).filter((a) => a.k !== 'conc');
            const fx = upd.conc ? [{ k: 'conc', n: upd.conc }, ...rest].slice(0, 4) : rest;
            if (fx.length) n.tfx = fx;
            else delete n.tfx;
            n.concAt = now;
          }
          if (upd.inst) {
            n.inst = true;
            n.instAt = now;
          }
          if (upd.ini !== undefined) {
            n.ini = upd.ini;
            if (upd.iniB !== undefined) n.iniB = upd.iniB;
            n.iniAt = now;
          }
          if (upd.wound !== undefined || upd.wl !== undefined || upd.cls !== undefined || upd.mov !== undefined) {
            if (upd.wound !== undefined) {
              if (upd.wound > 0) n.wound = upd.wound;
              else delete n.wound;
            }
            if (upd.wl !== undefined) {
              if (upd.wl) n.wl = upd.wl;
              else delete n.wl;
            }
            if (upd.cls !== undefined) {
              if (upd.cls) n.cls = upd.cls;
              else delete n.cls;
            }
            if (upd.mov !== undefined) n.mov = upd.mov;
            n.syncAt = now;
          }
          return n;
        });
        b.rev = (b.rev || 1) + 1;
        b.updatedAt = now;
        await saveBoard(b);
        await publishIfActive(b);
        updated++;
      }
      return res.status(200).json({ ok: true, updated });
    }

    // ---- un giocatore sposta la propria pedina sulla lavagna attiva (password del suo PG) ----
    if (action === 'pgMove') {
      const pgId = String(body.pgId || '');
      const tokenId = String(body.tokenId || '');
      const x = Number(body.x);
      const y = Number(body.y);
      if (!/^[A-Za-z0-9_-]{6,60}$/.test(pgId) || !tokenId || !Number.isFinite(x) || !Number.isFinite(y)) return res.status(400).json({ error: 'bad_request' });
      if ((fails.get(ip) || []).filter((v) => Date.now() - v < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      const pg = await getPg(pgId);
      if (pg && isDev(body.password) && !(await pgPasswordOk(pg, body.password, false))) return res.status(403).json({ error: 'master_only' });
      if (!pg || !(await pgPasswordOk(pg, body.password, false))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(401).json({ error: 'bad_password' });
      }
      let activeId = null;
      try {
        activeId = JSON.parse(await kGet(K().PUBLIC)).id;
      } catch {
        activeId = null;
      }
      const b = await getBoard(activeId);
      if (!b) return res.status(404).json({ error: 'not_found' });
      // durante il combattimento ci si muove solo nel proprio turno (il master muove sempre tutto)
      const holder = turnHolder(b);
      if (holder && holder !== tokenId) return res.status(409).json({ error: 'not_your_turn' });
      let pv = 0;
      b.tokens = (b.tokens || []).map((tk) => {
        // solo la propria pedina, e non se il master l'ha nascosta
        if (tk.id !== tokenId || tk.pgId !== pgId || tk.hid) return tk;
        pv = (tk.pv || 0) + 1;
        return { ...tk, x: Math.round(num(x, -5000, 20000, 0)), y: Math.round(num(y, -5000, 20000, 0)), pv };
      });
      if (!pv) return res.status(404).json({ error: 'not_on_board' });
      b.rev = (b.rev || 1) + 1;
      b.updatedAt = Date.now();
      await saveBoard(b);
      await publish(b);
      return res.status(200).json({ ok: true, pv, rev: b.rev });
    }

    // ---- impostazioni del sito: solo lo sviluppatore (valgono per il sito vero) ----
    if (action === 'settingsGet' || action === 'settingsHook') {
      if ((await tokenRole(body.token)) !== 'dev') return res.status(401).json({ error: 'not_dev' });
      const keys = { roll: ROLL_HOOK_KEY, png: ROOMS.official.NPCHOOK, gen: ROOMS.official.NPCHOOKGEN };
      if (action === 'settingsHook') {
        const key = Object.prototype.hasOwnProperty.call(keys, body.which) ? keys[body.which] : '';
        const url = String(body.url || '').trim();
        if (!key) return res.status(400).json({ error: 'bad_request' });
        if (url && !HOOK_RE.test(url)) return res.status(400).json({ error: 'bad_hook' });
        await kSet(key, url);
      }
      const [roll, png, gen] = await kGetMany(Object.values(keys));
      return res.status(200).json({ roll: { custom: !!roll, env: !!process.env.DISCORD_WEBHOOK_URL }, png: { custom: !!png }, gen: !!gen });
    }

    // ---- da qui in poi serve essere il master in carica ----
    const role = await tokenRole(body.token);
    if (!role) return res.status(401).json({ error: 'not_master' });
    // il developer non risulta come «master collegato» ai giocatori
    if (role === 'dev' && (action === 'ping' || action === 'away' || action === 'logout')) {
      // esce solo questa finestra: le altre restano dentro
      if (action === 'logout') await kSet(K().DEVLOCK, sessionsRec(sessionsOf(await kGet(K().DEVLOCK)).filter((s) => s.token !== body.token)));
      return res.status(200).json({ ok: true });
    }
    // la lavagna è del master: al developer restano solo gli NPC (li usa anche la cassa comune)
    if (role !== 'master') {
      if (action === 'list') return res.status(200).json({ boards: [], activeId: null, npcs: await listNpcs(), role });
      if (BOARD_ONLY.has(action)) return res.status(403).json({ error: 'master_only' });
    }

    // segnale di presenza del master (ogni 30 secondi) e uscita
    if (action === 'ping') {
      await kSet(K().LIVE, String(Date.now()));
      return res.status(200).json({ ok: true });
    }
    if (action === 'away') {
      await kSet(K().LIVE, '0');
      return res.status(200).json({ ok: true });
    }
    if (action === 'logout') {
      await kSet(K().LIVE, '0');
      // esce solo questa finestra: le altre restano dentro (e con il prossimo segnale risultano di nuovo collegate)
      await kSet(K().LOCK, sessionsRec(sessionsOf(await kGet(K().LOCK)).filter((s) => s.token !== body.token)));
      return res.status(200).json({ ok: true });
    }

    if (action === 'list') {
      const all = await hGetAll(K().BOARDS);
      const rawPublic = await kGet(K().PUBLIC);
      let activeId = null;
      try {
        activeId = rawPublic ? JSON.parse(rawPublic).id : null;
      } catch {
        activeId = null;
      }
      const boards = Object.values(all)
        .map((r) => {
          try {
            const rec = JSON.parse(r);
            return { id: rec.id, name: rec.name, updatedAt: rec.updatedAt, hasBg: !!rec.bg };
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .sort((x, y) => x.updatedAt - y.updatedAt);
      return res.status(200).json({ boards, activeId, npcs: await listNpcs() });
    }

    // il master si sceglie la password: serve essere entrati da master e ridare quella di adesso
    if (action === 'masterPassword') {
      if (role !== 'master' || testRoom.getStore()) return res.status(403).json({ error: 'master_only' });
      if ((fails.get(ip) || []).filter((t) => Date.now() - t < 600_000).length >= 10) return res.status(429).json({ error: 'rate_limited' });
      if (!(await isMasterPassword(body.current))) {
        limited(fails, ip, 1000, 600_000);
        return res.status(403).json({ error: 'bad_password' });
      }
      const next = String(body.next || '');
      if (next.length < 8 || next.length > 100) return res.status(400).json({ error: 'weak_password' });
      if (isDev(next)) return res.status(400).json({ error: 'same_as_dev' });
      await setMasterPassword(next);
      // con la password nuova escono tutti gli altri accessi master: resta solo questo
      await kSet(K().LOCK, sessionsRec(sessionsOf(await kGet(K().LOCK)).filter((s) => s.token === body.token)));
      return res.status(200).json({ ok: true });
    }

    if (action === 'npcSave') {
      const src = body.npc && typeof body.npc === 'object' ? body.npc : {};
      const all = await hGetAll(K().NPC);
      let id = String(src.id || '');
      if (!Object.prototype.hasOwnProperty.call(all, id)) {
        if (Object.keys(all).length >= MAX_NPCS) return res.status(400).json({ error: 'too_many_npc' });
        id = 'npc_' + crypto.randomBytes(5).toString('hex');
      }
      const npc = cleanNpc(src, id);
      if (!npc.name) return res.status(400).json({ error: 'bad_request' });
      await hSet(K().NPC, id, JSON.stringify(npc));
      return res.status(200).json({ ok: true, npc, npcs: await listNpcs() });
    }

    if (action === 'npcList') {
      await seedNpcs();
      return res.status(200).json(await npcOverview());
    }

    if (action === 'npcGet') {
      const full = NPC_ID_RE.test(String(body.npcId || '')) ? await npcFull(String(body.npcId)) : null;
      return full ? res.status(200).json(full) : res.status(404).json({ error: 'not_found' });
    }

    // punti magia di un NPC tolti o aggiunti dalla lavagna: si parte da quelli attuali, o dal massimo se non sono mai stati toccati
    if (action === 'npcPm') {
      const id = String(body.npcId || '');
      const d = Math.round(num(body.d, -999, 999, 0));
      const full = NPC_ID_RE.test(id) ? await npcFull(id) : null;
      if (!full) return res.status(404).json({ error: 'not_found' });
      if (!d) return res.status(400).json({ error: 'bad_request' });
      const sheet = cleanSheet(full.sheet);
      sheet.pm = Math.min(9999, Math.max(0, (sheet.pm !== '' ? sheet.pm : sheet.pmMax !== '' ? sheet.pmMax : 0) + d));
      await hSet(K().NPCSHEET, id, JSON.stringify(sheet));
      return res.status(200).json({ ok: true, pm: sheet.pm });
    }

    // salva scheda e aspetto (crea l'NPC se non c'è ancora)
    if (action === 'npcSheetSave') {
      const src = body.npc && typeof body.npc === 'object' ? body.npc : {};
      const all = await hGetAll(K().NPC);
      let id = String(body.npcId || '');
      const old = Object.prototype.hasOwnProperty.call(all, id) ? parseJson(all[id]) : null;
      if (!old) {
        if (id) return res.status(404).json({ error: 'not_found' });
        if (Object.keys(all).length >= MAX_NPCS) return res.status(400).json({ error: 'too_many_npc' });
        id = 'npc_' + crypto.randomBytes(5).toString('hex');
      }
      const npc = cleanNpc({ ...(old || {}), ...src }, id);
      if (!npc.name) return res.status(400).json({ error: 'bad_request' });
      const sheet = cleanSheet(body.sheet);
      const raw = JSON.stringify(sheet);
      if (raw.length > MAX_SHEET_CHARS) return res.status(413).json({ error: 'too_large' });
      await hSet(K().NPC, id, JSON.stringify(npc));
      await hSet(K().NPCSHEET, id, raw);
      return res.status(200).json({ ok: true, npc });
    }

    // una pedina senza scheda diventa NPC: stesso aspetto, scheda vuota, agganciata a tutte le pedine con quel nome
    if (action === 'npcFromToken') {
      const name = text(body.name, 40).trim();
      const boards = Object.values(await hGetAll(K().BOARDS)).map(parseJson).filter(Boolean);
      const free = (t) => !t.pgId && !t.npcId && !t.sheet && String(t.name || '').trim() === name;
      const first = boards.flatMap((b) => b.tokens || []).find(free);
      if (!name || !first) return res.status(404).json({ error: 'not_found' });
      if (Object.keys(await hGetAll(K().NPC)).length >= MAX_NPCS) return res.status(400).json({ error: 'too_many_npc' });
      const id = 'npc_' + crypto.randomBytes(5).toString('hex');
      await hSet(K().NPC, id, JSON.stringify(cleanNpc(first, id)));
      for (const rec of boards) {
        if (!(rec.tokens || []).some(free)) continue;
        await saveBoard({ ...rec, tokens: rec.tokens.map((t) => (free(t) ? { ...t, sheet: id } : t)), mrev: (rec.mrev || 0) + 1, mw: 'altro' });
      }
      return res.status(200).json({ ok: true, id });
    }

    if (action === 'voiceList') {
      await seedNpcs();
      return res.status(200).json(await voiceList());
    }

    if (action === 'voiceSave') {
      let id = String(body.voiceId || '');
      const voice = cleanVoice(body.voice);
      const all = await hGetAll(K().NPCVOICE);
      if (NPC_ID_RE.test(id)) {
        if (!(await hGet(K().NPC, id))) return res.status(404).json({ error: 'not_found' });
      } else {
        if (!voice.name) return res.status(400).json({ error: 'bad_request' });
        if (!VOICE_ID_RE.test(id) || !all[id]) {
          if (Object.keys(all).filter((k) => VOICE_ID_RE.test(k)).length >= MAX_VOICES) return res.status(400).json({ error: 'too_many_voices' });
          id = 'vc_' + crypto.randomBytes(5).toString('hex');
        }
      }
      await hSet(K().NPCVOICE, id, JSON.stringify(voice));
      return res.status(200).json({ ok: true, id });
    }

    if (action === 'voiceDelete') {
      const id = String(body.voiceId || '');
      if (VOICE_ID_RE.test(id)) await hDel(K().NPCVOICE, id);
      return res.status(200).json({ ok: true });
    }

    if (action === 'voiceHook') {
      // nel sito vero i canali si gestiscono solo dalle Impostazioni (sviluppatore)
      if (!testRoom.getStore() && role !== 'dev') return res.status(403).json({ error: 'dev_only' });
      const url = String(body.url || '').trim();
      if (url && !HOOK_RE.test(url)) return res.status(400).json({ error: 'bad_hook' });
      await kSet(body.where === 'gen' ? K().NPCHOOKGEN : K().NPCHOOK, url);
      return res.status(200).json({ ok: true, custom: !!url });
    }

    if (action === 'voiceSay') {
      const content = text(body.content, 2000).trim();
      if (!content) return res.status(400).json({ error: 'bad_request' });
      const r = await voiceSay(req, String(body.voiceId || ''), content, body.where);
      return res.status(r.status).json(r.error ? { error: r.error, code: r.code } : { ok: true });
    }

    if (action === 'npcDelete') {
      const id = String(body.npcId || '');
      if (NPC_ID_RE.test(id)) {
        await hDel(K().NPC, id);
        await hDel(K().NPCSHEET, id);
        await hDel(K().NPCVOICE, id);
      }
      return res.status(200).json({ ok: true, npcs: await listNpcs() });
    }

    if (action === 'create') {
      const all = await hGetAll(K().BOARDS);
      if (Object.keys(all).length >= MAX_BOARDS) return res.status(400).json({ error: 'too_many' });
      const id = 'bd_' + crypto.randomBytes(5).toString('hex');
      const now = Date.now();
      const rec = {
        id,
        name: text(body.name, 60) || 'Lavagna ' + (Object.keys(all).length + 1),
        rev: 1,
        updatedAt: now,
        bg: null,
        grid: { ...DEFAULT_GRID },
        tokens: [],
        effects: [],
        drawings: [],
        turn: { order: [], active: '', round: 1 },
        fog: { on: false, strokes: [] },
        marks: [],
        symLabels: true,
      };
      await saveBoard(rec);
      if (!(await kGet(K().PUBLIC))) await publish(rec);
      return res.status(200).json({ id });
    }

    const rec = await getBoard(body.id);
    if (!rec) return res.status(404).json({ error: 'not_found' });

    // il master legge la lavagna completa (senza filtri della nebbia)
    if (action === 'get') return res.status(200).json({ ...publicOf(rec), mrev: rec.mrev || 0, mw: rec.mw || '' });

    // con più finestre del master: chi è rimasto indietro non sovrascrive le modifiche fatte in un'altra
    const win = /^[a-z0-9]{4,20}$/.test(String(body.win || '')) ? String(body.win) : 'altro';
    const writes = action === 'save' || action === 'setBg' || action === 'clearBg';
    if (writes && body.base !== undefined && rec.mw && rec.mw !== win && (rec.mrev || 0) !== Number(body.base)) {
      return res.status(409).json({ error: 'stale' });
    }
    const stamp = { mrev: (rec.mrev || 0) + 1, mw: win };

    if (action === 'save') {
      const st = body.state && typeof body.state === 'object' ? body.state : {};
      const next = {
        ...rec,
        name: text(st.name, 60) || rec.name,
        grid: cleanGrid(st.grid),
        tokens: keepNewer(cleanTokens(st.tokens), rec.tokens),
        effects: cleanEffects(st.effects),
        drawings: cleanDrawings(st.drawings),
        turn: cleanTurn(st.turn),
        fog: st.fog === undefined ? rec.fog || { on: false, strokes: [] } : cleanFog(st.fog),
        marks: st.marks === undefined ? rec.marks || [] : cleanMarks(st.marks),
        symLabels: st.symLabels === undefined ? rec.symLabels !== false : st.symLabels !== false,
        rev: rec.rev + 1,
        updatedAt: Date.now(),
        ...stamp,
      };
      if (JSON.stringify(next).length > MAX_STATE_CHARS) return res.status(413).json({ error: 'too_large' });
      await tickFxClock(rec, next);
      await saveBoard(next);
      await publishIfActive(next);
      return res.status(200).json({ ok: true, rev: next.rev, mrev: next.mrev });
    }

    if (action === 'setBg') {
      const image = String(body.image || '');
      if (!image.startsWith(JPEG_PREFIX)) return res.status(400).json({ error: 'bad_image' });
      if (image.length > MAX_IMG_CHARS) return res.status(413).json({ error: 'too_large' });
      const w = Math.round(num(body.w, 100, 8000, 0));
      const h = Math.round(num(body.h, 100, 8000, 0));
      if (!w || !h) return res.status(400).json({ error: 'bad_image' });
      await hSet(K().IMGS, rec.id, image);
      const next = { ...rec, bg: { v: Date.now(), w, h }, rev: rec.rev + 1, updatedAt: Date.now(), ...stamp };
      await saveBoard(next);
      await publishIfActive(next);
      return res.status(200).json({ ok: true, bg: next.bg, rev: next.rev, mrev: next.mrev });
    }

    if (action === 'clearBg') {
      await hDel(K().IMGS, rec.id);
      const next = { ...rec, bg: null, rev: rec.rev + 1, updatedAt: Date.now(), ...stamp };
      await saveBoard(next);
      await publishIfActive(next);
      return res.status(200).json({ ok: true, rev: next.rev, mrev: next.mrev });
    }

    if (action === 'activate') {
      await publish(rec);
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete') {
      await hDel(K().BOARDS, rec.id);
      await hDel(K().IMGS, rec.id);
      const rawPublic = await kGet(K().PUBLIC);
      let activeId = null;
      try {
        activeId = rawPublic ? JSON.parse(rawPublic).id : null;
      } catch {
        activeId = null;
      }
      if (activeId === rec.id) {
        const rest = await hGetAll(K().BOARDS);
        const first = Object.values(rest)[0];
        await publish(first ? JSON.parse(first) : null);
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'server_error' });
  }
}
