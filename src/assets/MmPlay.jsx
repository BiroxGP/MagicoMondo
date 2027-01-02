/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Strumenti della modalità «Gioco» della lavagna (solo master): menu rapido col tasto destro, movimento mentre si
// trascina, iniziativa dei PNG, gruppo (aree e tiri salvezza) e diario del combattimento.
import { STATES, GRADES, ACTION_MOD, DROPS, worstIx, sheetIdOf } from "./MmFight.jsx";

// React arriva dal programma principale (una seconda copia non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const panel = { background: "rgba(15,23,42,0.98)", border: "1px solid #475569", borderRadius: 12, padding: 8, color: "#e2e8f0", display: "flex", flexDirection: "column", gap: 6, boxShadow: "0 8px 24px rgba(0,0,0,0.6)", textAlign: "left" };
const btn = { padding: "5px 9px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fcd34d", fontWeight: 700, fontSize: 11, cursor: "pointer" };
const btnOn = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const item = { ...btn, textAlign: "left", fontSize: 12, padding: "7px 9px" };
const field = { boxSizing: "border-box", background: "#020617", border: "1px solid #475569", borderRadius: 8, padding: "5px 7px", fontSize: 12, color: "#e2e8f0", minWidth: 0 };
const row = { display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" };
const lab = { fontSize: 11, fontWeight: 800, color: "#94a3b8" };
const note = { fontSize: 11, color: "#94a3b8", lineHeight: 1.4 };
const head = { fontSize: 13, fontWeight: 800, color: "#fde68a", overflowWrap: "anywhere" };

const TS_TYPES = [["tsRiflesso", "TS Riflessi"], ["tsGenerale", "TS Fisico"], ["tsVeleni", "TS Veleni"], ["tsMalattie", "TS Malattie"], ["tsMagico", "TS Magico"], ["tsMistico", "TS Mistico"]];
const stateOf = (k) => STATES.find((s) => s[0] === k);
const nameOf = (t) => t.name || "Pedina";
const has = (v) => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

// ---- pressione lunga (tablet e telefono): come il tasto destro ----
export function longPress(e, fn) {
  if (e.pointerType === "mouse") return;
  const x = e.clientX;
  const y = e.clientY;
  const stop = () => {
    clearTimeout(timer);
    window.removeEventListener("pointermove", move, true);
    for (const n of ["pointerup", "pointercancel", "pointerdown"]) window.removeEventListener(n, stop, true);
  };
  const move = (ev) => Math.hypot(ev.clientX - x, ev.clientY - y) > 8 && stop();
  const timer = setTimeout(() => {
    stop();
    window.getSelection()?.removeAllRanges(); // se il telefono ha già iniziato a selezionare, si annulla
    fn();
  }, 500);
  window.addEventListener("pointermove", move, true);
  for (const n of ["pointerup", "pointercancel", "pointerdown"]) window.addEventListener(n, stop, true);
}

// ---- movimento mentre si trascina una pedina ----
export function MoveLine({ React, token, x, y, grid, zoom, w, h: height, fmt }) {
  ReactRef = React;
  const gs = grid.size;
  let nx = x;
  let ny = y;
  if (grid.snap && grid.show) {
    const st = gs * Math.min(1, token.size);
    nx = Math.round((x - grid.ox) / st) * st + grid.ox;
    ny = Math.round((y - grid.oy) / st) * st + grid.oy;
  }
  const squares = Math.hypot(nx - token.x, ny - token.y) / gs;
  if (squares < 0.05) return null;
  const dist = squares * grid.scale;
  const mov = Number(token.mov) || 0;
  const color = !mov ? "#f8fafc" : dist <= mov + 0.05 ? "#22c55e" : "#ef4444";
  const half = (gs * token.size) / 2;
  const a = [token.x + half, token.y + half];
  const b = [nx + half, ny + half];
  const fs = Math.max(14, 16 / zoom);
  const text = squares.toFixed(1) + " q · " + fmt(Math.round(dist * 10) / 10) + " " + grid.unit + (mov ? " / " + fmt(mov) + " " + grid.unit : "");
  return (
    <svg width={w} height={height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", zIndex: 40, overflow: "visible" }}>
      <circle cx={a[0]} cy={a[1]} r={half} fill="none" stroke={color} strokeWidth={Math.max(2, 2 / zoom)} strokeDasharray="6 4" />
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={Math.max(3, 3 / zoom)} strokeDasharray="9 6" />
      <text x={b[0]} y={b[1] - half - fs * 0.6} textAnchor="middle" fontSize={fs} fontWeight={800} fill={color} stroke="#0f172a" strokeWidth={Math.max(3, 4 / zoom)} paintOrder="stroke">{text}</text>
    </svg>
  );
}

// ---- punti magia dal menu rapido ----
// PG: la modifica va nella posta della scheda, che la applica da sola quando è aperta e sbloccata.
// PNG con scheda: si scrive sulla scheda. Senza scheda, o con più pedine della stessa scheda: ogni pedina ha i suoi (campo gm, solo master).
const two = (n) => Math.round(n * 100) / 100;
const show = (n) => String(two(n)).replace(".", ",");
function Pm({ React, token, tokens, npcs, call, load, onPatch, log }) {
  const { useEffect, useRef, useState } = React;
  const [qty, setQty] = useState("1");
  const [pools, setPools] = useState(null); // PG
  const [sheet, setSheet] = useState(null); // PNG con scheda
  const [st, setSt] = useState("");
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  const sid = sheetIdOf(token, npcs);
  const gmPm = token.gm && token.gm.pm;
  const own = !token.pgId && (!sid || has(gmPm) || tokens.filter((t) => sheetIdOf(t, npcs) === sid).length > 1);
  const read = () => {
    if (token.pgId) return load(token.pgId).then((l) => live.current && (l ? setPools(l) : setSt("Scheda non letta: riprova."))).catch(() => live.current && setSt("Scheda non letta: riprova."));
    if (sid) return call({ action: "npcGet", npcId: sid }).then((r) => live.current && (r.ok ? setSheet(r.data.sheet || {}) : setSt("Scheda non letta: riprova."))).catch(() => live.current && setSt("Scheda non letta: riprova."));
    return Promise.resolve();
  };
  useEffect(() => {
    live.current = true;
    read();
    const t = token.pgId ? setInterval(read, 8000) : 0; // così si vede quando la scheda del giocatore li ha presi
    return () => {
      live.current = false;
      clearInterval(t);
    };
  }, [token.pgId, sid]);
  const n = two(Math.min(999, Math.max(0, Number(String(qty).replace(",", ".")) || 0)));
  const send = (body, line, done) => {
    setBusy(true);
    setSt("");
    call(body).then((r) => {
      if (r.ok && log) log([line]);
      if (!live.current) return undefined;
      if (!r.ok) return setSt(r.data && r.data.error === "too_many" ? "Troppe modifiche in attesa: la scheda del PG va aperta e sbloccata." : "Non salvato: riprova.");
      return done(r);
    }).catch(() => live.current && setSt("Non salvato: riprova.")).then(() => live.current && setBusy(false));
  };
  const text = (d, label, now) => "✨ " + nameOf(token) + ": " + (d > 0 ? "+" : "−") + show(Math.abs(d)) + " " + label + " (ora " + show(now) + ")";
  const sheetPm = sheet ? (has(sheet.pm) ? Number(sheet.pm) : has(sheet.pmMax) ? Number(sheet.pmMax) : null) : null;
  const rows = token.pgId
    ? (pools || []).map((p) => ({ ...p, go: (d) => {
      const to = d < 0 ? Math.max(0, p.cur + d) : Math.max(p.cur, Math.min(p.max, p.cur + d));
      send({ action: "pmGive", pg: token.pgId, k: p.k, d }, text(d, p.label, to), read);
    } }))
    : sid && !sheet ? [] : [{ k: "npc", label: "PM", cur: own && has(gmPm) ? Number(gmPm) : sheetPm, max: sheet && has(sheet.pmMax) ? Number(sheet.pmMax) : null, go: (d0) => {
      const d = Math.round(d0);
      const cur = own && has(gmPm) ? Number(gmPm) : sheetPm || 0;
      const to = Math.min(9999, Math.max(0, cur + d));
      if (own) {
        onPatch(token.id, { gm: { ...(token.gm || {}), pm: to } });
        if (log) log([text(d, "PM", to)]);
      } else send({ action: "npcPm", npcId: sid, d }, text(d, "PM", to), (r) => setSheet({ ...sheet, pm: r.data.pm }));
    } }];
  const off = busy || !n || (!token.pgId && Math.round(n) < 1);
  return (
    <div data-pm="1" style={{ border: "1px dashed #a78bfa", borderRadius: 8, padding: 6, display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ ...row, flexWrap: "nowrap", justifyContent: "space-between" }}>
        <span style={{ ...lab, color: "#c4b5fd" }}>✨ Punti magia</span>
        <label style={{ ...row, flexWrap: "nowrap", ...lab }}>quanti
          <input type="text" inputMode="decimal" aria-label="Quanti punti magia" value={qty} onFocus={(e) => e.target.select()} onChange={(e) => setQty(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 6))} style={{ ...field, width: 46, textAlign: "center", padding: "3px 4px" }} />
        </label>
      </div>
      {rows.map((p) => (
        <div key={p.k} style={{ ...row, flexWrap: "nowrap", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12, minWidth: 0, overflowWrap: "anywhere" }}>{p.label} <strong>{p.cur === null ? "—" : show(p.cur)}</strong>{p.max === null ? "" : "/" + show(p.max)}{p.wait ? " ⏳" : ""}</span>
          <span style={{ ...row, flexWrap: "nowrap", gap: 3 }}>
            <button type="button" style={{ ...btn, padding: "3px 10px", opacity: off || !p.cur ? 0.4 : 1 }} disabled={off || !p.cur} aria-label={"Togli " + p.label} onClick={() => p.go(-n)}>−</button>
            <button type="button" style={{ ...btn, padding: "3px 10px", opacity: off || (token.pgId && p.cur >= p.max) ? 0.4 : 1 }} disabled={off || (!!token.pgId && p.cur >= p.max)} aria-label={"Aggiungi " + p.label} onClick={() => p.go(n)}>+</button>
          </span>
        </div>
      ))}
      {token.pgId && !pools && !st && <div style={note}>Leggo la scheda…</div>}
      {token.pgId && pools && !pools.length && <div style={note}>Questo PG non ha punti magia.</div>}
      {rows.some((p) => p.wait) && <div style={note}>⏳ La scheda li prende quando il giocatore la tiene aperta e sbloccata.</div>}
      {!token.pgId && rows.length > 0 && rows[0].cur === null && <div style={note}>Non segnati: aggiungili e poi scalali da qui.</div>}
      {st && <div style={{ ...note, color: "#fca5a5" }}>{st}</div>}
    </div>
  );
}

// ---- menu rapido ----
export function Menu(props) {
  const { React, at, tokens, turnActive, selId, npcs, onClose } = props;
  ReactRef = React;
  const { useEffect, useLayoutEffect, useRef, useState } = React;
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: at.x + 6, top: at.y + 6 });
  const token = at.id ? tokens.find((t) => t.id === at.id) : null;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      setPos({ left: Math.max(6, Math.min(at.x + 6, window.innerWidth - r.width - 6)), top: Math.max(6, Math.min(at.y + 6, window.innerHeight - r.height - 6)) });
    };
    place();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(place); // gli effetti del PG arrivano dopo: il menu resta dentro lo schermo
    ro.observe(el);
    return () => ro.disconnect();
  }, [at]);
  useEffect(() => {
    const out = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  if (at.id && !token) return null;
  const act = (fn) => () => {
    onClose();
    fn();
  };
  let body;
  if (token) {
    const attacker = tokens.find((t) => t.id === turnActive && t.id !== token.id) || tokens.find((t) => t.id === selId && t.id !== token.id);
    const list = token.st || [];
    const toggle = ([k, , , r]) => {
      const next = list.some((s) => s.k === k) ? list.filter((s) => s.k !== k) : [...list, { k, ...(r ? { r } : {}) }];
      props.onPatch(token.id, { st: next.length ? next : undefined });
    };
    body = (
      <>
        <div style={head}>{nameOf(token)}</div>
        <button type="button" style={item} onClick={act(() => props.onAttack(token.id, null))}>⚔ Attacca con {nameOf(token)}</button>
        {attacker && <button type="button" style={item} onClick={act(() => props.onAttack(attacker.id, token.id))}>🎯 {nameOf(attacker)} attacca questo</button>}
        <div style={{ ...row, flexWrap: "nowrap" }}>
          {DROPS.map(([v]) => (
            <button key={v} type="button" title={DROPS[v][1]} aria-pressed={(token.wound || 0) === v} style={{ ...((token.wound || 0) === v ? btnOn : btn), flex: 1, padding: "5px 2px" }}
              onClick={() => props.onPatch(token.id, { wound: v, wl: undefined, ...(token.pgId ? { syncAt: (token.syncAt || 0) + 1 } : {}) })}>{v ? "🩸".repeat(v) : "Illeso"}</button>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 3 }}>
          {STATES.map((s) => {
            const on = list.some((x) => x.k === s[0]);
            return <button key={s[0]} type="button" title={s[2]} aria-label={s[2]} aria-pressed={on} style={{ ...(on ? btnOn : btn), padding: "4px 0", fontSize: 15 }} onClick={() => toggle(s)}>{s[1]}</button>;
          })}
        </div>
        {list.filter((s) => stateOf(s.k)).map((s) => {
          const [, icon, label] = stateOf(s.k);
          const rounds = (r) => props.onPatch(token.id, { st: list.map((x) => (x.k === s.k ? { ...x, r: Math.max(1, Math.min(99, r)) } : x)) });
          return (
            <div key={s.k} style={{ ...row, flexWrap: "nowrap", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12, minWidth: 0, overflowWrap: "anywhere" }}>{icon} {label}</span>
              <span style={{ ...row, flexWrap: "nowrap", gap: 3 }}>
                <button type="button" style={{ ...btn, padding: "2px 8px" }} aria-label={"Un round in meno a " + label} disabled={!(s.r > 1)} onClick={() => rounds(s.r - 1)}>−</button>
                <button type="button" style={{ ...btn, padding: "2px 4px", minWidth: 48 }} title="Scrivi i round" onClick={() => { const n = Math.floor(Number(prompt("Quanti round resta «" + label + "»?", s.r || ""))); if (n >= 1) rounds(n); }}>{s.r ? s.r + " rnd" : "∞"}</button>
                <button type="button" style={{ ...btn, padding: "2px 8px" }} aria-label={"Un round in più a " + label} onClick={() => rounds((s.r || 0) + 1)}>+</button>
              </span>
            </div>
          );
        })}
        {token.pgId && props.FxPanel && <props.FxPanel key={token.pgId} React={React} call={props.call} only={token.pgId} />}
        <Pm key={"pm" + token.id} React={React} token={token} tokens={tokens} npcs={npcs} call={props.call} load={props.pmLoad} onPatch={props.onPatch} log={props.log} />
        <button type="button" style={item} onClick={() => props.onPatch(token.id, { inst: token.inst ? undefined : true })}>{token.inst ? "⚡✕ Instant usato (rendi disponibile)" : "⚡ Segna instant usato"}</button>
        <button type="button" style={item} onClick={act(() => props.onPatch(token.id, { fade: token.fade ? undefined : true }))}>{token.fade ? "👻 Togli la sfumatura" : "👻 Sfuma (seminascosta)"}</button>
        {typeof token.ini === "number" && <button type="button" style={item} onClick={act(() => props.onPatch(token.id, { ini: undefined }))}>⏭ Togli dai turni</button>}
        {!token.pgId && (
          <>
            <button type="button" style={item} onClick={act(() => props.onSheet(token))}>📋 Scheda NPC</button>
            {token.img ? (
              <button type="button" style={item} onClick={act(() => props.onPatch(token.id, { img: undefined }))}>🖼 Togli l'icona</button>
            ) : (
              props.hasNpc(token) && <button type="button" style={item} onClick={act(() => props.onIcon(token.id))}>🖼 Metti l'icona del PNG</button>
            )}
            <button type="button" style={item} onClick={act(() => props.onPatch(token.id, { hid: token.hid ? undefined : true }))}>{token.hid ? "👁 Mostra ai giocatori" : "🙈 Nascondi ai giocatori"}</button>
            <button type="button" style={item} onClick={act(() => props.onDup(token.id))}>⧉ Duplica</button>
          </>
        )}
        <button type="button" style={{ ...item, color: "#fca5a5" }} onClick={act(() => confirm("Togliere «" + nameOf(token) + "» dalla mappa?") && props.onRemove(token.id))}>🗑 Togli dalla mappa</button>
      </>
    );
  } else {
    const free = npcs.filter((n) => !tokens.some((t) => t.npcId === n.id));
    body = (
      <>
        <div style={head}>Qui</div>
        <button type="button" style={item} onClick={act(() => props.onArea(at.bx, at.by))}>⭕ Area di effetto qui</button>
        <button type="button" style={item} onClick={act(() => props.onMeasure(at.bx, at.by))}>📏 Misura da qui</button>
        <button type="button" style={item} onClick={act(() => props.onAddNpc(null, at.bx, at.by))}>＋ PNG generico</button>
        {free.length > 0 && (
          <select aria-label="Metti qui un PNG fisso" value="" style={field} onChange={(e) => act(() => props.onAddNpc(free.find((n) => n.id === e.target.value), at.bx, at.by))()}>
            <option value="">＋ PNG fisso…</option>
            {free.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        )}
      </>
    );
  }
  return (
    <div ref={ref} onContextMenu={(e) => e.preventDefault()} style={{ ...panel, position: "fixed", left: pos.left, top: pos.top, zIndex: 130, userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", width: token && token.pgId ? 250 : 232, maxHeight: "calc(100dvh - 12px)", overflowY: "auto", boxSizing: "border-box" }}>
      {body}
    </div>
  );
}

// ---- schede dei PNG sulla mappa ----
async function loadSheets(lib, npcs, tokens) {
  const ids = [...new Set(tokens.map((t) => sheetIdOf(t, npcs)).filter(Boolean))];
  const got = await Promise.all(ids.map((id) => lib.api("POST", "", { action: "npcGet", npcId: id, token: lib.token() }).then((r) => [id, r.ok ? r.data.sheet || {} : {}]).catch(() => [id, {}])));
  const by = Object.fromEntries(got);
  return Object.fromEntries(tokens.map((t) => [t.id, by[sheetIdOf(t, npcs)] || null]));
}
const worst = (t, sheet) => worstIx(t.gm && t.gm.w, sheet && sheet.wounds);

// ---- iniziativa di tutti i PNG: d10 (il 10 si ritira e si somma) + INI della scheda + malus delle ferite ----
export async function rollIni(lib, npcs, tokens) {
  const sheets = await loadSheets(lib, npcs, tokens);
  return tokens.map((t) => {
    const s = sheets[t.id];
    let d = 0;
    let r;
    let n = 0;
    do {
      r = lib.mmRoll(10);
      d += r;
    } while (r === 10 && ++n < 30);
    const ix = worst(t, s);
    const base = s && has(s.ini) ? Math.round(Number(s.ini)) : 0;
    const mod = ix < 0 ? 0 : ACTION_MOD[ix];
    return { id: t.id, name: nameOf(t), total: d + base + mod, base: base + mod, noBase: !(s && has(s.ini)) };
  });
}

// INI (con il malus delle ferite) delle pedine che hanno una scheda: serve per tirare gli spareggi
export async function iniBases(lib, npcs, tokens) {
  const sheets = await loadSheets(lib, npcs, tokens);
  const out = {};
  for (const t of tokens) {
    const s = sheets[t.id];
    if (!s || !has(s.ini)) continue;
    const ix = worst(t, s);
    out[t.id] = Math.round(Number(s.ini)) + (ix < 0 ? 0 : ACTION_MOD[ix]);
  }
  return out;
}

// ---- gruppo: tiri salvezza e stessa conseguenza su più pedine ----
export function Group({ React, lib, npcs, tokens, ids, title, onApply, log, onClose }) {
  ReactRef = React;
  const { useEffect, useState } = React;
  const [sel, setSel] = useState(ids);
  const [type, setType] = useState("tsRiflesso");
  const [mod, setMod] = useState(0);
  const [res, setRes] = useState({});
  const [own, setOwn] = useState({});
  const [sheets, setSheets] = useState(null);
  const [state, setState] = useState("stun");
  const [rounds, setRounds] = useState("");
  const [msg, setMsg] = useState("");
  const key = tokens.map((t) => t.id).join("|");
  useEffect(() => {
    let dead = false;
    loadSheets(lib, npcs, tokens.filter((t) => !t.pgId)).then((s) => !dead && setSheets(s));
    return () => {
      dead = true;
    };
  }, [key]);
  const chosen = tokens.filter((t) => sel.includes(t.id));
  const npc = chosen.filter((t) => !t.pgId);
  const typeName = TS_TYPES.find((x) => x[0] === type)[1];
  const sheetValue = (t) => {
    const s = sheets && sheets[t.id];
    return s && s.ts && has(s.ts[type]) ? Number(s.ts[type]) : null;
  };
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);

  const roll = () => {
    const out = {};
    const lines = [];
    let missing = 0;
    for (const t of npc) {
      const base = has(own[t.id]) ? Number(own[t.id]) : sheetValue(t);
      if (base === null) {
        missing++;
        continue;
      }
      // ferite: Lieve e Grave danno un bonus solo al TS Fisico, dalle Mortali in giù il malus vale per tutti
      const ix = worst(t, sheets && sheets[t.id]);
      const wound = ix < 0 ? 0 : ix < 2 ? (type === "tsGenerale" ? [2, 1][ix] : 0) : ACTION_MOD[ix];
      const target = base + wound + mod;
      const r = lib.mmRoll(20);
      const oc = lib.outcome(r, target, 0);
      const ok = r === 1 || (r !== 20 && r <= target);
      out[t.id] = { r, target, ok, text: oc.short };
      lines.push(nameOf(t) + " " + r + "/" + target + " " + (ok ? "riesce" : "fallisce"));
    }
    setRes(out);
    setMsg(missing ? "Manca il valore per " + missing + " PNG: scrivilo nella casella accanto al nome." : "");
    if (lines.length) log(["🔒 " + typeName + ": " + lines.join(", ")]);
  };

  const apply = (patch) => {
    if (!chosen.length) return setMsg("Non hai scelto nessuna pedina.");
    onApply(sel, patch);
    setMsg("Fatto su " + chosen.length + (chosen.length === 1 ? " pedina." : " pedine."));
  };
  const addState = () => {
    const n = parseInt(rounds, 10);
    const r = Number.isFinite(n) && n > 0 ? Math.min(99, n) : stateOf(state)[3] || 0;
    apply((t) => ({ st: [...(t.st || []).filter((s) => s.k !== state), { k: state, ...(r ? { r } : {}) }] }));
  };
  const dropState = () => apply((t) => {
    const st = (t.st || []).filter((s) => s.k !== state);
    return { st: st.length ? st : undefined };
  });
  const wound = (v) => apply((t) => ({ wound: v, wl: undefined, ...(t.pgId ? { syncAt: (t.syncAt || 0) + 1 } : {}) }));
  const box = (grade) => apply((t) => {
    if (t.pgId) return null;
    const w = { ...((t.gm && t.gm.w) || {}) };
    w[grade] = (w[grade] || 0) + 1;
    return { gm: { ...(t.gm || {}), w } };
  });
  const failed = tokens.filter((t) => res[t.id] && !res[t.id].ok).map((t) => t.id);

  return (
    <div style={{ ...panel, position: "absolute", top: 10, right: 10, zIndex: 65, width: 320, maxWidth: "calc(100% - 20px)", maxHeight: "calc(100% - 20px)", overflowY: "auto", boxSizing: "border-box" }}>
      <div style={{ ...row, justifyContent: "space-between" }}>
        <span style={head}>{title}</span>
        <button type="button" style={btn} onClick={onClose}>✕ Chiudi</button>
      </div>
      <div style={row}>
        <button type="button" style={btn} onClick={() => setSel(tokens.filter((t) => !t.pgId).map((t) => t.id))}>Tutti i PNG</button>
        <button type="button" style={btn} onClick={() => setSel(tokens.map((t) => t.id))}>Tutti</button>
        <button type="button" style={btn} onClick={() => setSel([])}>Nessuno</button>
        {failed.length > 0 && <button type="button" style={btnOn} onClick={() => setSel(failed)}>Solo i falliti ({failed.length})</button>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {tokens.map((t) => {
          const on = sel.includes(t.id);
          const out = res[t.id];
          return (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, border: "1px solid " + (on ? "#f59e0b" : "#1e293b"), borderRadius: 8, padding: "2px 6px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 5, flex: 1, minWidth: 0, cursor: "pointer" }}>
                <input type="checkbox" checked={on} onChange={() => toggle(t.id)} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nameOf(t)}{t.hid ? " 🙈" : ""}</span>
              </label>
              {out && <strong style={{ color: out.ok ? "#6ee7b7" : "#fca5a5", whiteSpace: "nowrap" }}>{out.r}/{out.target} {out.ok ? "✓" : "✗"}{out.r === 1 || out.r === 20 ? " !" : ""}</strong>}
              {t.pgId ? <span style={note}>PG</span> : (
                <input type="text" inputMode="numeric" aria-label={typeName + " di " + nameOf(t)} title={typeName} value={own[t.id] === undefined ? "" : own[t.id]} placeholder={sheetValue(t) === null ? "—" : String(sheetValue(t))}
                  onChange={(e) => setOwn({ ...own, [t.id]: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })} style={{ ...field, width: 38, textAlign: "center", padding: "2px 3px" }} />
              )}
            </div>
          );
        })}
      </div>

      <div style={lab}>Tiro salvezza dei PNG scelti (lo vedi solo tu)</div>
      <div style={row}>
        <select aria-label="Tipo di TS" value={type} onChange={(e) => { setType(e.target.value); setRes({}); setOwn({}); }} style={{ ...field, flex: 1 }}>
          {TS_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" style={btn} aria-label="Modificatore meno" onClick={() => setMod(mod - 1)}>−</button>
        <strong style={{ width: 24, textAlign: "center", fontSize: 12 }}>{mod > 0 ? "+" + mod : mod}</strong>
        <button type="button" style={btn} aria-label="Modificatore più" onClick={() => setMod(mod + 1)}>+</button>
      </div>
      <button type="button" style={{ ...btnOn, padding: 7, fontSize: 12 }} disabled={!npc.length || !sheets} onClick={roll}>{sheets ? "🎲 Tira " + typeName + " (" + npc.length + " PNG)" : "Leggo le schede…"}</button>
      {chosen.some((t) => t.pgId) && <div style={note}>I PG scelti tirano il loro TS dalla scheda.</div>}

      <div style={{ ...lab, marginTop: 4 }}>Applica alle pedine scelte</div>
      <div style={{ ...row, flexWrap: "nowrap" }}>
        {DROPS.map(([v]) => (
          <button key={v} type="button" title={DROPS[v][1]} style={{ ...btn, flex: 1, padding: "5px 2px" }} onClick={() => wound(v)}>{v ? "🩸".repeat(v) : "Illeso"}</button>
        ))}
      </div>
      <div style={row}>
        <select aria-label="Stato" value={state} onChange={(e) => setState(e.target.value)} style={{ ...field, flex: 1 }}>
          {STATES.map((s) => <option key={s[0]} value={s[0]}>{s[1] + " " + s[2]}</option>)}
        </select>
        <input type="text" inputMode="numeric" aria-label="Round di durata" placeholder="round" value={rounds} onChange={(e) => setRounds(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))} style={{ ...field, width: 52, textAlign: "center" }} />
        <button type="button" style={btn} onClick={addState}>Metti</button>
        <button type="button" style={btn} onClick={dropState}>Togli</button>
      </div>
      <div style={{ border: "1px dashed #a78bfa", borderRadius: 8, padding: 5, display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ ...lab, color: "#c4b5fd" }}>🔒 Un casellino di danno vero (solo PNG)</div>
        <div style={row}>
          {GRADES.map(([k, l, s]) => <button key={k} type="button" style={btn} title={"Segna un casellino " + l} onClick={() => box(k)}>{s}</button>)}
        </div>
      </div>
      {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{msg}</div>}
    </div>
  );
}

// chi sta dentro un'area (centro della pedina; per le grandi basta che la tocchino bene)
export function inside(effect, tokens, grid) {
  const gs = grid.size;
  const rad = (effect.radius / grid.scale) * gs;
  return tokens.filter((t) => {
    const half = (gs * t.size) / 2;
    const extra = Math.max(0, half - gs / 2) + 1;
    const dx = t.x + half - effect.x;
    const dy = t.y + half - effect.y;
    return effect.shape === "square" ? Math.abs(dx) <= rad + extra && Math.abs(dy) <= rad + extra : Math.hypot(dx, dy) <= rad + extra;
  }).map((t) => t.id);
}

// ---- diario del combattimento: resta nel browser del master, una lista per lavagna ----
const diaryKey = (room, id) => "mm_diary_" + (room || "uff") + "_" + id;
export const diary = {
  read(room, id) {
    try {
      const v = JSON.parse(localStorage.getItem(diaryKey(room, id)) || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  },
  add(room, id, lines) {
    if (!id || !lines.length) return;
    try {
      const now = Date.now();
      localStorage.setItem(diaryKey(room, id), JSON.stringify([...diary.read(room, id), ...lines.map((s) => ({ t: now, s }))].slice(-300)));
    } catch {
      /* spazio finito: il diario si ferma */
    }
  },
  clear(room, id) {
    try {
      localStorage.removeItem(diaryKey(room, id));
    } catch {
      /* niente */
    }
  },
};

// che cosa è cambiato sulle pedine (e nel round) tra prima e dopo
export function diff(before, after) {
  const out = [];
  const r0 = (before.turn && before.turn.round) || 1;
  const r1 = (after.turn && after.turn.round) || 1;
  if (r1 !== r0) out.push("— Round " + r1 + " —");
  const old = new Map((before.tokens || []).map((t) => [t.id, t]));
  for (const t of after.tokens || []) {
    const o = old.get(t.id);
    old.delete(t.id);
    if (!o || o === t) continue;
    const who = nameOf(t);
    if ((o.wound || 0) !== (t.wound || 0)) out.push(who + ": ferite apparenti → " + DROPS[t.wound || 0][1]);
    const a = (o.gm && o.gm.w) || {};
    const b = (t.gm && t.gm.w) || {};
    for (const [k, l] of GRADES) {
      const d = (b[k] || 0) - (a[k] || 0);
      if (d) out.push("🔒 " + who + ": " + (d > 0 ? "+" + d : d) + " " + l + " (ora " + (b[k] || 0) + ")");
    }
    const was = (o.st || []).map((s) => s.k);
    const is = (t.st || []).map((s) => s.k);
    for (const k of is) if (!was.includes(k) && stateOf(k)) out.push(who + ": " + stateOf(k)[1] + " " + stateOf(k)[2]);
    for (const k of was) if (!is.includes(k) && stateOf(k)) out.push(who + ": non più " + stateOf(k)[2].toLowerCase());
    if (!o.inst && t.inst) out.push(who + ": ⚡ instant usato");
  }
  for (const t of old.values()) out.push(nameOf(t) + " tolto dalla mappa");
  return out;
}

export function Diary({ React, room, boardId, onClose }) {
  ReactRef = React;
  const { useState } = React;
  const [, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const list = diary.read(room, boardId);
  const hour = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  return (
    <div style={{ ...panel, position: "absolute", top: 10, right: 10, zIndex: 65, width: 320, maxWidth: "calc(100% - 20px)", maxHeight: "calc(100% - 20px)", boxSizing: "border-box" }}>
      <div style={{ ...row, justifyContent: "space-between" }}>
        <span style={head}>📜 Diario (solo tu)</span>
        <button type="button" style={btn} onClick={onClose}>✕ Chiudi</button>
      </div>
      <div style={row}>
        <button type="button" style={btn} disabled={!list.length} onClick={() => navigator.clipboard.writeText(list.map((x) => hour(x.t) + " " + x.s).join("\n")).then(() => setCopied(true)).catch(() => {})}>{copied ? "Copiato ✓" : "Copia tutto"}</button>
        <button type="button" style={{ ...btn, color: "#fca5a5" }} disabled={!list.length} onClick={() => { if (confirm("Svuotare il diario di questa lavagna?")) { diary.clear(room, boardId); setTick((n) => n + 1); } }}>Svuota</button>
      </div>
      <div style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        {!list.length && <div style={note}>Ancora niente: tiri, ferite, stati e round finiscono qui mentre giochi.</div>}
        {list.map((x, k) => ({ ...x, k })).reverse().map((x) => (
          <div key={x.k} style={{ fontSize: 12, lineHeight: 1.35, borderBottom: "1px solid #1e293b", padding: "2px 0" }}><span style={{ color: "#64748b" }}>{hour(x.t)}</span> {x.s}</div>
        ))}
      </div>
      <div style={note}>Resta su questo dispositivo, ultime 300 righe.</div>
    </div>
  );
}
