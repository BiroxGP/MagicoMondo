/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Schede NPC, solo per il master: scheda «leggera» con valori scritti a mano (non calcolati come quelli dei PG),
// tiri principali, ferite, protezioni e inventario. La stessa scheda si apre dalla Lavagna toccando una pedina.

// React arriva dal programma principale (una seconda copia non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const ATTR = [["STR", "STR"], ["COS", "COS"], ["TEC", "TEC"], ["DEX", "DEX"], ["FRE", "FRE"], ["EMP", "EMP"], ["INT", "INT"], ["PRO", "PRO"], ["ENE", "ENE"], ["KAR", "KAR"]];
const TS = [["tsGenerale", "TS Fisico"], ["tsVeleni", "TS Veleni"], ["tsMalattie", "TS Malattie"], ["tsRiflesso", "TS Riflessi"], ["tsMagico", "TS Magico"], ["tsMistico", "TS Mistico"]];
// [campo, modificatore, nome]: come nella scheda dei PG, i bonus di Lieve e Grave valgono solo per il TS Fisico
const WOUNDS = [["lieveBoxes", 2, "Lieve"], ["graveBoxes", 1, "Grave"], ["criticaBoxes", 0, "Critica"], ["mortale0Boxes", -2, "Mortale 0"], ["mortale1Boxes", -3, "Mortale 1"], ["mortale2Boxes", -4, "Mortale 2"], ["mortale3Boxes", -5, "Mortale 3"], ["mortale4Boxes", -6, "Mortale 4"], ["mortale5Boxes", -7, "Mortale 5"], ["mortale6Boxes", -8, "Mortale 6"]];
const ATT = [["alleato", "Alleato", "#22c55e"], ["amico", "Amico", "#22c55e"], ["gradisce", "Li gradisce", "#22c55e"], ["neutrale", "Neutrale", "#94a3b8"], ["ignora", "Li ignora", "#94a3b8"], ["sgradito", "Sgradito", "#f87171"], ["odia", "Li odia", "#f87171"], ["nemico", "Nemico", "#f87171"], ["altro", "Altro", "#94a3b8"]];
const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#9333ea", "#ea580c", "#0891b2", "#475569", "#111827"];
const DICE = [2, 3, 4, 6, 10, 12, 20, 100];

const card = { background: "rgba(15,23,42,.85)", border: "1px solid #334155", borderRadius: 14, padding: 12, color: "#e2e8f0", display: "grid", gap: 8, alignContent: "start", minWidth: 0 };
const title = { margin: 0, fontSize: 13, fontWeight: 800, color: "#fcd34d" };
const sub = { fontSize: 11, color: "#94a3b8", lineHeight: 1.45 };
const btn = { padding: "7px 11px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fcd34d", fontWeight: 700, fontSize: 12, cursor: "pointer" };
const btnMain = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const btnSmall = { ...btn, padding: "4px 9px", fontSize: 11 };
const field = { boxSizing: "border-box", background: "#020617", border: "1px solid #475569", borderRadius: 8, padding: "6px 8px", fontSize: 12, color: "#e2e8f0", minWidth: 0, width: "100%" };
const tile = { ...btn, display: "grid", gap: 1, justifyItems: "center", padding: "6px 4px", minWidth: 0 };
const grid = (min) => ({ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(" + min + "px,1fr))", gap: 6 });

const has = (v) => v !== "" && v !== null && v !== undefined;
const signed = (v) => (v > 0 ? "+" : "") + v;
const int = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
};
const tokenKey = (room) => "mm_board_token" + (room ? "_" + room : "");
const readToken = (room) => {
  try {
    return sessionStorage.getItem(tokenKey(room)) || "";
  } catch {
    return "";
  }
};
const emptySheet = () => ({
  titles: "", marks: "", role: "", level: "", place: "", att: "neutrale", other: "", bg: "", gmNotes: "", powers: "", spells: "",
  attr: {}, ts: {}, ini: "", dcv: "", vdd: "", crit: "", rollMagico: "", rollMistico: "", pm: "", pmMax: "", wounds: {},
  skills: [], attacks: [], prot: [], inv: [],
});
const fill = (s) => ({ ...emptySheet(), ...(s || {}) });

const woundOf = (sheet, forTsGen) => {
  const w = sheet.wounds || {};
  for (let k = WOUNDS.length - 1; k >= 0; k--) {
    if ((w[WOUNDS[k][0]] || 0) > 0) {
      const v = WOUNDS[k][1];
      return { mod: v > 0 && !forTsGen ? 0 : v, label: WOUNDS[k][2], level: k === 0 ? 1 : k === 1 ? 2 : 3 };
    }
  }
  return { mod: 0, label: "", level: 0 };
};

// dove finiscono i tiri: resta nel browser del master
const VIS_KEY = "mm_npc_roll_vis";
const readVis = () => {
  try {
    return localStorage.getItem(VIS_KEY) || "silent";
  } catch {
    return "silent";
  }
};
const VIS = [["silent", "🤫 Solo a schermo"], ["announce", "🎲 «Il master ha lanciato…»"], ["public", "📣 Tutto su Discord"]];

// ritratto ridotto nel browser (JPEG piccolo, entra nella scheda)
const smallImage = (file, max) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext("2d");
      g.fillStyle = "#0f172a";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.85;
      let out = c.toDataURL("image/jpeg", q);
      while (out.length > 58000 && q > 0.3) out = c.toDataURL("image/jpeg", (q -= 0.1));
      resolve(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("immagine"));
    };
    img.src = url;
  });

function Num({ value, onChange, width, label }) {
  return (
    <input type="text" inputMode="numeric" aria-label={label} value={has(value) ? value : ""} placeholder="?" maxLength={4}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9-]/g, ""))}
      style={{ ...field, width: width || "100%", textAlign: "center", fontWeight: 800 }} />
  );
}

function Text({ label, value, onChange, rows, placeholder, max }) {
  return (
    <label style={{ display: "grid", gap: 3, minWidth: 0 }}>
      <span style={sub}>{label}</span>
      {rows ? (
        <textarea rows={rows} value={value || ""} maxLength={max || 4000} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ ...field, resize: "vertical", fontFamily: "inherit" }} />
      ) : (
        <input type="text" value={value || ""} maxLength={max || 120} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={field} />
      )}
    </label>
  );
}

// ---- finestra del tiro ----
function RollDialog({ lib, cfg, name, sheet, onClose }) {
  const { useState } = ReactRef;
  const [raises, setRaises] = useState(0);
  const [mod, setMod] = useState(0);
  const [res, setRes] = useState(null);
  const [st, setSt] = useState("");
  const [vis, setVis] = useState(readVis);
  const wi = woundOf(sheet, cfg.tsGen);
  const chooseVis = (v) => {
    setVis(v);
    try {
      localStorage.setItem(VIS_KEY, v);
    } catch {
      /* resta per questa volta */
    }
  };
  const send = (publicText, announced) => {
    if (vis === "silent") return setSt("Solo a schermo: niente su Discord.");
    setSt("Invio a Discord…");
    lib.send({ username: vis === "public" ? name : "Master", content: vis === "public" ? publicText : "🎲 Il master ha lanciato " + announced }).then((r) => setSt(r.ok ? "Mandato su Discord ✓" : r.reason || "Non inviato a Discord."));
  };
  const target = cfg.kind === "d20" ? cfg.base - 2 * raises + wi.mod + int(mod) : 0;

  const roll = () => {
    if (cfg.kind === "d20") {
      const r = lib.mmRoll(20);
      const oc = lib.outcome(r, target, raises);
      setRes({ big: r, line: oc.short + " (soglia " + target + (raises ? ", raise " + raises : "") + ")" });
      send("**" + name + "** effettua un roll di **" + cfg.title + "**" + (raises ? " con **" + raises + " raise**" : "") + "\n🎲 Tiro **" + r + "**" + (cfg.secret ? "" : " su totale **" + target + "**") + "\n**" + oc.short + "**", "1d20");
    } else if (cfg.kind === "ini") {
      const dice = [];
      let r;
      do {
        r = lib.mmRoll(10);
        dice.push(r);
      } while (r === 10 && dice.length < 30);
      const total = dice.reduce((a, b) => a + b, 0) + cfg.base + wi.mod + int(mod);
      setRes({ big: total, line: "d10: " + dice.join(" + ") + " · INI " + cfg.base + (wi.mod ? " · ferite " + wi.mod : "") + (int(mod) ? " · mod " + signed(int(mod)) : "") });
      send("**" + name + "** tira l'**iniziativa**\n🎲 d10 **" + dice.join(", ") + "** → totale **" + total + "**", "d10 (iniziativa)");
    } else if (cfg.kind === "dmg") {
      const q = lib.parseDmg(cfg.formula);
      if (!q) return setSt("Non trovo i dadi nella formula: scrivila come 2d6+3.");
      const r = lib.rollDmg(q, int(mod));
      setRes({ big: r.total, line: r.text + (r.tag ? " " + r.tag : "") });
      send("**" + name + "** tira i danni di **" + cfg.title + "**\n🎲 " + r.text + " = **" + r.total + "**" + (r.tag ? " " + r.tag : ""), cfg.formula);
    } else if (cfg.kind === "hit") {
      const dice = [lib.mmRoll(6), lib.mmRoll(6), lib.mmRoll(6)];
      const sum = dice[0] + dice[1] + dice[2];
      const locs = lib.locs.filter((l) => l.split(" ")[0].split("-").map(Number).indexOf(sum) >= 0);
      const side = locs.length > 1 ? lib.mmRoll(2) : 0;
      const loc = locs[side ? side - 1 : 0] || "";
      const zone = loc.slice(loc.indexOf(" ") + 1);
      const prot = (sheet.prot || []).filter((p) => !p.off && (p.locs || []).indexOf(loc) >= 0);
      const vp = prot.reduce((a, p) => a + int(p.vp), 0);
      const what = prot.length ? prot.map((p) => p.n + " " + int(p.vp) + (p.ap ? " (annulla AP)" : "")).join(", ") : "nessuna protezione";
      setRes({ big: zone, line: "3d6: " + dice.join(" + ") + " = " + sum + " · VP " + vp + " (" + what + ")" + (/Testa/.test(loc) ? " · alla testa i danni raddoppiano" : "") });
      send("🎲 Colpo su **" + name + "**: 3d6 **" + sum + "** → **" + zone + "**", "3d6 (dove arriva il colpo)");
    } else {
      const r = lib.mmRoll(cfg.sides);
      setRes({ big: r, line: "1d" + cfg.sides });
      send("**" + name + "** tira 1d" + cfg.sides + "\n🎲 **" + r + "**", "1d" + cfg.sides);
    }
  };

  const step = (label, v, set, min, max) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
      <span style={{ fontWeight: 700, width: 90 }}>{label}</span>
      <button type="button" style={btnSmall} disabled={v <= min} onClick={() => set(Math.max(min, v - 1))}>−</button>
      <strong style={{ width: 28, textAlign: "center" }}>{label === "Raise" ? v : signed(v)}</strong>
      <button type="button" style={btnSmall} disabled={v >= max} onClick={() => set(Math.min(max, v + 1))}>+</button>
    </div>
  );

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.65)", zIndex: 120, display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card, background: "#0f172a", width: "100%", maxWidth: 340, maxHeight: "90dvh", overflowY: "auto" }}>
        <h4 style={{ ...title, fontSize: 15 }}>🎲 {cfg.title}</h4>
        <div style={sub}>
          {name}
          {cfg.kind === "d20" ? " · valore " + cfg.base + " · riesce con d20 ≤ " + target + " (1 critico, 20 fallimento critico)" : ""}
          {cfg.kind === "dmg" ? " · " + cfg.formula + " (dal d6 in su, il massimo si ritira e si somma)" : ""}
          {cfg.kind === "ini" ? " · d10 + INI " + cfg.base + " (il 10 si ritira e si somma)" : ""}
          {cfg.kind === "hit" ? " · 3d6 sulla tabella HIT" : ""}
        </div>
        {wi.label && (cfg.kind === "d20" || cfg.kind === "ini") && <div style={{ fontSize: 12 }}>Ferite ({wi.label}): <strong>{signed(wi.mod)}</strong></div>}
        {cfg.kind === "d20" && cfg.raise && step("Raise", raises, setRaises, 0, 3)}
        {(cfg.kind === "d20" || cfg.kind === "ini" || cfg.kind === "dmg") && step("Modificatore", mod, setMod, -30, 30)}
        <select value={vis} onChange={(e) => chooseVis(e.target.value)} style={field} aria-label="Dove va il tiro">
          {VIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button type="button" style={{ ...btnMain, padding: 11, fontSize: 14 }} onClick={roll}>{res ? "🎲 Tira di nuovo" : "🎲 Tira"}</button>
        {res && (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: typeof res.big === "string" ? 26 : 44, fontWeight: 900, lineHeight: 1.1, color: "#fcd34d" }}>{res.big}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{res.line}</div>
          </div>
        )}
        {st && <div style={sub}>{st}</div>}
        <button type="button" style={btn} onClick={onClose}>Chiudi</button>
      </div>
    </div>
  );
}

// ---- voci Discord: un canale unico, ogni personaggio scrive a modo suo ----
const DEFAULT_STYLE = "{testo}\n-# *{nota}*";
const STYLES = [
  ["Normale", DEFAULT_STYLE],
  ["Grassetto", "**{testo}**\n-# *{nota}*"],
  ["Corsivo", "*{testo}*\n-# {nota}"],
  ["Solenne", "> **«{testo}»**\n> *{nota}*"],
  ["Sussurro", "-# *…{testo}…*\n-# ({nota})"],
  ["Urlato", "# {testo}!\n*{nota}*"],
  ["Scritto", "📜 __{nome}__ scrive:\n> {testo}\n*{nota}*"],
];

// compone il messaggio dallo stile: {testo}, {nota}, {nome}; le righe con {nota} saltano se la nota è vuota
const compose = (style, txt, note, name, caps) => {
  const body = (caps ? txt.toUpperCase() : txt).trim();
  const extra = note.trim();
  const tpl = style && style.trim() ? style : DEFAULT_STYLE;
  const put = (line, t) => line.replace(/\{testo\}/g, () => t).replace(/\{nota\}/g, () => extra).replace(/\{nome\}/g, () => name);
  const out = [];
  for (const line of tpl.split("\n")) {
    if (line.includes("{nota}") && !extra) continue;
    if (line.includes("{testo}")) {
      // Discord non porta il grassetto da una riga all'altra: lo stile si ripete su ogni riga
      for (const t of body.split("\n")) out.push(t.trim() ? put(line, t.trim()) : line.startsWith("> ") ? "> " : "");
    } else out.push(put(line, body));
  }
  if (!tpl.includes("{testo}") && body) out.push(body);
  return out.join("\n").trim();
};

// anteprima: le formattazioni di Discord più usate
const INLINE = /(\*\*\*.+?\*\*\*|\*\*.+?\*\*|__.+?__|~~.+?~~|\|\|.+?\|\||\*[^*]+?\*|_[^_]+?_|`[^`]+`)/;
const inline = (t) =>
  t.split(INLINE).map((p, k) => {
    if (k % 2 === 0) return p;
    const cut = (n) => inline(p.slice(n, -n));
    if (p.startsWith("***")) return <strong key={k}><em>{cut(3)}</em></strong>;
    if (p.startsWith("**")) return <strong key={k}>{cut(2)}</strong>;
    if (p.startsWith("__")) return <u key={k}>{cut(2)}</u>;
    if (p.startsWith("~~")) return <s key={k}>{cut(2)}</s>;
    if (p.startsWith("||")) return <span key={k} style={{ background: "#1e1f22", borderRadius: 3, padding: "0 3px" }} title="nascosto finché non lo toccano">{cut(2)}</span>;
    if (p.startsWith("*") || p.startsWith("_")) return <em key={k}>{cut(1)}</em>;
    return <code key={k} style={{ background: "#2b2d31", borderRadius: 3, padding: "0 3px" }}>{p.slice(1, -1)}</code>;
  });
const preview = (content) =>
  content.split("\n").map((line, k) => {
    let st = { minHeight: "1.3em", overflowWrap: "anywhere" };
    let t = line;
    if (t.startsWith("> ")) {
      st = { ...st, borderLeft: "4px solid #4e5058", paddingLeft: 8 };
      t = t.slice(2);
    }
    if (t.startsWith("-# ")) {
      st = { ...st, fontSize: 11, color: "#949ba4" };
      t = t.slice(3);
    } else if (/^#{1,3} /.test(t)) {
      const n = t.indexOf(" ");
      st = { ...st, fontSize: 22 - n * 2, fontWeight: 800 };
      t = t.slice(n + 1);
    }
    return <div key={k} style={st}>{inline(t)}</div>;
  });

const voiceName = (v) => v.name || v.npcName || "PNG";
const soundsOf = (v) => String(v.beast || "").split("\n").map((x) => x.trim()).filter(Boolean);
const BEAST_STYLE = "*{testo}*\n-# *{nota}*";
const UNDERSTOOD = "\n-# 🔮 per un incantesimo lo capite: parla comune";

function Face({ v, size }) {
  return v.img ? (
    <img src={v.img} alt="" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
  ) : (
    <span style={{ width: size, height: size, borderRadius: "50%", background: v.color, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#fff" }}>{voiceName(v).slice(0, 1).toUpperCase()}</span>
  );
}

// scrivere come un personaggio
function VoicePanel({ lib, room, voice, hook, general, onChanged, onDeleted }) {
  const { useEffect, useRef, useState } = ReactRef;
  // in quale canale scrivere: il solito dei PNG o «Generale» (si ricorda l'ultima scelta)
  const [picked, setPicked] = useState(() => {
    try {
      return localStorage.getItem("mm_npc_say_where") === "gen" ? "gen" : "";
    } catch {
      return "";
    }
  });
  const where = picked === "gen" && general ? "gen" : "";
  const linked = where === "gen" ? general : hook;
  const pick = (w) => {
    setPicked(w);
    setSt("");
    try {
      localStorage.setItem("mm_npc_say_where", w);
    } catch {}
  };
  const [v, setV] = useState(voice);
  const [txt, setTxt] = useState("");
  const [note, setNote] = useState("");
  const [st, setSt] = useState("");
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState(false); // anteprima da confermare prima di pubblicare
  const [speech, setSpeech] = useState(false); // un animale che per un incantesimo si fa capire
  const latest = useRef(voice);
  const timer = useRef(null);
  const dirty = useRef(false);
  const call = (body) => lib.api("POST", "", { ...body, token: readToken(room) });

  const save = () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    const x = latest.current;
    if (!x.npc && !x.name.trim()) return;
    dirty.current = false;
    call({ action: "voiceSave", voiceId: x.id, voice: { name: x.name, style: x.style, caps: x.caps, beast: x.beast || "", phrases: x.phrases, ...(x.npc ? {} : { pic: x.img }) } }).then((r) => {
      if (r.ok) onChanged && onChanged(latest.current);
      else {
        dirty.current = true;
        setSt("Stile non salvato: riprova.");
      }
    });
  };
  useEffect(() => () => save(), []);
  const change = (patch) => {
    latest.current = { ...latest.current, ...patch };
    dirty.current = true;
    setV(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  };

  const sounds = soundsOf(v);
  const growl = sounds.length > 0 && !speech;
  const content = growl ? compose(BEAST_STYLE, txt, note, voiceName(v), false) : compose(v.style, txt, note, voiceName(v), v.caps) + (sounds.length && txt.trim() ? UNDERSTOOD : "");
  const ask = () => {
    if (!txt.trim()) return;
    if (content.length > 2000) return setSt("Troppo lungo: Discord accetta 2000 caratteri.");
    setSt("");
    setCheck(true);
  };
  const send = () => {
    if (busy || !txt.trim()) return;
    setCheck(false);
    save();
    setBusy(true);
    setSt("Invio…");
    call({ action: "voiceSay", voiceId: v.id, content, where }).then((r) => {
      setBusy(false);
      if (r.ok) {
        setTxt("");
        setNote("");
        setSt(where === "gen" ? "Mandato in «Generale» ✓" : "Mandato nel canale dei PNG ✓");
      } else setSt(r.data && r.data.error === "no_hook" ? "Manca il canale Discord degli NPC: va collegato in ⚙ Impostazioni." : "Non inviato: controlla il canale e riprova.");
    });
  };

  return (
    <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
      {sounds.length > 0 && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button type="button" aria-pressed={!speech} style={!speech ? btnMain : btn} onClick={() => { setSpeech(false); setTxt(""); }}>🐾 Verso</button>
          <button type="button" aria-pressed={speech} style={speech ? btnMain : btn} onClick={() => { setSpeech(true); setTxt(""); }}>🔮 Parla comune (si capisce)</button>
        </div>
      )}
      {growl && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {sounds.map((x, k) => <button key={k} type="button" style={btnSmall} onClick={() => setTxt(x)}>{x}</button>)}
        </div>
      )}
      <textarea rows={growl ? 2 : 3} value={txt} maxLength={1500} placeholder={growl ? "Che verso fa? (toccane uno sopra o scrivilo)" : "Cosa dice " + voiceName(v) + "?"} aria-label="Cosa dice" onChange={(e) => setTxt(e.target.value)} style={{ ...field, resize: "vertical", fontFamily: "inherit", fontSize: 13 }} />
      <input type="text" value={note} maxLength={300} placeholder="Gesto o nota (facoltativa): «si liscia la barba»" aria-label="Gesto o nota" onChange={(e) => setNote(e.target.value)} style={field} />
      {!growl && v.phrases.length > 0 && (
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {v.phrases.map((p, k) => (
            <span key={k} style={{ display: "inline-flex", maxWidth: "100%" }}>
              <button type="button" style={{ ...btnSmall, borderTopRightRadius: 0, borderBottomRightRadius: 0, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={p} onClick={() => setTxt(p)}>{p}</button>
              <button type="button" style={{ ...btnSmall, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, color: "#fca5a5" }} aria-label="Togli frase" onClick={() => confirm("Togliere la frase «" + p.slice(0, 60) + "»?") && change({ phrases: v.phrases.filter((_, j) => j !== k) })}>✕</button>
            </span>
          ))}
        </div>
      )}
      <div style={{ background: "#313338", color: "#dbdee1", borderRadius: 10, padding: 10, display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13, lineHeight: 1.35 }}>
        <Face v={v} size={36} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 700, color: "#fff" }}>{voiceName(v)} <span style={{ fontSize: 9, background: "#5865f2", borderRadius: 3, padding: "1px 4px" }}>APP</span></div>
          {txt.trim() ? preview(content) : <div style={{ color: "#949ba4" }}>L'anteprima compare qui mentre scrivi.</div>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }} role="group" aria-label="Canale in cui scrivere">
        <span style={sub}>Scrivo in:</span>
        <button type="button" aria-pressed={!where} style={!where ? btnMain : btn} onClick={() => pick("")}>🎭 Canale PNG</button>
        <button type="button" aria-pressed={where === "gen"} style={where === "gen" ? btnMain : { ...btn, opacity: general ? 1 : 0.5 }} disabled={!general} onClick={() => pick("gen")}>🏞️ Generale</button>
        {!general && <span style={{ ...sub, fontSize: 11 }}>da collegare in Impostazioni</span>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" style={{ ...btnMain, padding: "9px 16px" }} disabled={busy || !txt.trim() || !linked} onClick={ask}>👁 Anteprima e pubblica</button>
        {!growl && <button type="button" style={btn} disabled={!txt.trim() || v.phrases.indexOf(txt.trim()) >= 0} onClick={() => change({ phrases: [...v.phrases, txt.trim()] })}>＋ Salva come frase pronta</button>}
      </div>
      {check && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.75)", zIndex: 130, display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
          <div style={{ ...card, background: "#0f172a", width: "100%", maxWidth: 440, maxHeight: "90dvh", overflowY: "auto" }}>
            <h4 style={{ ...title, fontSize: 15 }}>Così comparirà su Discord {where === "gen" ? "in «Generale»" : "nel canale dei PNG"}</h4>
            <div style={{ background: "#313338", color: "#dbdee1", borderRadius: 10, padding: 10, display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13, lineHeight: 1.35 }}>
              <Face v={v} size={36} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, color: "#fff" }}>{voiceName(v)} <span style={{ fontSize: 9, background: "#5865f2", borderRadius: 3, padding: "1px 4px" }}>APP</span></div>
                {preview(content)}
              </div>
            </div>
            <button type="button" style={{ ...btnMain, padding: 11, fontSize: 14 }} onClick={send}>✅ Pubblica</button>
            <button type="button" style={btn} onClick={() => setCheck(false)}>✎ Torna a modificare</button>
          </div>
        </div>
      )}
      {!linked && <div style={{ fontSize: 12, color: "#fbbf24" }}>Prima di mandare va collegato il canale (⚙ Impostazioni).</div>}
      {st && <div style={{ ...sub, fontWeight: 700 }}>{st}</div>}

      <details style={{ borderTop: "1px solid #334155", paddingTop: 6 }}>
        <summary style={{ ...title, cursor: "pointer" }}>✍ Come scrive {voiceName(v)}</summary>
        <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {STYLES.map(([l, t]) => (
              <button key={l} type="button" style={(v.style || DEFAULT_STYLE) === t ? { ...btnSmall, background: "#f59e0b", color: "#0f172a" } : btnSmall} onClick={() => change({ style: t })}>{l}</button>
            ))}
          </div>
          <textarea rows={3} value={v.style || DEFAULT_STYLE} maxLength={600} aria-label="Stile di scrittura" onChange={(e) => change({ style: e.target.value })} style={{ ...field, fontFamily: "monospace", resize: "vertical" }} />
          <div style={sub}>
            Scrivilo come vuoi: <b>{"{testo}"}</b> è quello che dice, <b>{"{nota}"}</b> il gesto, <b>{"{nome}"}</b> il nome. Si possono aggiungere parole fisse (un intercalare, un verso, un'emoji).
            <br />**grassetto**, *corsivo*, __sottolineato__, ~~barrato~~, ||nascosto||, riga che inizia con &gt; (citazione), -# (piccolo), # (grande).
          </div>
          <label style={{ fontSize: 12, display: "flex", gap: 5, alignItems: "center" }}><input type="checkbox" checked={v.caps} onChange={(e) => change({ caps: e.target.checked })} /> Parla tutto in MAIUSCOLO</label>
          <Text label="Animale o creatura che non si fa capire? I suoi versi, uno per riga (vuoto = parla normalmente)" value={v.beast} placeholder={"Bau! Bau!\nGrrr…"} rows={3} max={400} onChange={(beast) => change({ beast })} />
          <Text label="Nome che compare su Discord" value={v.name} placeholder={v.npcName || "Nome"} max={80} onChange={(name) => change({ name })} />
          {!v.npc && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <label style={btnSmall}>
                Immagine
                <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; f && smallImage(f, 160).then((img) => change({ img })).catch(() => setSt("Immagine non leggibile.")); }} />
              </label>
              <button type="button" style={{ ...btnSmall, color: "#fca5a5" }} onClick={() => confirm("Eliminare la voce «" + voiceName(v) + "»?") && (clearTimeout(timer.current), (dirty.current = false), call({ action: "voiceDelete", voiceId: v.id }).then((r) => r.ok && onDeleted && onDeleted()))}>Elimina questa voce</button>
            </div>
          )}
          {v.npc && <div style={sub}>Il volto è il ritratto della scheda (o l'immagine della pedina).</div>}
        </div>
      </details>
    </div>
  );
}

// finestra «Parla» aperta dalla scheda di un NPC (anche sopra la lavagna)
function VoiceDialog({ lib, room, id, onClose }) {
  const { useEffect, useState } = ReactRef;
  const [data, setData] = useState(null);
  useEffect(() => {
    lib.api("POST", "", { action: "voiceList", token: readToken(room) }).then((r) => setData(r.ok ? r.data : { voices: [] }));
  }, []);
  const v = data && data.voices.find((x) => x.id === id);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", zIndex: 120, display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div style={{ ...card, background: "#0f172a", width: "100%", maxWidth: 460, maxHeight: "92dvh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h4 style={{ ...title, fontSize: 15 }}>💬 Parla su Discord</h4>
          <button type="button" style={btnSmall} onClick={onClose}>Chiudi</button>
        </div>
        {!data && <div style={sub}>Carico…</div>}
        {data && !v && <div style={sub}>Non sono riuscito ad aprire la voce.</div>}
        {v && <VoicePanel lib={lib} room={room} voice={v} hook={data.hook} general={data.general} />}
      </div>
    </div>
  );
}

// la scheda «Discord» della pagina NPC: canale, elenco delle voci, voci solo Discord
function Voices({ lib, room, onLocked }) {
  const { useEffect, useState } = ReactRef;
  const [data, setData] = useState(null);
  const [sel, setSel] = useState("");
  const [url, setUrl] = useState("");
  const [editHook, setEditHook] = useState(false);
  const [genUrl, setGenUrl] = useState("");
  const [editGen, setEditGen] = useState(false);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const call = (body) => lib.api("POST", "", { ...body, token: readToken(room) });
  const load = (pick) =>
    call({ action: "voiceList" }).then((r) => {
      if (r.status === 401) return onLocked();
      if (!r.ok) return setMsg("Non riuscito: riprova.");
      setData(r.data);
      if (pick) setSel(pick);
    });
  useEffect(() => {
    load();
  }, []);
  const saveHook = (value) =>
    call({ action: "voiceHook", url: value }).then((r) => {
      if (!r.ok) return setMsg(r.data && r.data.error === "bad_hook" ? "Non sembra l'indirizzo di un webhook Discord." : "Non riuscito: riprova.");
      setUrl("");
      setEditHook(false);
      setMsg(r.data.custom ? "Ora scrivono nel canale che hai indicato ✓" : "Canale di serie ripristinato.");
      load();
    });
  const saveGeneral = (value) =>
    call({ action: "voiceHook", url: value, where: "gen" }).then((r) => {
      if (!r.ok) return setMsg(r.data && r.data.error === "bad_hook" ? "Non sembra l'indirizzo di un webhook Discord." : "Non riuscito: riprova.");
      setGenUrl("");
      setEditGen(false);
      setMsg(value ? "Canale «Generale» collegato ✓" : "Canale «Generale» scollegato.");
      load();
    });
  const create = () => {
    const n = name.trim();
    if (!n) return;
    call({ action: "voiceSave", voiceId: "", voice: { name: n, phrases: [] } }).then((r) => {
      if (!r.ok) return setMsg(r.data && r.data.error === "too_many_voices" ? "Hai già 40 voci solo Discord." : "Non riuscito: riprova.");
      setName("");
      load(r.data.id);
    });
  };
  if (!data) return <div style={sub}>{msg || "Carico…"}</div>;
  const v = data.voices.find((x) => x.id === sel);
  const list = (items, label) =>
    items.length > 0 && (
      <Fragment>
        <div style={sub}>{label}</div>
        <div style={grid(150)}>
          {items.map((x) => (
            <button key={x.id} type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)} style={{ ...btn, display: "flex", gap: 7, alignItems: "center", textAlign: "left", minWidth: 0, ...(sel === x.id ? { borderColor: "#f59e0b", background: "#3b2a0a" } : {}) }}>
              <Face v={x} size={26} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{voiceName(x)}</span>
            </button>
          ))}
        </div>
      </Fragment>
    );
  return (
    <Fragment>
      {!room && (
        <div style={card}>
          <h3 style={title}>Canali Discord</h3>
          <div style={{ fontSize: 12, fontWeight: 700 }}>
            <span style={{ color: data.hook ? "#6ee7b7" : "#fbbf24" }}>Canale PNG {data.hook ? "collegato ✓" : "non collegato"}</span>
            {" · "}
            <span style={{ color: data.general ? "#6ee7b7" : "#fbbf24" }}>«Generale» {data.general ? "collegato ✓" : "non collegato"}</span>
          </div>
          <div style={sub}>Li gestisce lo sviluppatore in ⚙ Impostazioni, dalla home.</div>
          {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{msg}</div>}
        </div>
      )}
      {room && (
      <div style={card}>
        <h3 style={title}>Canale Discord degli NPC</h3>
        {data.hook && !editHook ? (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#6ee7b7" }}>{data.custom ? "Un canale tuo, diverso da quello dei tiri ✓" : "Lo stesso canale dei tiri ✓"}</span>
            <button type="button" style={btnSmall} onClick={() => setEditHook(true)}>Cambia</button>
            {data.custom && <button type="button" style={btnSmall} onClick={() => confirm(data.rolls ? "Tornare al canale dei tiri?" : "Scollegare il canale?") && saveHook("")}>{data.rolls ? "Torna al canale dei tiri" : "Scollega"}</button>}
          </div>
        ) : (
          <Fragment>
            <div style={sub}>In Discord: ingranaggio del canale → Integrazioni → Webhook → Nuovo webhook → «Copia URL». Incollalo qui: resta salvato sul server e non viene più mostrato.</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input type="password" autoComplete="off" value={url} placeholder="https://discord.com/api/webhooks/…" aria-label="Indirizzo del webhook" onChange={(e) => setUrl(e.target.value)} style={{ ...field, flex: "1 1 200px", width: "auto" }} />
              <button type="button" style={btnMain} disabled={!url.trim()} onClick={() => saveHook(url.trim())}>Collega</button>
              {editHook && <button type="button" style={btn} onClick={() => setEditHook(false)}>Annulla</button>}
            </div>
          </Fragment>
        )}
        <div style={{ borderTop: "1px solid #334155", paddingTop: 8, display: "grid", gap: 6 }}>
          <h3 style={title}>Canale «Generale» (scene d'ambiente)</h3>
          {data.general && !editGen ? (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#6ee7b7" }}>Collegato ✓</span>
              <button type="button" style={btnSmall} onClick={() => setEditGen(true)}>Cambia</button>
              <button type="button" style={btnSmall} onClick={() => confirm("Scollegare il canale «Generale»?") && saveGeneral("")}>Scollega</button>
            </div>
          ) : (
            <Fragment>
              <div style={sub}>In Discord: ingranaggio del canale «Generale» → Integrazioni → Webhook → Nuovo webhook → «Copia URL», poi incollalo qui.</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <input type="password" autoComplete="off" value={genUrl} placeholder="https://discord.com/api/webhooks/…" aria-label="Indirizzo del webhook di Generale" onChange={(e) => setGenUrl(e.target.value)} style={{ ...field, flex: "1 1 200px", width: "auto" }} />
                <button type="button" style={btnMain} disabled={!genUrl.trim()} onClick={() => saveGeneral(genUrl.trim())}>Collega</button>
                {editGen && <button type="button" style={btn} onClick={() => setEditGen(false)}>Annulla</button>}
              </div>
            </Fragment>
          )}
        </div>
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{msg}</div>}
      </div>
      )}
      <div style={card}>
        <h3 style={title}>Chi parla?</h3>
        {list(data.voices.filter((x) => x.npc), "NPC con la scheda")}
        {list(data.voices.filter((x) => !x.npc), "Solo Discord")}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input type="text" value={name} maxLength={80} placeholder="Nome di una voce solo Discord" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} style={{ ...field, flex: "1 1 180px", width: "auto" }} />
          <button type="button" style={btn} disabled={!name.trim()} onClick={create}>＋ Nuova voce</button>
        </div>
      </div>
      {v && (
        <div style={card}>
          <h3 style={title}>{voiceName(v)}</h3>
          <VoicePanel key={v.id} lib={lib} room={room} voice={v} hook={data.hook} general={data.general}
            onChanged={(x) => setData((d) => d && { ...d, voices: d.voices.map((y) => (y.id === x.id ? x : y)) })}
            onDeleted={() => { setSel(""); load(); }} />
        </div>
      )}
    </Fragment>
  );
}

// ---- la scheda di un NPC ----
function Sheet({ lib, room, npcId, onClose, onDeleted, onWound, onNpc, closeLabel, startEdit }) {
  const { useEffect, useRef, useState } = ReactRef;
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(!!startEdit);
  const [roll, setRoll] = useState(null);
  const [talk, setTalk] = useState(false);
  const [state, setState] = useState("");
  const [err, setErr] = useState("");
  const latest = useRef(null);
  const timer = useRef(null);
  const ver = useRef(0);
  const saved = useRef(0);
  const busy = useRef(false);
  const alive = useRef(true);

  const call = (body) => lib.api("POST", "", { ...body, token: readToken(room) });

  const save = () => {
    clearTimeout(timer.current);
    if (busy.current || ver.current === saved.current || !latest.current) return;
    const v = ver.current;
    const d = latest.current;
    if (!String(d.npc.name || "").trim()) return;
    busy.current = true;
    call({ action: "npcSheetSave", npcId, npc: d.npc, sheet: d.sheet }).then((r) => {
      busy.current = false;
      if (r.ok) {
        saved.current = v;
        // la pedina sulla lavagna segue nome, colore e movimento
        onNpc && alive.current && onNpc(r.data.npc);
        if (alive.current) setState(ver.current === v ? "Salvato ✓" : "Salvo…");
        if (ver.current !== v) save();
      } else if (alive.current) setState(r.status === 401 ? "Accesso master scaduto: non salvato" : "Non salvato, riprovo al prossimo cambio");
    });
  };

  useEffect(() => {
    alive.current = true;
    setData(null);
    setErr("");
    call({ action: "npcGet", npcId }).then((r) => {
      if (!alive.current) return;
      if (!r.ok) return setErr(r.status === 401 ? "Accesso master scaduto: rientra dalla pagina Master." : "Non sono riuscito ad aprire la scheda.");
      const d = { npc: r.data.npc, sheet: fill(r.data.sheet), items: r.data.items || [] };
      latest.current = d;
      ver.current = saved.current = 0;
      setData(d);
    });
    return () => {
      alive.current = false;
      save();
    };
  }, [npcId]);

  const change = (next) => {
    latest.current = next;
    ver.current += 1;
    setData(next);
    setState("Salvo…");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  };
  const up = (patch) => change({ ...latest.current, sheet: { ...latest.current.sheet, ...patch } });
  const upNpc = (patch) => {
    const npc = { ...latest.current.npc, ...patch };
    Object.keys(patch).forEach((k) => patch[k] === undefined && delete npc[k]);
    change({ ...latest.current, npc });
  };

  if (err) return <div style={{ ...card, color: "#fca5a5" }}>{err}<button type="button" style={btn} onClick={onClose}>{closeLabel}</button></div>;
  if (!data) return <div style={card}>Carico la scheda…</div>;

  const { npc, sheet: s, items } = data;
  const name = npc.name || "NPC";
  const wi = woundOf(s, false);
  const wiG = woundOf(s, true);
  const att = ATT.find((a) => a[0] === s.att) || ATT[3];
  const attrs = ATTR.filter(([k]) => has(s.attr[k]));
  const tss = TS.filter(([k]) => has(s.ts[k]));
  const vague = !attrs.length && !tss.length && !s.skills.length && !s.attacks.length && !s.bg && !s.role && !s.marks && !s.titles && !s.inv.length && !s.prot.length && !s.powers && !s.spells;

  const setRow = (key, k, patch) => up({ [key]: s[key].map((r, j) => (j === k ? { ...r, ...patch } : r)) });
  const delRow = (key, k) => confirm("Togliere «" + (s[key][k].n || "questa riga") + "»?") && up({ [key]: s[key].filter((_, j) => j !== k) });
  const addRow = (key, row) => up({ [key]: [...s[key], row] });
  const setWound = (k, d) => {
    const wounds = { ...s.wounds, [k]: Math.max(0, (s.wounds[k] || 0) + d) };
    up({ wounds });
    onWound && onWound(woundOf({ wounds }, false).level);
  };
  const d20 = (t, base, extra) => setRoll({ kind: "d20", title: t, base: int(base), ...extra });
  const picture = (f) => f && smallImage(f, 360).then((pic) => up({ pic })).catch(() => setState("Immagine non leggibile."));
  const del = () => {
    if (!confirm("Eliminare l'NPC «" + name + "» e la sua scheda? Le pedine sulle lavagne restano.")) return;
    clearTimeout(timer.current);
    ver.current = saved.current;
    call({ action: "npcDelete", npcId }).then((r) => (r.ok ? onDeleted() : setState("Non sono riuscito a eliminarlo.")));
  };
  const addName = (t) => <button type="button" style={btnSmall} onClick={t.fn}>{t.label}</button>;

  const header = (
    <div style={{ ...card, gridTemplateColumns: "auto 1fr", alignItems: "start" }}>
      <div style={{ width: 92, display: "grid", gap: 4, justifyItems: "center" }}>
        {s.pic || npc.img ? (
          <img src={s.pic || npc.img} alt={name} style={{ width: 92, height: 92, objectFit: "cover", borderRadius: 12, border: "2px solid " + npc.color }} />
        ) : (
          <div style={{ width: 92, height: 92, borderRadius: 12, background: npc.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 900 }}>{name.slice(0, 1).toUpperCase()}</div>
        )}
        {edit && (
          <label style={{ ...btnSmall, textAlign: "center" }}>
            Ritratto
            <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { picture(e.target.files && e.target.files[0]); e.target.value = ""; }} />
          </label>
        )}
        {edit && s.pic && <button type="button" style={btnSmall} onClick={() => up({ pic: "" })}>Togli</button>}
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
        {edit ? <input type="text" value={npc.name || ""} maxLength={40} aria-label="Nome" onChange={(e) => upNpc({ name: e.target.value })} style={{ ...field, fontSize: 17, fontWeight: 800 }} /> : <div style={{ fontSize: 20, fontWeight: 900, color: "#fde68a", overflowWrap: "anywhere" }}>{name}</div>}
        {!edit && s.titles && <div style={{ fontSize: 12, fontStyle: "italic", color: "#fcd34d" }}>{s.titles}</div>}
        {!edit && (
          <div style={sub}>
            {[s.role || npc.cls, has(s.level) ? "livello " + s.level : "", has(npc.mov) ? "MOV " + npc.mov : "", s.place ? "📍 " + s.place : ""].filter(Boolean).join(" · ") || "Di questo NPC si sa ancora poco."}
          </div>
        )}
        {!edit && <div style={{ fontSize: 12, fontWeight: 800, color: att[2] }}>{s.att === "altro" ? s.other || "Altro" : att[1]}</div>}
        {!edit && s.marks && <div style={{ fontSize: 12 }}><strong>Segni particolari:</strong> {s.marks}</div>}
      </div>
    </div>
  );

  const rollCard = (
    <div style={card}>
      <h3 style={title}>🎲 Tiri</h3>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" style={btnMain} onClick={() => setRoll({ kind: "ini", title: "Iniziativa", base: int(s.ini) })}>Iniziativa{has(s.ini) ? " " + s.ini : ""}</button>
        <button type="button" style={btn} onClick={() => setRoll({ kind: "hit", title: "Dove arriva il colpo" })}>Colpito: dove?</button>
        {has(s.rollMagico) && <button type="button" style={btn} onClick={() => d20("Roll magico", s.rollMagico, { raise: true })}>Roll magico {s.rollMagico}</button>}
        {has(s.rollMistico) && <button type="button" style={btn} onClick={() => d20("Roll mistico", s.rollMistico, { raise: true })}>Roll mistico {s.rollMistico}</button>}
      </div>
      {(has(s.dcv) || has(s.vdd)) && <div style={sub}>{[has(s.dcv) ? "DCV " + s.dcv : "", has(s.vdd) ? "VDD " + s.vdd : ""].filter(Boolean).join(" · ")}</div>}
      {attrs.length > 0 && <div style={sub}>Caratteristiche (check: valore × 2)</div>}
      {attrs.length > 0 && (
        <div style={grid(58)}>
          {attrs.map(([k, l]) => (
            <button key={k} type="button" style={tile} onClick={() => d20(l + " ×2", int(s.attr[k]) * 2, { raise: true })}>
              <span style={{ fontSize: 10, color: "#94a3b8" }}>{l}</span>
              <span style={{ fontSize: 16 }}>{s.attr[k]}</span>
            </button>
          ))}
        </div>
      )}
      {tss.length > 0 && (
        <div style={grid(90)}>
          {tss.map(([k, l]) => (
            <button key={k} type="button" style={tile} onClick={() => d20(l, s.ts[k], { tsGen: k === "tsGenerale" })}>
              <span style={{ fontSize: 10, color: "#94a3b8" }}>{l}</span>
              <span style={{ fontSize: 16 }}>{s.ts[k]}</span>
            </button>
          ))}
        </div>
      )}
      {s.skills.length > 0 && <div style={sub}>Abilità</div>}
      {s.skills.length > 0 && (
        <div style={grid(120)}>
          {s.skills.map((r, k) => (
            <button key={k} type="button" style={tile} onClick={() => d20(r.n, r.v, { raise: true })}>
              <span style={{ fontSize: 11, color: "#e2e8f0", overflowWrap: "anywhere" }}>{r.n}</span>
              <span style={{ fontSize: 16 }}>{has(r.v) ? r.v : "?"}</span>
            </button>
          ))}
        </div>
      )}
      {s.attacks.length > 0 && <div style={sub}>Attacchi</div>}
      {s.attacks.map((r, k) => (
        <div key={k} style={{ border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ minWidth: 0, flex: "1 1 130px" }}>
            <div style={{ fontSize: 12, fontWeight: 800 }}>{r.n}</div>
            <div style={sub}>{[r.dmg ? "danni " + r.dmg : "", r.note].filter(Boolean).join(" · ")}</div>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            <button type="button" style={btnMain} onClick={() => d20("Attacco: " + r.n, r.v, { raise: true, secret: true })}>Colpisce {has(r.v) ? r.v : "?"}</button>
            {r.dmg && <button type="button" style={btn} onClick={() => setRoll({ kind: "dmg", title: r.n, formula: r.dmg })}>Danni</button>}
          </div>
        </div>
      ))}
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {DICE.map((n) => (
          <button key={n} type="button" style={btnSmall} onClick={() => setRoll({ kind: "die", title: "d" + n, sides: n })}>d{n}</button>
        ))}
      </div>
    </div>
  );

  const stateCard = (
    <div style={card}>
      <h3 style={title}>🩺 Ferite e punti magia</h3>
      <div style={{ fontSize: 12, fontWeight: 800, color: wi.label ? "#fcd34d" : "#6ee7b7" }}>
        {wi.label ? "Peggiore: " + wi.label + (wi.mod ? " · " + signed(wi.mod) + " ai tiri" : "") + (wiG.mod !== wi.mod ? " · TS Fisico " + signed(wiG.mod) : "") : "Illeso"}
      </div>
      <div style={grid(132)}>
        {WOUNDS.map(([k, , l]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "space-between", border: "1px solid " + (s.wounds[k] ? "#f59e0b" : "#334155"), borderRadius: 8, padding: "3px 5px" }}>
            <span style={{ fontSize: 11 }}>{l}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <button type="button" style={btnSmall} aria-label={l + " meno"} disabled={!s.wounds[k]} onClick={() => setWound(k, -1)}>−</button>
              <strong style={{ fontSize: 12, width: 16, textAlign: "center" }}>{s.wounds[k] || 0}</strong>
              <button type="button" style={btnSmall} aria-label={l + " più"} onClick={() => setWound(k, 1)}>+</button>
            </span>
          </div>
        ))}
      </div>
      {(has(s.pmMax) || has(s.pm)) && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
          ✨ PM
          <button type="button" style={btnSmall} onClick={() => up({ pm: Math.max(0, int(has(s.pm) ? s.pm : s.pmMax) - 1) })}>−</button>
          <Num label="Punti magia attuali" width={60} value={has(s.pm) ? s.pm : s.pmMax} onChange={(v) => up({ pm: v })} />
          <button type="button" style={btnSmall} onClick={() => up({ pm: int(has(s.pm) ? s.pm : s.pmMax) + 1 })}>+</button>
          {has(s.pmMax) && <span style={sub}>su {s.pmMax}</span>}
        </div>
      )}
    </div>
  );

  const gear = (
    <div style={card}>
      <h3 style={title}>🛡 Protezioni e inventario</h3>
      {!s.prot.length && !s.inv.length && !items.length && <div style={sub}>Niente di noto addosso.</div>}
      {s.prot.map((p, k) => (
        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", opacity: p.off ? 0.5 : 1 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 800 }}>{p.n} · VP {has(p.vp) ? p.vp : "?"}{p.ap ? " · annulla AP" : ""}</div>
            <div style={sub}>{(p.locs || []).map((l) => l.slice(l.indexOf(" ") + 1)).join(", ") || "zone non indicate"}</div>
          </div>
          <button type="button" style={btnSmall} onClick={() => setRow("prot", k, { off: !p.off })}>{p.off ? "Indossa" : "Togli di dosso"}</button>
        </div>
      ))}
      {s.inv.map((r, k) => (
        <div key={k} style={{ fontSize: 12 }}>• {r.n}{int(r.q) > 1 ? " ×" + r.q : ""}{r.note ? <span style={sub}> — {r.note}</span> : ""}</div>
      ))}
      {items.length > 0 && <div style={sub}>Dalla Cassa comune (assegnati a questo NPC):</div>}
      {items.map((x) => (
        <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
          <div style={{ fontSize: 12, minWidth: 0 }}>
            • {x.name}{x.qty > 1 ? " ×" + x.qty : ""}
            {x.kind === "denaro" && x.m ? <span style={sub}> — {[x.m.r && x.m.r + " rame", x.m.a && x.m.a + " argento", x.m.o && x.m.o + " oro"].filter(Boolean).join(", ")}</span> : null}
          </div>
          {x.kind === "protezione" && x.p && !s.prot.some((p) => p.n === x.name) && addName({ label: "Indossa", fn: () => addRow("prot", { n: x.name, vp: x.p.vp, locs: x.p.locs || [], ...(x.p.ap ? { ap: true } : {}) }) })}
          {x.kind === "arma" && x.w && !s.attacks.some((a) => a.n === x.name) && addName({ label: "Tra gli attacchi", fn: () => addRow("attacks", { n: x.name, v: "", dmg: x.w.damage || "", note: "" }) })}
        </div>
      ))}
    </div>
  );

  const story = (
    <Fragment>
      {s.bg && <div style={card}><h3 style={title}>📜 Storia</h3><div style={{ fontSize: 13, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{s.bg}</div></div>}
      {s.powers && <div style={card}><h3 style={title}>✨ Poteri e talenti</h3><div style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{s.powers}</div></div>}
      {s.spells && <div style={card}><h3 style={title}>🔮 Incantesimi</h3><div style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{s.spells}</div></div>}
      {s.gmNotes && <div style={{ ...card, borderColor: "#f59e0b" }}><h3 style={title}>🤫 Note del master</h3><div style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{s.gmNotes}</div></div>}
    </Fragment>
  );

  const x = (key, k) => <button type="button" aria-label="Togli riga" style={{ ...btnSmall, color: "#fca5a5" }} onClick={() => delRow(key, k)}>✕</button>;
  const line = { display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid #1e293b", paddingBottom: 5 };
  const nameIn = (key, k, r, ph, list) => <input type="text" list={list} value={r.n} maxLength={80} placeholder={ph} onChange={(e) => setRow(key, k, { n: e.target.value })} style={{ ...field, flex: "2 1 130px", width: "auto" }} />;

  const editor = (
    <Fragment>
      <div style={card}>
        <h3 style={title}>Chi è</h3>
        <Text label="Titoli (anche descrittivi: «Ser», «la Guercia», «Mastro fabbro»…)" value={s.titles} onChange={(v) => up({ titles: v })} max={300} />
        <Text label="Segni particolari" value={s.marks} onChange={(v) => up({ marks: v })} rows={2} max={600} />
        <Text label="Razza, classe, mestiere o ruolo" value={s.role} onChange={(v) => up({ role: v })} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <label style={{ display: "grid", gap: 3 }}><span style={sub}>Livello</span><Num value={s.level} onChange={(v) => up({ level: v })} /></label>
          <label style={{ display: "grid", gap: 3 }}><span style={sub}>MOV</span><Num value={npc.mov === undefined ? "" : npc.mov} onChange={(v) => upNpc({ mov: v === "" ? undefined : v })} /></label>
        </div>
        <Text label="Dove si trova" value={s.place} onChange={(v) => up({ place: v })} />
        <label style={{ display: "grid", gap: 3 }}>
          <span style={sub}>Atteggiamento verso il gruppo</span>
          <select value={s.att} onChange={(e) => up({ att: e.target.value })} style={field}>
            {ATT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {s.att === "altro" && <Text label="Quale atteggiamento?" value={s.other} onChange={(v) => up({ other: v })} max={40} />}
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
          <span style={sub}>Colore pedina</span>
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={"Colore " + c} onClick={() => upNpc({ color: c })} style={{ width: 24, height: 24, borderRadius: "50%", background: c, border: npc.color === c ? "3px solid #fcd34d" : "1px solid #64748b", cursor: "pointer" }} />
          ))}
        </div>
      </div>

      <div style={card}>
        <h3 style={title}>Valori di gioco</h3>
        <div style={sub}>Scrivi solo quello che serve: ciò che resta vuoto non compare.</div>
        <div style={grid(52)}>
          {ATTR.map(([k, l]) => <label key={k} style={{ display: "grid", gap: 2 }}><span style={{ ...sub, textAlign: "center" }}>{l}</span><Num label={l} value={s.attr[k]} onChange={(v) => up({ attr: { ...s.attr, [k]: v } })} /></label>)}
        </div>
        <div style={grid(74)}>
          {TS.map(([k, l]) => <label key={k} style={{ display: "grid", gap: 2 }}><span style={{ ...sub, textAlign: "center" }}>{l}</span><Num label={l} value={s.ts[k]} onChange={(v) => up({ ts: { ...s.ts, [k]: v } })} /></label>)}
        </div>
        <div style={grid(74)}>
          {[["ini", "INI"], ["dcv", "DCV"], ["vdd", "VDD"], ["crit", "Critici"], ["pmMax", "PM massimi"], ["rollMagico", "Roll magico"], ["rollMistico", "Roll mistico"]].map(([k, l]) => (
            <label key={k} style={{ display: "grid", gap: 2 }}><span style={{ ...sub, textAlign: "center" }}>{l}</span><Num label={l} value={s[k]} onChange={(v) => up({ [k]: v })} /></label>
          ))}
        </div>
      </div>

      <div style={card}>
        <h3 style={title}>Abilità</h3>
        <datalist id="mm-npc-skills">{lib.skills.map((n) => <option key={n} value={n} />)}</datalist>
        {s.skills.map((r, k) => (
          <div key={k} style={line}>
            {nameIn("skills", k, r, "Abilità", "mm-npc-skills")}
            <Num label="Valore" width={58} value={r.v} onChange={(v) => setRow("skills", k, { v })} />
            {x("skills", k)}
          </div>
        ))}
        <button type="button" style={btn} onClick={() => addRow("skills", { n: "", v: "" })}>＋ Abilità</button>
      </div>

      <div style={card}>
        <h3 style={title}>Attacchi</h3>
        {s.attacks.map((r, k) => (
          <div key={k} style={line}>
            {nameIn("attacks", k, r, "Arma o mossa")}
            <Num label="Valore per colpire" width={58} value={r.v} onChange={(v) => setRow("attacks", k, { v })} />
            <input type="text" value={r.dmg || ""} maxLength={80} placeholder="Danni (2d6+3)" onChange={(e) => setRow("attacks", k, { dmg: e.target.value })} style={{ ...field, flex: "1 1 90px", width: "auto" }} />
            <input type="text" value={r.note || ""} maxLength={200} placeholder="Note (lettera, critici…)" onChange={(e) => setRow("attacks", k, { note: e.target.value })} style={{ ...field, flex: "3 1 140px", width: "auto" }} />
            {x("attacks", k)}
          </div>
        ))}
        <button type="button" style={btn} onClick={() => addRow("attacks", { n: "", v: "", dmg: "", note: "" })}>＋ Attacco</button>
      </div>

      <div style={card}>
        <h3 style={title}>Protezioni</h3>
        {s.prot.map((p, k) => (
          <div key={k} style={{ ...line, display: "grid", gap: 5 }}>
            <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
              {nameIn("prot", k, p, "Protezione")}
              <span style={sub}>VP</span>
              <Num label="VP" width={52} value={p.vp} onChange={(v) => setRow("prot", k, { vp: v })} />
              <label style={{ fontSize: 11, display: "flex", gap: 3, alignItems: "center" }}><input type="checkbox" checked={!!p.ap} onChange={(e) => setRow("prot", k, { ap: e.target.checked })} />annulla AP</label>
              {x("prot", k)}
            </div>
            <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
              {lib.locs.map((l) => {
                const on = (p.locs || []).indexOf(l) >= 0;
                return (
                  <button key={l} type="button" aria-pressed={on} style={{ ...btnSmall, padding: "3px 6px", fontSize: 10, ...(on ? { background: "#f59e0b", color: "#0f172a" } : { color: "#94a3b8" }) }}
                    onClick={() => setRow("prot", k, { locs: on ? p.locs.filter((y) => y !== l) : [...(p.locs || []), l] })}>
                    {l.slice(l.indexOf(" ") + 1)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <button type="button" style={btn} onClick={() => addRow("prot", { n: "", vp: "", locs: [] })}>＋ Protezione</button>
      </div>

      <div style={card}>
        <h3 style={title}>Inventario</h3>
        {s.inv.map((r, k) => (
          <div key={k} style={line}>
            {nameIn("inv", k, r, "Oggetto")}
            <Num label="Quantità" width={52} value={r.q} onChange={(v) => setRow("inv", k, { q: v })} />
            <input type="text" value={r.note || ""} maxLength={200} placeholder="Note" onChange={(e) => setRow("inv", k, { note: e.target.value })} style={{ ...field, flex: "3 1 130px", width: "auto" }} />
            {x("inv", k)}
          </div>
        ))}
        <button type="button" style={btn} onClick={() => addRow("inv", { n: "", q: "", note: "" })}>＋ Oggetto</button>
      </div>

      <div style={card}>
        <h3 style={title}>Storia e note</h3>
        <Text label="Storia (background)" value={s.bg} onChange={(v) => up({ bg: v })} rows={6} max={8000} />
        <Text label="Poteri e talenti" value={s.powers} onChange={(v) => up({ powers: v })} rows={3} />
        <Text label="Incantesimi" value={s.spells} onChange={(v) => up({ spells: v })} rows={3} />
        <Text label="Note segrete del master" value={s.gmNotes} onChange={(v) => up({ gmNotes: v })} rows={3} />
      </div>
      <button type="button" style={{ ...btn, color: "#fca5a5" }} onClick={del}>Elimina questo NPC</button>
    </Fragment>
  );

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" style={btn} onClick={() => { save(); onClose(); }}>{closeLabel}</button>
        <button type="button" style={edit ? btnMain : btn} onClick={() => { save(); setEdit(!edit); }}>{edit ? "✓ Fine modifica" : "✎ Modifica scheda"}</button>
        <button type="button" style={btn} onClick={() => { save(); setTalk(true); }}>💬 Parla su Discord</button>
        <span style={sub}>{state}</span>
      </div>
      {header}
      {edit ? (
        editor
      ) : (
        <Fragment>
          {vague && <div style={{ ...card, borderStyle: "dashed" }}><div style={sub}>Scheda ancora vuota: di {name} non si sa niente. Premi «✎ Modifica scheda» per riempirla.</div></div>}
          {rollCard}
          {stateCard}
          {gear}
          {story}
        </Fragment>
      )}
      {talk && <VoiceDialog lib={lib} room={room} id={npcId} onClose={() => setTalk(false)} />}
      {roll && <RollDialog key={roll.kind + roll.title} lib={lib} cfg={roll} name={name} sheet={s} onClose={() => setRoll(null)} />}
    </div>
  );
}

// ---- la scheda sopra la lavagna ----
export function MmNpcOverlay({ React, lib, room, npcId, onClose, onWound, onNpc }) {
  ReactRef = React;
  return (
    <div style={{ position: "fixed", inset: 0, background: "#020617", zIndex: 100, overflowY: "auto", padding: 10, textAlign: "left" }}>
      <div style={{ maxWidth: 620, margin: "0 auto" }}>
        <Sheet key={npcId} lib={lib} room={room} npcId={npcId} onClose={onClose} onDeleted={onClose} onWound={onWound} onNpc={onNpc} closeLabel="← Torna alla lavagna" />
      </div>
    </div>
  );
}

// ---- la pagina NPC: elenco, nuovo, importazione ----
export default function MmNpcPage({ React, lib, room, onGo }) {
  ReactRef = React;
  const { useEffect, useState } = React;
  const [token, setToken] = useState(() => readToken(room));
  const [list, setList] = useState(null);
  const [loose, setLoose] = useState([]);
  const [open, setOpen] = useState("");
  const [fresh, setFresh] = useState(false); // appena creato: si apre in modifica
  const [locked, setLocked] = useState(false);
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [imp, setImp] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("schede");

  const call = (body) => lib.api("POST", "", { ...body, token: readToken(room) });
  const fail = (r) => {
    if (r.status === 401) return setLocked(true);
    setMsg(r.data && r.data.error === "too_many_npc" ? "Hai già 150 NPC: eliminane qualcuno." : r.data && r.data.error === "too_large" ? "Scheda troppo grande." : "Non riuscito: riprova.");
  };
  const load = () => {
    if (!readToken(room)) return setLocked(true);
    call({ action: "npcList" }).then((r) => {
      if (!r.ok) return fail(r);
      setLocked(false);
      setList(r.data.npcs || []);
      setLoose(r.data.loose || []);
    });
  };
  useEffect(load, [token]);

  const login = () =>
    lib.api("POST", "", { action: "login", password: pw }).then((r) => {
      if (r.ok && r.data.token) {
        try {
          sessionStorage.setItem(tokenKey(room), r.data.token);
        } catch {
          /* niente */
        }
        setPw("");
        setMsg("");
        setLocked(false);
        setToken(r.data.token);
      } else setMsg(r.data && r.data.error === "bad_password" ? "Password non corretta." : "Non sono riuscito ad accedere.");
    });

  const create = () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    call({ action: "npcSheetSave", npc: { name: n, color: "#475569", size: 0.5, shape: "circle" }, sheet: {} }).then((r) => {
      setBusy(false);
      if (!r.ok) return fail(r);
      setName("");
      setFresh(true);
      setOpen(r.data.npc.id);
    });
  };
  const fromToken = (n) => {
    if (busy) return;
    setBusy(true);
    call({ action: "npcFromToken", name: n }).then((r) => {
      setBusy(false);
      if (!r.ok) return fail(r);
      load();
      setOpen(r.data.id);
    });
  };

  // importazione: {"npcs":[{name, color?, mov?, ...campi della scheda}]}; stesso nome = aggiorna
  const doImport = async (textIn) => {
    let parsed;
    try {
      parsed = JSON.parse(textIn);
    } catch {
      return setMsg("Il testo non è un JSON valido.");
    }
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.npcs) ? parsed.npcs : [parsed];
    const good = arr.filter((x) => x && typeof x.name === "string" && x.name.trim());
    if (!good.length) return setMsg("Non trovo NPC con un nome.");
    const byName = new Map((list || []).map((n) => [n.name.trim().toLowerCase(), n]));
    const old = good.filter((x) => byName.has(x.name.trim().toLowerCase()));
    if (old.length && !confirm("Esistono già: " + old.map((x) => x.name).join(", ") + ". Aggiorno le loro schede con i dati importati?")) return;
    setBusy(true);
    let done = 0;
    for (const x of good) {
      const prev = byName.get(x.name.trim().toLowerCase());
      let base = {};
      if (prev) {
        const r = await call({ action: "npcGet", npcId: prev.id });
        if (!r.ok) continue;
        base = r.data.sheet || {};
      }
      const { name: nm, color, size, shape, img, cls, mov, ...sheet } = x;
      const npc = { name: nm.trim(), ...(color ? { color } : prev ? {} : { color: "#475569" }), ...(size ? { size } : {}), ...(shape ? { shape } : {}), ...(img ? { img } : {}), ...(cls ? { cls } : {}), ...(mov !== undefined ? { mov } : {}) };
      const r = await call({ action: "npcSheetSave", ...(prev ? { npcId: prev.id } : {}), npc, sheet: { ...base, ...sheet } });
      if (r.ok) done++;
    }
    setBusy(false);
    setImp("");
    setMsg("Importati " + done + " NPC su " + good.length + ".");
    load();
  };

  const wrap = { maxWidth: 1060, margin: "0 auto", display: "grid", gap: 12, padding: "12px 0" };
  if (locked)
    return (
      <div style={{ maxWidth: 420, margin: "30px auto", ...card }}>
        <h3 style={title}>🎭 NPC (master o sviluppatore)</h3>
        <div style={{ display: "flex", gap: 6 }}>
          <input type="password" value={pw} placeholder="Password master o developer" onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} style={{ ...field, flex: 1 }} />
          <button type="button" style={btnMain} onClick={login}>Entra</button>
        </div>
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{msg}</div>}
      </div>
    );
  if (open)
    return (
      <div style={{ ...wrap, maxWidth: 620 }}>
        <Sheet key={open} lib={lib} room={room} npcId={open} closeLabel="← Tutti gli NPC" startEdit={fresh} onClose={() => { setOpen(""); setFresh(false); setTimeout(load, 500); }} onDeleted={() => { setOpen(""); load(); }} />
      </div>
    );

  const shown = (list || []).filter((n) => !q.trim() || (n.name + " " + ((n.info && [n.info.role, n.info.place, n.info.titles].join(" ")) || "")).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#fde68a" }}>🎭 NPC</h2>
        <button type="button" style={btn} onClick={() => onGo("master")}>← Pagina del master</button>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        {[["schede", "📋 Schede"], ["discord", "💬 Discord"]].map(([k, l]) => (
          <button key={k} type="button" style={tab === k ? btnMain : btn} onClick={() => { setTab(k); k === "schede" && load(); }}>{l}</button>
        ))}
      </div>
      {tab === "discord" ? (
        <Voices lib={lib} room={room} onLocked={() => setLocked(true)} />
      ) : (
      <Fragment>
      <div style={card}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input type="text" value={name} maxLength={40} placeholder="Nome del nuovo NPC" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} style={{ ...field, flex: "1 1 180px", width: "auto" }} />
          <button type="button" style={btnMain} disabled={busy || !name.trim()} onClick={create}>＋ Crea</button>
        </div>
        {(list || []).length > 6 && <input type="search" value={q} placeholder="Cerca per nome, ruolo, luogo…" onChange={(e) => setQ(e.target.value)} style={field} />}
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{msg}</div>}
      </div>
      {list === null && <div style={sub}>Carico…</div>}
      {list && !list.length && <div style={sub}>Ancora nessun NPC.</div>}
      <div style={grid(220)}>
        {shown.map((n) => {
          const i = n.info;
          const att = i && ATT.find((a) => a[0] === i.att);
          return (
            <button key={n.id} type="button" onClick={() => { setFresh(false); setOpen(n.id); }} style={{ ...card, padding: 8, cursor: "pointer", textAlign: "left", display: "flex", gap: 9, alignItems: "center" }}>
              {n.img ? <img src={n.img} alt="" style={{ width: 44, height: 44, borderRadius: n.shape === "square" ? 8 : "50%", objectFit: "cover", flexShrink: 0 }} /> : <span style={{ width: 44, height: 44, borderRadius: n.shape === "square" ? 8 : "50%", background: n.color, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>{n.name.slice(0, 1).toUpperCase()}</span>}
              <span style={{ minWidth: 0, display: "grid" }}>
                <span style={{ fontWeight: 800, color: "#fde68a", fontSize: 13, overflowWrap: "anywhere" }}>{n.name}</span>
                <span style={sub}>{i ? [i.titles, i.role || n.cls, i.place].filter(Boolean).join(" · ") || "scheda quasi vuota" : "scheda vuota"}</span>
                {att && <span style={{ fontSize: 11, fontWeight: 700, color: att[2] }}>{i.att === "altro" ? i.other || "Altro" : att[1]}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {loose.length > 0 && (
        <div style={card}>
          <h3 style={title}>Pedine sulle lavagne ancora senza scheda</h3>
          <div style={sub}>Tocca un nome per farlo diventare NPC: nasce con la scheda vuota. La pedina resta coperta dalla nebbia come adesso.</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {loose.map((t) => (
              <button key={t.name} type="button" disabled={busy} style={btn} title={t.boards.join(", ")} onClick={() => fromToken(t.name)}>＋ {t.name}</button>
            ))}
          </div>
        </div>
      )}
      <details style={card}>
        <summary style={{ ...title, cursor: "pointer" }}>Importa NPC già preparati</summary>
        <textarea rows={5} value={imp} placeholder='{"npcs":[{"name":"…","role":"…","bg":"…"}]}' onChange={(e) => setImp(e.target.value)} style={{ ...field, fontFamily: "monospace" }} />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button type="button" style={btnMain} disabled={busy || !imp.trim()} onClick={() => doImport(imp)}>{busy ? "Importo…" : "Importa il testo"}</button>
          <label style={btn}>
            Scegli un file .json
            <input type="file" accept=".json,application/json" style={{ display: "none" }} onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) f.text().then(doImport); e.target.value = ""; }} />
          </label>
        </div>
      </details>
      </Fragment>
      )}
    </div>
  );
}
