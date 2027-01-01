/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Mappa del Magico Mondo: zoom e trascinamento, «Siamo qui», punti condivisi (li mette il master)
// e note personali (restano su questo dispositivo). Le coordinate sono da 0 a 1 sull'immagine.

import { PLACES, PLACE_TYPES, defaultGeneral, searchPlaces, kmBetween, fmtKm, iconOf, ROUTE, ROUTE_KM, LORE_IMG, PLACE_IMG, STARS } from "./mapPlaces.js";

// React e i suoi elementi arrivano dal programma principale (una seconda copia di React non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const SRC = "/images/mappa_magico_mondo_v4.webp";
// figure (stemmi) sotto un testo di lore: si toccano per vederle grandi
const Pics = ({ list }) => (list && list.length ? (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
    {list.map(([src, cap]) => (
      <a key={src} href={src} target="_blank" rel="noreferrer" title={cap} style={{ display: "block", textDecoration: "none" }}>
        <img src={src} alt={cap} loading="lazy" style={{ display: "block", height: 150, width: "auto", maxWidth: "100%", borderRadius: 6, border: "1px solid #475569", background: "#0f172a" }} />
      </a>
    ))}
  </div>
) : null);
const COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#0f172a"];
const NOTE_COLOR = "#0ea5e9"; // note personali
const NOTE_PT_COLOR = "#a855f7"; // punto di interesse di un giocatore

const rnd = () => Math.random().toString(36).slice(2, 8);
const loadNotes = (key) => {
  try {
    const a = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
const BY_KEY = "mm_map_by";
const savePriv = (key, a) => {
  try {
    localStorage.setItem(key, JSON.stringify(a));
  } catch {
    /* le note non verranno ricordate */
  }
};
// dimensione dei segnaposto (in pixel): ognuno si può rimpicciolire o ingrandire
const SIZE_MIN = 6;
const SIZE_MAX = 48;
// missioni: sono punti del master con uno stato
const MIS = [
  ["aperta", "Aperta", "#f59e0b", "!"],
  ["incorso", "In corso", "#3b82f6", "▶"],
  ["completata", "Completata", "#22c55e", "✓"],
  ["fallita", "Fallita", "#ef4444", "✗"],
];
// dungeon: anche loro sono punti del master con uno stato
const DUN = [
  ["inesplorato", "Inesplorato", "#7c3aed", "?"],
  ["esplorando", "In esplorazione", "#0ea5e9", "⚔"],
  ["ripulito", "Ripulito", "#16a34a", "✓"],
];
// stelle alla TripAdvisor (1-5): se si passa onChange il master le può cambiare (si tocca la stessa stella per azzerare)
function Stars({ label, value, onChange, color = "#f59e0b" }) {
  const v = Number(value) || 0;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}>
      <span style={{ fontWeight: 700, color: "#475569" }}>{label}</span>
      <span style={{ whiteSpace: "nowrap" }} aria-label={label + " " + v + " su 5"}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} onClick={onChange ? () => onChange(v === n ? 0 : n) : undefined} style={{ fontSize: onChange ? 22 : 16, lineHeight: 1, color: n <= v ? color : "#cbd5e1", cursor: onChange ? "pointer" : "default", padding: onChange ? "0 1px" : 0 }}>★</span>
        ))}
      </span>
    </span>
  );
}
const isDun = (st) => DUN.some((d) => d[0] === st);
const misOf = (st) => MIS.concat(DUN).find((m) => m[0] === st) || null;
const defSize = (kind) => (kind === "here" ? 30 : 20);
const sizeOf = (p) => Math.min(SIZE_MAX, Math.max(SIZE_MIN, Number(p && p.size) || defSize(p && p.kind)));
// identificativo casuale di questo dispositivo: serve solo a riconoscere le note che hai scritto tu
const getDev = () => {
  try {
    let d = localStorage.getItem("mm_map_dev");
    if (!d) {
      d = "d" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      localStorage.setItem("mm_map_dev", d);
    }
    return d;
  } catch {
    return "d" + Math.random().toString(36).slice(2, 14);
  }
};
const getBy = () => {
  try {
    return localStorage.getItem(BY_KEY) || "";
  } catch {
    return "";
  }
};

const btn = {
  padding: "6px 10px",
  borderRadius: "8px",
  border: "1px solid #475569",
  background: "#1e293b",
  color: "#fcd34d",
  fontSize: "12px",
  fontWeight: 700,
  cursor: "pointer",
  whiteSpace: "nowrap",
};
const btnOn = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const field = {
  width: "100%",
  padding: "6px 8px",
  borderRadius: "6px",
  border: "1px solid #94a3b8",
  background: "#fff",
  color: "#0f172a",
  fontSize: "13px",
};

// I hook arrivano dal React del programma principale (`React`): una seconda copia di React qui dentro non funzionerebbe.
export default function MmMapPage({ api, room, React }) {
  ReactRef = React;
  const { useEffect, useRef, useState } = React;
  const tkKey = "mm_board_token" + (room ? "_" + room : "");
  const noteKey = "mm_map_notes" + (room ? "_" + room : "");
  const box = useRef(null);
  const root = useRef(null);
  const [pageH, setPageH] = useState(0); // altezza esatta che resta sotto la testata (0 = non ancora misurata)
  const [full, setFull] = useState(false); // schermo intero: la mappa copre tutta la finestra (e, dove si può, anche lo schermo del browser)
  const toggleFull = () => {
    const d = document;
    if (!full) {
      setFull(true);
      try { const el = d.documentElement; if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) { /* il tutto-finestra resta */ }
    } else {
      setFull(false);
      try { if (d.fullscreenElement && d.exitFullscreen) d.exitFullscreen().catch(() => {}); } catch (e) { /* niente */ }
    }
  };
  useEffect(() => {
    if (!full) return undefined;
    const onFs = () => { if (!document.fullscreenElement) setFull(false); };
    const onKey = (e) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("keydown", onKey); };
  }, [full]);
  useEffect(() => { const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 60); return () => clearTimeout(t); }, [full]);
  useEffect(() => () => { try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* niente */ } }, []);
  // La pagina riempie esattamente lo schermo sotto la testata: niente scorrimento, così la barra
  // dei pulsanti non finisce mai sotto la testata fissa (succede nell'app, dove cambiano barre e margini).
  useEffect(() => {
    const calc = () => {
      if (!root.current) return;
      if (window.scrollY) window.scrollTo(0, 0);
      const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      const top = root.current.getBoundingClientRect().top;
      setPageH(Math.max(420, Math.floor(vh - top - 12)));
    };
    calc();
    const t = setTimeout(calc, 300);
    window.addEventListener("resize", calc);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", calc);
    window.addEventListener("orientationchange", calc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", calc);
      if (window.visualViewport) window.visualViewport.removeEventListener("resize", calc);
      window.removeEventListener("orientationchange", calc);
    };
  }, []);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [nat, setNat] = useState(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [map, setMap] = useState({ here: null, points: [], notes: [], rev: -1, lore: { places: {}, types: {}, general: null } });
  const [lorEdit, setLorEdit] = useState(null); // il master scrive il lore di un luogo: { n, text }
  const [gEdit, setGEdit] = useState(null); // il master scrive una voce del lore generale: { id, t, d }
  const [token, setToken] = useState("");
  const [master, setMaster] = useState(false);
  const [dev] = useState(getDev);
  const [sel, setSel] = useState(null); // { kind: 'here' | 'pt' | 'note', id }
  const [edit, setEdit] = useState(null); // modulo aperto
  const [mode, setMode] = useState(null); // { t: 'here' | 'pt' | 'note' | 'move', kind?, id? }
  const [showPts, setShowPts] = useState(true);
  const [fk, setFk] = useState("all"); // filtro: all = tutto, pt = solo punti, mis = solo missioni
  const [fs, setFs] = useState(""); // filtro sullo stato delle missioni
  const [showNotes, setShowNotes] = useState(true);
  const [measAlt, setMeasAlt] = useState(false); // il riquadro «Misura» sta a destra (su telefono in basso); «⇄» lo sposta dall'altra parte
  const [list, setList] = useState(false);
  const [route, setRoute] = useState(false); // percorso fatto dal gruppo finora (linea sulla mappa + cronologia in una legenda a parte)
  const [routeLeg, setRouteLeg] = useState(false); // la legenda della cronologia è aperta
  const [routeSel, setRouteSel] = useState(-1); // tappa evidenziata
  const routeAt = routeSel >= 0 && routeSel < ROUTE.length ? routeSel : ROUTE.length - 1; // quella che si legge: di serie l'ultima
  const [lug, setLug] = useState(false); // pannello «Luoghi»: legenda e ricerca
  const [pq, setPq] = useState("");
  const [ptype, setPtype] = useState("");
  const [focusRaw, setFocus] = useState(null); // luogo trovato con la ricerca
  // note personali: restano su questo dispositivo, non le vede nessun altro
  const [priv, setPriv] = useState(() => loadNotes(noteKey));
  const commitPriv = (next) => {
    setPriv(next);
    savePriv(noteKey, next);
  };
  // puntini su tutti i luoghi: accesi di default, la scelta di ognuno si ricorda sul dispositivo
  const [dots, setDotsRaw] = useState(() => {
    try {
      return localStorage.getItem("mm_map_dots") !== "0";
    } catch {
      return true;
    }
  });
  const setDots = (v) => {
    setDotsRaw(v);
    try {
      localStorage.setItem("mm_map_dots", v ? "1" : "0");
    } catch {
      /* resta solo per questa pagina */
    }
  };
  const [ruler, setRuler] = useState([]); // punti del righello (0..1), per misurare le distanze in km
  const [loreOpen, setLoreOpen] = useState(false); // nel pannello Luoghi: lore generale al posto dell'elenco
  const [login, setLogin] = useState(false);
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState(null); // immagine del percorso aperta in grande: {list, i}
  const stepShot = (d) => setShot((s) => s && { list: s.list, i: (s.i + d + s.list.length) % s.list.length });
  useEffect(() => {
    if (!shot) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setShot(null); else if (e.key === "ArrowRight") stepShot(1); else if (e.key === "ArrowLeft") stepShot(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [!shot]);

  // su telefono (o riquadro stretto) la barra degli strumenti usa solo le icone
  const narrow = size.w > 0 && size.w < 560;
  const L = (icon, text) => (narrow ? icon : icon + " " + text);
  const notes = map.notes || [];
  const fitK = nat && size.w ? Math.min(size.w / nat.w, size.h / nat.h) : 1;
  const clampView = (v) => {
    const k = Math.min(fitK * 12, Math.max(fitK * 0.8, v.k));
    const iw = (nat ? nat.w : 1) * k;
    const ih = (nat ? nat.h : 1) * k;
    const mx = size.w * 0.25;
    const my = size.h * 0.25;
    return { k, x: Math.min(size.w - mx, Math.max(mx - iw, v.x)), y: Math.min(size.h - my, Math.max(my - ih, v.y)) };
  };
  const R = useRef({});
  R.current = { size, nat, fitK, clampView, view, mode, master, dots, ptype, token, places: PLACES.map((p) => (p.n in ((map.lore && map.lore.types) || {}) ? { ...p, t: map.lore.types[p.n] } : p)) };
  const touched = useRef(false);
  const ptrs = useRef(new Map());
  const drag = useRef(null);
  const pinch = useRef(null);

  const fit = () => {
    if (!nat || !size.w) return;
    const k = fitK;
    setView({ k, x: (size.w - nat.w * k) / 2, y: (size.h - nat.h * k) / 2 });
  };
  // misura il riquadro (cambia anche girando il telefono)
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const upd = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // finché non si è toccata la mappa resta adattata alla pagina
  useEffect(() => {
    if (!touched.current) fit();
  }, [nat, size.w, size.h]);
  // rotella del mouse: zoom sul punto sotto il cursore (serve un ascoltatore non passivo)
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomAt = (cx, cy, f) => {
    touched.current = true;
    setView((v) => {
      const nk = Math.min(R.current.fitK * 12, Math.max(R.current.fitK * 0.8, v.k * f));
      return R.current.clampView({ k: nk, x: cx - ((cx - v.x) * nk) / v.k, y: cy - ((cy - v.y) * nk) / v.k });
    });
  };
  const zoomBtn = (f) => zoomAt(size.w / 2, size.h / 2, f);
  const flyTo = (m, minZoom, atY) => {
    if (!nat) return;
    touched.current = true;
    const k = Math.max(view.k, fitK * (minZoom || 2));
    setView(clampView({ k, x: size.w / 2 - m.x * nat.w * k, y: size.h * (atY || 0.5) - m.y * nat.h * k }));
  };
  const flyStage = (s) => flyTo(s, 2.2, narrow ? 0.2 : 0.5);

  const goPlace = (p) => {
    setFocus(p);
    setSel(null);
    setEdit(null);
    flyTo(p, 3.5);
    if (narrow) setLug(false);
  };
  // lore: quello cambiato dal master vince su quello di serie dell'app
  const lorePlaces = (map.lore && map.lore.places) || {};
  const loreOf = (p) => (p.n in lorePlaces ? lorePlaces[p.n] : p.d);
  const general = map.lore && map.lore.general ? map.lore.general : defaultGeneral();
  // tipo dei luoghi: quello cambiato dal master vince su quello di serie
  const typesOv = (map.lore && map.lore.types) || {};
  const starsOv = (map.lore && map.lore.stars) || {};
  const starsOf = (n) => starsOv[n] || STARS[n] || { d: 0, r: 0 };
  const places = PLACES.map((p) => (p.n in typesOv ? { ...p, t: typesOv[p.n] } : p));
  const focus = focusRaw ? places.find((p) => p.n === focusRaw.n) || focusRaw : null;
  const found = searchPlaces(pq, ptype, loreOf, places);
  const typeCol = (t) => (PLACE_TYPES.find((x) => x[0] === t) || [0, 0, "#64748b"])[2];

  // ---- server ----
  const errText = (r) => {
    const e = r && r.data && r.data.error;
    if (e === "not_master") return "La sessione master è scaduta: rientra come master.";
    if (e === "bad_password") return "Password master non corretta.";
    if (e === "no_master") return "La password master non è impostata sul server.";
    if (e === "rate_limited") return "Troppe richieste, aspetta un attimo.";
    if (e === "too_many_notes") return "Hai già il tuo punto di interesse: puoi averne uno solo. Spostalo o cambialo, oppure eliminalo per metterne un altro.";
    if (e === "not_yours") return "Questo punto l'ha messo un altro giocatore: lo può cambiare solo lui o il master.";
    if (e === "network") return "Server non raggiungibile. Riprova.";
    return "Errore del server" + (r && r.status ? " (" + r.status + ")" : "") + ".";
  };
  const fetchMap = (tk) =>
    api("POST", "", { action: "mapGet", dev, ...(tk ? { token: tk } : {}) }, room).then((r) => {
      if (r.ok && r.data && r.data.map) {
        setMap((m) => (m.rev === r.data.map.rev ? m : r.data.map));
        setMaster(!!r.data.master);
      }
      return r;
    });
  useEffect(() => {
    let tk = "";
    try {
      tk = sessionStorage.getItem(tkKey) || "";
    } catch {
      tk = "";
    }
    setToken(tk);
    fetchMap(tk);
    const t = setInterval(() => {
      if (!document.hidden) fetchMap(R.current.token || tk); // il token di adesso: il master può essere entrato dopo
    }, 20000);
    return () => clearInterval(t);
  }, []);
  const saveMap = (next) => {
    setBusy(true);
    setMsg("");
    return api("POST", "", { action: "mapSet", dev, token, here: next.here, points: next.points }, room).then((r) => {
      setBusy(false);
      if (r.ok && r.data && r.data.map) {
        setMap(r.data.map);
        return true;
      }
      if (r.status === 403) setMaster(false);
      setMsg(errText(r));
      return false;
    });
  };
  // le note sono per tutti: aggiungi, cambia, togli (le tue, o tutte se sei il master)
  const noteCall = (op, note, tk) => {
    const t = tk === undefined ? token : tk;
    setBusy(true);
    setMsg("");
    return api("POST", "", { action: "mapNote", op, dev, ...(t ? { token: t } : {}), note }, room).then((r) => {
      setBusy(false);
      if (r.ok && r.data && r.data.map) {
        setMap(r.data.map);
        return r;
      }
      setMsg(errText(r));
      return null;
    });
  };
  // lore (solo master): un luogo alla volta, oppure l'elenco generale
  const loreCall = (payload) => {
    setBusy(true);
    setMsg("");
    return api("POST", "", { action: "mapLore", dev, token, ...payload }, room).then((r) => {
      setBusy(false);
      if (r.ok && r.data && r.data.map) {
        setMap(r.data.map);
        return true;
      }
      if (r.status === 403) setMaster(false);
      setMsg(errText(r));
      return false;
    });
  };
  const doLogin = () => {
    if (!pw) return;
    setBusy(true);
    setMsg("");
    api("POST", "", { action: "login", password: pw }, room).then((r) => {
      setBusy(false);
      if (r.ok && r.data && r.data.token) {
        try {
          sessionStorage.setItem(tkKey, r.data.token);
        } catch {
          /* niente sessionStorage: resta valido solo per questa pagina */
        }
        setToken(r.data.token);
        setPw("");
        setLogin(false);
        fetchMap(r.data.token);
      } else setMsg(errText(r));
    });
  };

  // ---- contenuto dei segnaposto ----
  const pinOf = (s) => {
    if (!s) return null;
    if (s.kind === "here") return map.here ? { ...map.here, kind: "here" } : null;
    if (s.kind === "pt") {
      const p = map.points.find((x) => x.id === s.id);
      return p ? { ...p, kind: "pt" } : null;
    }
    if (s.kind === "priv") {
      const q = priv.find((x) => x.id === s.id);
      return q ? { ...q, kind: "priv" } : null;
    }
    const n = notes.find((x) => x.id === s.id);
    return n ? { ...n, kind: "note" } : null;
  };
  const canEdit = (kind, p) => (kind === "priv" ? true : kind === "note" ? !!(p && p.mine) : master);

  const onTap = (px, py) => {
    const { nat: n, view: v, mode: m } = R.current;
    if (!n) return;
    const x = (px - v.x) / (n.w * v.k);
    const y = (py - v.y) / (n.h * v.k);
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const pos = { x: Math.round(x * 10000) / 10000, y: Math.round(y * 10000) / 10000 };
    if (!m) {
      // con i puntini dei luoghi accesi, toccarne uno apre la sua scheda (con il lore)
      const { dots: dOn, ptype: pt, places: pl } = R.current;
      if (dOn) {
        let best = null;
        let bd = 18;
        pl.forEach((p) => {
          if (pt && p.t !== pt) return;
          const d = Math.hypot(v.x + p.x * n.w * v.k - px, v.y + p.y * n.h * v.k - py);
          if (d < bd) {
            bd = d;
            best = p;
          }
        });
        if (best) {
          setFocus(best);
          setSel(null);
          setEdit(null);
          return;
        }
      }
      setSel(null);
      setEdit(null);
      setFocus(null);
      return;
    }
    if (m.t === "measure") {
      setRuler((r) => [...r, pos]);
      return;
    }
    setMode(null);
    if (m.t === "here") {
      const here = { id: map.here ? map.here.id : "m_" + rnd(), label: map.here ? map.here.label : "", note: map.here ? map.here.note : "", color: "#ef4444", size: map.here ? map.here.size : 0, ...pos };
      saveMap({ here, points: map.points }).then((ok) => ok && setSel({ kind: "here", id: here.id }));
    } else if (m.t === "pt" || m.t === "note" || m.t === "priv") {
      setSel(null);
      setEdit({ kind: m.t, isNew: true, id: "", label: "", note: "", by: getBy(), size: defSize(m.t), color: m.t === "priv" ? NOTE_COLOR : m.t === "note" ? NOTE_PT_COLOR : "#f59e0b", stato: m.mis ? "aperta" : m.dun ? "inesplorato" : "", diff: 0, rew: 0, ...pos });
    } else if (m.t === "move") {
      moveTo(m.kind, m.id, pos);
    }
  };
  const moveTo = (kind, id, pos) => {
    if (kind === "here") {
      if (map.here) saveMap({ here: { ...map.here, ...pos }, points: map.points });
    } else if (kind === "pt") {
      saveMap({ here: map.here, points: map.points.map((p) => (p.id === id ? { ...p, ...pos } : p)) });
    } else if (kind === "priv") {
      commitPriv(priv.map((p) => (p.id === id ? { ...p, ...pos } : p)));
    } else {
      const n = notes.find((p) => p.id === id);
      if (n) noteCall("update", { id, ...pos });
    }
    setSel({ kind, id });
  };
  const saveEdit = () => {
    const e = edit;
    if (!e) return;
    const label = e.label.trim().slice(0, 40);
    const note = e.note.trim().slice(0, 700);
    if (e.kind !== "here" && !label && !note) {
      setMsg("Scrivi almeno un titolo o una nota.");
      return;
    }
    const stato = e.kind === "pt" ? e.stato || "" : "";
    const pin = { id: e.id || (e.kind === "note" ? "n_" : e.kind === "priv" ? "p_" : "m_") + rnd(), x: e.x, y: e.y, label, note, color: stato ? misOf(stato)[2] : e.color, size: e.size === defSize(e.kind) ? 0 : e.size, stato, diff: isDun(stato) ? e.diff || 0 : 0, rew: isDun(stato) ? e.rew || 0 : 0 };
    if (e.kind === "here") {
      saveMap({ here: pin, points: map.points }).then((ok) => {
        if (ok) {
          setEdit(null);
          setSel({ kind: "here", id: pin.id });
        }
      });
    } else if (e.kind === "pt") {
      const points = e.isNew ? [...map.points, pin] : map.points.map((p) => (p.id === pin.id ? pin : p));
      saveMap({ here: map.here, points }).then((ok) => {
        if (ok) {
          setEdit(null);
          setSel({ kind: "pt", id: pin.id });
        }
      });
    } else if (e.kind === "priv") {
      commitPriv(e.isNew ? [...priv, pin] : priv.map((p) => (p.id === pin.id ? pin : p)));
      setEdit(null);
      setSel({ kind: "priv", id: pin.id });
    } else {
      const by = (e.by || "").trim().slice(0, 24);
      try {
        localStorage.setItem(BY_KEY, by);
      } catch {
        /* la firma non verrà ricordata */
      }
      noteCall(e.isNew ? "add" : "update", { ...pin, id: e.isNew ? "" : pin.id, by }).then((r) => {
        if (!r) return;
        setEdit(null);
        if (e.isNew) {
          const mine = r.data.map.notes.filter((n) => n.mine && n.x === pin.x && n.y === pin.y && n.label === label && n.note === note);
          setSel(mine.length ? { kind: "note", id: mine[mine.length - 1].id } : null);
        } else setSel({ kind: "note", id: pin.id });
      });
      return;
    }
    setMsg("");
  };
  const remove = (p) => {
    if (!confirm("Eliminare «" + (p.label || (p.kind === "here" ? "Siamo qui" : "questo punto")) + "»?")) return;
    setSel(null);
    if (p.kind === "here") saveMap({ here: null, points: map.points });
    else if (p.kind === "pt") saveMap({ here: map.here, points: map.points.filter((x) => x.id !== p.id) });
    else if (p.kind === "priv") commitPriv(priv.filter((x) => x.id !== p.id));
    else noteCall("del", { id: p.id });
  };

  // ---- gesti: un dito trascina, due dita zoomano ----
  const down = (e) => {
    if (e.target.closest && e.target.closest("[data-ui]")) return;
    const el = box.current;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* il puntatore non è più attivo: si prosegue senza cattura */
    }
    const r = el.getBoundingClientRect();
    ptrs.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    const pts = [...ptrs.current.values()];
    const v = R.current.view;
    if (pts.length === 1) {
      drag.current = { sx: pts[0].x, sy: pts[0].y, vx: v.x, vy: v.y, moved: false };
    } else if (pts.length === 2) {
      const [a, b] = pts;
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: { ...v } };
      if (drag.current) drag.current.moved = true;
    }
  };
  const move = (e) => {
    if (!ptrs.current.has(e.pointerId)) return;
    const r = box.current.getBoundingClientRect();
    ptrs.current.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    const pts = [...ptrs.current.values()];
    const { clampView: cv, fitK: fk } = R.current;
    if (pts.length >= 2 && pinch.current) {
      touched.current = true;
      const [a, b] = pts;
      const p = pinch.current;
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const nk = Math.min(fk * 12, Math.max(fk * 0.8, (p.v.k * d) / p.d));
      setView(cv({ k: nk, x: mx - ((p.mx - p.v.x) * nk) / p.v.k, y: my - ((p.my - p.v.y) * nk) / p.v.k }));
    } else if (pts.length === 1 && drag.current) {
      const g = drag.current;
      const dx = pts[0].x - g.sx;
      const dy = pts[0].y - g.sy;
      if (!g.moved && Math.hypot(dx, dy) > 5) g.moved = true;
      if (g.moved) {
        touched.current = true;
        setView((v) => cv({ ...v, x: g.vx + dx, y: g.vy + dy }));
      }
    }
  };
  const up = (e) => {
    const p = ptrs.current.get(e.pointerId);
    if (!p) return;
    ptrs.current.delete(e.pointerId);
    const g = drag.current;
    if (ptrs.current.size === 0) {
      if (g && !g.moved && e.type === "pointerup") onTap(p.x, p.y);
      drag.current = null;
      pinch.current = null;
    } else if (ptrs.current.size === 1) {
      // dopo lo zoom a due dita il dito rimasto riparte da qui senza saltare
      const [rest] = [...ptrs.current.values()];
      drag.current = { sx: rest.x, sy: rest.y, vx: R.current.view.x, vy: R.current.view.y, moved: true };
      pinch.current = null;
    }
  };

  // ---- cosa si disegna ----
  const pins = [];
  if (map.here) pins.push({ ...map.here, kind: "here" });
  const okPt = (p) => (fk === "all" || (fk === "pt" ? !p.stato : fk === "dun" ? isDun(p.stato) : !!p.stato && !isDun(p.stato))) && (!fs || p.stato === fs);
  const shownPts = map.points.filter(okPt);
  const shownNotes = fk === "mis" || fk === "dun" || fs ? [] : notes;
  const shownPriv = fk === "mis" || fk === "dun" || fs ? [] : priv;
  if (showPts) shownPts.forEach((p) => pins.push({ ...p, kind: "pt" }));
  if (showNotes) shownNotes.forEach((p) => pins.push({ ...p, kind: "note" }));
  if (showNotes) shownPriv.forEach((p) => pins.push({ ...p, kind: "priv" }));
  const myPoint = notes.find((n) => n.own);
  const nMis = map.points.filter((p) => p.stato && !isDun(p.stato)).length;
  // i luoghi della mappa che sono dungeon (di serie o resi tali dal master) contano nel filtro Dungeon insieme ai punti dungeon
  const dunPlaces = places.filter((p) => p.t === "dungeon");
  const nDun = map.points.filter((p) => isDun(p.stato)).length + dunPlaces.length;
  const labelsOn = view.k >= fitK * 1.5;
  const selPin = pinOf(sel);
  const rulerKm = ruler.reduce((a, p, i) => (i ? a + kmBetween(ruler[i - 1], p) : 0), 0);
  const hint =
    mode &&
    mode.t !== "measure" &&
    (mode.t === "here"
      ? "Tocca la mappa dove vi trovate adesso"
      : mode.t === "pt"
        ? mode.mis
          ? "Tocca la mappa dove mettere la missione"
          : mode.dun
            ? "Tocca la mappa dove mettere il dungeon"
            : "Tocca la mappa dove mettere il punto"
        : mode.t === "note"
          ? "Tocca la mappa dove mettere il tuo punto di interesse (ne hai uno solo, lo vedono tutti)"
          : mode.t === "priv"
          ? "Tocca la mappa dove mettere la tua nota (la vedi solo tu)"
          : "Tocca la mappa dove spostarlo");
  const kindName = (k, st) => (k === "priv" ? "Nota personale" : k === "note" ? "Punto di interesse" : k === "here" ? "Siamo qui" : k === "pt" ? (st ? (isDun(st) ? "Dungeon" : "Missione") : "Punto della mappa") : "Nota");

  const pinEl = (p) => {
    const sx = view.x + p.x * (nat ? nat.w : 0) * view.k;
    const sy = view.y + p.y * (nat ? nat.h : 0) * view.k;
    if (sx < -40 || sy < -40 || sx > size.w + 40 || sy > size.h + 40) return null;
    const on = sel && sel.kind === p.kind && sel.id === p.id;
    const showLabel = p.kind === "here" || on || labelsOn;
    const text = p.label || (p.kind === "here" ? "Siamo qui" : "");
    const sz = sizeOf(p);
    const bw = sz < 10 ? 1 : sz < 16 ? 2 : 3;
    const hit = Math.max(26, sz); // l'area da toccare resta comoda anche se il punto è piccolissimo
    const shape =
      p.kind === "here"
        ? { width: sz, height: sz, borderRadius: "50%", background: "#ef4444", border: bw + "px solid #fff", color: "#fff", fontSize: Math.round(sz * 0.53), animation: "mmPulse 1.6s infinite" }
        : p.kind === "pt" && p.stato
          ? { width: sz, height: sz, borderRadius: isDun(p.stato) ? 2 : Math.max(3, Math.round(sz * 0.3)), background: misOf(p.stato)[2], border: bw + "px solid #fff", color: "#fff", fontSize: Math.round(sz * 0.6) }
          : p.kind === "pt"
          ? { width: sz, height: sz, borderRadius: "50%", background: p.color, border: bw + "px solid #fff", color: "#fff", fontSize: Math.round(sz * 0.5) }
          : p.kind === "note"
            ? { width: sz, height: sz, borderRadius: "50%", background: p.color || NOTE_PT_COLOR, border: bw + "px solid #fff", color: "#fff", fontSize: Math.round(sz * 0.55) }
            : { width: sz, height: sz, borderRadius: Math.max(2, Math.round(sz / 4)), background: p.color || NOTE_COLOR, border: bw + "px dashed #fff", color: "#fff", fontSize: Math.round(sz * 0.55) };
    return (
      <div key={p.kind + p.id} style={{ position: "absolute", left: sx, top: sy, transform: "translate(-50%,-50%)", zIndex: on ? 6 : p.kind === "here" ? 5 : 4 }}>
        <button
          type="button"
          data-ui="1"
          onClick={() => {
            if (R.current.mode && R.current.mode.t === "move") return;
            setEdit(null);
            setSel({ kind: p.kind, id: p.id });
          }}
          title={text || kindName(p.kind, p.stato)}
          style={{ width: hit, height: hit, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", border: "none", padding: 0, cursor: "pointer" }}
        >
          <span
            style={{
              ...shape,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: on ? "0 0 0 3px #fcd34d, 0 2px 6px rgba(0,0,0,.6)" : sz < 12 ? "0 1px 3px rgba(0,0,0,.6)" : "0 2px 6px rgba(0,0,0,.6)",
              fontWeight: 900,
              lineHeight: 1,
            }}
          >
            {p.kind === "here" ? (sz >= 14 ? "★" : "") : p.kind === "pt" ? (p.stato && sz >= 12 ? misOf(p.stato)[3] : "") : p.kind === "note" ? (sz >= 14 ? "👤" : "") : sz >= 14 ? "✎" : ""}
          </span>
        </button>
        {showLabel && text && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "100%",
              transform: "translateX(-50%)",
              marginTop: 2,
              maxWidth: 150,
              padding: "1px 6px",
              borderRadius: 6,
              background: p.kind === "here" ? "#ef4444" : "rgba(255,255,255,.92)",
              color: p.kind === "here" ? "#fff" : "#0f172a",
              border: "1px solid rgba(0,0,0,.35)",
              fontSize: 11,
              fontWeight: 800,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              pointerEvents: "none",
            }}
          >
            {text}
          </div>
        )}
      </div>
    );
  };

  const panel = { position: "absolute", left: 8, right: 8, bottom: 8, zIndex: 20, background: "#fff", color: "#0f172a", borderRadius: 12, padding: 12, boxShadow: "0 4px 18px rgba(0,0,0,.5)", maxWidth: 520, margin: "0 auto", maxHeight: "60%", overflowY: "auto" };

  return (
    <div ref={root} style={full ? { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 80, background: "#020617", padding: 6, display: "flex", flexDirection: "column" } : { margin: "0 auto", height: pageH ? pageH : "calc(100dvh - 120px)", minHeight: 420, display: "flex", flexDirection: "column" }}>
      <style>{"@keyframes mmPulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.8),0 2px 6px rgba(0,0,0,.6)}70%{box-shadow:0 0 0 14px rgba(239,68,68,0),0 2px 6px rgba(0,0,0,.6)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0),0 2px 6px rgba(0,0,0,.6)}}"}</style>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 6 }}>
        <button type="button" style={btn} onClick={() => zoomBtn(1.5)} title="Ingrandisci">＋</button>
        <button type="button" style={btn} onClick={() => zoomBtn(1 / 1.5)} title="Rimpicciolisci">－</button>
        <button type="button" style={btn} onClick={() => { touched.current = false; fit(); }} title="Tutta la mappa">{L("⤢", "Tutta")}</button>
        <button type="button" style={btn} disabled={!map.here} onClick={() => map.here && (flyTo(map.here, 2.5), setSel({ kind: "here", id: map.here.id }))} title="Vai a dove siete">{L("🚩", "Dove siamo")}</button>
        <button type="button" style={list ? btnOn : btn} onClick={() => { setList(!list); setLug(false); }} title="Elenco dei punti">{L("📋", "Elenco")}</button>
        <button type="button" style={lug ? btnOn : btn} onClick={() => { setLug(!lug); setList(false); }} title="Legenda dei luoghi e ricerca">{L("🔎", "Luoghi")}</button>
        <button type="button" style={route ? btnOn : btn} onClick={() => { const on = !route; setRoute(on); setRouteLeg(on); setRouteSel(on ? ROUTE.length - 1 : -1); if (on) { setLug(false); setList(false); } }} title="Il percorso fatto dal gruppo finora, con la cronologia di gioco">{L("🥾", "Percorso")}</button>
        <button type="button" style={dots ? btnOn : btn} onClick={() => setDots(!dots)} title="Mostra o nascondi i cerchietti su tutti i luoghi della mappa">{L("⚪", "Cerchietti")}</button>
        <button type="button" style={!showPts && !showNotes && !dots ? btnOn : btn} onClick={() => { const clean = showPts || showNotes || dots; setShowPts(!clean); setShowNotes(!clean); setDots(!clean); }} title="Nasconde cerchietti, punti, missioni e note per vedere la mappa pulita; premi di nuovo per rimettere tutto">{L("🧹", "Mappa pulita")}</button>
        <button type="button" style={mode && mode.t === "measure" ? btnOn : btn} onClick={() => { setEdit(null); setSel(null); setFocus(null); if (mode && mode.t === "measure") { setMode(null); setRuler([]); } else { setRuler([]); setMode({ t: "measure" }); } }} title="Misura le distanze in km (la scala è la barra viola dei 100 km)">{L("📏", "Misura")}</button>
        <button type="button" style={showPts ? btnOn : btn} onClick={() => setShowPts(!showPts)} title="Mostra o nascondi i punti del master">{L("📍", "Punti")}</button>
        <button type="button" style={list && fk === "mis" ? btnOn : btn} onClick={() => { setShowPts(true); setFk("mis"); setFs(""); setLug(false); setList(true); }} title="Le missioni: elenco e filtri">{L("🎯", "Missioni")}{nMis ? " " + nMis : ""}</button>
        <button type="button" style={list && fk === "dun" ? btnOn : btn} onClick={() => { setShowPts(true); setFk("dun"); setFs(""); setLug(false); setList(true); }} title="I dungeon: elenco e filtri">{L("🏰", "Dungeon")}{nDun ? " " + nDun : ""}</button>
        <button type="button" style={showNotes ? btnOn : btn} onClick={() => setShowNotes(!showNotes)} title="Mostra o nascondi le note personali e i punti dei giocatori">{L("✎", "Note")}</button>
        <span style={{ flex: 1 }} />
        <button type="button" style={full ? btnOn : btn} onClick={toggleFull} title={full ? "Esci dallo schermo intero (Esc)" : "Mappa a schermo intero: usa tutta la finestra e, dove si può, tutto lo schermo"}>{full ? "✕ Esci" : L("⛶", "Schermo intero")}</button>
        <button type="button" style={mode && mode.t === "priv" ? btnOn : btn} onClick={() => { setEdit(null); setMode(mode && mode.t === "priv" ? null : { t: "priv" }); }} title="Una nota tua sulla mappa: la vedi solo tu, resta su questo dispositivo">{narrow ? "＋ Nota" : "＋ Nota mia"}</button>
        <button type="button" style={mode && mode.t === "note" ? btnOn : btn} onClick={() => { setEdit(null); if (myPoint) { setMode(null); setFocus(null); flyTo(myPoint, 2.5); setSel({ kind: "note", id: myPoint.id }); } else setMode(mode && mode.t === "note" ? null : { t: "note" }); }} title="Il tuo punto di interesse con la nota del tuo personaggio: ne hai uno solo e lo vedono tutti">{myPoint ? (narrow ? "📌" : "📌 Il mio punto") : narrow ? "＋ Punto" : "＋ Il mio punto"}</button>
        {master ? (
          <>
            <button type="button" style={mode && mode.t === "here" ? btnOn : btn} onClick={() => { setEdit(null); setMode(mode && mode.t === "here" ? null : { t: "here" }); }}>{narrow ? "🚩 Siamo qui" : "🚩 Metti «Siamo qui»"}</button>
            <button type="button" style={mode && mode.t === "pt" && !mode.mis && !mode.dun ? btnOn : btn} onClick={() => { setEdit(null); setMode(mode && mode.t === "pt" && !mode.mis && !mode.dun ? null : { t: "pt" }); }} title="Un punto che vedono tutti">{narrow ? "＋ Punto" : "＋ Punto per tutti"}</button>
            <button type="button" style={mode && mode.mis ? btnOn : btn} onClick={() => { setEdit(null); setMode(mode && mode.mis ? null : { t: "pt", mis: true }); }} title="Una missione sulla mappa: la vedono tutti">{narrow ? "＋ Missione" : "＋ Missione per tutti"}</button>
            <button type="button" style={mode && mode.dun ? btnOn : btn} onClick={() => { setEdit(null); setMode(mode && mode.dun ? null : { t: "pt", dun: true }); }} title="Un dungeon sulla mappa: lo vedono tutti">{narrow ? "＋ Dungeon" : "＋ Dungeon per tutti"}</button>
          </>
        ) : (
          <button type="button" style={login ? btnOn : btn} onClick={() => setLogin(!login)} title="Il master può segnare dove siete e mettere i punti">{narrow ? "🔑 Master" : "🔑 Sono il master"}</button>
        )}
      </div>
      {login && !master && (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doLogin()} placeholder="Password master" style={{ ...field, width: 220 }} />
          <button type="button" style={btn} onClick={doLogin} disabled={busy}>Entra</button>
          <span style={{ fontSize: 11, color: "#94a3b8" }}>Entrando qui prendi il posto della sessione master aperta altrove.</span>
        </div>
      )}
      {msg && <div style={{ fontSize: 12, color: "#fca5a5", marginBottom: 6 }}>{msg}</div>}
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => {
          if (e.target.closest && e.target.closest("[data-ui]")) return;
          const r = box.current.getBoundingClientRect();
          zoomAt(e.clientX - r.left, e.clientY - r.top, 2);
        }}
        style={{ position: "relative", flex: 1, minHeight: 260, overflow: "hidden", borderRadius: 12, border: "2px solid #334155", background: "#0b1220", touchAction: "none", cursor: mode ? "crosshair" : "grab", userSelect: "none" }}
      >
        <img
          src={SRC}
          alt="Mappa del Magico Mondo"
          draggable={false}
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          style={{ position: "absolute", left: 0, top: 0, width: nat ? nat.w : "auto", height: nat ? nat.h : "auto", maxWidth: "none", transformOrigin: "0 0", transform: `translate(${view.x}px,${view.y}px) scale(${view.k})`, pointerEvents: "none", willChange: "transform", opacity: nat ? 1 : 0 }}
        />
        {!nat && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>Carico la mappa…</div>}
        {nat && dots && places.filter((p) => !ptype || p.t === ptype).map((p) => {
          const sx = view.x + p.x * nat.w * view.k;
          const sy = view.y + p.y * nat.h * view.k;
          if (sx < -10 || sy < -10 || sx > size.w + 10 || sy > size.h + 10) return null;
          // da lontano un puntino colorato per tipo; ingrandendo, l'icona adatta al luogo
          if (view.k < fitK * 1.5) return <div key={"d" + p.n} title={p.n} style={{ position: "absolute", left: sx, top: sy, width: 8, height: 8, marginLeft: -4, marginTop: -4, borderRadius: "50%", background: typeCol(p.t), border: "1px solid #fff", boxShadow: "0 0 2px rgba(0,0,0,.8)", pointerEvents: "none", zIndex: 3 }} />;
          return <div key={"d" + p.n} title={p.n} style={{ position: "absolute", left: sx, top: sy, width: 26, height: 26, marginLeft: -13, marginTop: -13, borderRadius: "50%", background: "rgba(255,255,255,.92)", border: "2px solid " + typeCol(p.t), boxShadow: "0 1px 4px rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, lineHeight: 1, pointerEvents: "none", zIndex: 3 }}>{iconOf(p)}</div>;
        })}
        {nat && focus && (
          <div style={{ position: "absolute", left: view.x + focus.x * nat.w * view.k, top: view.y + focus.y * nat.h * view.k, zIndex: 7, pointerEvents: "none" }}>
            <div style={{ position: "absolute", width: 34, height: 34, marginLeft: -17, marginTop: -17, borderRadius: "50%", border: "3px solid #fcd34d", boxShadow: "0 0 0 2px rgba(15,23,42,.8)", animation: "mmPulse 1.4s infinite" }} />
            <div style={{ position: "absolute", left: 0, top: 22, transform: "translateX(-50%)", background: "#0f172a", color: "#fcd34d", border: "1px solid #f59e0b", borderRadius: 6, padding: "1px 8px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>{focus.n}</div>
          </div>
        )}
        {nat && ruler.length > 0 && (
          <svg data-ui="1" width={size.w} height={size.h} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", zIndex: 9 }}>
            {(() => {
              const sp = ruler.map((p) => ({ x: view.x + p.x * nat.w * view.k, y: view.y + p.y * nat.h * view.k }));
              const pts = sp.map((p) => p.x + "," + p.y).join(" ");
              return (
                <g>
                  {sp.length > 1 && <polyline points={pts} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
                  {sp.length > 1 && <polyline points={pts} fill="none" stroke="#7c3aed" strokeWidth="3" strokeDasharray="9 6" strokeLinecap="round" strokeLinejoin="round" />}
                  {sp.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 7 : 5} fill={i === 0 ? "#22c55e" : "#7c3aed"} stroke="#fff" strokeWidth="2" />)}
                  {sp.map((p, i) => i === 0 ? null : (
                    <text key={"t" + i} x={(p.x + sp[i - 1].x) / 2} y={(p.y + sp[i - 1].y) / 2 - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fcd34d" stroke="#0f172a" strokeWidth="3" paintOrder="stroke">{fmtKm(kmBetween(ruler[i - 1], ruler[i]))}</text>
                  ))}
                </g>
              );
            })()}
          </svg>
        )}
        {nat && route && (
          <svg data-ui="1" width={size.w} height={size.h} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", zIndex: 8 }}>
            {(() => {
              // chi torna in un luogo già visitato viene spostato un poco, così i numeri non si sovrappongono
              const seen = {};
              const sp = ROUTE.map((s) => {
                const c = seen[s.n] || 0;
                seen[s.n] = c + 1;
                return { ...s, sx: view.x + s.x * nat.w * view.k + c * 20, sy: view.y + s.y * nat.h * view.k - c * 16 };
              });
              // ogni tratto è un percorso: dritto a piedi, lungo i punti al largo se fatto in nave
              const legs = sp.slice(1).map((p, i) => [sp[i], ...p.sea.map((q) => ({ sx: view.x + q.x * nat.w * view.k, sy: view.y + q.y * nat.h * view.k })), p]);
              const line = (path) => path.map((p) => p.sx + "," + p.sy).join(" ");
              const pts = legs.length ? line([sp[0], ...legs.flatMap((l) => l.slice(1))]) : "";
              return (
                <g>
                  <polyline points={pts} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
                  <polyline points={pts} fill="none" stroke="#0d9488" strokeWidth="3.5" strokeDasharray="10 6" strokeLinecap="round" strokeLinejoin="round" />
                  {legs.map((l, i) => l.length > 2 && <polyline key={"m" + i} points={line(l)} fill="none" stroke="#1d4ed8" strokeWidth="3.5" strokeDasharray="10 6" strokeLinecap="round" strokeLinejoin="round" />)}
                  {legs.map((l, i) => {
                    // freccia a metà di ogni tratto: dove si andava
                    const k = Math.floor((l.length - 1) / 2), a = l[k], p = l[k + 1], mx = (a.sx + p.sx) / 2, my = (a.sy + p.sy) / 2, ang = (Math.atan2(p.sy - a.sy, p.sx - a.sx) * 180) / Math.PI;
                    return <polygon key={"a" + i} points="-6,-5 6,0 -6,5" fill={l.length > 2 ? "#1d4ed8" : "#0f766e"} stroke="#fff" strokeWidth="1.5" transform={"translate(" + mx + "," + my + ") rotate(" + ang + ")"} />;
                  })}
                  {sp.map((p, i) => {
                    const last = i === sp.length - 1, on = routeSel === i;
                    return (
                      <g key={"s" + i} style={{ pointerEvents: "all", cursor: "pointer" }} onClick={() => { setRouteSel(i); setRouteLeg(true); }}>
                        <circle cx={p.sx} cy={p.sy} r={on || last ? 13 : 11} fill={last ? "#ef4444" : on ? "#f59e0b" : "#0d9488"} stroke="#fff" strokeWidth="2.5" />
                        <text x={p.sx} y={p.sy + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{i + 1}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })()}
          </svg>
        )}
        {nat && pins.map(pinEl)}
        {route && routeLeg && (
          <div data-ui="1" style={{ position: "absolute", zIndex: 25, background: "rgba(15,23,42,.97)", border: "1px solid #0d9488", borderRadius: 10, padding: 8, display: "flex", flexDirection: "column", gap: 6, color: "#e2e8f0", fontSize: 12, ...(narrow ? { left: 8, right: 8, bottom: 8, maxHeight: "62%" } : { top: 8, right: 8, bottom: 8, width: 310, maxWidth: "46%" }) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <strong style={{ color: "#5eead4" }}>🥾 Percorso del gruppo</strong>
              <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 11 }}>{ROUTE.length} tappe · circa {Math.round(ROUTE_KM).toLocaleString("it-IT")} km indicativi</span>
              <button type="button" style={{ ...btn, padding: "2px 8px" }} onClick={() => setRouteLeg(false)} aria-label="Chiudi la legenda (la linea resta)">✕</button>
            </div>
            {!narrow && <div style={{ fontSize: 11, color: "#94a3b8" }}>Tocca un numero, qui o sulla mappa, per leggere quella tappa: all'apertura c'è l'ultima. La linea è indicativa (in blu i tratti in nave).</div>}
            <div role="group" aria-label="Tappe" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {ROUTE.map((s, i) => (
                <button key={i} type="button" title={i + 1 + ". " + s.n + " · " + s.when} aria-pressed={routeAt === i} onClick={() => { setRouteSel(i); flyStage(s); }} style={{ width: 27, height: 27, padding: 0, borderRadius: "50%", border: routeAt === i ? "3px solid #fff" : "3px solid transparent", background: i === ROUTE.length - 1 ? "#ef4444" : routeAt === i ? "#f59e0b" : "#0d9488", color: "#fff", fontWeight: 800, fontSize: 11, cursor: "pointer" }}>{i + 1}</button>
              ))}
            </div>
            <div key={routeAt} style={{ flex: 1, overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {[[ROUTE[routeAt], routeAt]].map(([s, i]) => (
                <div key={i} data-stage={i + 1} onClick={() => flyStage(s)} style={{ cursor: "pointer", border: "1px solid #f59e0b", background: "rgba(245,158,11,.12)", borderRadius: 8, padding: "5px 7px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ flexShrink: 0, width: 20, height: 20, borderRadius: "50%", background: i === ROUTE.length - 1 ? "#ef4444" : "#0d9488", color: "#fff", fontWeight: 800, fontSize: 11, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                    <strong style={{ color: "#fcd34d" }}>{s.n}</strong>
                    {i === ROUTE.length - 1 && <span style={{ color: "#fca5a5", fontWeight: 800 }}>· siamo qui</span>}
                  </div>
                  <div style={{ color: "#5eead4", fontSize: 11, margin: "2px 0 3px 26px" }}>{s.when}</div>
                  {s.sea.length > 0 && <div style={{ color: "#93c5fd", fontSize: 11, fontWeight: 800, margin: "0 0 3px 26px" }}>⛵ Arrivati in nave da {ROUTE[i - 1].n}</div>}
                  {s.pics.length > 0 && (
                    <div style={{ margin: "0 0 5px 26px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 4 }}>
                      {s.pics.map((p, k) => (
                        <button key={p.src} type="button" title={p.cap} onClick={(e) => { e.stopPropagation(); setShot({ list: s.pics, i: k }); }} style={{ padding: 0, border: "1px solid #475569", borderRadius: 6, overflow: "hidden", background: "#0f172a", cursor: "zoom-in", lineHeight: 0 }}>
                          <img src={p.mini} alt={p.cap} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "cover" }} />
                        </button>
                      ))}
                    </div>
                  )}
                  <div style={{ margin: "0 0 0 26px", display: "flex", flexDirection: "column", gap: 3 }}>
                    {s.ev.map(([d, t], k) => (
                      <div key={k} style={{ lineHeight: 1.35 }}>
                        <span style={{ color: "#a5b4fc", fontWeight: 700 }}>{d}: </span>
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                <button type="button" style={{ ...btn, visibility: routeAt > 0 ? "visible" : "hidden" }} onClick={() => { setRouteSel(routeAt - 1); flyStage(ROUTE[routeAt - 1]); }}>‹ Prima</button>
                <button type="button" style={{ ...btn, visibility: routeAt < ROUTE.length - 1 ? "visible" : "hidden" }} onClick={() => { setRouteSel(routeAt + 1); flyStage(ROUTE[routeAt + 1]); }}>Dopo ›</button>
              </div>
            </div>
          </div>
        )}
        {mode && mode.t === "measure" && (
          <div
            data-ui="1"
            style={{ position: "absolute", zIndex: 30, background: "rgba(15,23,42,.93)", color: "#e9d5ff", border: "1px solid #a78bfa", borderRadius: 10, padding: "6px 8px", fontSize: 12, display: "flex", flexDirection: "column", gap: 5, ...(narrow ? { left: 8, right: 8, [measAlt ? "top" : "bottom"]: 8 } : { width: 200, top: 8, [measAlt ? "left" : "right"]: 8 }) }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
              <div style={{ fontWeight: 800, lineHeight: 1.3 }}>
                {ruler.length < 2 ? "📏 Tocca la mappa per segnare i punti" : "📏 " + fmtKm(rulerKm) + " in " + (ruler.length - 1) + (ruler.length === 2 ? " tratto" : " tratti")}
              </div>
              <button type="button" style={{ ...btn, padding: "1px 7px", fontSize: 11, flexShrink: 0 }} onClick={() => setMeasAlt(!measAlt)} title="Sposta questo riquadro dall'altra parte">⇄</button>
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {map.here && ruler.length === 0 && <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} onClick={() => setRuler([{ x: map.here.x, y: map.here.y }])}>🚩 Da «Siamo qui»</button>}
              <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} disabled={!ruler.length} onClick={() => setRuler((r) => r.slice(0, -1))}>↶ Annulla</button>
              <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} disabled={!ruler.length} onClick={() => setRuler([])}>Azzera</button>
              <button type="button" style={{ ...btn, padding: "3px 8px", fontSize: 11 }} onClick={() => { setMode(null); setRuler([]); }}>Fine</button>
            </div>
            <div style={{ fontSize: 10, color: "#a5b4fc" }}>Barra viola = 100 km. Linea d'aria.</div>
          </div>
        )}
        {focus && !edit && !selPin && !(mode && mode.t === "measure") && (
          <div data-ui="1" style={{ ...panel, zIndex: 26, left: lug && !narrow ? 290 : 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{iconOf(focus)}</span>
              <strong style={{ flex: 1, fontSize: 15 }}>{focus.n}</strong>
              <span style={{ fontSize: 11, color: "#64748b" }}>{(PLACE_TYPES.find((x) => x[0] === focus.t) || [0, ""])[1]}</span>
            </div>
            {master && (
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>Tipo:</span>
                {PLACE_TYPES.map(([k, name, col]) => (
                  <button key={k} type="button" disabled={busy || focus.t === k} onClick={() => loreCall({ ptype: { name: focus.n, type: k } })} style={{ ...btn, padding: "2px 7px", fontSize: 11, background: focus.t === k ? col : "#e2e8f0", color: focus.t === k ? "#fff" : "#0f172a", borderColor: col }}>{name}</button>
                ))}
                {focus.n in typesOv && <button type="button" disabled={busy} onClick={() => loreCall({ ptype: { name: focus.n, type: "" } })} style={{ ...btn, padding: "2px 7px", fontSize: 11, background: "#fee2e2", color: "#991b1b", borderColor: "#fca5a5" }}>Tipo di serie</button>}
              </div>
            )}
            {focus.t === "dungeon" && !(starsOf(focus.n).d > 0 || starsOf(focus.n).r > 0) && <div style={{ fontSize: 12, marginTop: 6, color: "#64748b", fontStyle: "italic" }}>☆ Non ancora valutato da Dungeons Advisor</div>}
            {focus.t === "dungeon" && (master || starsOf(focus.n).d > 0 || starsOf(focus.n).r > 0) && (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 6 }}>
                <Stars label="Difficoltà" value={starsOf(focus.n).d} color="#dc2626" onChange={master && !busy ? (n) => loreCall({ stars: { name: focus.n, d: n, r: starsOf(focus.n).r } }) : undefined} />
                <Stars label="Ricompensa" value={starsOf(focus.n).r} onChange={master && !busy ? (n) => loreCall({ stars: { name: focus.n, d: starsOf(focus.n).d, r: n } }) : undefined} />
              </div>
            )}
            {map.here && <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>🚩 a circa {fmtKm(kmBetween(map.here, focus))} da «Siamo qui» (in linea d'aria)</div>}
            {lorEdit && lorEdit.n === focus.n ? (
              <div style={{ marginTop: 6 }}>
                <textarea value={lorEdit.text} onChange={(e) => setLorEdit({ n: focus.n, text: e.target.value })} rows={7} maxLength={4000} placeholder="Cosa si sa di questo posto…" style={{ ...field, resize: "vertical", lineHeight: 1.4 }} />
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <button type="button" disabled={busy} style={{ ...btn, background: "#16a34a", color: "#fff", borderColor: "#16a34a" }} onClick={() => loreCall({ place: { name: focus.n, text: lorEdit.text } }).then((ok) => ok && setLorEdit(null))}>Salva</button>
                  <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => setLorEdit(null)}>Annulla</button>
                  {focus.n in lorePlaces && <button type="button" disabled={busy} style={{ ...btn, background: "#fee2e2", color: "#991b1b", borderColor: "#fca5a5" }} onClick={() => confirm("Tornare al testo di serie di «" + focus.n + "»?") && loreCall({ place: { name: focus.n, reset: true } }).then((ok) => ok && setLorEdit(null))}>Testo di serie</button>}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 13, lineHeight: 1.45, marginTop: 6, color: loreOf(focus) ? "#0f172a" : "#64748b" }}>{loreOf(focus) || "Ancora nessuna notizia su questo posto."}</div>
            )}
            {!(lorEdit && lorEdit.n === focus.n) && <Pics list={PLACE_IMG[focus.n]} />}
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              {master && !(lorEdit && lorEdit.n === focus.n) && <button type="button" style={{ ...btn, background: "#fef3c7", color: "#78350f", borderColor: "#f59e0b" }} onClick={() => setLorEdit({ n: focus.n, text: loreOf(focus) })}>✎ Lore</button>}
              <button type="button" style={{ ...btn, background: "#ede9fe", color: "#4c1d95", borderColor: "#a78bfa" }} onClick={() => { setRuler([{ x: focus.x, y: focus.y }]); setMode({ t: "measure" }); setFocus(null); }}>📏 Misura da qui</button>
              <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => setFocus(null)}>Chiudi</button>
            </div>
          </div>
        )}
        {hint && (
          <div data-ui="1" style={{ position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 30, background: "#0f172a", color: "#fcd34d", border: "1px solid #f59e0b", borderRadius: 10, padding: "6px 10px", fontSize: 12, fontWeight: 800, display: "flex", gap: 8, alignItems: "center" }}>
            {hint}
            <button type="button" style={btn} onClick={() => setMode(null)}>Annulla</button>
          </div>
        )}
        {list && (
          <div data-ui="1" style={{ position: "absolute", top: 8, left: 8, bottom: 8, width: 230, maxWidth: "70%", zIndex: 25, background: "rgba(15,23,42,.96)", border: "1px solid #475569", borderRadius: 10, padding: 8, overflowY: "auto", color: "#e2e8f0", fontSize: 12 }}>
            <div style={{ fontWeight: 800, color: "#fcd34d", marginBottom: 4 }}>Punti e missioni</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 4 }}>
              {[["all", "Tutto"], ["pt", "Punti"], ["mis", "Missioni (" + nMis + ")"], ["dun", "Dungeon (" + nDun + ")"]].map(([k, name]) => (
                <button key={k} type="button" style={{ ...(fk === k ? btnOn : btn), padding: "3px 8px", fontSize: 11 }} onClick={() => { setFk(k); if (k !== "mis") setFs(""); }}>{name}</button>
              ))}
            </div>
            {(fk === "mis" || fk === "dun") && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 4 }}>
                <button type="button" style={{ ...(!fs ? btnOn : btn), padding: "3px 8px", fontSize: 11 }} onClick={() => setFs("")}>Tutti</button>
                {(fk === "dun" ? DUN : MIS).map(([k, name, col]) => (
                  <button key={k} type="button" style={{ ...(fs === k ? btnOn : btn), padding: "3px 8px", fontSize: 11 }} onClick={() => setFs(fs === k ? "" : k)}>
                    <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: col, marginRight: 4 }} />
                    {name} ({map.points.filter((p) => p.stato === k).length})
                  </button>
                ))}
              </div>
            )}
            {!map.here && map.points.length === 0 && notes.length === 0 && priv.length === 0 && <div style={{ color: "#94a3b8" }}>Ancora niente: il master segna dove siete, le missioni e i dungeon; ognuno può avere note sue e un punto di interesse.</div>}
            {fk !== "all" && shownPts.length === 0 && !(fk === "dun" && !fs && dunPlaces.length) && <div style={{ color: "#94a3b8" }}>Nessuna corrispondenza con il filtro.</div>}
            {pins.length > 0 &&
              [...(map.here && fk === "all" ? [{ ...map.here, kind: "here" }] : []), ...shownPts.map((p) => ({ ...p, kind: "pt" })), ...shownNotes.map((p) => ({ ...p, kind: "note" })), ...shownPriv.map((p) => ({ ...p, kind: "priv" }))].map((p) => (
                <button
                  key={p.kind + p.id}
                  type="button"
                  onClick={() => { flyTo(p, 2.5); setEdit(null); setSel({ kind: p.kind, id: p.id }); }}
                  style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", textAlign: "left", background: "transparent", border: "none", borderBottom: "1px solid #334155", color: "inherit", padding: "5px 2px", cursor: "pointer" }}
                >
                  <span style={{ width: 12, height: 12, borderRadius: p.kind === "priv" || p.stato ? 3 : "50%", background: p.kind === "here" ? "#ef4444" : p.stato ? misOf(p.stato)[2] : p.color || (p.kind === "priv" ? NOTE_COLOR : NOTE_PT_COLOR), flexShrink: 0 }} />
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.label || (p.kind === "here" ? "Siamo qui" : p.note || "Senza titolo")}</span>
                  {p.stato && isDun(p.stato) && (p.diff > 0 || p.rew > 0) && <span style={{ marginLeft: "auto", fontSize: 10, color: "#fbbf24", whiteSpace: "nowrap" }}>⚔{p.diff || 0} 💰{p.rew || 0}</span>}
                  {p.stato && isDun(p.stato) && !(p.diff > 0 || p.rew > 0) && <span style={{ marginLeft: "auto", fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>☆ non valutato</span>}
                  {p.stato && <span style={{ marginLeft: p.stato && isDun(p.stato) ? 6 : "auto", color: misOf(p.stato)[2], fontSize: 10, fontWeight: 800 }}>{misOf(p.stato)[1]}</span>}
                  {p.kind === "note" && p.own && <span style={{ marginLeft: "auto", color: "#c4b5fd", fontSize: 10 }}>mio</span>}
                  {p.kind === "note" && !p.own && p.by && <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 10 }}>{p.by}</span>}
                  {p.kind === "priv" && <span style={{ marginLeft: "auto", color: "#7dd3fc", fontSize: 10 }}>mia</span>}
                </button>
              ))}
            {fk === "dun" && !fs && dunPlaces.length > 0 && (
              <>
                <div style={{ color: "#94a3b8", fontSize: 11, margin: "6px 0 2px" }}>Luoghi della mappa che sono dungeon</div>
                {dunPlaces.map((p) => (
                  <button
                    key={p.n}
                    type="button"
                    onClick={() => goPlace(p)}
                    style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", textAlign: "left", background: "transparent", border: "none", borderBottom: "1px solid #334155", color: "inherit", padding: "5px 2px", cursor: "pointer" }}
                  >
                    <span style={{ width: 12, textAlign: "center", flexShrink: 0 }}>🕳️</span>
                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.n}</span>
                    {(starsOf(p.n).d > 0 || starsOf(p.n).r > 0) ? <span style={{ marginLeft: "auto", fontSize: 10, color: "#fbbf24", whiteSpace: "nowrap" }}>⚔{starsOf(p.n).d} 💰{starsOf(p.n).r}</span> : <span style={{ marginLeft: "auto", fontSize: 10, color: "#94a3b8", whiteSpace: "nowrap" }}>☆ non valutato</span>}
                    <span style={{ marginLeft: 6, color: "#b45309", fontSize: 10, fontWeight: 800 }}>luogo</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
        {lug && (
          <div data-ui="1" style={{ position: "absolute", top: 8, left: 8, bottom: 8, width: 270, maxWidth: "80%", zIndex: 25, background: "rgba(15,23,42,.97)", border: "1px solid #475569", borderRadius: 10, padding: 8, display: "flex", flexDirection: "column", gap: 6, color: "#e2e8f0", fontSize: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <strong style={{ color: "#fcd34d" }}>Luoghi della mappa</strong>
              <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 11 }}>{found.length} di {PLACES.length}</span>
              <button type="button" style={{ ...btn, padding: "2px 8px" }} onClick={() => setLug(false)} aria-label="Chiudi">✕</button>
            </div>
            <input type="search" value={pq} onChange={(e) => setPq(e.target.value)} onKeyDown={(e) => e.key === "Enter" && found.length && goPlace(found[0])} placeholder="Cerca una città o un luogo…" style={field} autoFocus={!narrow} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              <button type="button" style={!ptype ? { ...btnOn, padding: "3px 8px", fontSize: 11 } : { ...btn, padding: "3px 8px", fontSize: 11 }} onClick={() => setPtype("")}>Tutti</button>
              {PLACE_TYPES.map(([k, name, col]) => (
                <button key={k} type="button" style={ptype === k ? { ...btnOn, padding: "3px 8px", fontSize: 11 } : { ...btn, padding: "3px 8px", fontSize: 11 }} onClick={() => setPtype(ptype === k ? "" : k)}>
                  <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: col, marginRight: 4 }} />
                  {name}
                </button>
              ))}
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, cursor: "pointer" }}>
              <input type="checkbox" checked={dots} onChange={(e) => setDots(e.target.checked)} />
              Puntini su tutti i luoghi: toccane uno per le notizie
            </label>
            <button type="button" style={loreOpen ? { ...btnOn, padding: "4px 8px", fontSize: 11 } : { ...btn, padding: "4px 8px", fontSize: 11 }} onClick={() => { setLoreOpen(!loreOpen); setGEdit(null); }}>📜 Lore generale ({general.length}): lingue, culti, feudi…</button>
            <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
              {loreOpen && master && !gEdit && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                  <button type="button" style={btn} onClick={() => setGEdit({ id: "", t: "", d: "" })}>＋ Nuova voce</button>
                  {map.lore && map.lore.general && <button type="button" style={btn} disabled={busy} onClick={() => confirm("Tornare a tutto il lore generale di serie? Si perdono le tue modifiche e le voci nuove.") && loreCall({ general: null })}>Ripristina di serie</button>}
                </div>
              )}
              {loreOpen && gEdit && (
                <div style={{ padding: "6px 2px", borderBottom: "1px solid #334155" }}>
                  <input type="text" value={gEdit.t} onChange={(e) => setGEdit({ ...gEdit, t: e.target.value })} maxLength={80} placeholder="Titolo" style={{ ...field, marginBottom: 4 }} />
                  <textarea value={gEdit.d} onChange={(e) => setGEdit({ ...gEdit, d: e.target.value })} rows={8} maxLength={4000} placeholder="Testo" style={{ ...field, resize: "vertical", lineHeight: 1.4 }} />
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <button type="button" disabled={busy || (!gEdit.t.trim() && !gEdit.d.trim())} style={{ ...btn, background: "#16a34a", color: "#fff", borderColor: "#16a34a" }} onClick={() => loreCall({ general: gEdit.id ? general.map((g) => (g.id === gEdit.id ? { ...g, t: gEdit.t, d: gEdit.d } : g)) : [...general, { id: "", t: gEdit.t, d: gEdit.d }] }).then((ok) => ok && setGEdit(null))}>Salva</button>
                    <button type="button" style={btn} onClick={() => setGEdit(null)}>Annulla</button>
                  </div>
                </div>
              )}
              {loreOpen && !gEdit && general.filter((g) => { const q = pq.trim().toLowerCase(); return !q || (g.t + " " + g.d).toLowerCase().includes(q); }).map((g) => (
                <div key={g.id} style={{ padding: "6px 2px", borderBottom: "1px solid #1e293b" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={{ fontWeight: 800, color: "#fcd34d", marginBottom: 2, flex: 1 }}>{g.t}</div>
                    {master && <button type="button" style={{ ...btn, padding: "2px 7px" }} title="Modifica" onClick={() => setGEdit({ id: g.id, t: g.t, d: g.d })}>✎</button>}
                    {master && <button type="button" style={{ ...btn, padding: "2px 7px", color: "#fca5a5" }} title="Elimina" disabled={busy} onClick={() => confirm("Eliminare «" + g.t + "»?") && loreCall({ general: general.filter((x) => x.id !== g.id) })}>🗑</button>}
                  </div>
                  <div style={{ lineHeight: 1.45, color: "#cbd5e1" }}>{g.d}</div>
                  <Pics list={LORE_IMG[g.t]} />
                </div>
              ))}
              {!loreOpen && found.length === 0 && <div style={{ color: "#94a3b8", padding: 4 }}>Nessun luogo con questo nome.</div>}
              {!loreOpen && (ptype || pq.trim() ? [[ptype || "", found]] : PLACE_TYPES.map(([k]) => [k, found.filter((p) => p.t === k)])).map(([k, arr]) =>
                arr.length === 0 ? null : (
                  <div key={k || "tutti"}>
                    {!ptype && !pq.trim() && <div style={{ fontWeight: 800, color: typeCol(k), margin: "6px 0 2px", fontSize: 11, textTransform: "uppercase" }}>{(PLACE_TYPES.find((x) => x[0] === k) || [0, ""])[1]}</div>}
                    {arr.map((p) => (
                      <button key={p.n} type="button" onClick={() => goPlace(p)} style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", textAlign: "left", background: focus && focus.n === p.n ? "rgba(245,158,11,.25)" : "transparent", border: "none", borderBottom: "1px solid #1e293b", color: "inherit", padding: "5px 2px", cursor: "pointer" }}>
                        <span style={{ width: 18, textAlign: "center", fontSize: 13, flexShrink: 0, borderBottom: "2px solid " + typeCol(p.t) }}>{iconOf(p)}</span>
                        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.n}</span>
                        {loreOf(p) && <span title="Ci sono notizie su questo posto" style={{ fontSize: 11 }}>📜</span>}
                        {(ptype || pq.trim()) && !ptype && <span style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 10 }}>{(PLACE_TYPES.find((x) => x[0] === p.t) || [0, ""])[1]}</span>}
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        )}
        {edit && (
          <div data-ui="1" style={panel}>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>{(edit.isNew ? "Nuovo: " : "Modifica: ") + kindName(edit.kind, edit.stato)}</div>
            {edit.kind === "pt" && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                <button type="button" style={{ ...btn, ...(!edit.stato ? { background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" } : { background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }) }} onClick={() => setEdit({ ...edit, stato: "" })}>📍 Punto</button>
                <button type="button" style={{ ...btn, ...(edit.stato && !isDun(edit.stato) ? { background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" } : { background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }) }} onClick={() => setEdit({ ...edit, stato: edit.stato && !isDun(edit.stato) ? edit.stato : "aperta" })}>🎯 Missione</button>
                <button type="button" style={{ ...btn, ...(isDun(edit.stato) ? { background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" } : { background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }) }} onClick={() => setEdit({ ...edit, stato: isDun(edit.stato) ? edit.stato : "inesplorato" })}>🏰 Dungeon</button>
              </div>
            )}
            {edit.kind === "pt" && edit.stato && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                {(isDun(edit.stato) ? DUN : MIS).map(([k, name, col, g]) => (
                  <button key={k} type="button" onClick={() => setEdit({ ...edit, stato: k })} style={{ ...btn, background: edit.stato === k ? col : "#e2e8f0", color: edit.stato === k ? "#fff" : "#0f172a", borderColor: col }}>{g + " " + name}</button>
                ))}
              </div>
            )}
            {edit.kind === "pt" && isDun(edit.stato) && (
              <div style={{ display: "grid", gap: 4, marginBottom: 8 }}>
                <Stars label="Difficoltà" value={edit.diff} onChange={(n) => setEdit((e) => ({ ...e, diff: n }))} color="#dc2626" />
                <Stars label="Ricompensa" value={edit.rew} onChange={(n) => setEdit((e) => ({ ...e, rew: n }))} />
              </div>
            )}
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
              Titolo
              <input type="text" value={edit.label} maxLength={40} placeholder={edit.kind === "here" ? "Siamo qui" : "es. Locanda del Gufo"} onChange={(e) => setEdit({ ...edit, label: e.target.value })} style={field} />
            </label>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
              Nota
              <textarea value={edit.note} maxLength={700} rows={3} placeholder="Appunti, cosa è successo qui, chi c'è…" onChange={(e) => setEdit({ ...edit, note: e.target.value })} style={{ ...field, resize: "vertical" }} />
            </label>
            {edit.kind === "note" && (
              <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                Personaggio
                <input type="text" value={edit.by || ""} maxLength={24} placeholder="Il nome del tuo PG" onChange={(e) => setEdit({ ...edit, by: e.target.value })} style={field} />
              </label>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>
              Dimensione
              <input type="range" min={SIZE_MIN} max={SIZE_MAX} value={edit.size || defSize(edit.kind)} onChange={(e) => setEdit({ ...edit, size: Number(e.target.value) })} style={{ flex: 1 }} />
              <span style={{ width: SIZE_MAX, height: SIZE_MAX, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ width: edit.size || defSize(edit.kind), height: edit.size || defSize(edit.kind), borderRadius: edit.kind === "priv" || edit.stato ? 4 : "50%", background: edit.kind === "here" ? "#ef4444" : edit.stato ? misOf(edit.stato)[2] : edit.color, border: "2px solid #fff", boxShadow: "0 0 0 1px #64748b" }} />
              </span>
            </label>
            {edit.kind !== "here" && !(edit.kind === "pt" && edit.stato) && (
              <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setEdit({ ...edit, color: c })} aria-label={"Colore " + c} style={{ width: 24, height: 24, borderRadius: "50%", background: c, border: edit.color === c ? "3px solid #0f172a" : "2px solid #cbd5e1", cursor: "pointer", padding: 0 }} />
                ))}
              </div>
            )}
            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
              <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => { setEdit(null); setMsg(""); }}>Annulla</button>
              <button type="button" style={{ ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" }} onClick={saveEdit} disabled={busy}>Salva</button>
            </div>
          </div>
        )}
        {!edit && selPin && (
          <div data-ui="1" style={panel}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: selPin.kind === "priv" || selPin.stato ? 3 : "50%", background: selPin.kind === "here" ? "#ef4444" : selPin.stato ? misOf(selPin.stato)[2] : selPin.color || (selPin.kind === "priv" ? NOTE_COLOR : NOTE_PT_COLOR), flexShrink: 0 }} />
              <strong style={{ fontSize: 14 }}>{selPin.label || (selPin.kind === "here" ? "Siamo qui" : "Senza titolo")}</strong>
              <span style={{ marginLeft: "auto", fontSize: 10, color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>{kindName(selPin.kind, selPin.stato)}{selPin.stato ? " · " + misOf(selPin.stato)[1] : ""}</span>
            </div>
            {selPin.kind === "pt" && selPin.stato && master && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {(isDun(selPin.stato) ? DUN : MIS).map(([k, name, col, g]) => (
                  <button key={k} type="button" disabled={busy} onClick={() => saveMap({ here: map.here, points: map.points.map((p) => (p.id === selPin.id ? { ...p, stato: k, color: col } : p)) })} style={{ ...btn, padding: "3px 8px", fontSize: 11, background: selPin.stato === k ? col : "#e2e8f0", color: selPin.stato === k ? "#fff" : "#0f172a", borderColor: col }}>{g + " " + name}</button>
                ))}
              </div>
            )}
            {selPin.kind === "pt" && isDun(selPin.stato) && !(selPin.diff > 0 || selPin.rew > 0) && <div style={{ fontSize: 12, marginTop: 6, color: "#64748b", fontStyle: "italic" }}>☆ Non ancora valutato da Dungeons Advisor</div>}
            {selPin.kind === "pt" && isDun(selPin.stato) && (master || selPin.diff > 0 || selPin.rew > 0) && (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 6 }}>
                <Stars label="Difficoltà" value={selPin.diff} color="#dc2626" onChange={master && !busy ? (n) => saveMap({ here: map.here, points: map.points.map((p) => (p.id === selPin.id ? { ...p, diff: n } : p)) }) : undefined} />
                <Stars label="Ricompensa" value={selPin.rew} onChange={master && !busy ? (n) => saveMap({ here: map.here, points: map.points.map((p) => (p.id === selPin.id ? { ...p, rew: n } : p)) }) : undefined} />
              </div>
            )}
            {selPin.note && <div style={{ fontSize: 13, marginTop: 6, whiteSpace: "pre-wrap" }}>{selPin.note}</div>}
            {!selPin.note && <div style={{ fontSize: 12, marginTop: 6, color: "#64748b" }}>Nessuna nota.</div>}
            {selPin.kind === "note" && selPin.by && <div style={{ fontSize: 11, marginTop: 4, color: "#64748b" }}>— {selPin.by}</div>}
            {selPin.kind === "priv" && <div style={{ fontSize: 11, marginTop: 4, color: "#64748b" }}>Solo tu la vedi: resta su questo dispositivo.</div>}
            {selPin.kind === "pt" && master && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#475569" }}>Tipo:</span>
                {[["", "📍 Punto", ""], ["m", "🎯 Missione", "aperta"], ["d", "🏰 Dungeon", "inesplorato"]].map(([k, name, st]) => {
                  const cur = !selPin.stato ? "" : isDun(selPin.stato) ? "d" : "m";
                  return (
                    <button key={k} type="button" disabled={busy || cur === k} onClick={() => saveMap({ here: map.here, points: map.points.map((p) => (p.id === selPin.id ? { ...p, stato: st, color: st ? misOf(st)[2] : "#f59e0b" } : p)) })} style={{ ...btn, padding: "3px 8px", fontSize: 11, background: cur === k ? "#f59e0b" : "#e2e8f0", color: "#0f172a", borderColor: "#f59e0b" }}>{name}</button>
                  );
                })}
              </div>
            )}
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              {canEdit(selPin.kind, selPin) && (
                <>
                  <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => setEdit({ kind: selPin.kind, isNew: false, id: selPin.id, x: selPin.x, y: selPin.y, label: selPin.label || "", note: selPin.note || "", by: selPin.by || "", size: sizeOf(selPin), color: selPin.color || "#f59e0b", stato: selPin.stato || "", diff: selPin.diff || 0, rew: selPin.rew || 0 })}>✎ Modifica</button>
                  {selPin.kind === "note" && <button type="button" style={{ ...btn, background: "#e0f2fe", color: "#075985", borderColor: "#7dd3fc" }} onClick={() => { commitPriv([...priv, { id: "p_" + rnd(), x: selPin.x, y: selPin.y, label: selPin.label || "", note: selPin.note || "", color: NOTE_COLOR, size: 0 }]); noteCall("del", { id: selPin.id }); setSel(null); }}>🔒 Rendila personale</button>}
                  <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => setMode({ t: "move", kind: selPin.kind, id: selPin.id })}>↔ Sposta</button>
                  <button type="button" style={{ ...btn, background: "#fee2e2", color: "#b91c1c", borderColor: "#fca5a5" }} onClick={() => remove(selPin)}>✕ Elimina</button>
                </>
              )}
              <button type="button" style={{ ...btn, background: "#e2e8f0", color: "#0f172a", borderColor: "#94a3b8" }} onClick={() => setSel(null)}>Chiudi</button>
            </div>
          </div>
        )}
      </div>
      {!narrow && <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
        Trascina per spostarti, rotella o due dita per ingrandire. «Siamo qui», i punti, le missioni e i dungeon li mette il master. Ognuno ha le sue note personali (solo sue, restano su questo dispositivo) e può mettere un solo punto di interesse con la nota del suo PG, che vedono tutti.
      </div>}
      {shot && (
        <div data-ui="1" role="dialog" aria-label={shot.list[shot.i].cap} onClick={() => setShot(null)} style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, background: "rgba(2,6,23,.94)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, padding: 10 }}>
          <img src={shot.list[shot.i].src} alt={shot.list[shot.i].cap} onClick={(e) => { e.stopPropagation(); stepShot(1); }} style={{ maxWidth: "100%", maxHeight: "calc(100% - 90px)", objectFit: "contain", borderRadius: 8, cursor: "pointer" }} />
          <div style={{ color: "#fcd34d", fontWeight: 800, fontSize: 14, textAlign: "center" }}>{shot.list[shot.i].cap}</div>
          <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 8, alignItems: "center", color: "#cbd5e1", fontSize: 12 }}>
            <button type="button" style={btn} onClick={() => stepShot(-1)} aria-label="Immagine precedente">‹</button>
            <span>{shot.i + 1} / {shot.list.length}</span>
            <button type="button" style={btn} onClick={() => stepShot(1)} aria-label="Immagine successiva">›</button>
            <button type="button" style={btn} onClick={() => setShot(null)}>✕ Chiudi</button>
          </div>
        </div>
      )}
    </div>
  );
}
