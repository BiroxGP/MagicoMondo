/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Pagina del master: scorciatoie verso le sezioni, data di gioco, registro dei tiri di tutti, dadi che su Discord
// mostrano solo «il master ha lanciato…», anteprima della lavagna attiva e gli addestramenti in corso di tutti i PG.

import { MONTHS, fmtDate, fromAbs, validDate } from "./mmCalendar.js";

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

export default function MmMaster({ React, room, lib, onGo, onOpenPg }) {
  ReactRef = React;
  const { useEffect, useRef, useState } = React;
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
  const [dc, setDc] = useState({ n: 1, mod: 0, show: false });
  const [rolls, setRolls] = useState([]);
  const [dMsg, setDMsg] = useState("");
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
  const loadPgs = () => {
    setLoadingPg(true);
    lib.pg("GET", "").then(async (r) => {
      const list = (r.ok && r.data.list) || [];
      const full = await Promise.all(
        list.map((p) =>
          lib.pg("GET", "?id=" + encodeURIComponent(p.id)).then((x) => ({ id: p.id, name: p.name, player: p.player, trainings: x.ok && x.data.character ? x.data.character.trainings || [] : [] }))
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
    const t = setInterval(() => {
      if (document.hidden) return;
      loadLog();
      loadBoard();
      loadDate(false);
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
    setDMsg("Invio a Discord…");
    lib.send({ username: "Master", content }).then((r) => alive.current && setDMsg(r.ok ? "Su Discord: «Il master ha lanciato " + expr + "»" + (dc.show ? " con il risultato" : " (senza risultato)") : r.reason || "Non inviato a Discord."));
  };

  const dateTxt = now ? fmtDate(now) : "";
  const trainings = (pgs || []).flatMap((p) => (p.trainings || []).filter((t) => t.status === "corso" || (t.status === "finito" && !t.seen)).map((t) => ({ ...t, pg: p })));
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

        {/* dadi */}
        <div style={card}>
          <h3 style={title}>🎲 Dadi del master</h3>
          <div style={sub}>Su Discord compare solo «Il master ha lanciato 2d6». Il risultato lo vedi tu qui sotto (a meno che spunti la casella).</div>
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
              <input type="checkbox" checked={dc.show} onChange={(e) => setDc({ ...dc, show: e.target.checked })} /> Mostra il risultato su Discord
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
