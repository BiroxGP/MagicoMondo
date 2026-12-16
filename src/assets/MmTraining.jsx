/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Addestramento (pagina del PG in Gioca): spendi punti avanzamento per alzare una skill, prendere un talent o
// una lista di incantesimi (uno scaglione alla volta), oppure per qualcosa a piacere. Si decide quanti giorni
// servono; i giorni passano con la data di gioco (la scrive il master su Discord o nell'app) e allo scadere
// il risultato finisce in scheda. I punti si tolgono subito e tornano indietro se si annulla.

import { MONTHS, fmtDate, fromAbs, validDate } from "./mmCalendar.js";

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
  ["talent", "🏅 Talent"],
  ["spell", "✨ Lista di incantesimi (uno scaglione)"],
  ["text", "✎ Altro (a piacere)"],
];
const ICON = { skill: "📘", talent: "🏅", spell: "✨", text: "✎" };
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (n) => String(r2(n)).replace(".", ",");
const pts = (n) => fmt(n) + " P.Av.";
const rid = () => "t_" + Math.random().toString(36).slice(2, 9);
const card = { background: "#fff", color: "#0f172a", border: "1px solid #cbd5e1", borderRadius: 12, boxShadow: "0 8px 20px rgba(0,0,0,.18)", padding: 16 };
const sub = { fontSize: 11, color: "#64748b" };
const btn = { padding: "6px 12px", borderRadius: 8, border: "1px solid #94a3b8", background: "#e2e8f0", color: "#0f172a", fontWeight: 700, fontSize: 12, cursor: "pointer" };
const btnMain = { ...btn, background: "#0f172a", color: "#fcd34d", borderColor: "#0f172a" };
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

// Applica un addestramento a una scheda. Restituisce { next, label } oppure { error }.
function applyOne(c, t, lib) {
  if (t.kind === "skill") return lib.mmBuy(c, { t: "skill", name: t.sel.name }, lib.mmCap(c));
  if (t.kind === "talent") return lib.mmBuy(c, { t: "talent", id: t.sel.id }, lib.mmCap(c));
  if (t.kind === "spell") {
    const list = lib.ba.find((x) => x.id === t.sel.listId);
    if (!list) return { error: "Lista non trovata" };
    const [kk, sk] = spellKeys(t.sel.which);
    const known = c[kk] || [];
    const ids = tierSpells(list, t.sel.tier).map((s) => s.id);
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

export default function MmTraining({ React, o, onChange, canEdit, room, lib }) {
  ReactRef = React;
  const { useEffect, useMemo, useRef, useState } = React;
  const { MmDecimal } = lib;
  const [now, setNow] = useState(null); // data di gioco: { y, m, d, abs, src, at }
  const [dInfo, setDInfo] = useState({ discord: false, syncError: "" });
  const [token, setToken] = useState(() => readToken(room));
  const [master, setMaster] = useState(false);
  const [pw, setPw] = useState("");
  const [askPw, setAskPw] = useState(false);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ kind: "skill", pick: "", text: "", cost: 1, days: 7, note: "" });
  const [setDt, setSetDt] = useState({ d: "", m: 1, y: "" });
  const [showDone, setShowDone] = useState(false);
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
    const cur = L.current;
    const due = (cur.trainings || []).filter((t) => t.status === "corso" && t.end <= now.abs);
    if (!due.length) return;
    let c = cur;
    const upd = {};
    for (const t of due) {
      const r = applyOne(c, t, lib);
      if (r && !r.error) {
        c = r.next;
        upd[t.id] = { status: "finito", doneAbs: now.abs, result: t.kind === "text" ? "Concluso — da segnare a mano in scheda: " + t.name : "In scheda: " + r.label, seen: false };
      } else upd[t.id] = { status: "finito", doneAbs: now.abs, result: "Concluso, ma non si applica da solo (" + ((r && r.error) || "non più valido") + "): " + t.name + " — da sistemare a mano o col master", seen: false, manual: true };
    }
    onChange({ ...c, trainings: (cur.trainings || []).map((t) => (upd[t.id] ? { ...t, ...upd[t.id] } : t)), updatedAt: Date.now() });
  }, [now && now.abs, list.map((t) => t.id + t.status + t.end).join(), canEdit]);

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
        return { key: n, name: n, cost, label: n + (r.error ? " — " + r.error : " · " + r.label.slice(r.label.indexOf(": ") + 2) + " · " + pts(cost)), bad: !!r.error || cost > have + 1e-9, sel: { name: n }, text: r.error ? "" : r.label };
      };
      return [
        { group: "Skill che hai", items: names.filter((n) => lib.mmSkillOwned(proj, n)).map(row).filter(Boolean) },
        { group: "Skill nuove", items: names.filter((n) => !lib.mmSkillOwned(proj, n)).map(row).filter(Boolean) },
      ];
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
  }, [o, f.kind]);
  const flat = opts.flatMap((g) => g.items);
  const pick = flat.find((x) => x.key === f.pick) || null;

  const isMagic = f.kind === "spell";
  const magicKey = pick && pick.magic;
  const price = f.kind === "text" ? r2(f.cost) : pick ? (isMagic ? r2(f.cost === "" || f.cost === undefined ? pick.cost : f.cost) : pick.cost) : 0;
  const haveMagic = isMagic && magicKey ? Number(o[magicKey]) || 0 : 0;
  const days = Math.max(0, Math.floor(Number(f.days) || 0));
  const target = f.kind === "text" ? f.text.trim() : pick ? pick.name : "";
  const funds = isMagic ? price <= haveMagic + 1e-9 : price <= have + 1e-9;
  const canStart = canEdit && !!now && !!target && days >= 1 && funds && (!pick || !pick.bad || isMagic);
  const magicName = (k) => (k === "advancementPointsMagicFlux" ? "Flusso" : k === "advancementPointsMagicEssence" ? "Essenza" : "");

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
      end: now.abs + days,
      note: f.note.trim().slice(0, 120),
      status: "corso",
    };
    const patch = isMagic ? { [magicKey]: r2(haveMagic - price) } : { advancementPoints: r2(have - price) };
    onChange({ ...o, ...patch, trainings: [...list, t], updatedAt: Date.now() });
    setF({ ...f, pick: "", text: "", note: "" });
    setMsg("");
  };
  const cancel = (t) => {
    if (!confirm("Annullare «" + t.name + "»?\n\nI punti spesi tornano indietro e l'addestramento sparisce dall'elenco.")) return;
    const back = t.pam ? { [t.pamKey]: r2((Number(o[t.pamKey]) || 0) + t.pam) } : { advancementPoints: r2(have + (t.pa || 0)) };
    onChange({ ...o, ...back, trainings: list.filter((x) => x.id !== t.id), updatedAt: Date.now() });
  };
  const patchT = (id, p) => onChange({ ...o, trainings: list.map((x) => (x.id === id ? { ...x, ...p } : x)), updatedAt: Date.now() });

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
  const saveDate = () => {
    const y = Number(setDt.y);
    const d = Number(setDt.d);
    if (!validDate(y, Number(setDt.m), d)) return setMsg("Data non valida.");
    call({ action: "dateSet", y, m: Number(setDt.m), d }).then((r) => {
      if (r.ok) {
        setNow(r.data.date);
        setMsg("");
      } else setMsg("Non sono riuscito a salvare la data.");
    });
  };

  const running = list.filter((t) => t.status === "corso").sort((a, b) => a.end - b.end);
  const finished = list.filter((t) => t.status === "finito").sort((a, b) => (b.doneAbs || 0) - (a.doneAbs || 0));
  const fresh = finished.filter((t) => !t.seen);
  const srcText = now ? (now.src === "discord" ? "letta dal canale Discord" : "impostata dal master") : "";

  return (
    <div style={{ ...card, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", borderBottom: "2px solid #0f172a", paddingBottom: 6 }}>
        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>🎓 Addestramento</h4>
        <div style={{ fontSize: 12, fontWeight: 700 }}>
          {now ? "📅 Oggi: " + fmtDate(now) : "📅 Data di gioco non ancora impostata"}
          {now && <span style={{ ...sub, fontWeight: 400 }}> · {srcText}</span>}
        </div>
      </div>

      <div style={{ ...sub, lineHeight: 1.45 }}>
        Spendi punti avanzamento per alzare una skill, prendere un talent o uno scaglione di una lista di incantesimi, e scegli quanti giorni servono. I punti si tolgono subito (tornano indietro se annulli). Passati i giorni di gioco il risultato entra in scheda da solo.
      </div>

      {fresh.map((t) => (
        <div key={t.id} role="status" style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", background: t.manual ? "#fef3c7" : "#ecfdf5", border: "2px solid " + (t.manual ? "#f59e0b" : "#10b981"), color: t.manual ? "#92400e" : "#065f46", borderRadius: 10, padding: "8px 10px", fontSize: 12, fontWeight: 800 }}>
          <span>🎓 Addestramento finito — {t.result}</span>
          <button type="button" style={{ ...btn, padding: "3px 9px" }} onClick={() => patchT(t.id, { seen: true })}>Ok</button>
        </div>
      ))}

      {/* in corso */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>In corso ({running.length})</div>
        {running.length === 0 && <div style={{ ...sub, fontStyle: "italic" }}>Nessun addestramento in corso.</div>}
        <div style={{ display: "grid", gap: 8 }}>
          {running.map((t) => {
            const total = Math.max(1, t.end - (t.startAbs || t.end));
            const left = now ? Math.max(0, t.end - now.abs) : null;
            const pct = now ? Math.min(100, Math.max(0, Math.round(((now.abs - (t.startAbs || 0)) / total) * 100))) : 0;
            return (
              <div key={t.id} style={{ border: "1px solid #cbd5e1", borderRadius: 10, padding: "8px 10px", background: "#f8fafc" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{ICON[t.kind]} {t.name}</div>
                    <div style={sub}>
                      {t.pam ? fmt(t.pam) + " P.Av. magici" + (magicName(t.pamKey) ? " (" + magicName(t.pamKey) + ")" : "") : pts(t.pa)} · {t.days} {t.days === 1 ? "giorno" : "giorni"} · finisce il {fmtDate(fromAbs(t.end))}
                      {t.note ? " · " + t.note : ""}
                    </div>
                  </div>
                  <div style={{ textAlign: "right", fontWeight: 900, fontSize: 13, whiteSpace: "nowrap", color: left === 0 ? "#047857" : "#92400e" }}>{left === null ? "—" : left === 0 ? "pronto" : "tra " + left + (left === 1 ? " giorno" : " giorni")}</div>
                </div>
                <div style={{ height: 6, background: "#e2e8f0", borderRadius: 4, margin: "6px 0" }}>
                  <div style={{ height: 6, width: pct + "%", background: "#f59e0b", borderRadius: 4 }} />
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {canEdit && <button type="button" style={{ ...btn, background: "#fee2e2", borderColor: "#fca5a5", color: "#991b1b" }} onClick={() => cancel(t)}>Annulla e riprendi i punti</button>}
                  {master && canEdit && (
                    <>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>Master — giorni:</span>
                      <span style={{ width: 64 }}>
                        <MmDecimal decimals={0} value={t.days} onChange={(v) => patchT(t.id, { days: Math.max(0, Math.floor(v)), end: (t.startAbs || 0) + Math.max(0, Math.floor(v)) })} className="" title="Cambia i giorni" />
                      </span>
                      <button type="button" style={btn} onClick={() => patchT(t.id, { end: now ? now.abs : t.end })} disabled={!now}>Completa ora</button>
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
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, pick: "", text: "", cost: e.target.value === "spell" ? "" : 1 })} style={field}>
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {f.kind !== "text" && (
          <select value={f.pick} onChange={(e) => setF({ ...f, pick: e.target.value, cost: f.kind === "spell" ? "" : f.cost })} style={field}>
            <option value="">{f.kind === "skill" ? "— scegli la skill —" : f.kind === "talent" ? "— scegli il talent —" : "— scegli la lista e lo scaglione —"}</option>
            {opts.map((g) =>
              g.group ? (
                <optgroup key={g.group} label={g.group}>
                  {g.items.map((x) => <option key={x.key} value={x.key} disabled={x.bad}>{x.label}</option>)}
                </optgroup>
              ) : (
                g.items.map((x) => <option key={x.key} value={x.key} disabled={x.bad}>{x.label}</option>)
              )
            )}
          </select>
        )}
        {f.kind === "spell" && flat.length === 0 && <div style={sub}>Non ci sono scaglioni da prendere: hai già tutto quello a cui la tua classe ha accesso.</div>}
        {f.kind === "spell" && <div style={sub}>Si offrono le liste a cui la classe ha accesso: quelle che non hai (1° scaglione) e lo scaglione successivo di quelle che hai.</div>}
        {f.kind === "text" && <input type="text" maxLength={120} value={f.text} placeholder="Cosa ti alleni a fare / imparare" onChange={(e) => setF({ ...f, text: e.target.value })} style={field} />}
        <input type="text" maxLength={120} value={f.note} placeholder="Note (maestro, luogo… facoltative)" onChange={(e) => setF({ ...f, note: e.target.value })} style={field} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
            Giorni
            <span style={{ width: 70 }}>
              <MmDecimal decimals={0} value={Number(f.days) || 0} onChange={(v) => setF({ ...f, days: v })} className="" title="Giorni di gioco necessari" />
            </span>
          </label>
          {(f.kind === "text" || isMagic) && (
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
        {!now && <div style={{ fontSize: 11, fontWeight: 700, color: "#b91c1c" }}>Il master deve ancora impostare la data di gioco: senza non si possono contare i giorni.</div>}
        {!canEdit && <div style={sub}>Per avviare un addestramento serve poter modificare la scheda.</div>}
        <button type="button" disabled={!canStart} onClick={start} style={{ ...btnMain, padding: 9, opacity: canStart ? 1 : 0.5, cursor: canStart ? "pointer" : "default" }}>
          Inizia l'addestramento
        </button>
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
                  {ICON[t.kind]} <strong>{t.name}</strong> <span style={sub}>— {t.doneAbs ? "finito il " + fmtDate(fromAbs(t.doneAbs)) : "finito"} · {t.result}</span>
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
        {master && (
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 800 }}>🔑 Master — data di gioco</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <input type="text" inputMode="numeric" maxLength={2} value={setDt.d} placeholder="giorno" onChange={(e) => setSetDt({ ...setDt, d: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 70 }} />
              <select value={setDt.m} onChange={(e) => setSetDt({ ...setDt, m: Number(e.target.value) })} style={{ ...field, width: 130 }}>
                {MONTHS.map((m, k) => <option key={m} value={k + 1}>{m}</option>)}
              </select>
              <input type="text" inputMode="numeric" maxLength={4} value={setDt.y} placeholder="anno" onChange={(e) => setSetDt({ ...setDt, y: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 80 }} />
              <button type="button" style={btnMain} onClick={saveDate}>Imposta la data</button>
            </div>
            <div style={sub}>
              Il calendario ha i dodici mesi di quello vero, senza anni bisestili (febbraio 28 giorni). La data a mano vale finché su Discord non arriva un messaggio più nuovo con una data (es. «11 dicembre 250»; se manca l'anno si usa quello già noto).
            </div>
            {dInfo.discord ? (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: "#047857", fontWeight: 700 }}>Discord collegato: la data si aggiorna da sola ogni minuto circa.</span>
                <button type="button" style={btn} onClick={() => loadDate(true)}>🔄 Leggi ora da Discord</button>
                {dInfo.syncError && <span style={{ fontSize: 11, color: "#b91c1c" }}>Ultimo tentativo non riuscito ({dInfo.syncError}).</span>}
              </div>
            ) : (
              <div style={{ ...sub, color: "#92400e" }}>Discord non è ancora collegato: la data si imposta qui a mano. Per leggerla da sola servono su Vercel le variabili DISCORD_BOT_TOKEN (bot con «Read Message History» e «Message Content») e DISCORD_DATE_CHANNEL_ID (il canale della data).</div>
            )}
          </div>
        )}
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>{msg}</div>}
      </div>
    </div>
  );
}
