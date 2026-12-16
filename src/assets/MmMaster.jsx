/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Pagina del master: scorciatoie verso le sezioni, data di gioco, registro dei tiri di tutti, dadi che su Discord
// mostrano solo «il master ha lanciato…», anteprima della lavagna attiva e gli addestramenti in corso di tutti i PG.

import { MONTHS, fmtDate, fromAbs, validDate } from "./mmCalendar.js";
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
  ["🎲", "Dadi", "dice"],
];
const DICE = [2, 3, 4, 6, 8, 10, 12, 20, 100];
// La mappa (immagine 1415 x 2000): la barra viola vale 100 km ed è larga 42 px, quindi 1000 km sono 420 px.
const MAP_SRC = "/images/mappa_magico_mondo_v3.webp";
const MAP_W = 1415;
const MAP_H = 2000;
const R1000 = 210;
const COIN = [["r", "rame"], ["a", "argento"], ["o", "oro"]];
const CHEST_ERR = { not_enough: "Nella cassa non c'è abbastanza.", bad_request: "Scegli bene oggetto e destinatario.", forbidden: "Non consentito.", not_found: "Oggetto non trovato (forse è già stato dato).", too_many: "Troppi oggetti." };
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

export default function MmMaster({ React, room, lib, onGo, onOpenPg }) {
  ReactRef = React;
  const { useEffect, useMemo, useRef, useState } = React;
  const [token, setToken] = useState(() => readToken(room));
  const [master, setMaster] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [now, setNow] = useState(null);
  const [dInfo, setDInfo] = useState({ discord: false, syncError: "" });
  const [setDt, setSetDt] = useState({ d: "", m: 1, y: "" });
  const [board, setBoard] = useState(undefined);
  const [log, setLog] = useState([]);
  const [pgs, setPgs] = useState(null);
  const [loadingPg, setLoadingPg] = useState(false);
  const [dc, setDc] = useState({ n: 1, mod: 0, show: false, silent: false });
  const [rolls, setRolls] = useState([]);
  const [dMsg, setDMsg] = useState("");
  const [map, setMap] = useState(undefined);
  const [chest, setChest] = useState(null);
  const [npcs, setNpcs] = useState([]);
  const [hitPg, setHitPg] = useState("");
  const [hit, setHit] = useState(null);
  const [hMsg, setHMsg] = useState("");
  const [cs, setCs] = useState({ item: "", to: "", r: 0, a: 0, o: 0, shareItems: [], shareNpcs: [], msg: "", results: [] });
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const call = (body) => lib.api("POST", "", { ...body, token });
  const loadDate = (sync) =>
    call({ action: "dateGet", sync: !!sync }).then((r) => {
      if (!alive.current || !r.ok) return;
      setNow(r.data.date || null);
      setMaster(!!r.data.master);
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
  const loadMap = () =>
    call({ action: "mapGet" }).then((r) => {
      if (alive.current && r.ok) setMap(r.data.map);
    });
  const loadChest = () =>
    call({ action: "chestGet" }).then((r) => {
      if (alive.current && r.ok) setChest(r.data.state);
    });
  const loadNpcs = () =>
    call({ action: "list" }).then((r) => {
      if (alive.current && r.ok) setNpcs(r.data.npcs || []);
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
    loadPgs();
    loadMap();
    loadChest();
    loadNpcs();
    const t = setInterval(() => {
      if (document.hidden) return;
      loadLog();
      loadBoard();
      loadDate(false);
      loadMap();
      loadChest();
    }, 10000);
    return () => clearInterval(t);
  }, [master]);

  const doLogin = () =>
    lib.api("POST", "", { action: "login", password: pw }).then((r) => {
      if (r.ok && r.data.token) {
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
  const logout = () => {
    try {
      sessionStorage.removeItem(tokenKey(room));
    } catch {
      /* niente */
    }
    setToken("");
    setMaster(false);
  };
  const saveDate = () => {
    const y = Number(setDt.y);
    const d = Number(setDt.d);
    if (!validDate(y, Number(setDt.m), d)) return setErr("Data non valida.");
    call({ action: "dateSet", y, m: Number(setDt.m), d }).then((r) => {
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
  const people = (() => {
    const m = new Map();
    ((chest && chest.people) || []).forEach((p) => m.set(p.id, { id: p.id, name: p.name, type: p.type }));
    npcs.forEach((n) => !m.has(n.id) && m.set(n.id, { id: n.id, name: n.name, type: "npc" }));
    (pgs || []).forEach((p) => !m.has(p.id) && m.set(p.id, { id: p.id, name: p.name, type: "pg" }));
    return [...m.values()];
  })();
  const cassa = ((chest && chest.items) || []).filter((x) => x.where === "cassa");
  const money = (chest && chest.money) || { r: 0, a: 0, o: 0 };
  const chestDone = (r, okMsg) => {
    if (!alive.current) return;
    if (r.ok) {
      setChest(r.data.state);
      setCs((c) => ({ ...c, msg: okMsg, results: r.data.results || [] }));
    } else setCs((c) => ({ ...c, msg: CHEST_ERR[r.data && r.data.error] || "Non riuscito.", results: [] }));
  };
  const toObj = (id) => {
    const p = people.find((x) => x.id === id);
    return p ? { id: p.id, type: p.type, name: p.name } : null;
  };
  const giveItem = () => {
    const to = toObj(cs.to);
    if (!cs.item || !to) return setCs({ ...cs, msg: "Scegli l'oggetto e a chi darlo." });
    call({ action: "chestGive", id: cs.item, to }).then((r) => {
      chestDone(r, "Fatto: l'oggetto è passato a " + to.name + ".");
      if (r.ok) setCs((c) => ({ ...c, item: "" }));
    });
  };
  const giveMoney = () => {
    const to = toObj(cs.to);
    const amt = { r: Number(cs.r) || 0, a: Number(cs.a) || 0, o: Number(cs.o) || 0 };
    if (!to || !(amt.r || amt.a || amt.o)) return setCs({ ...cs, msg: "Scegli a chi dare i soldi e quanti." });
    call({ action: "chestMoneyGive", amt, to }).then((r) => chestDone(r, "Soldi dati a " + to.name + "."));
  };
  const npcShare = () => {
    if (!cs.shareItems.length || !cs.shareNpcs.length) return setCs({ ...cs, msg: "Segna almeno un oggetto e un destinatario." });
    call({ action: "chestNpcShare", ids: cs.shareItems, people: cs.shareNpcs.map(toObj).filter(Boolean) }).then((r) => {
      chestDone(r, "Spartizione fatta.");
      if (r.ok) setCs((c) => ({ ...c, shareItems: [] }));
    });
  };
  const tick = (key, id) => setCs((c) => ({ ...c, [key]: c[key].indexOf(id) >= 0 ? c[key].filter((x) => x !== id) : [...c[key], id] }));
  const doHit = () => {
    const p = pgList.find((x) => x.id === hitPg);
    if (!p) return;
    setHit({ pg: p, ...lib.hit(p.character) });
    setHMsg("");
  };
  const sendHit = () => {
    const prot = hit.items.length ? hit.items.map((x) => x.name + " " + x.vp).join(", ") : "nessuna protezione";
    const content = "🎲 Il master colpisce **" + hit.pg.name + "**\n3d6 **" + hit.dice.join(" + ") + " = " + hit.sum + "** → **" + hit.name + "** · VP **" + hit.vp + "** (" + prot + ")" + (hit.isHead ? " · colpo alla testa: danni raddoppiati" : "");
    setHMsg("Invio a Discord…");
    lib.send({ username: "Master", content }).then((r) => alive.current && setHMsg(r.ok ? "Mandato su Discord ✓" : r.reason || "Non inviato a Discord."));
  };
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
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        {NAV.map(([ic, name, go]) => (
          <button key={go} type="button" onClick={() => onGo(go)} style={{ ...card, cursor: "pointer", textAlign: "left", gap: 4 }}>
            <span style={{ fontSize: 26 }}>{ic}</span>
            <span style={{ fontWeight: 800, color: "#fcd34d", fontSize: 13 }}>{name}</span>
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(310px,1fr))", gap: 14, alignItems: "start" }}>
        {/* lavagna */}
        <div style={card}>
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
        <div style={card}>
          <h3 style={title}>🧭 Dove sono i PG (circa 1000 km)</h3>
          {map === undefined && <div style={sub}>Carico…</div>}
          {map && !map.here && <div style={sub}>Sulla mappa non è ancora segnato «Siamo qui»: segnalo dalla Mappa e comparirà qui.</div>}
          {map && map.here && <MapNear map={map} />}
          {map && map.here && <div style={sub}>Il cerchio tratteggiato è largo 1000 km, con «Siamo qui» al centro. Le città hanno il nome; i puntini bianchi sono gli altri luoghi, quelli colorati i punti, le missioni e i dungeon segnati da te.</div>}
          <div>
            <button type="button" style={btnMain} onClick={() => onGo("map")}>Apri la mappa →</button>
          </div>
        </div>

        {/* ferite e stato */}
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={title}>🩺 Ferite e stato dei PG</h3>
            <button type="button" style={btn} onClick={loadPgs} disabled={loadingPg}>{loadingPg ? "…" : "↻"}</button>
          </div>
          {pgs === null && <div style={sub}>Carico le schede…</div>}
          {pgs && states.length === 0 && <div style={sub}>Non ci sono PG ufficiali.</div>}
          <div style={{ display: "grid", gap: 6 }}>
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
                {(s.corruption > 0 || (s.soul !== undefined && s.soul !== 10)) && <div style={sub}>{s.corruption > 0 ? "Corruzione " + s.corruption : ""}{s.corruption > 0 && s.soul !== undefined && s.soul !== 10 ? " · " : ""}{s.soul !== undefined && s.soul !== 10 ? "Anima " + s.soul + "/10" : ""}</div>}
              </div>
            ))}
          </div>
        </div>

        {/* colpisci */}
        <div style={card}>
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
              {hit.isHead && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>Colpo alla testa: danni raddoppiati (salvo la % testa del PG).</div>}
              <div style={{ display: "flex", gap: 6, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" style={btn} onClick={sendHit}>📣 Manda su Discord</button>
                {hMsg && <span style={sub}>{hMsg}</span>}
              </div>
            </div>
          )}
        </div>

        {/* cassa */}
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={title}>🎁 Cassa: dai e spartisci</h3>
            <button type="button" style={btn} onClick={() => { loadChest(); loadNpcs(); }}>↻</button>
          </div>
          {chest === null && <div style={sub}>Carico la cassa…</div>}
          {chest && (
            <>
              <div style={sub}>In cassa: {cassa.length} oggetti · 💰 {money.r || 0} rame, {money.a || 0} argento, {money.o || 0} oro</div>
              <div style={{ fontSize: 12, fontWeight: 800 }}>Prendi dalla cassa e dai a…</div>
              <select value={cs.to} onChange={(e) => setCs({ ...cs, to: e.target.value })} style={field}>
                <option value="">— a chi —</option>
                {["pg", "npc", "name"].map((t) => {
                  const l = people.filter((p) => p.type === t);
                  return l.length ? <optgroup key={t} label={t === "pg" ? "PG" : t === "npc" ? "NPC" : "Altri nomi"}>{l.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup> : null;
                })}
              </select>
              <div style={{ display: "flex", gap: 6 }}>
                <select value={cs.item} onChange={(e) => setCs({ ...cs, item: e.target.value })} style={{ ...field, flex: 1, minWidth: 0 }}>
                  <option value="">— oggetto in cassa —</option>
                  {cassa.map((x) => <option key={x.id} value={x.id}>{x.name}{x.qty > 1 ? " ×" + x.qty : ""} ({x.grade || x.kind})</option>)}
                </select>
                <button type="button" style={btnMain} onClick={giveItem}>Dai</button>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {COIN.map(([k, name]) => (
                  <label key={k} style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                    {name}
                    <span style={{ width: 52 }}>
                      <lib.MmDecimal decimals={0} value={Number(cs[k]) || 0} onChange={(v) => setCs((c) => ({ ...c, [k]: v }))} className="" title={"Monete di " + name} />
                    </span>
                  </label>
                ))}
                <button type="button" style={btn} onClick={giveMoney}>💰 Dai soldi</button>
              </div>

              <div style={{ borderTop: "1px dashed #334155", paddingTop: 8, fontSize: 12, fontWeight: 800 }}>🎲 Spartizione agli NPC</div>
              <div style={sub}>Segna gli oggetti della cassa e chi li riceve: a ogni oggetto prende chi ha il punteggio più basso (a pari punteggio d20), con il valore doppio per gli NPC, come nella spartizione normale.</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {people.filter((p) => p.type !== "pg").map((p) => (
                  <label key={p.id} style={{ fontSize: 12, border: "1px solid " + (cs.shareNpcs.indexOf(p.id) >= 0 ? "#f59e0b" : "#334155"), borderRadius: 999, padding: "2px 9px", cursor: "pointer", background: cs.shareNpcs.indexOf(p.id) >= 0 ? "rgba(245,158,11,.2)" : "transparent" }}>
                    <input type="checkbox" checked={cs.shareNpcs.indexOf(p.id) >= 0} onChange={() => tick("shareNpcs", p.id)} style={{ marginRight: 4 }} />{p.name}
                  </label>
                ))}
                {people.filter((p) => p.type !== "pg").length === 0 && <span style={sub}>Non ci sono NPC: aggiungili dalla Lavagna (NPC fissi) o nella Cassa comune.</span>}
              </div>
              <div style={{ display: "grid", gap: 2, maxHeight: 150, overflowY: "auto" }}>
                {cassa.map((x) => (
                  <label key={x.id} style={{ fontSize: 12, cursor: "pointer" }}>
                    <input type="checkbox" checked={cs.shareItems.indexOf(x.id) >= 0} onChange={() => tick("shareItems", x.id)} style={{ marginRight: 5 }} />{x.name} <span style={sub}>(valore {x.value})</span>
                  </label>
                ))}
                {cassa.length === 0 && <span style={sub}>La cassa non ha oggetti.</span>}
              </div>
              <div>
                <button type="button" style={btnMain} onClick={npcShare}>🎲 Spartisci agli NPC</button>
              </div>
              {cs.msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{cs.msg}</div>}
              {cs.results.map((e) => (
                <div key={e.id} style={sub}>→ {e.item}: {e.toName} ({e.how}{e.rolls && e.rolls.length ? ": " + e.rolls.map((x) => x.name + " " + x.r).join(", ") : ""})</div>
              ))}
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" style={btn} onClick={() => onGo("loot")}>Apri la Cassa comune →</button>
                <button type="button" style={btn} onClick={() => onGo("share")}>Spartizione →</button>
              </div>
            </>
          )}
        </div>

        {/* dadi */}
        <div style={card}>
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
        <div style={card}>
          <h3 style={title}>📅 Data di gioco</h3>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{now ? dateTxt + (now.src === "discord" ? " (letta da Discord)" : " (impostata a mano)") : "Non ancora impostata"}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <input type="text" inputMode="numeric" maxLength={2} value={setDt.d} placeholder="giorno" onChange={(e) => setSetDt({ ...setDt, d: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 64 }} />
            <select value={setDt.m} onChange={(e) => setSetDt({ ...setDt, m: Number(e.target.value) })} style={{ ...field, width: 120 }}>
              {MONTHS.map((m, k) => <option key={m} value={k + 1}>{m}</option>)}
            </select>
            <input type="text" inputMode="numeric" maxLength={4} value={setDt.y} placeholder="anno" onChange={(e) => setSetDt({ ...setDt, y: e.target.value.replace(/\D/g, "") })} style={{ ...field, width: 70 }} />
            <button type="button" style={btnMain} onClick={saveDate}>Imposta</button>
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
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={title}>🎓 Addestramenti di tutti</h3>
            <button type="button" style={btn} onClick={loadPgs} disabled={loadingPg}>{loadingPg ? "…" : "↻"}</button>
          </div>
          {pgs === null && <div style={sub}>Carico le schede…</div>}
          {pgs && trainings.length === 0 && <div style={sub}>Nessun addestramento in corso o da vedere.</div>}
          <div style={{ display: "grid", gap: 6 }}>
            {trainings
              .sort((a, b) => (a.end || 0) - (b.end || 0))
              .map((t) => {
                const left = now ? Math.max(0, t.end - now.abs) : null;
                return (
                  <div key={t.pg.id + t.id} style={{ border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 800 }}>{t.pg.name || "PG"} <span style={{ ...sub, fontWeight: 400 }}>· {t.pg.player}</span></div>
                      <div style={sub}>
                        {t.name} · {t.status === "finito" ? "finito, non ancora visto" : left === 0 ? "pronto" : left === null ? "finisce il " + fmtDate(fromAbs(t.end)) : "tra " + left + (left === 1 ? " giorno" : " giorni") + " (" + fmtDate(fromAbs(t.end)) + ")"}
                      </div>
                    </div>
                    <button type="button" style={btn} onClick={() => onOpenPg(t.pg.id)}>Scheda</button>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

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
