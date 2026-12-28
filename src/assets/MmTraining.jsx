/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Addestramento (pagina del PG in Gioca): spendi punti avanzamento per alzare una skill, prendere un talent o
// una lista di incantesimi (uno scaglione alla volta), oppure per qualcosa a piacere. Si decide quanti giorni
// servono; i giorni passano con la data di gioco (la scrive il master su Discord o nell'app) e allo scadere
// il risultato finisce in scheda. I punti si tolgono subito e tornano indietro se si annulla.

import { fmtDate, fromAbs } from "./mmCalendar.js";
import { daysIn, trainDays, summarize } from "./mmRest.js";

// React e le funzioni della scheda (liste reali di skill, talent e incantesimi, costi) arrivano dal programma principale.
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const TIERS = [
  [1, 3, "1° scaglione (1-3)"],
  [4, 6, "2° scaglione (4-6)"],
  [7, 8, "3° scaglione (7-8)"],
  [9, 10, "4° scaglione (9-10)"],
];
const KINDS = [
  ["skill", "📘 Skill (+1, oppure nuova)"],
  ["proskill", "🛠 Proskill (nuova, oppure +1 grado)"],
  ["lang", "🗣 Lingua (nuova)"],
  ["talent", "🏅 Talent"],
  ["spell", "✨ Lista di incantesimi (uno scaglione)"],
  ["text", "✎ Altro (a piacere)"],
];
const ICON = { skill: "📘", proskill: "🛠", lang: "🗣", talent: "🏅", spell: "✨", text: "✎" };
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (n) => String(r2(n)).replace(".", ",");
const pts = (n) => fmt(n) + " P.Av.";
const rid = () => "t_" + Math.random().toString(36).slice(2, 9);

// Giorni che mancano a un addestramento. Non scendono da soli con la data: scendono solo con quello che il giocatore
// conferma quando la data cambia (può non essersi addestrato, o solo per un quarto o metà giornata).
// Gli addestramenti più vecchi avevano una data di fine fissa (`end`): per quelli si ricava dai giorni fino a oggi.
const EPS = 1e-9;
const leftOf = (t, now) => (t.left !== undefined && t.left !== null ? Number(t.left) : now ? Math.max(0, (t.end || 0) - now.abs) : null);
const card = { background: "#fff", color: "#0f172a", border: "1px solid #cbd5e1", borderRadius: 12, boxShadow: "0 8px 20px rgba(0,0,0,.18)", padding: 16 };
const sub = { fontSize: 11, color: "#64748b" };
const btn = { padding: "6px 12px", borderRadius: 8, border: "1px solid #94a3b8", background: "#e2e8f0", color: "#0f172a", fontWeight: 700, fontSize: 12, cursor: "pointer" };
const btnMain = { ...btn, background: "#0f172a", color: "#fcd34d", borderColor: "#0f172a" };
const DAY_PRESETS = [7, 15, 30, 60, 90];
// Incantesimi che dimezzano i tempi di apprendimento (dalle liste di Conoscenza arcana e Psicometria): si spuntano quando valgono per questo addestramento.
// ok(ctx) dice se si possono applicare: ctx = { kind, level } con level = livello a cui arriva la skill (null se non è una skill).
const HELPS = [
  ["imparare", "Imparare", "dimezza tutti i tempi (skill, proskill, lingue)", (c) => c.kind === "skill" || c.kind === "proskill" || c.kind === "lang" || c.kind === "text"],
  ["rapido", "Apprendimento rapido", "dimezza i tempi per le skill fino a 5", (c) => c.kind === "skill" && c.level !== null && c.level <= 5],
  ["psico", "Didattica psicometrica", "dimezza i tempi se ti alleni con materiali appartenuti a esperti", () => true],
];
const field = { width: "100%", boxSizing: "border-box", background: "#fff", border: "1px solid #94a3b8", borderRadius: 8, padding: "6px 8px", fontSize: 12, color: "#0f172a" };

const tokenKey = (room) => "mm_board_token" + (room ? "_" + room : "");
const readToken = (room) => {
  try {
    return sessionStorage.getItem(tokenKey(room)) || "";
  } catch {
    return "";
  }
};

// ---- cosa fa ogni tipo di addestramento sulla scheda ----
const spellKeys = (which) => (which === "s" ? ["secondaryKnownSpellIds", "secondarySelectedSpellListIds"] : ["knownSpellIds", "selectedSpellListIds"]);
const tierSpells = (list, tier) => list.spells.filter((s) => s.level >= TIERS[tier][0] && s.level <= TIERS[tier][1]);

const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// Applica un addestramento a una scheda. Restituisce { next, label } oppure { error }.
function applyOne(c, t, lib) {
  if (t.kind === "skill") return lib.mmBuy(c, { t: "skill", name: t.sel.name }, lib.mmCap(c));
  if (t.kind === "talent") return lib.mmBuy(c, { t: "talent", id: t.sel.id }, lib.mmCap(c));
  if (t.kind === "proskill") {
    // se nel frattempo è già in scheda sale di grado, altrimenti si aggiunge al 1°
    const ix = (c.proskills || []).findIndex((p) => sameName(p.name, t.sel.name));
    return lib.mmBuy(c, ix >= 0 ? { t: "pro", ix } : { t: "pro", name: t.sel.name }, lib.mmCap(c));
  }
  if (t.kind === "lang") return lib.mmBuy(c, { t: "lang", name: t.sel.name }, lib.mmCap(c));
  if (t.kind === "spell") {
    const list = lib.ba.find((x) => x.id === t.sel.listId);
    if (!list) return { error: "Lista non trovata" };
    const [kk, sk] = spellKeys(t.sel.which);
    const known = c[kk] || [];
    const ids = tierSpells(list, t.sel.tier).map((s) => s.id);
    if (ids.length && ids.every((x) => known.indexOf(x) >= 0)) return { error: "Ce l'hai già" };
    const sel = c[sk] || [];
    return {
      next: { ...c, [kk]: [...known, ...ids.filter((x) => known.indexOf(x) < 0)], [sk]: sel.indexOf(list.id) < 0 ? [...sel, list.id] : sel },
      label: list.name + ": " + TIERS[t.sel.tier][2],
    };
  }
  return { next: c, label: t.name };
}

// La scheda come sarà quando gli addestramenti in corso saranno finiti (serve per non contare due volte la stessa cosa).
function project(o, lib) {
  let c = o;
  for (const t of o.trainings || []) {
    if (t.status !== "corso") continue;
    const r = applyOne(c, t, lib);
    if (r && !r.error) c = r.next;
  }
  return c;
}

// Dove si tolgono i punti di un incantesimo: Sciamano e Sapiente hanno Flusso ed Essenza separati.
function magicField(c, list, lib) {
  if (!lib.mmSplitsMagic(c)) return "advancementPointsMagic";
  const realm = list.id === "sciamano_flussi_naturali" ? (c.flussiNaturaliRealm === "Essenza" ? "Essenza" : "Flusso") : list.realm.indexOf("Flusso") === 0 ? "Flusso" : "Essenza";
  return realm === "Flusso" ? "advancementPointsMagicFlux" : "advancementPointsMagicEssence";
}

// Gli scaglioni che mancano: per ogni lista a cui la classe ha accesso, quello subito dopo l'ultimo che ha.
function spellOptions(c, lib) {
  const out = [];
  const cls = [
    ["p", lib.ge.find((z) => z.id === c.primaryClassId)],
    ["s", c.secondaryClassId && c.secondaryClassId !== "none" ? lib.ge.find((z) => z.id === c.secondaryClassId) : null],
  ];
  const free = lib.kp(c);
  const done = new Set();
  for (const [which, cl] of cls) {
    if (!cl) continue;
    const [kk, sk] = spellKeys(which);
    const known = c[kk] || [];
    const sel = c[sk] || [];
    for (const list of lib.ba) {
      if (done.has(list.id) || !lib.Ca(list, cl)) continue;
      let tier = 0;
      while (tier < 4) {
        const sp = tierSpells(list, tier);
        const has = sp.some((s) => known.indexOf(s.id) >= 0) || (tier === 0 && sel.indexOf(list.id) >= 0);
        if (!has) break;
        tier++;
      }
      if (tier >= 4 || !tierSpells(list, tier).length) continue;
      done.add(list.id);
      const base = lib.Cn(cl);
      const baseOk = list.realm.indexOf("Flusso") === 0 ? base.fluxo : base.essenza;
      const isFree = tier === 0 && list.type === "Aperta" && (which === "s" ? free.secondaryFreeId : free.primaryFreeId) === null && known.length === 0 && !!baseOk;
      const cost = isFree ? 0 : tier === 0 ? (list.type === "Aperta" ? 1 : 2) : tier === 1 ? 2 : tier === 2 ? (list.type === "Aperta" ? 3 : 4) : 4;
      out.push({ key: list.id, list, which, tier, cost, field: magicField(c, list, lib), label: list.name + " — " + TIERS[tier][2] + (list.type === "Chiusa" ? " · chiusa" : "") });
    }
  }
  return out.sort((a, b) => a.list.name.localeCompare(b.list.name, "it"));
}

// Se la scheda cambia mentre ci si addestra (passaggio di livello, acquisti, master), gli addestramenti in corso si riallineano:
// - non si può più fare (proskill già al grado 3, talent o lingua già presi, tetto di livello…): annullato e punti restituiti;
// - ora costa di più (es. la skill è passata oltre il 10): si scala la differenza e i giorni si allungano in proporzione,
//   oppure, se i punti non bastano, si annulla e si restituisce quanto speso;
// - ora costa di meno: la differenza torna indietro.
// Restituisce { next, notes }; se non c'è niente da cambiare, next è la scheda stessa.
export function syncTrainings(o, lib) {
  const all = Array.isArray(o.trainings) ? o.trainings : [];
  const done = (t) => t.left !== undefined && t.left !== null && Number(t.left) <= EPS;
  let run = all.filter((t) => t.status === "corso" && t.kind !== "text");
  if (!run.length) return { next: o, notes: [] };
  run = [...run.filter(done), ...run.filter((t) => !done(t))]; // chi ha già finito i giorni prende il gradino che costa meno
  const upd = {};
  const back = {};
  const notes = [];
  let costs;
  const paid = (t) => Number(t.pa) || 0;
  const drop = (t, why) => {
    const field = t.pam ? t.pamKey : "advancementPoints";
    const amount = t.pam || paid(t);
    if (amount && field) back[field] = r2((back[field] || 0) + amount);
    const msg = "«" + t.name + "» annullato: " + why + (amount ? ". Ti ho ridato " + fmt(amount) + " P.Av." + (t.pam ? " magici." : "") : ".");
    upd[t.id] = { status: "finito", annullato: true, doneAbs: t.lastAbs || t.startAbs, result: msg, seen: false };
    notes.push(msg);
    run = run.filter((x) => x !== t);
  };
  for (;;) {
    let c = o;
    let bad = null;
    costs = new Map();
    for (const t of run) {
      const r = applyOne(c, t, lib);
      if (!r || r.error) {
        bad = [t, String((r && r.error) || "non è più possibile")];
        break;
      }
      if (t.kind !== "spell") costs.set(t, { cost: Math.max(0, r2(lib.mmCost(c, r.next))), label: r.label });
      c = r.next;
    }
    if (bad) {
      drop(bad[0], bad[1].charAt(0).toLowerCase() + bad[1].slice(1));
      continue;
    }
    const diff = [...costs].reduce((a, [t, x]) => a + x.cost - paid(t), 0);
    if (diff <= EPS || diff <= (Number(o.advancementPoints) || 0) + (back.advancementPoints || 0) + EPS) break;
    let worst = null;
    for (const [t, x] of costs) if (x.cost > paid(t) && (!worst || x.cost - paid(t) >= costs.get(worst).cost - paid(worst))) worst = t;
    drop(worst, "ora costa " + fmt(costs.get(worst).cost) + " P.Av. invece di " + fmt(paid(worst)) + " e non hai i punti per la differenza");
  }
  // più addestramenti sulla stessa cosa si scambiano i costi senza cambiare i giorni: conta il totale
  const key = (t) => t.kind + ":" + (t.kind === "lang" ? "" : t.kind === "talent" ? t.sel.id : String(t.sel.name || "").trim().toLowerCase());
  const total = {};
  for (const [t, x] of costs) total[key(t)] = (total[key(t)] || 0) + x.cost - paid(t);
  let spent = 0;
  for (const [t, x] of costs) {
    const p = {};
    const name = (t.kind === "skill" || t.kind === "proskill") && x.label ? x.label : t.name;
    if (name !== t.name) p.name = name;
    if (Math.abs(x.cost - paid(t)) > EPS) {
      p.pa = x.cost;
      spent += x.cost - paid(t);
      if (Math.abs(total[key(t)]) > EPS) {
        const days = Math.max(1, Math.round(paid(t) > 0 ? (Number(t.days) || 1) * (x.cost / paid(t)) : x.cost * lib.trainTime(o).per));
        const delta = days - (Number(t.days) || 0);
        p.days = days;
        if (t.left !== undefined && t.left !== null) p.left = Math.max(0, r2(Number(t.left) + delta));
        else p.end = (t.end || 0) + delta;
        const msg = "«" + name + "» ora costa " + fmt(x.cost) + " P.Av. invece di " + fmt(paid(t)) + ": " + (x.cost > paid(t) ? "ho scalato " + fmt(x.cost - paid(t)) + " in più" : "ti ho ridato " + fmt(paid(t) - x.cost)) + "; in tutto " + days + (days === 1 ? " giorno" : " giorni") + ".";
        p.adj = msg;
        notes.push(msg);
      }
    }
    if (Object.keys(p).length) upd[t.id] = p;
  }
  if (!Object.keys(upd).length) return { next: o, notes };
  const next = { ...o, trainings: all.map((t) => (upd[t.id] ? { ...t, ...upd[t.id] } : t)), updatedAt: Date.now() };
  for (const k of Object.keys(back)) next[k] = r2((Number(next[k]) || 0) + back[k]);
  if (Math.abs(spent) > EPS) next.advancementPoints = r2((Number(next.advancementPoints) || 0) - spent);
  return { next, notes };
}

export default function MmTraining({ React, o, onChange, canEdit, room, lib }) {
  ReactRef = React;
  const { useEffect, useMemo, useRef, useState } = React;
  const { MmDecimal } = lib;
  const [now, setNow] = useState(null); // data di gioco: { y, m, d, abs, src, at }
  const [dInfo, setDInfo] = useState({ discord: false, syncError: "" });
  const [rinfo, setRinfo] = useState({ log: [], assist: [] }); // recupero dei giorni passati e chi assiste chi
  const [offs, setOffs] = useState(null); // PG ufficiali tra cui scegliere chi assistere
  const [asSel, setAsSel] = useState("");
  const [asBusy, setAsBusy] = useState(false);
  const [asMsg, setAsMsg] = useState("");
  const [token, setToken] = useState(() => readToken(room));
  const [master, setMaster] = useState(false);
  const [pw, setPw] = useState("");
  const [askPw, setAskPw] = useState(false);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ kind: "skill", pick: "", text: "", cost: 1, days: 10, note: "", helps: [] });
  const [daysManual, setDaysManual] = useState(false); // la durata è stata scritta a mano: non si ricalcola più da sola
  const [help, setHelp] = useState(false);
  const [started, setStarted] = useState(""); // conferma scritta sotto il pulsante dopo «Inizia»
  const [showDone, setShowDone] = useState(false);
  const [attr, setAttr] = useState(""); // filtro per caratteristica nel menu delle skill
  const L = useRef(o);
  L.current = o;
  const list = Array.isArray(o.trainings) ? o.trainings : [];

  const call = (body) => lib.api("POST", "", { ...body, token }).then((r) => r);
  const loadDate = (sync) =>
    call({ action: "dateGet", sync: !!sync }).then((r) => {
      if (!r.ok) return r;
      setNow(r.data.date || null);
      setMaster(!!r.data.master);
      setDInfo({ discord: !!r.data.discord, syncError: r.data.syncError || "" });
      setRinfo({ log: r.data.log || [], assist: r.data.assist || [] });
      return r;
    });
  useEffect(() => {
    loadDate(false);
    const t = setInterval(() => loadDate(false), 60000);
    const onVis = () => !document.hidden && loadDate(false);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [token]);

  // ---- fine addestramento: il risultato finisce in scheda ----
  useEffect(() => {
    if (!canEdit || !now) return;
    const before = L.current;
    const cur = syncTrainings(before, lib).next;
    const running = (cur.trainings || []).filter((t) => t.status === "corso");
    const due = running.filter((t) => leftOf(t, now) <= EPS);
    const migr = running.filter((t) => (t.left === undefined || t.left === null) && due.indexOf(t) < 0); // vecchio formato: da oggi si conta con le risposte
    if (!due.length && !migr.length) {
      if (cur !== before) onChange(cur);
      return;
    }
    let c = cur;
    const upd = {};
    for (const t of migr) upd[t.id] = { left: leftOf(t, now), lastAbs: now.abs };
    for (const t of due) {
      const r = applyOne(c, t, lib);
      if (r && !r.error) {
        c = r.next;
        upd[t.id] = { left: 0, status: "finito", doneAbs: now.abs, result: t.kind === "text" ? "Concluso — da segnare a mano in scheda: " + t.name : "In scheda: " + r.label, seen: false };
      } else upd[t.id] = { left: 0, status: "finito", doneAbs: now.abs, result: "Concluso, ma non si applica da solo (" + ((r && r.error) || "non più valido") + "): " + t.name + " — da sistemare a mano o col master", seen: false, manual: true };
    }
    onChange({ ...c, trainings: (cur.trainings || []).map((t) => (upd[t.id] ? { ...t, ...upd[t.id] } : t)), updatedAt: Date.now() });
  }, [now && now.abs, list.map((t) => t.id + t.status + (t.left === undefined || t.left === null ? "e" + t.end : "l" + t.left)).join(), canEdit, o.updatedAt]);

  // ---- opzioni del modulo ----
  const proj = useMemo(() => project(o, lib), [o]);
  const cap = lib.mmCap(proj);
  const have = Number(o.advancementPoints) || 0;
  const opts = useMemo(() => {
    if (f.kind === "skill") {
      const names = lib.ct.filter((s) => s.id !== "lingue").map((s) => s.name).sort((a, b) => a.localeCompare(b, "it"));
      const row = (n) => {
        const r = lib.mmBuy(proj, { t: "skill", name: n }, cap);
        if (!r) return null;
        const cost = r.error ? null : lib.mmCost(proj, r.next);
        const a = lib.mmAttrOf(n);
        return { key: n, name: n, attr: a, cost, label: n + (a ? " (" + a + ")" : "") + (r.error ? " — " + r.error : " · " + r.label.slice(r.label.indexOf(": ") + 2) + " · " + pts(cost)), bad: !!r.error || cost > have + 1e-9, sel: { name: n }, text: r.error ? "" : r.label };
      };
      return [
        { group: "Skill che hai", items: names.filter((n) => lib.mmSkillOwned(proj, n)).map(row).filter(Boolean) },
        { group: "Skill nuove", items: names.filter((n) => !lib.mmSkillOwned(proj, n)).map(row).filter(Boolean) },
      ];
    }
    if (f.kind === "proskill") {
      const row = (key, name, b, label) => {
        const r = lib.mmBuy(proj, b, cap);
        const cost = r && !r.error ? lib.mmCost(proj, r.next) : null;
        return { key, name, cost: cost === null ? 1 : cost, label: label(r, cost), why: r && r.error, bad: !!(r && r.error), sel: { name }, text: r && !r.error ? r.label : "" };
      };
      const mine = (proj.proskills || []).map((p, ix) => row("p:" + p.name, p.name, { t: "pro", ix }, (r, cost) => p.name + (r.error ? " — " + r.error : " · grado " + (p.grade || 0) + " → " + ((p.grade || 0) + 1) + " · " + pts(cost))));
      const nm = f.text.trim().slice(0, 60);
      return [
        { group: "Proskill che hai", items: mine },
        { group: "Nuova", items: [row("__new", nm, { t: "pro", name: nm }, () => "➕ Proskill nuova (scrivi il nome)")] },
      ];
    }
    if (f.kind === "lang") {
      // una voce sola: il nome si scrive nel campo; il costo segue le regole (quelle di classe sono gratis)
      const nm = f.text.trim().slice(0, 40);
      const r = lib.mmBuy(proj, { t: "lang", name: nm || "__nuova" }, cap);
      const cost = r && !r.error ? lib.mmCost(proj, r.next) : 0;
      return [{ group: "", items: [{ key: "__lang", name: nm, cost, label: nm, why: r && r.error, bad: !!(r && r.error), sel: { name: nm }, text: nm ? "Lingua: " + nm : "" }] }];
    }
    if (f.kind === "talent") {
      const cn = [proj.primaryClassId, proj.secondaryClassId].map((id) => lib.ge.find((k) => k.id === id)).filter(Boolean).map((k) => k.name);
      const items = lib.lf
        .filter((x) => (!x.classRestriction || cn.indexOf(x.classRestriction) >= 0) && !(proj.talents || []).some((t) => t.id === x.id))
        .sort((a, b) => String(a.name).localeCompare(String(b.name), "it"))
        .map((x) => {
          const r = lib.mmBuy(proj, { t: "talent", id: x.id }, cap);
          if (!r) return null;
          const cost = r.error ? null : lib.mmCost(proj, r.next);
          return { key: x.id, name: x.name, cost, label: x.name + (r.error ? " — " + r.error : " · " + pts(cost)), bad: !!r.error || cost > have + 1e-9, sel: { id: x.id }, text: x.name };
        })
        .filter(Boolean);
      return [{ group: "", items }];
    }
    if (f.kind === "spell") {
      const items = spellOptions(proj, lib).map((s) => ({ key: s.key, name: s.label, cost: s.cost, magic: s.field, label: s.label + " · " + (s.cost ? fmt(s.cost) + " P.Av. magici" : "gratis"), bad: false, sel: { listId: s.list.id, tier: s.tier, which: s.which }, text: s.label, free: s.cost === 0 }));
      return [{ group: "", items }];
    }
    return [];
  }, [o, f.kind, f.kind === "proskill" || f.kind === "lang" ? f.text : ""]);
  const flat = opts.flatMap((g) => g.items);
  const pick = (f.kind === "lang" ? flat[0] : flat.find((x) => x.key === f.pick)) || null;

  const isMagic = f.kind === "spell";
  const locked = !!(lib.mmLocked && lib.mmLocked()); // il giocatore non cambia il costo degli incantesimi (lo decidono le regole)
  const magicKey = pick && pick.magic;
  const price = f.kind === "text" ? Math.max(0, r2(f.cost)) : pick ? (isMagic ? Math.max(0, r2(locked || f.cost === "" || f.cost === undefined ? pick.cost : f.cost)) : pick.cost) : 0;
  const haveMagic = isMagic && magicKey ? Number(o[magicKey]) || 0 : 0;
  const days = Math.max(0, Math.floor(Number(f.days) || 0));
  const target = f.kind === "text" ? f.text.trim() : pick ? pick.name : "";
  const funds = isMagic ? price <= haveMagic + 1e-9 : price <= have + 1e-9;
  // Durata di partenza: 10 giorni a punto speso (meno se hai qualcosa che li abbassa), arrotondata al giorno.
  const tt = lib.trainTime(o);
  const spentPts = isMagic ? price : price;
  const lvMatch = f.kind === "skill" && pick ? /→ (\d+)/.exec(pick.text || "") : null;
  const helpCtx = { kind: f.kind, level: f.kind === "skill" && pick ? (lvMatch ? Number(lvMatch[1]) : 0) : null };
  const helpsOn = HELPS.filter(([k, , , ok]) => (f.helps || []).indexOf(k) >= 0 && ok(helpCtx));
  const helpMult = Math.pow(0.5, helpsOn.length);
  const autoDays = Math.max(1, Math.round(spentPts * tt.per * helpMult));
  useEffect(() => {
    if (!daysManual && (pick || f.kind === "text") && Number(f.days) !== autoDays) setF((x) => ({ ...x, days: autoDays }));
  }, [autoDays, daysManual, f.pick, f.kind]);
  useEffect(() => { setDaysManual(false); }, [f.pick, f.kind]);
  const canStartBase = canEdit && !!now && !!target && funds && (!pick || !pick.bad || isMagic); // per una proskill nuova target è il nome scritto
  const canStart = canStartBase && days >= 1;
  // Perché il pulsante è spento (scritto sotto, dove si preme).
  const why = canStart ? "" : !canEdit ? "Sblocca la scheda con la password del PG (in cima alla pagina)." : !now ? "Il master deve ancora impostare la data di gioco." : !target ? (f.kind === "text" ? "Scrivi cosa vuoi addestrare." : f.kind === "lang" ? "Scrivi il nome della lingua." : f.kind === "proskill" && f.pick === "__new" ? "Scrivi il nome della nuova proskill." : "Scegli dal menu cosa vuoi addestrare.") : !funds ? "Punti insufficienti." : pick && pick.bad && !isMagic ? pick.why || pick.label : days < 1 ? "La durata è 0 giorni: scrivi almeno 1 giorno." : "";
  const magicName = (k) => (k === "advancementPointsMagicFlux" ? "Flusso" : k === "advancementPointsMagicEssence" ? "Essenza" : "");

  // Giorni di durata: di partenza 30, ma si cambiano a piacere (scorciatoie o numero scritto a mano).
  const setDays = (v) => { setDaysManual(true); setF((x) => ({ ...x, days: v })); };
  const edited = daysManual && days !== autoDays;
  const daysCtl = () => (
    <div className="mmdaysbox" style={{ border: "2px solid " + (edited ? "#0d9488" : "#f59e0b"), background: edited ? "#f0fdfa" : "#fffbeb", borderRadius: 10, padding: "8px 10px", display: "grid", gap: 6 }}>
      <style>{".mmdays input{width:100%;box-sizing:border-box;text-align:center;font-weight:800;font-size:18px;border:2px solid #0d9488;border-radius:8px;background:#fff;color:#0f172a;padding:4px 2px}"}</style>
      <div style={{ fontSize: 12, fontWeight: 800 }}>⏳ Durata: quanti giorni di gioco?</div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" style={{ ...btn, padding: "6px 11px", fontSize: 15 }} onClick={() => setDays(Math.max(1, days - 1))} aria-label="Un giorno in meno">−</button>
        <span className="mmdays" style={{ width: 76 }}>
          <MmDecimal decimals={0} value={Number(f.days) || 0} onChange={(v) => setDays(v)} className="" title="Giorni di gioco necessari (modificabile)" />
        </span>
        <button type="button" style={{ ...btn, padding: "6px 11px", fontSize: 15 }} onClick={() => setDays(days + 1)} aria-label="Un giorno in più">＋</button>
        <span style={{ fontSize: 12, fontWeight: 800 }}>giorni</span>
      </div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
        {DAY_PRESETS.map((n) => (
          <button key={n} type="button" style={days === n ? { ...btnMain, padding: "4px 10px" } : { ...btn, padding: "4px 10px" }} onClick={() => setDays(n)}>{n}</button>
        ))}
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, color: edited ? "#0f766e" : "#92400e" }}>
        {edited ? "Durata scelta a mano: " + days + (days === 1 ? " giorno" : " giorni") + " (calcolati: " + autoDays + ")." : "Calcolati: " + fmt(spentPts) + (spentPts === 1 ? " punto" : " punti") + " × " + fmt(tt.per) + " giorni a punto" + (helpsOn.length ? " × " + fmt(helpMult) + " (" + helpsOn.map((h) => h[1]).join(" + ") + ")" : "") + " = " + autoDays + (autoDays === 1 ? " giorno" : " giorni") + ". Cambiali pure se serve (numero, − e ＋, o scorciatoie)."}
      </div>
      <div style={{ display: "grid", gap: 3 }}>
        <div style={{ fontSize: 11, fontWeight: 800 }}>✨ Incantesimi che dimezzano i tempi (spunta quelli lanciati su di te):</div>
        {HELPS.map(([k, name, desc, ok]) => {
          const can = ok(helpCtx), on = (f.helps || []).indexOf(k) >= 0 && can;
          return (
            <label key={k} style={{ fontSize: 11, display: "flex", alignItems: "flex-start", gap: 6, opacity: can ? 1 : 0.5, cursor: can ? "pointer" : "default" }}>
              <input type="checkbox" checked={on} disabled={!can} onChange={(e) => setF((x) => ({ ...x, helps: e.target.checked ? [...(x.helps || []).filter((y) => y !== k), k] : (x.helps || []).filter((y) => y !== k) }))} />
              <span><strong>{name}</strong>: {desc}{can ? "" : " (non vale per questo addestramento)"}</span>
            </label>
          );
        })}
        {helpsOn.length > 1 && <div style={{ fontSize: 10, color: "#92400e" }}>Più incantesimi insieme si sommano (tempo × {fmt(helpMult)}): se non è così, correggi la durata a mano.</div>}
      </div>
      {edited && <button type="button" style={{ ...btn, padding: "3px 10px", justifySelf: "start" }} onClick={() => setDaysManual(false)}>↺ Rimetti il calcolo ({autoDays} gg)</button>}
      <div style={{ fontSize: 11, color: "#475569" }}>
        Di base {tt.base} giorni a punto{tt.src.length ? ": " + tt.src.map((s) => s.label + " " + s.text).join(" · ") + " → " + fmt(tt.per) + " gg a punto" : ". Nessun bonus che li abbassa."}
      </div>
    </div>
  );

  const start = () => {
    if (!canStart) return;
    const t = {
      id: rid(),
      kind: f.kind,
      name: f.kind === "text" ? f.text.trim().slice(0, 120) : pick.text || pick.name,
      sel: f.kind === "text" ? {} : pick.sel,
      pa: isMagic ? 0 : price,
      pam: isMagic ? price : 0,
      pamKey: isMagic ? magicKey : "",
      days,
      startAbs: now.abs,
      left: days, // giorni che mancano: scendono solo con le risposte del giocatore
      lastAbs: now.abs, // ultima data di gioco per cui il giocatore ha risposto
      note: f.note.trim().slice(0, 120),
      helps: helpsOn.map((h) => h[1]),
      status: "corso",
    };
    const patch = isMagic ? { [magicKey]: r2(haveMagic - price) } : { advancementPoints: r2(have - price) };
    onChange({ ...o, ...patch, trainings: [...list, t], updatedAt: Date.now() });
    setF({ ...f, pick: "", text: "", note: "", days: 10, helps: [] });
    setDaysManual(false);
    setStarted("✔ Addestramento avviato: «" + t.name + "», " + days + (days === 1 ? " giorno" : " giorni") + ". Lo trovi qui sopra, in «In corso».");
    setMsg("");
  };
  const cancel = (t) => {
    if (!confirm("Annullare «" + t.name + "»?\n\nI punti spesi tornano indietro e l'addestramento sparisce dall'elenco.")) return;
    const back = t.pam ? { [t.pamKey]: r2((Number(o[t.pamKey]) || 0) + t.pam) } : { advancementPoints: r2(have + (t.pa || 0)) };
    onChange({ ...o, ...back, trainings: list.filter((x) => x.id !== t.id), updatedAt: Date.now() });
  };
  // Giorni utili all'addestramento da quando il giocatore ha risposto: recupero pieno 1, mezzo ½, nessuno 0, e 0 se assisteva un altro PG.
  const pendingEff = (t) => (now && t.lastAbs !== undefined && t.lastAbs !== null ? r2(trainDays(rinfo, t.lastAbs, now.abs, o.id)) : 0);
  const myAssist = (rinfo.assist || []).find((a) => a && a.by === o.id && (a.until === null || a.until === undefined));
  const loadOffs = () => lib.officials().then((l) => setOffs((l || []).filter((x) => x.id !== o.id)));
  const nameOf = (id) => ((offs || []).find((x) => x.id === id) || {}).name || "un altro PG";
  const setAssist = (to) => {
    setAsBusy(true);
    setAsMsg("");
    lib.api("POST", "", { action: "assistSet", pgId: o.id, password: lib.getPw(), to }).then((r) => {
      setAsBusy(false);
      if (r.ok) {
        setRinfo((i) => ({ ...i, assist: r.data.assist || [] }));
        setAsSel("");
      } else setAsMsg(r.data && r.data.error === "already_healthy" ? "Quel PG non ha ferite: non serve assisterlo." : r.data && r.data.error === "no_date" ? "La data di gioco non è ancora impostata." : r.data && r.data.error === "bad_password" ? "Sblocca prima la scheda con la password del PG." : "Non sono riuscito a segnare l'assistenza.");
    });
  };
  const patchT = (id, p) => onChange({ ...o, trainings: list.map((x) => (x.id === id ? { ...x, ...p } : x)), updatedAt: Date.now() });
  // Risposta alla domanda «quanti giorni ti sei addestrato?»: si scala solo quella (al massimo i giorni passati).
  const [ans, setAns] = useState({}); // id addestramento → giorni risposti (assenza = non ancora risposto)
  const confirmDays = (t) => {
    const pend = pendingEff(t);
    const v = Math.min(pend, Math.max(0, r2(ans[t.id])));
    patchT(t.id, { left: Math.max(0, r2(leftOf(t, now) - v)), lastAbs: now.abs });
    setAns((a) => {
      const n = { ...a };
      delete n[t.id];
      return n;
    });
  };

  const doLogin = () =>
    lib.api("POST", "", { action: "login", password: pw }).then((r) => {
      if (r.ok && r.data.token) {
        try {
          sessionStorage.setItem(tokenKey(room), r.data.token);
        } catch {
          /* resta solo in memoria */
        }
        setToken(r.data.token);
        setAskPw(false);
        setPw("");
        setMsg("");
      } else setMsg(r.data && r.data.error === "bad_password" ? "Password master non corretta." : "Non sono riuscito ad accedere come master.");
    });

  const running = list.filter((t) => t.status === "corso").sort((a, b) => (leftOf(a, now) || 0) - (leftOf(b, now) || 0));
  const finished = list.filter((t) => t.status === "finito").sort((a, b) => (b.doneAbs || 0) - (a.doneAbs || 0));
  const fresh = finished.filter((t) => !t.seen);
  const srcText = now ? (now.src === "discord" ? "letta dal canale Discord" : "impostata dal master") : "";

  return (
    <div style={{ ...card, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", borderBottom: "2px solid #0f172a", paddingBottom: 6 }}>
        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
          🎓 Addestramento
          <button type="button" onClick={() => setHelp(!help)} aria-label="Come funziona l'addestramento" aria-expanded={help} title="Come funziona" style={{ width: 22, height: 22, borderRadius: "50%", border: "2px solid #0f172a", background: help ? "#0f172a" : "#fff", color: help ? "#fff" : "#0f172a", fontSize: 13, fontWeight: 900, lineHeight: 1, cursor: "pointer", padding: 0 }}>?</button>
        </h4>
        <div style={{ fontSize: 12, fontWeight: 700 }}>
          {now ? "📅 Oggi: " + fmtDate(now) : "📅 Data di gioco non ancora impostata"}
          {now && <span style={{ ...sub, fontWeight: 400 }}> · {srcText}</span>}
        </div>
      </div>

      <div style={{ ...sub, lineHeight: 1.45 }}>
        Spendi punti avanzamento per alzare una skill o una proskill, imparare una lingua, prendere un talent o uno scaglione di una lista di incantesimi, e scegli quanti giorni servono. I punti si tolgono subito (tornano indietro se annulli). A ogni cambio di data di gioco ti chiede quanti giorni ti sei davvero addestrato; finiti i giorni il risultato entra in scheda da solo.
      </div>

      {help && (
        <div style={{ border: "2px solid #0f172a", background: "#f8fafc", borderRadius: 10, padding: "10px 12px", display: "grid", gap: 8, fontSize: 12, lineHeight: 1.45 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>Come funziona l'addestramento</div>
          <div>
            <strong>Cosa puoi addestrare</strong>
            <ul style={{ margin: "2px 0 0", paddingLeft: 18 }}>
              <li>📘 <strong>Skill</strong>: +1 a una skill che hai oppure una skill nuova (vedi il passaggio, es. «Arco 1 → 2», e il costo).</li>
              <li>🛠 <strong>Proskill</strong>: +1 grado a una che hai (massimo 3) oppure una nuova. Costa 1 P.Av. e il grado sale a fine addestramento.</li>
              <li>🗣 <strong>Lingua</strong>: scrivi il nome. Le lingue di classe sono gratis, le altre costano P.Av. come in creazione.</li>
              <li>🏅 <strong>Talent</strong>: dall'elenco reale. Se mancano requisiti o punti la voce è grigia e dice perché.</li>
              <li>✨ <strong>Lista di incantesimi</strong>: solo ciò che ti manca, cioè le liste della tua classe che non hai (1° scaglione) e lo scaglione dopo di quelle che hai. Si paga in P.Av. magici.</li>
              <li>✎ <strong>Altro</strong>: scrivi tu cosa impari e il costo in P.Av.</li>
            </ul>
          </div>
          <div>
            <strong>Come si avvia</strong>: scegli cosa, aggiungi una nota se vuoi (maestro, luogo) e premi «Inizia l'addestramento»: parte subito e i punti si tolgono. Sopra il pulsante vedi quanti giorni di gioco servono: 10 a punto speso (meno se hai qualcosa che li abbassa: nella scheda dei poteri e degli effetti c'è «Tempo di addestramento»). Li puoi sempre cambiare (numero, − e ＋, o le scorciatoie 7, 15, 30, 60, 90) e rimettere il calcolo. Se hai sbagliato, «Annulla e riprendi i punti».
          </div>
          <div>
            <strong>Recupero e assistenza</strong>: il master scrive la data con «recupero pieno», «mezzo recupero» o «nessun recupero». I giorni utili all'addestramento sono interi, la metà o zero di conseguenza. Se in quei giorni assistevi un altro PG (riquadro «Assisti un altro PG») non ti addestri: zero giorni, e lui recupera ½ ferita in più al giorno.
          </div>
          <div>
            <strong>Il tempo</strong>: la data di gioco è quella che il master scrive su Discord o imposta nell'app (la vedi in home e qui sopra). Quando la data cambia, sotto l'addestramento compare la domanda «Quanti giorni ti sei davvero addestrato?»: rispondi con i giorni effettivi (anche ¼ o ½ giornata, o nessuno se eri in un dungeon o in viaggio) e premi «Conferma». Si scalano solo i giorni che confermi, mai in automatico. Se la data non è impostata non si può partire.
          </div>
          <div>
            <strong>Mentre ti alleni</strong>: sotto «In corso» vedi cosa stai facendo e quanti giorni mancano (anche con i decimali, es. 29,25). Puoi annullare: i punti tornano indietro. Puoi avere più addestramenti insieme.
          </div>
          <div>
            <strong>Quando finisce</strong>: skill, lingue, talent e incantesimi si aggiornano da soli sulla scheda e compare un avviso verde. Con «Altro» la scheda non cambia: l'avviso giallo ti ricorda di segnarlo a mano. Tutto resta in «Addestramenti conclusi».
          </div>
          <div>
            <strong>Se intanto la scheda cambia</strong> (passaggio di livello, acquisti): se quello che alleni ora costa di più si scala la differenza e i giorni si allungano; se i punti non bastano, o non si può più fare (es. proskill già al grado 3), l'addestramento si annulla e i punti tornano.
          </div>
          <div style={sub}>Per avviare serve poter modificare la scheda (sbloccala con la password del PG). Il master vede gli addestramenti di tutti dalla sua pagina e può correggerne i giorni o completarli.</div>
          <div><button type="button" style={btn} onClick={() => setHelp(false)}>Chiudi</button></div>
        </div>
      )}

      {fresh.map((t) => (
        <div key={t.id} role="status" style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", background: t.manual || t.annullato ? "#fef3c7" : "#ecfdf5", border: "2px solid " + (t.manual || t.annullato ? "#f59e0b" : "#10b981"), color: t.manual || t.annullato ? "#92400e" : "#065f46", borderRadius: 10, padding: "8px 10px", fontSize: 12, fontWeight: 800 }}>
          <span>{t.annullato ? "⚠ Addestramento annullato — " : "🎓 Addestramento finito — "}{t.result}</span>
          <button type="button" style={{ ...btn, padding: "3px 9px" }} onClick={() => patchT(t.id, { seen: true })}>Ok</button>
        </div>
      ))}

      {/* assistere un altro PG */}
      {now && (
        <div style={{ border: "1px solid #cbd5e1", borderRadius: 10, padding: "8px 10px", background: myAssist ? "#ecfdf5" : "#f8fafc", display: "grid", gap: 6 }}>
          {myAssist ? (
            <>
              <div style={{ fontSize: 12, fontWeight: 800 }}>🤝 Stai assistendo {offs ? nameOf(myAssist.to) : "un altro PG"} dal {fmtDate(fromAbs(myAssist.from))}</div>
              <div style={sub}>Finché lo assisti non ti addestri (i giorni non scalano) e lui recupera ½ ferita in più al giorno. Finisce da sola quando è guarito.</div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" style={btn} disabled={!canEdit || asBusy} onClick={() => setAssist("")}>Smetti di assistere</button>
                {!offs && <button type="button" style={btn} onClick={loadOffs}>Mostra chi</button>}
                {!canEdit && <span style={sub}>Sblocca la scheda per modificare.</span>}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 12, fontWeight: 800 }}>🤝 Assisti un altro PG</div>
              <div style={sub}>Chi viene assistito recupera ½ ferita in più al giorno. Mentre assisti non ti addestri: i tuoi giorni di addestramento non scalano. Quando il PG assistito è guarito (nessuna ferita) l'assistenza finisce da sola e torni ad addestrarti.</div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {offs === null ? (
                  <button type="button" style={btn} onClick={loadOffs}>Scegli chi assistere…</button>
                ) : (
                  <>
                    <select value={asSel} onChange={(e) => setAsSel(e.target.value)} style={{ ...field, flex: 1, minWidth: 150 }}>
                      <option value="">— scegli il PG —</option>
                      {offs.map((x) => (
                        <option key={x.id} value={x.id}>{x.name}{x.player ? " (" + x.player + ")" : ""}</option>
                      ))}
                    </select>
                    <button type="button" style={btnMain} disabled={!canEdit || !asSel || asBusy} onClick={() => setAssist(asSel)}>Assisti</button>
                  </>
                )}
                {!canEdit && <span style={sub}>Sblocca la scheda per modificare.</span>}
              </div>
            </>
          )}
          {asMsg && <div style={{ fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>{asMsg}</div>}
        </div>
      )}

      {/* in corso */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>In corso ({running.length})</div>
        {running.length === 0 && <div style={{ ...sub, fontStyle: "italic" }}>Nessun addestramento in corso.</div>}
        <div style={{ display: "grid", gap: 8 }}>
          {running.map((t) => {
            const total = Math.max(1, Number(t.days) || 1);
            const left = leftOf(t, now);
            const pend = pendingEff(t);
            const raw = now && t.lastAbs !== undefined && t.lastAbs !== null ? Math.max(0, now.abs - t.lastAbs) : 0;
            const sm = summarize(daysIn(rinfo, t.lastAbs, now ? now.abs : 0, o.id));
            const pct = left === null ? 0 : Math.min(100, Math.max(0, Math.round(((total - left) / total) * 100)));
            const answered = ans[t.id] !== undefined;
            const setAnswer = (v) => setAns((a) => ({ ...a, [t.id]: Math.min(pend, Math.max(0, r2(v))) }));
            return (
              <div key={t.id} style={{ border: "1px solid #cbd5e1", borderRadius: 10, padding: "8px 10px", background: "#f8fafc" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{ICON[t.kind]} {t.name}</div>
                    <div style={sub}>
                      {t.pam ? fmt(t.pam) + " P.Av. magici" + (magicName(t.pamKey) ? " (" + magicName(t.pamKey) + ")" : "") : pts(t.pa)} · {t.days} {t.days === 1 ? "giorno" : "giorni"} in tutto
                      {t.helps && t.helps.length ? " · con " + t.helps.join(" e ") : ""}
                      {t.note ? " · " + t.note : ""}
                    </div>
                  </div>
                  <div style={{ textAlign: "right", fontWeight: 900, fontSize: 13, whiteSpace: "nowrap", color: left !== null && left <= EPS ? "#047857" : "#92400e" }}>{left === null ? "—" : left <= EPS ? "pronto" : "mancano " + fmt(left) + (left === 1 ? " giorno" : " giorni")}</div>
                </div>
                {t.adj && <div style={{ fontSize: 11, fontWeight: 700, color: "#92400e", marginTop: 4 }}>⚠ {t.adj}</div>}
                <div style={{ height: 6, background: "#e2e8f0", borderRadius: 4, margin: "6px 0" }}>
                  <div style={{ height: 6, width: pct + "%", background: "#f59e0b", borderRadius: 4 }} />
                </div>
                {raw > 0 && pend <= 0 && (
                  <div style={{ ...sub, border: "1px dashed #94a3b8", borderRadius: 8, padding: "5px 8px", margin: "6px 0" }}>
                    Dal {fmtDate(fromAbs(t.lastAbs))} a oggi sono passati {raw} {raw === 1 ? "giorno" : "giorni"} ma non contano per l'addestramento ({[sm.none ? sm.none + " senza recupero" : "", sm.assisting ? sm.assisting + " passati ad assistere un altro PG" : "", sm.half ? sm.half + " a mezzo recupero" : ""].filter(Boolean).join(", ")}).
                  </div>
                )}
                {pend > 0 && (
                  <div style={{ border: "2px solid #b45309", background: "#fffbeb", borderRadius: 10, padding: 8, margin: "6px 0", display: "grid", gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 800 }}>
                      La data di gioco è passata da {fmtDate(fromAbs(t.lastAbs))} a {fmtDate(now)} ({raw} {raw === 1 ? "giorno" : "giorni"}{sm.full + sm.half + sm.none > 0 ? ": " + [sm.full ? sm.full + " a recupero pieno" : "", sm.half ? sm.half + " a mezzo recupero (valgono ½)" : "", sm.none ? sm.none + " senza recupero (non valgono)" : "", sm.assisting ? sm.assisting + " passati ad assistere (non valgono)" : ""].filter(Boolean).join(", ") : ""}). Giorni utili all'addestramento: {fmt(pend)}. Quanti ti sei davvero addestrato?
                    </div>
                    <div style={sub}>Se eri in un dungeon, in viaggio o hai fatto solo parte della giornata, scrivi meno (anche ¼ o ½ giorno). Si scala solo quello che confermi.</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ width: 72 }}>
                        <MmDecimal decimals={2} value={answered ? ans[t.id] : 0} onChange={setAnswer} className="" title="Giorni di addestramento effettivi" />
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700 }}>giorni</span>
                      <button type="button" style={btn} disabled={!canEdit} onClick={() => setAnswer(0)}>Nessuno</button>
                      {pend >= 1 && <button type="button" style={btn} disabled={!canEdit} onClick={() => setAnswer(0.25)}>¼</button>}
                      {pend >= 1 && <button type="button" style={btn} disabled={!canEdit} onClick={() => setAnswer(0.5)}>½</button>}
                      <button type="button" style={btn} disabled={!canEdit} onClick={() => setAnswer(pend)}>Tutti ({fmt(pend)})</button>
                    </div>
                    <div>
                      <button type="button" disabled={!canEdit || !answered} onClick={() => confirmDays(t)} style={{ ...btnMain, padding: "7px 12px", opacity: canEdit && answered ? 1 : 0.5, cursor: canEdit && answered ? "pointer" : "default" }}>
                        Conferma{answered ? " (" + fmt(ans[t.id]) + (ans[t.id] === 1 ? " giorno)" : " giorni)") : ""}
                      </button>
                      {!canEdit && <span style={{ ...sub, marginLeft: 8 }}>Sblocca la scheda per rispondere.</span>}
                    </div>
                  </div>
                )}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {canEdit && <button type="button" style={{ ...btn, background: "#fee2e2", borderColor: "#fca5a5", color: "#991b1b" }} onClick={() => cancel(t)}>Annulla e riprendi i punti</button>}
                  {master && canEdit && (
                    <>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>Master — giorni:</span>
                      <span style={{ width: 64 }}>
                        <MmDecimal decimals={0} value={t.days} onChange={(v) => { const nd = Math.max(0, Math.floor(v)); patchT(t.id, { days: nd, left: Math.max(0, r2(nd - (total - (left || 0)))), lastAbs: t.lastAbs !== undefined && t.lastAbs !== null ? t.lastAbs : now ? now.abs : t.lastAbs }); }} className="" title="Cambia i giorni totali (quelli già fatti restano)" />
                      </span>
                      <button type="button" style={btn} onClick={() => patchT(t.id, { left: 0 })} disabled={!now}>Completa ora</button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* nuovo */}
      <div style={{ border: "2px solid #f59e0b", background: "#fef3c7", borderRadius: 10, padding: 10, display: "grid", gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 800 }}>Nuovo addestramento</div>
        <select value={f.kind} onChange={(e) => { setStarted(""); setF({ ...f, kind: e.target.value, pick: "", text: "", cost: e.target.value === "spell" ? "" : 1 }); }} style={field}>
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {f.kind === "skill" && <lib.MmAttrChips names={flat.map((x) => x.name)} value={attr} onChange={setAttr} />}
        {f.kind !== "text" && f.kind !== "lang" && (
          <select value={f.pick} onChange={(e) => { setStarted(""); setF({ ...f, pick: e.target.value, cost: f.kind === "spell" ? "" : f.cost }); }} style={field}>
            <option value="">{f.kind === "skill" ? "— scegli la skill" + (attr ? " (" + attr + ")" : "") + " —" : f.kind === "proskill" ? "— scegli la proskill —" : f.kind === "talent" ? "— scegli il talent —" : "— scegli la lista e lo scaglione —"}</option>
            {opts.map((g) =>
              g.group ? (
                <optgroup key={g.group} label={g.group}>
                  {g.items.filter((x) => f.kind !== "skill" || !attr || x.attr === attr || x.key === f.pick).map((x) => <option key={x.key} value={x.key} disabled={x.bad}>{x.label}</option>)}
                </optgroup>
              ) : (
                g.items.map((x) => <option key={x.key} value={x.key} disabled={x.bad}>{x.label}</option>)
              )
            )}
          </select>
        )}
        {f.kind === "proskill" && f.pick === "__new" && <input type="text" maxLength={60} value={f.text} placeholder="Nome della nuova proskill" onChange={(e) => { setStarted(""); setF({ ...f, text: e.target.value }); }} style={field} />}
        {f.kind === "lang" && <input type="text" maxLength={40} value={f.text} placeholder="Nome della lingua" onChange={(e) => { setStarted(""); setF({ ...f, text: e.target.value }); }} style={field} />}
        {f.kind === "lang" && <div style={sub}>Le lingue date dalla classe sono gratis; oltre quelle si pagano in P.Av. (la prima 1, la seconda ½ in più, poi ¼ l'una).</div>}
        {f.kind === "spell" && flat.length === 0 && <div style={sub}>Non ci sono scaglioni da prendere: hai già tutto quello a cui la tua classe ha accesso.</div>}
        {f.kind === "spell" && <div style={sub}>Si offrono le liste a cui la classe ha accesso: quelle che non hai (1° scaglione) e lo scaglione successivo di quelle che hai.</div>}
        {f.kind === "text" && <input type="text" maxLength={120} value={f.text} placeholder="Cosa ti alleni a fare / imparare" onChange={(e) => setF({ ...f, text: e.target.value })} style={field} />}
        <input type="text" maxLength={120} value={f.note} placeholder="Note (maestro, luogo… facoltative)" onChange={(e) => setF({ ...f, note: e.target.value })} style={field} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {(f.kind === "text" || (isMagic && !locked)) && (
            <label style={{ fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
              {isMagic ? "Costo P.Av. magici" : "Costo P.Av."}
              <span style={{ width: 70 }}>
                <MmDecimal decimals={2} value={isMagic && f.cost === "" ? (pick ? pick.cost : 0) : Number(f.cost) || 0} onChange={(v) => setF({ ...f, cost: v })} className="" title="Punti da spendere" />
              </span>
            </label>
          )}
          <div style={{ fontSize: 12, fontWeight: 800 }}>
            {pick || f.kind === "text" ? "Costo: " + (isMagic ? fmt(price) + " P.Av. magici" : pts(price)) : ""}
          </div>
        </div>
        <div style={sub}>
          Disponibili: {pts(have)}
          {isMagic && magicKey ? " · magici" + (magicName(magicKey) ? " " + magicName(magicKey) : "") + ": " + fmt(haveMagic) : isMagic ? " · magici: " + fmt((Number(o.advancementPointsMagic) || 0) + (Number(o.advancementPointsMagicFlux) || 0) + (Number(o.advancementPointsMagicEssence) || 0)) : ""}
          {!funds && target ? " — punti insufficienti" : ""}
        </div>
        {daysCtl()}
        <button type="button" disabled={!canStart} onClick={start} style={{ ...btnMain, padding: 9, opacity: canStart ? 1 : 0.5, cursor: canStart ? "pointer" : "default" }}>
          Inizia l'addestramento{canStart ? " (" + (isMagic ? fmt(price) + " P.Av. magici" : pts(price)) + " · " + days + (days === 1 ? " giorno)" : " giorni)") : ""}
        </button>
        {started && !target ? (
          <div role="status" style={{ background: "#ecfdf5", border: "2px solid #10b981", color: "#065f46", borderRadius: 10, padding: "8px 10px", fontSize: 12, fontWeight: 800 }}>{started}</div>
        ) : (
          why && <div style={{ fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>{why}</div>
        )}
      </div>

      {/* concluse */}
      {finished.length > 0 && (
        <div>
          <button type="button" style={{ ...btn, background: "transparent", border: 0, padding: 0, color: "#475569", textDecoration: "underline" }} onClick={() => setShowDone(!showDone)}>
            {showDone ? "Nascondi" : "Mostra"} gli addestramenti conclusi ({finished.length})
          </button>
          {showDone && (
            <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
              {finished.slice(0, 30).map((t) => (
                <div key={t.id} style={{ fontSize: 12, borderBottom: "1px solid #e2e8f0", padding: "3px 0" }}>
                  {ICON[t.kind]} <strong>{t.name}</strong> <span style={sub}>— {(t.annullato ? "annullato" : "finito") + (t.doneAbs && !t.annullato ? " il " + fmtDate(fromAbs(t.doneAbs)) : "")} · {t.result}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* master */}
      <div style={{ borderTop: "1px dashed #cbd5e1", paddingTop: 10, display: "grid", gap: 8 }}>
        {!master && !askPw && (
          <div>
            <button type="button" style={btn} onClick={() => setAskPw(true)}>🔑 Sono il master</button>
          </div>
        )}
        {!master && askPw && (
          <div style={{ display: "flex", gap: 6 }}>
            <input type="password" value={pw} placeholder="Password master" onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doLogin()} style={field} />
            <button type="button" style={btnMain} onClick={doLogin}>Entra</button>
            <button type="button" style={btn} onClick={() => setAskPw(false)}>×</button>
          </div>
        )}
        {master && <div style={sub}>🔑 Sei collegato come master. La data di gioco si imposta dalla pagina Master (menu → Master).</div>}
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>{msg}</div>}
      </div>
    </div>
  );
}
