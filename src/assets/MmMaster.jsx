/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Pagina del master: scorciatoie verso le sezioni, data di gioco, registro dei tiri di tutti, dadi che su Discord
// mostrano solo «il master ha lanciato…», anteprima della lavagna attiva e gli addestramenti in corso di tutti i PG.

import { MONTHS, fmtDate, validDate } from "./mmCalendar.js";
import { PLACES } from "./mapPlaces.js";

// React e le funzioni dell'app arrivano dal programma principale (una seconda copia di React non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const NAV = [
  ["🗺", "Lavagna", "board"],
  ["🧭", "Mappa", "map"],
  ["🎁", "Cassa comune", "loot"],
  ["⚖", "Spartizione", "share"],
  ["⚔", "Schede dei PG", "play"],
  ["🎭", "NPC", "npc"],
  ["🎲", "Dadi", "dice"],
];
const DICE = [2, 3, 4, 6, 8, 10, 12, 20, 100];
// La mappa (immagine 1415 x 2000): la barra viola vale 100 km ed è larga 42 px, quindi 1000 km sono 420 px.
const MAP_SRC = "/images/mappa_magico_mondo_v3.webp";
const MAP_W = 1415;
const MAP_H = 2000;
const R1000 = 210;

const cardC = { breakInside: "avoid", marginBottom: 12 };
const card = { background: "rgba(15,23,42,.75)", border: "1px solid #334155", borderRadius: 14, padding: 14, color: "#e2e8f0", display: "grid", gap: 10, alignContent: "start" };
const title = { margin: 0, fontSize: 14, fontWeight: 800, color: "#fcd34d" };
const sub = { fontSize: 11, color: "#94a3b8", lineHeight: 1.45 };
const btn = { padding: "7px 12px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fcd34d", fontWeight: 700, fontSize: 12, cursor: "pointer" };
const btnMain = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const field = { boxSizing: "border-box", background: "#0f172a", border: "1px solid #475569", borderRadius: 8, padding: "6px 8px", fontSize: 12, color: "#e2e8f0" };

const tokenKey = (room) => "mm_board_token" + (room ? "_" + room : "");
const readToken = (room) => {
  try {
    return sessionStorage.getItem(tokenKey(room)) || "";
  } catch {
    return "";
  }
};
const hhmm = (t) => {
  const d = new Date(t);
  const p = (n) => String(n).padStart(2, "0");
  return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
};

// Anteprima della lavagna attiva, quella che vedono i giocatori: sfondo e pedine.
function BoardPreview({ b, room }) {
  const W = (b.bg && b.bg.w) || 1600;
  const H = (b.bg && b.bg.h) || 1000;
  const gs = (b.grid && b.grid.size) || 50;
  const img = b.bg ? "/api/board?img=" + encodeURIComponent(b.id) + "&v=" + b.bg.v + (room ? "&room=" + room : "") : "";
  return (
    <svg viewBox={"0 0 " + W + " " + H} style={{ width: "100%", maxHeight: 260, background: "#0b1220", borderRadius: 10, border: "1px solid #334155" }}>
      {img && <image href={img} x="0" y="0" width={W} height={H} preserveAspectRatio="none" />}
      {(b.tokens || []).map((t) => {
        const half = (gs * (t.size || 1)) / 2;
        const r = Math.max(half, Math.max(W, H) / 90);
        return t.shape === "square" ? (
          <rect key={t.id} x={t.x + half - r} y={t.y + half - r} width={r * 2} height={r * 2} fill={t.color || "#2563eb"} stroke={t.pgId ? "#fcd34d" : "#fff"} strokeWidth={Math.max(W, H) / 300} />
        ) : (
          <circle key={t.id} cx={t.x + half} cy={t.y + half} r={r} fill={t.color || "#2563eb"} stroke={t.pgId ? "#fcd34d" : "#fff"} strokeWidth={Math.max(W, H) / 300} />
        );
      })}
    </svg>
  );
}

// La mappa attorno a «Siamo qui»: un cerchio di 1000 km di diametro, con i luoghi e i punti del master.
function MapNear({ map }) {
  const here = map && map.here;
  if (!here) return null;
  const cx = here.x * MAP_W;
  const cy = here.y * MAP_H;
  const R = R1000 + 40;
  const inside = (x, y) => Math.hypot(x - cx, y - cy) <= R1000;
  const places = PLACES.filter((p) => inside(p.x * MAP_W, p.y * MAP_H));
  const pts = (map.points || []).filter((p) => inside(p.x * MAP_W, p.y * MAP_H));
  const fs = 15;
  return (
    <svg viewBox={cx - R + " " + (cy - R) + " " + R * 2 + " " + R * 2} style={{ width: "100%", maxHeight: 360, background: "#0b1220", borderRadius: 10, border: "1px solid #334155" }}>
      <image href={MAP_SRC} x="0" y="0" width={MAP_W} height={MAP_H} />
      <circle cx={cx} cy={cy} r={R1000} fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="10 7" />
      {places.map((p) => (
        <g key={p.n}>
          <circle cx={p.x * MAP_W} cy={p.y * MAP_H} r={p.t === "citta" ? 4.5 : 3} fill={p.t === "citta" ? "#0f172a" : "#fff"} stroke="#0f172a" strokeWidth="1.2" />
          {p.t === "citta" && <text x={p.x * MAP_W + 7} y={p.y * MAP_H + 4} fontSize={fs} fontWeight="800" fill="#0f172a" stroke="#fff" strokeWidth="3" paintOrder="stroke">{p.n}</text>}
        </g>
      ))}
      {pts.map((p) => (
        <g key={p.id}>
          <circle cx={p.x * MAP_W} cy={p.y * MAP_H} r="8" fill={p.color || "#f59e0b"} stroke="#fff" strokeWidth="2" />
          <text x={p.x * MAP_W + 11} y={p.y * MAP_H + 5} fontSize={fs} fontWeight="800" fill="#7c2d12" stroke="#fff" strokeWidth="3" paintOrder="stroke">{(p.label || "").slice(0, 28)}</text>
        </g>
      ))}
      <circle cx={cx} cy={cy} r="11" fill="#ef4444" stroke="#fff" strokeWidth="3" />
      <text x={cx + 15} y={cy - 12} fontSize={fs + 3} fontWeight="900" fill="#991b1b" stroke="#fff" strokeWidth="4" paintOrder="stroke">Siamo qui</text>
      <g transform={"translate(" + (cx - R + 14) + "," + (cy + R - 24) + ")"}>
        <rect x="-4" y="-16" width="86" height="30" fill="#fff" opacity=".8" rx="4" />
        <line x1="0" y1="0" x2="42" y2="0" stroke="#7c3aed" strokeWidth="5" />
        <text x="48" y="5" fontSize="14" fontWeight="800" fill="#4c1d95">100 km</text>
      </g>
    </svg>
  );
}

// effetti temporanei dei PG: il master vede, corregge i round e toglie (pagina del master e lavagna)
export function FxPanel({ React, call, onClose, only }) {
  ReactRef = React;
  const { useEffect, useRef, useState } = React;
  const [fx, setFx] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const load = () =>
    call({ action: "fxList" }).then((r) => {
      if (alive.current && r.ok) setFx(r.data.list || []);
    });
  useEffect(() => {
    alive.current = true;
    load();
    const t = setInterval(() => !document.hidden && load(), 5000);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, []);
  const send = (body, done) => {
    setBusy(true);
    call(body).then((r) => {
      if (!alive.current) return;
      setMsg(r.ok ? done || "" : "Non riuscito: riprova.");
      load().then(() => alive.current && setBusy(false));
    });
  };
  const setRounds = (pg, e, rnd) => send({ action: "fxSet", pg, id: e.id, key: e.key, rnd: Math.max(1, Math.min(999, rnd)) });
  const typeRounds = (pg, e) => {
    const n = Math.floor(Number(prompt("Quanti round restano a «" + e.name + "»?", e.rnd || "")));
    if (n >= 1) setRounds(pg, e, n);
  };
  const remove = (pg, e) => confirm("Togliere «" + e.name + "»?") && send({ action: "fxWipe", items: [{ pg, id: e.id, key: e.key }] });
  const timed = (fx || []).flatMap((p) => p.items.filter((e) => e.timed).map((e) => ({ pg: p.pg, id: e.id, key: e.key })));
  const wipeAll = () =>
    confirm("Annullare " + (timed.length === 1 ? "il bonus temporaneo a tempo" : "tutti i " + timed.length + " bonus temporanei a tempo") + " dei PG? Restano quelli a concentrazione, permanenti o senza durata.") &&
    send({ action: "fxWipe", items: timed }, "Annullati ✓ Le schede aperte si aggiornano entro pochi secondi, le altre alla prossima apertura.");
  const small = { ...btn, padding: "2px 8px", fontSize: 12 };
  const controls = (pg, e) => (
    <div style={{ display: "flex", gap: 3, alignItems: "center", flexShrink: 0, justifyContent: "flex-end" }}>
      {!e.conc && (
        <>
          <button type="button" style={small} disabled={busy || !(e.rnd > 1)} aria-label={"Un round in meno a " + e.name} onClick={() => setRounds(pg, e, e.rnd - 1)}>−</button>
          <button type="button" style={{ ...small, minWidth: 54, color: "#fcd34d", fontWeight: 800 }} disabled={busy} title="Scrivi i round" onClick={() => typeRounds(pg, e)}>{e.rnd ? e.rnd + " rnd" : "⏳"}</button>
          <button type="button" style={small} disabled={busy} aria-label={"Un round in più a " + e.name} onClick={() => setRounds(pg, e, (e.rnd || 0) + 1)}>+</button>
        </>
      )}
      <button type="button" style={{ ...small, color: "#fca5a5" }} disabled={busy} aria-label={"Togli " + e.name} onClick={() => remove(pg, e)}>✖</button>
    </div>
  );
  const label = (e) => (
    <>
      {e.name}
      {e.from ? " (da " + e.from + ")" : ""}
      {e.onOthers ? " (lanciato su altri)" : ""}
      {e.by && !e.from ? " (turno di " + e.by + ")" : ""}
      <span style={{ color: "#fcd34d", fontWeight: 700 }}>{e.rnd ? "" : e.conc ? " · concentrazione" : e.dur ? " · " + e.dur : " · senza durata"}</span>
    </>
  );

  // versione stretta per il menu della pedina: solo gli effetti di quel PG
  if (only) {
    const items = ((fx || []).find((p) => p.pg === only) || {}).items || [];
    return (
      <div data-fxone="1" style={{ display: "grid", gap: 4, borderTop: "1px solid #334155", paddingTop: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8" }}>⏳ Effetti temporanei</div>
        {fx === null && <div style={sub}>Carico…</div>}
        {fx && !items.length && <div style={sub}>Nessuno in corso.</div>}
        {items.map((e, k) => (
          <div key={e.id + "_" + k} style={{ border: "1px solid #334155", borderRadius: 8, padding: 5, display: "grid", gap: 3 }}>
            <div style={{ fontSize: 12, overflowWrap: "anywhere", opacity: e.timed ? 1 : 0.65 }}>{label(e)}</div>
            {controls(only, e)}
          </div>
        ))}
        {msg && <div style={sub}>{msg}</div>}
      </div>
    );
  }

  return (
    <div style={{ ...card, ...cardC }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h3 style={title}>⏳ Effetti temporanei dei PG</h3>
        <span style={{ display: "flex", gap: 6 }}>
          <button type="button" style={btn} onClick={load}>↻</button>
          {onClose && <button type="button" style={btn} onClick={onClose}>Chiudi</button>}
        </span>
      </div>
      <div style={sub}>Quelli a round perdono 1 quando, sulla lavagna attiva, arriva il turno di chi li ha dati. Con − e + correggi i round; tocca il numero per scriverlo.</div>
      {fx === null && <div style={sub}>Carico…</div>}
      {fx && fx.length === 0 && <div style={sub}>Nessun effetto temporaneo in corso.</div>}
      <div style={{ display: "grid", gap: 5, maxHeight: 360, overflowY: "auto" }}>
        {(fx || []).map((p) => (
          <div key={p.pg} data-fxpg="1" style={{ border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", display: "grid", gap: 4 }}>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{p.name}</div>
            {p.items.map((e, k) => (
              <div key={e.id + "_" + k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <div style={{ fontSize: 12, minWidth: 0, overflowWrap: "anywhere", opacity: e.timed ? 1 : 0.65 }}>{label(e)}</div>
                {controls(p.pg, e)}
              </div>
            ))}
          </div>
        ))}
      </div>
      <button type="button" style={{ ...btnMain, opacity: timed.length ? 1 : 0.5 }} disabled={!timed.length || busy} onClick={wipeAll}>✖ Annulla tutti i bonus temporanei a tempo</button>
      {msg && <div style={sub}>{msg}</div>}
    </div>
  );
}

export default function MmMaster({ React, room, lib, onGo, onOpenPg }) {
  ReactRef = React;
  const { useEffect, useMemo, useRef, useState } = React;
  const [token, setToken] = useState(() => readToken(room));
  const [np, setNp] = useState(null); // cambio password: null = chiuso
  const [master, setMaster] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [now, setNow] = useState(null);
  const [dInfo, setDInfo] = useState({ discord: false, syncError: "" });
  const [setDt, setSetDt] = useState({ d: "", m: 1, y: "" });
  const [setRec, setSetRec] = useState("full"); // recupero dei giorni che passano quando imposti la data a mano
  const [board, setBoard] = useState(undefined);
  const [log, setLog] = useState([]);
  const [pmLog, setPmLog] = useState([]);
  const [pgs, setPgs] = useState(null);
  const [loadingPg, setLoadingPg] = useState(false);
  const [dc, setDc] = useState({ n: 1, mod: 0, show: false, silent: false });
  const [rolls, setRolls] = useState([]);
  const [dMsg, setDMsg] = useState("");
  const [map, setMap] = useState(undefined);
  const [chest, setChest] = useState(null);
  const [hitPg, setHitPg] = useState("");
  const [hit, setHit] = useState(null);
  const [hMsg, setHMsg] = useState("");
  const [cs, setCs] = useState({ busy: false, msg: "" });
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const call = (body) => lib.api("POST", "", { ...body, token });
  const loadDate = (sync) =>
    call({ action: "dateGet", sync: !!sync }).then((r) => {
      if (!alive.current || !r.ok) return;
      setNow(r.data.date || null);
      setMaster(!!r.data.master && r.data.role !== "dev");
      setChecked(true);
      setDInfo({ discord: !!r.data.discord, syncError: r.data.syncError || "" });
    });
  const loadBoard = () =>
    lib.api("GET", "").then((r) => {
      if (alive.current && r.ok) setBoard(r.data && !r.data.empty ? r.data : null);
    });
  const loadLog = () =>
    call({ action: "rollLog" }).then((r) => {
      if (!alive.current) return;
      if (r.ok) setLog(r.data.log || []);
      else if (r.status === 403) setMaster(false);
    });
  const loadPm = () =>
    call({ action: "pmLog" }).then((r) => {
      if (alive.current && r.ok) setPmLog(r.data.log || []);
    });
  const loadMap = () =>
    call({ action: "mapGet" }).then((r) => {
      if (alive.current && r.ok) setMap(r.data.map);
    });
  const loadChest = () =>
    call({ action: "chestGet" }).then((r) => {
      if (alive.current && r.ok) setChest(r.data.state);
    });
  const loadPgs = () => {
    setLoadingPg(true);
    lib.pg("GET", "").then(async (r) => {
      const list = (r.ok && r.data.list) || [];
      const full = await Promise.all(
        list.map((p) =>
          lib.pg("GET", "?id=" + encodeURIComponent(p.id)).then((x) => ({ id: p.id, name: p.name, player: p.player, character: x.ok && x.data.character ? x.data.character : null }))
        )
      );
      if (!alive.current) return;
      setPgs(full);
      setLoadingPg(false);
    });
  };

  useEffect(() => {
    loadDate(false);
    loadBoard();
  }, [token]);
  useEffect(() => {
    if (!master) return;
    loadLog();
    loadPm();
    loadPgs();
    loadMap();
    loadChest();
    const t = setInterval(() => {
      if (document.hidden) return;
      loadLog();
      loadPm();
      loadBoard();
      loadDate(false);
      loadMap();
      loadChest();
    }, 10000);
    return () => clearInterval(t);
  }, [master]);

  const doLogin = (given) =>
    lib.api("POST", "", { action: "login", password: typeof given === "string" ? given : pw }).then((r) => {
      if (r.ok && r.data.role === "dev") setErr("Questa sezione è solo del master: la password developer vale in tutto il resto.");
      else if (r.ok && r.data.token) {
        try {
          sessionStorage.setItem(tokenKey(room), r.data.token);
        } catch {
          /* resta in memoria */
        }
        setToken(r.data.token);
        setPw("");
        setErr("");
      } else setErr(r.data && r.data.error === "bad_password" ? "Password master non corretta." : r.data && r.data.error === "no_master" ? "La password master non è impostata sul server." : "Non sono riuscito ad accedere.");
    });
  // nell'Area di prova si entra da soli, col pass di prova (sul sito vero serve la password master)
  const auto = useRef(false);
  useEffect(() => {
    if (!room || !lib.testPass || !checked || master || auto.current) return;
    auto.current = true;
    doLogin(lib.testPass);
  }, [checked, master]);
  const logout = () => {
    auto.current = true; // dopo «Esci» non si rientra da soli
    try {
      sessionStorage.removeItem(tokenKey(room));
    } catch {
      /* niente */
    }
    setToken("");
    setMaster(false);
  };
  const changePassword = () => {
    if (np.next.length < 8) return setNp({ ...np, msg: "La nuova password deve avere almeno 8 caratteri." });
    if (np.next !== np.again) return setNp({ ...np, msg: "Le due password nuove non sono uguali." });
    setNp({ ...np, msg: "Cambio…" });
    call({ action: "masterPassword", current: np.current, next: np.next }).then((r) => {
      if (!alive.current) return;
      if (r.ok) return setNp({ current: "", next: "", again: "", msg: "", done: true });
      const e = r.data && r.data.error;
      setNp((v) => v && { ...v, msg: e === "bad_password" ? "La password di adesso non è giusta." : e === "weak_password" ? "La nuova password deve avere almeno 8 caratteri." : e === "same_as_dev" ? "Scegline una diversa dalla password developer." : "Non sono riuscito a cambiarla." });
    });
  };
  const saveDate = () => {
    const y = Number(setDt.y);
    const d = Number(setDt.d);
    if (!validDate(y, Number(setDt.m), d)) return setErr("Data non valida.");
    call({ action: "dateSet", y, m: Number(setDt.m), d, rec: setRec }).then((r) => {
      if (r.ok) {
        setNow(r.data.date);
        setErr("");
      } else setErr("Non sono riuscito a salvare la data.");
    });
  };

  // ---- dadi del master: su Discord solo «il master ha lanciato», il risultato lo vede solo lui ----
  const roll = (sides) => {
    const n = Math.max(1, Math.min(20, Math.floor(Number(dc.n) || 1)));
    const mod = Math.floor(Number(dc.mod) || 0);
    const dice = Array.from({ length: n }, () => lib.mmRoll(sides));
    const total = dice.reduce((a, b) => a + b, 0) + mod;
    const expr = n + "d" + sides + (mod ? (mod > 0 ? "+" : "") + mod : "");
    const content = "🎲 Il master ha lanciato " + expr + (dc.show ? " → " + total : "");
    setRolls([{ expr, dice, mod, total, at: Date.now() }, ...rolls].slice(0, 12));
    // silenzioso: il tiro resta solo a schermo, niente su Discord (e quindi niente nel registro)
    if (dc.silent) return setDMsg("Tiro silenzioso: non è stato mandato nulla su Discord.");
    setDMsg("Invio a Discord…");
    lib.send({ username: "Master", content }).then((r) => alive.current && setDMsg(r.ok ? "Su Discord: «Il master ha lanciato " + expr + "»" + (dc.show ? " con il risultato" : " (senza risultato)") : r.reason || "Non inviato a Discord."));
  };

  const dateTxt = now ? fmtDate(now) : "";
  const pgList = (pgs || []).filter((p) => p.character);
  const states = useMemo(() => pgList.map((p) => ({ p, s: lib.state(p.character) })), [pgs]);
  // spartizione in corso: gli oggetti messi «in spartizione» e gli NPC che devono ancora decidere
  const pool = ((chest && chest.items) || []).filter((x) => x.where === "spartizione");
  const npcPending = pool.length
    ? ((chest && chest.people) || []).filter((p) => p.type !== "pg" && p.share !== false && ((chest.prefOpen || {})[p.id] || 0) > 0)
    : [];
  const savePrefs = (pid, order, no) => {
    setCs({ busy: true, msg: "" });
    call({ action: "chestPrefs", person: pid, order, no }).then((r) => {
      if (!alive.current) return;
      if (r.ok) {
        setChest(r.data.state);
        setCs({ busy: false, msg: "" });
      } else setCs({ busy: false, msg: "Non riuscito: riprova." });
    });
  };
  const doHit = () => {
    const p = pgList.find((x) => x.id === hitPg);
    if (!p) return;
    setHit({ pg: p, ...lib.hit(p.character) });
    setHMsg("");
  };
  const sendHit = () => {
    const prot = hit.items.length ? hit.items.map((x) => x.name + " " + x.vp + (x.ap ? " (annulla AP)" : "")).join(", ") : "nessuna protezione";
    const content = "🎲 Il master colpisce **" + hit.pg.name + "**\n3d6 **" + hit.dice.join(" + ") + " = " + hit.sum + "** → **" + hit.name + "** · VP **" + hit.vp + "** (" + prot + ")" + (hit.isHead ? " · colpo alla testa: danni raddoppiati" : "");
    setHMsg("Invio a Discord…");
    lib.send({ username: "Master", content }).then((r) => alive.current && setHMsg(r.ok ? "Mandato su Discord ✓" : r.reason || "Non inviato a Discord."));
  };
  const trLeft = (t) => (t.left !== undefined && t.left !== null ? Number(t.left) : now ? Math.max(0, (t.end || 0) - now.abs) : 0);
  const trainings = (pgs || []).flatMap((p) => ((p.character && p.character.trainings) || []).filter((t) => t.status === "corso" || (t.status === "finito" && !t.seen)).map((t) => ({ ...t, pg: p })));
  const turnName = board && board.turn && board.turn.active ? (board.tokens.find((t) => t.id === board.turn.active) || {}).name : "";

  if (!checked)
    return <div style={{ ...sub, textAlign: "center", padding: 30 }}>Carico…</div>;

  if (!master)
    return (
      <div style={{ maxWidth: 420, margin: "30px auto", ...card }}>
        <h3 style={title}>🛡 Pagina del master</h3>
        <div style={sub}>Entra con la password master per vedere il registro dei tiri, la lavagna, la data e gli addestramenti di tutti.</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input type="password" value={pw} placeholder="Password master" onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doLogin()} style={{ ...field, flex: 1 }} />
          <button type="button" style={btnMain} onClick={doLogin}>Entra</button>
        </div>
        {err && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{err}</div>}
      </div>
    );

  return (
    <div style={{ maxWidth: 1060, margin: "0 auto", display: "grid", gap: 14, padding: "14px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#fde68a" }}>🛡 Pagina del master</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#fcd34d" }}>{now ? "📅 " + dateTxt : "📅 data non impostata"}</span>
          <button type="button" style={btn} onClick={logout}>Esci da master</button>
        </div>
      </div>

      {/* scorciatoie */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8 }}>
        {NAV.map(([ic, name, go]) => (
          <button key={go} type="button" onClick={() => onGo(go)} style={{ ...card, padding: "8px 10px", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 20 }}>{ic}</span>
            <span style={{ fontWeight: 800, color: "#fcd34d", fontSize: 13 }}>{name}</span>
          </button>
        ))}
      </div>

      <div style={{ columnWidth: 320, columnGap: 12 }}>
        {/* quello che è stato scritto a mano sulle schede */}
        {lib.HandCard && <lib.HandCard st={{ card, cardC, title, sub, btn }} onOpenPg={onOpenPg} />}

        {/* ferite e stato */}
                <div style={{ ...card, ...cardC }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={title}>🩺 Ferite e stato dei PG</h3>
            <button type="button" style={btn} onClick={loadPgs} disabled={loadingPg}>{loadingPg ? "…" : "↻"}</button>
          </div>
          {pgs === null && <div style={sub}>Carico le schede…</div>}
          {pgs && states.length === 0 && <div style={sub}>Non ci sono PG ufficiali.</div>}
          <div style={{ display: "grid", gap: 5 }}>
            {states.map(({ p, s }) => (
              <div key={p.id} style={{ border: "1px solid " + (s.label ? (/Mortale/.test(s.label) ? "#dc2626" : "#f59e0b") : "#334155"), borderRadius: 10, padding: "6px 8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{p.name} <span style={{ ...sub, fontWeight: 400 }}>· {s.cls}</span></div>
                  <button type="button" style={{ ...btn, padding: "2px 8px" }} onClick={() => onOpenPg(p.id)}>Scheda</button>
                </div>
                <div style={{ fontSize: 12, color: s.label ? (/Mortale/.test(s.label) ? "#fca5a5" : "#fcd34d") : "#6ee7b7", fontWeight: 700 }}>
                  {s.label ? s.label + (s.mod ? " (malus " + (s.mod > 0 ? "+" : "") + s.mod + " ai tiri)" : "") + " — " + s.boxes.map((b) => b[0] + " " + b[1]).join(" · ") : "illeso"}
                </div>
                {s.penalties.map((x, k) => (
                  <div key={k} style={sub}>• {x.d}{x.b ? " (" + x.b + ")" : ""}{x.t ? " — " + x.t : ""}</div>
                ))}
                {s.pm && <div style={{ fontSize: 12, fontWeight: 700, color: "#c4b5fd" }}>✨ PM: {s.pm.map((m) => m.r + (m.c ? " (" + m.c + ")" : "") + " " + m.v + "/" + m.m).join(" · ")}</div>}
                {s.acc > 0 && s.label && <div style={sub}>🩹 contatore guarigione {String(Math.round(s.acc * 100) / 100).replace(".", ",")} su 1</div>}
                {(s.corruption > 0 || (s.soul !== undefined && s.soul !== 10)) && <div style={sub}>{s.corruption > 0 ? "Corruzione " + s.corruption : ""}{s.corruption > 0 && s.soul !== undefined && s.soul !== 10 ? " · " : ""}{s.soul !== undefined && s.soul !== 10 ? "Anima " + s.soul + (Number(s.soul) > 10 ? "" : "/10") : ""}</div>}
              </div>
            ))}
          </div>
        </div>


        {/* effetti temporanei */}
        <FxPanel React={React} call={call} />

        {/* PM ripristinati dai giocatori */}
        <div style={{ ...card, ...cardC }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3 style={title}>✨ Punti magia ripristinati</h3>
            <button type="button" style={btn} onClick={() => confirm("Svuotare l'elenco dei ripristini?") && call({ action: "pmLog", clear: true }).then(loadPm)}>Svuota</button>
          </div>
          <div style={sub}>Riposo personale segnato dai giocatori (oltre al recupero automatico dei giorni).</div>
          {pmLog.length === 0 && <div style={sub}>Ancora nessun ripristino.</div>}
          <div style={{ display: "grid", gap: 5, maxHeight: 300, overflowY: "auto" }}>
            {pmLog.map((e) => (
              <div key={e.id} data-pmlog="1" style={{ border: "1px solid #7c3aed", borderRadius: 10, padding: "6px 8px", overflowWrap: "anywhere" }}>
                <div style={{ fontSize: 13, fontWeight: 800 }}>{e.who} <span style={{ color: e.full ? "#6ee7b7" : "#fcd34d" }}>· {e.full ? "completo" : "in parte"}</span></div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#c4b5fd" }}>{e.items.map((x) => x.label + " +" + String(x.add).replace(".", ",") + " (" + String(x.to).replace(".", ",") + "/" + String(x.max).replace(".", ",") + ")").join(" · ")}</div>
                {e.note && <div style={{ fontSize: 12 }}>«{e.note}»</div>}
                <div style={sub}>{new Date(e.at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{e.game ? " · in gioco: " + fmtDate(e.game) : ""}</div>
              </div>
            ))}
          </div>
        </div>

        {/* colpisci */}
                <div style={{ ...card, ...cardC }}>
          <h3 style={title}>⚔ Colpisci un personaggio</h3>
          <div style={sub}>Tira 3d6 sulla colonna HIT delle protezioni (e un d2 per sinistra o destra), come nella scheda: ti dice dove arriva il colpo e quali protezioni ha lì.</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <select value={hitPg} onChange={(e) => { setHitPg(e.target.value); setHit(null); }} style={{ ...field, flex: 1, minWidth: 150 }}>
              <option value="">— scegli il PG —</option>
              {pgList.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.player})</option>)}
            </select>
            <button type="button" style={btnMain} disabled={!hitPg} onClick={doHit}>{hit ? "🎲 Un altro colpo" : "🎲 Colpisci"}</button>
          </div>
          {hit && (
            <div style={{ border: "1px solid #475569", borderRadius: 10, padding: 10, display: "grid", gap: 4, textAlign: "center" }}>
              <div style={sub}>3d6: {hit.dice.join(" + ")} = {hit.sum}{hit.side ? " · lato (d2): " + (hit.side === 1 ? "sinistra" : "destra") : ""}</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#fcd34d" }}>{hit.name}</div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>VP nella zona: {hit.vp}</div>
              <div style={sub}>{hit.items.length ? hit.items.map((x) => x.name + " " + x.vp).join(", ") : "Nessuna protezione"}</div>
              {hit.items.some((x) => x.ap) && <div style={{ fontSize: 13, fontWeight: 800, color: "#93c5fd" }}>🛡 Annulla AP: il danno perforante non vale ({hit.items.filter((x) => x.ap).map((x) => x.name).join(", ")}).</div>}
              {hit.isHead && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>Colpo alla testa: danni raddoppiati (salvo la % testa del PG).</div>}
              <div style={{ display: "flex", gap: 6, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" style={btn} onClick={sendHit}>📣 Manda su Discord</button>
                {hMsg && <span style={sub}>{hMsg}</span>}
              </div>
            </div>
          )}
        </div>


        {/* lavagna */}
        <div style={{ ...card, ...cardC }}>
          <h3 style={title}>🗺 Lavagna attiva</h3>
          {board === undefined && <div style={sub}>Carico…</div>}
          {board === null && <div style={sub}>Nessuna lavagna attiva in questo momento.</div>}
          {board && (
            <>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{board.name || "Senza nome"}</div>
              <BoardPreview b={board} room={room} />
              <div style={sub}>
                {(board.tokens || []).length} pedine visibili ai giocatori
                {board.turn && board.turn.order && board.turn.order.length ? " · round " + board.turn.round + (turnName ? " · tocca a " + turnName : "") : ""}
              </div>
            </>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={btnMain} onClick={() => onGo("board")}>Apri la lavagna →</button>
            <button type="button" style={btn} onClick={loadBoard}>↻</button>
          </div>
        </div>

        {/* mappa */}
        <div style={{ ...card, ...cardC }}>
          <h3 style={title}>🧭 Dove sono i PG (circa 1000 km)</h3>
          {map === undefined && <div style={sub}>Carico…</div>}
          {map && !map.here && <div style={sub}>Sulla mappa non è ancora segnato «Siamo qui»: segnalo dalla Mappa e comparirà qui.</div>}
          {map && map.here && <MapNear map={map} />}
          {map && map.here && <div style={sub}>Cerchio tratteggiato = 1000 km, con «Siamo qui» al centro.</div>}
          <div>
            <button type="button" style={btnMain} onClick={() => onGo("map")}>Apri la mappa →</button>
          </div>
        </div>

        {/* spartizione: compare solo quando è aperta e un NPC del master deve ancora scegliere */}
        {npcPending.length > 0 && (
          <div style={{ ...card, ...cardC, borderColor: "#f59e0b" }}>
            <h3 style={title}>⚖ Spartizione: tocca ai tuoi NPC</h3>
            <div style={sub}>La spartizione è aperta per tutti. Questi NPC non hanno ancora deciso: per ogni oggetto scegli «Lo voglio» o «Rifiuto».</div>
            {npcPending.map((p) => {
              const e = ((chest.prefs || {})[p.id]) || { order: [], no: [] };
              const und = pool.filter((x) => e.order.indexOf(x.id) < 0 && e.no.indexOf(x.id) < 0);
              const live = (a) => a.filter((id) => pool.some((x) => x.id === id));
              const order = live(e.order);
              const no = live(e.no);
              return (
                <div key={p.id} style={{ border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", display: "grid", gap: 4 }}>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{p.name} <span style={{ ...sub, fontWeight: 400 }}>· {und.length} da decidere</span></div>
                  {und.map((x) => (
                    <div key={x.id} style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 12, minWidth: 0, overflowWrap: "anywhere" }}>{x.name}{x.qty > 1 ? " ×" + x.qty : ""}</span>
                      <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                        <button type="button" style={{ ...btnMain, padding: "3px 8px", fontSize: 11 }} disabled={cs.busy} onClick={() => savePrefs(p.id, [...order, x.id], no)}>Lo voglio</button>
                        <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} disabled={cs.busy} onClick={() => savePrefs(p.id, order, [...no, x.id])}>Rifiuto</button>
                      </span>
                    </div>
                  ))}
                  {und.length > 1 && (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} disabled={cs.busy} onClick={() => savePrefs(p.id, [...order, ...und.map((x) => x.id)], no)}>Li vuole tutti</button>
                      <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} disabled={cs.busy} onClick={() => savePrefs(p.id, order, [...no, ...und.map((x) => x.id)])}>Rifiuta tutti</button>
                    </div>
                  )}
                </div>
              );
            })}
            {cs.msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{cs.msg}</div>}
            <div>
              <button type="button" style={btn} onClick={() => onGo("share")}>Apri la Spartizione →</button>
            </div>
          </div>
        )}

        {/* dadi */}
        <div style={{ ...card, ...cardC }}>
          <h3 style={title}>🎲 Dadi del master</h3>
          <div style={sub}>Su Discord compare solo «Il master ha lanciato 2d6». Il risultato lo vedi tu qui sotto (a meno che spunti la casella). Con «Silenzioso» non parte niente su Discord.</div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
              Dadi
              <span style={{ width: 52 }}>
                <lib.MmDecimal decimals={0} value={dc.n} onChange={(v) => setDc({ ...dc, n: v })} className="" title="Quanti dadi" />
              </span>
            </label>
            <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
              Bonus
              <span style={{ width: 52 }}>
                <lib.MmDecimal decimals={0} value={dc.mod} onChange={(v) => setDc({ ...dc, mod: v })} className="" title="Bonus o malus" />
              </span>
            </label>
            <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
              <input type="checkbox" checked={dc.show && !dc.silent} disabled={dc.silent} onChange={(e) => setDc({ ...dc, show: e.target.checked })} /> Mostra il risultato su Discord
            </label>
            <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
              <input type="checkbox" checked={dc.silent} onChange={(e) => setDc({ ...dc, silent: e.target.checked })} /> 🤫 Silenzioso (niente su Discord)
            </label>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {DICE.map((s) => (
              <button key={s} type="button" style={btnMain} onClick={() => roll(s)}>d{s}</button>
            ))}
          </div>
          {dMsg && <div style={sub}>{dMsg}</div>}
          {rolls.length > 0 && (
            <div style={{ display: "grid", gap: 3 }}>
              {rolls.map((r, k) => (
                <div key={r.at + "_" + k} style={{ fontSize: 12, opacity: k === 0 ? 1 : 0.7, fontWeight: k === 0 ? 800 : 400 }}>
                  {r.expr}: [{r.dice.join(", ")}]{r.mod ? (r.mod > 0 ? " +" : " ") + r.mod : ""} = <strong style={{ color: "#fcd34d" }}>{r.total}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* data */}
        <div style={{ ...card, ...cardC }}>
          <h3 style={title}>📅 Data di gioco</h3>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{now ? dateTxt + (now.src === "discord" ? " (letta da Discord)" : " (impostata a mano)") : "Non ancora impostata"}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <input type="text" inputMode="numeric" maxLength={2} value={setDt.d} placeholder="giorno" onChange={(e) => setSetDt({ ...setDt, d: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 64 }} />
            <select value={setDt.m} onChange={(e) => setSetDt({ ...setDt, m: Number(e.target.value) })} style={{ ...field, width: 120 }}>
              {MONTHS.map((m, k) => <option key={m} value={k + 1}>{m}</option>)}
            </select>
            <input type="text" inputMode="numeric" maxLength={4} value={setDt.y} placeholder="anno" onChange={(e) => setSetDt({ ...setDt, y: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 70 }} />
            <select value={setRec} onChange={(e) => setSetRec(e.target.value)} style={{ ...field, width: 150 }} title="Che recupero valgono i giorni che passano fino a questa data">
              <option value="full">recupero pieno</option>
              <option value="half">mezzo recupero</option>
              <option value="none">nessun recupero</option>
            </select>
            <button type="button" style={btnMain} onClick={saveDate}>Imposta</button>
          </div>
          <div style={sub}>
            {now ? "Ultimo cambio di data: " + (now.rec === "half" ? "mezzo recupero" : now.rec === "none" ? "nessun recupero" : now.rec === "full" ? "recupero pieno" : "recupero non indicato (vale pieno)") + ". " : ""}
            Il recupero vale per i giorni che passano fino alla data che imposti: ferite (½ al giorno), punti magia e addestramento. Su Discord basta scrivere vicino alla data «recupero pieno», «mezzo recupero» o «nessun recupero».
          </div>
          {dInfo.discord ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "#6ee7b7", fontWeight: 700 }}>Discord collegato: si aggiorna da sola.</span>
              <button type="button" style={btn} onClick={() => loadDate(true)}>🔄 Leggi ora</button>
              {dInfo.syncError && <span style={{ fontSize: 11, color: "#fca5a5" }}>Ultimo tentativo non riuscito ({dInfo.syncError}).</span>}
            </div>
          ) : (
            <div style={{ ...sub, color: "#fbbf24" }}>Discord non è collegato: la data si imposta qui. (Servono su Vercel DISCORD_BOT_TOKEN e DISCORD_DATE_CHANNEL_ID.)</div>
          )}
          {err && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{err}</div>}
        </div>

        {/* addestramenti */}
        <div style={{ ...card, ...cardC }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={title}>🎓 Addestramenti di tutti</h3>
            <button type="button" style={btn} onClick={loadPgs} disabled={loadingPg}>{loadingPg ? "…" : "↻"}</button>
          </div>
          {pgs === null && <div style={sub}>Carico le schede…</div>}
          {pgs && trainings.length === 0 && <div style={sub}>Nessun addestramento in corso o da vedere.</div>}
          <div style={{ display: "grid", gap: 6 }}>
            {trainings
              .sort((a, b) => trLeft(a) - trLeft(b))
              .map((t) => {
                const left = t.left !== undefined && t.left !== null ? Number(t.left) : now ? Math.max(0, (t.end || 0) - now.abs) : null;
                const pend = now && t.lastAbs !== undefined && t.lastAbs !== null ? Math.max(0, now.abs - t.lastAbs) : 0;
                return (
                  <div key={t.pg.id + t.id} style={{ border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 800 }}>{t.pg.name || "PG"} <span style={{ ...sub, fontWeight: 400 }}>· {t.pg.player}</span></div>
                      <div style={sub}>
                        {t.name} · {t.status === "finito" ? "finito, non ancora visto" : left === null ? "—" : left <= 1e-9 ? "pronto" : "mancano " + String(Math.round(left * 100) / 100).replace(".", ",") + (left === 1 ? " giorno" : " giorni")}{t.status !== "finito" && pend > 0 ? " · il giocatore deve ancora dire quanti dei " + pend + " giorni passati ha fatto" : ""}
                      </div>
                    </div>
                    <button type="button" style={btn} onClick={() => onOpenPg(t.pg.id)}>Scheda</button>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* password del master */}
      {!room && (
        <div style={card}>
          <h3 style={title}>🔑 Password master</h3>
          <div style={sub}>Scegline una tua: la conosci solo tu, il sito ne salva solo un’impronta e nessuno la può rileggere. Se la dimentichi, chi gestisce il sito la azzera cambiando quella su Vercel.</div>
          {np === null || np.done ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" style={btn} onClick={() => setNp({ current: "", next: "", again: "", msg: "" })}>Cambia password</button>
              {np && np.done && <span style={{ fontSize: 12, fontWeight: 700, color: "#86efac" }}>Password cambiata ✓ Da ora vale quella nuova.</span>}
            </div>
          ) : (
            <div style={{ display: "grid", gap: 6, maxWidth: 320 }}>
              {[["current", "Password di adesso", "current-password"], ["next", "Nuova password (almeno 8 caratteri)", "new-password"], ["again", "Ripeti la nuova", "new-password"]].map(([k, label, auto]) => (
                <input key={k} type="password" autoComplete={auto} placeholder={label} value={np[k]} onChange={(e) => setNp({ ...np, [k]: e.target.value, msg: "" })} style={field} />
              ))}
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" style={btnMain} onClick={changePassword}>Salva</button>
                <button type="button" style={btn} onClick={() => setNp(null)}>Annulla</button>
              </div>
              {np.msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{np.msg}</div>}
            </div>
          )}
        </div>
      )}

      {/* registro tiri */}
      <div style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h3 style={title}>📜 Registro dei tiri di tutti</h3>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" style={btn} onClick={loadLog}>↻ Aggiorna</button>
            <button type="button" style={btn} onClick={() => confirm("Svuotare il registro dei tiri?") && call({ action: "rollLog", clear: true }).then(loadLog)}>Svuota</button>
          </div>
        </div>
        <div style={sub}>Ultimi tiri mandati a Discord dal sito (si aggiorna da solo ogni 10 secondi). Non compaiono i tiri mandati a un canale Discord personale di un giocatore.</div>
        {log.length === 0 && <div style={sub}>Ancora nessun tiro.</div>}
        <div style={{ display: "grid", gap: 2, maxHeight: 320, overflowY: "auto" }}>
          {log.map((e, k) => (
            <div key={e.at + "_" + k} style={{ fontSize: 12, borderBottom: "1px solid #1e293b", padding: "3px 0", display: "flex", gap: 8 }}>
              <span style={{ color: "#64748b", flexShrink: 0 }}>{hhmm(e.at)}</span>
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><strong style={{ color: "#fcd34d" }}>{e.who}</strong> {e.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
