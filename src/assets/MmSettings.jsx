/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Impostazioni del sito, solo per lo sviluppatore (password developer). Per ora: i canali Discord.
// Le prossime impostazioni vanno qui, una scheda per argomento.

// React arriva dal programma principale (una seconda copia non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const card = { background: "rgba(15,23,42,.85)", border: "1px solid #334155", borderRadius: 14, padding: 12, color: "#e2e8f0", display: "grid", gap: 10, minWidth: 0 };
const title = { margin: 0, fontSize: 14, fontWeight: 800, color: "#fcd34d" };
const sub = { fontSize: 11, color: "#94a3b8", lineHeight: 1.45 };
const btn = { padding: "7px 11px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fcd34d", fontWeight: 700, fontSize: 12, cursor: "pointer" };
const btnMain = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const field = { boxSizing: "border-box", background: "#020617", border: "1px solid #475569", borderRadius: 8, padding: "7px 8px", fontSize: 12, color: "#e2e8f0", minWidth: 0, flex: "1 1 200px" };

const KEY = "mm_settings_token";
const readToken = () => {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};

// un canale Discord: stato, e campo per indicarne l'indirizzo
function Channel({ name, desc, status, on, removable, removeLabel, onSave }) {
  const { useState } = ReactRef;
  const [url, setUrl] = useState("");
  const [edit, setEdit] = useState(false);
  const save = (value) =>
    onSave(value).then((ok) => {
      if (!ok) return;
      setUrl("");
      setEdit(false);
    });
  return (
    <div style={{ borderTop: "1px solid #334155", paddingTop: 9, display: "grid", gap: 6 }}>
      <div style={{ fontSize: 13, fontWeight: 800 }}>{name}</div>
      <div style={sub}>{desc}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: on ? "#6ee7b7" : "#fbbf24" }}>{status}</span>
        {!edit && <button type="button" style={btn} onClick={() => setEdit(true)}>{on ? "Cambia" : "Collega"}</button>}
        {!edit && removable && <button type="button" style={btn} onClick={() => confirm(removeLabel + "?") && save("")}>{removeLabel}</button>}
      </div>
      {edit && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input type="password" autoComplete="off" value={url} placeholder="https://discord.com/api/webhooks/…" aria-label={"Webhook: " + name} onChange={(e) => setUrl(e.target.value)} style={field} />
          <button type="button" style={btnMain} disabled={!url.trim()} onClick={() => save(url.trim())}>Salva</button>
          <button type="button" style={btn} onClick={() => { setEdit(false); setUrl(""); }}>Annulla</button>
        </div>
      )}
    </div>
  );
}

export default function MmSettingsPage({ React, api }) {
  ReactRef = React;
  const { useEffect, useState } = React;
  const [token, setToken] = useState(readToken);
  const [data, setData] = useState(null);
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");

  const lock = () => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* niente */
    }
    setToken("");
    setData(null);
  };
  useEffect(() => {
    if (!token) return;
    api("POST", "", { action: "settingsGet", token }).then((r) => {
      if (r.ok) setData(r.data);
      else if (r.status === 401) lock();
      else setMsg("Non riesco a leggere le impostazioni: riprova.");
    });
  }, [token]);

  const login = () =>
    api("POST", "", { action: "login", password: pw, devOnly: true }).then((r) => {
      if (r.ok && r.data.token && r.data.role === "dev") {
        try {
          sessionStorage.setItem(KEY, r.data.token);
        } catch {
          /* resta in memoria */
        }
        setPw("");
        setMsg("");
        setToken(r.data.token);
      } else setMsg(r.data && r.data.error === "rate_limited" ? "Troppi tentativi: aspetta qualche minuto." : "Password developer non corretta.");
    });

  const saveHook = (which) => (url) =>
    api("POST", "", { action: "settingsHook", token, which, url }).then((r) => {
      if (r.ok) {
        setData(r.data);
        setMsg(url ? "Salvato ✓" : "Fatto ✓");
        return true;
      }
      if (r.status === 401) lock();
      setMsg(r.data && r.data.error === "bad_hook" ? "Non sembra l'indirizzo di un webhook Discord." : "Non riuscito: riprova.");
      return false;
    });

  if (!token)
    return (
      <div style={{ maxWidth: 420, margin: "30px auto", ...card }}>
        <h3 style={title}>⚙ Impostazioni (solo sviluppatore)</h3>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input type="password" value={pw} placeholder="Password developer" aria-label="Password developer" onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && login()} style={field} />
          <button type="button" style={btnMain} onClick={login}>Entra</button>
        </div>
        {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{msg}</div>}
      </div>
    );

  return (
    <div style={{ maxWidth: 620, margin: "0 auto", display: "grid", gap: 12, padding: "12px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#fde68a" }}>⚙ Impostazioni</h2>
        <button type="button" style={btn} onClick={lock}>Esci</button>
      </div>
      {!data ? (
        <div style={sub}>{msg || "Carico…"}</div>
      ) : (
        <div style={card}>
          <h3 style={title}>Canali Discord</h3>
          <div style={sub}>In Discord: ingranaggio del canale → Integrazioni → Webhook → Nuovo webhook → «Copia URL». L'indirizzo resta sul server e non viene più mostrato.</div>
          <Channel
            name="🎲 Tiri di dado"
            desc="Dove finiscono i tiri fatti dal sito (salvo chi nel suo browser ha messo un webhook proprio)."
            on={data.roll.custom || data.roll.env}
            status={data.roll.custom ? "Canale indicato qui ✓" : data.roll.env ? "Canale impostato su Vercel ✓" : "Non collegato"}
            removable={data.roll.custom}
            removeLabel={data.roll.env ? "Torna a quello di Vercel" : "Scollega"}
            onSave={saveHook("roll")}
          />
          <Channel
            name="🎭 PNG in gioco"
            desc="Il canale dove parlano di solito i PNG."
            on={data.png.custom || data.roll.custom || data.roll.env}
            status={data.png.custom ? "Canale suo ✓" : data.roll.custom || data.roll.env ? "Lo stesso dei tiri" : "Non collegato"}
            removable={data.png.custom}
            removeLabel="Usa quello dei tiri"
            onSave={saveHook("png")}
          />
          <Channel
            name="🏞️ Generale"
            desc="Per le scene d'ambiente dei PNG."
            on={data.gen}
            status={data.gen ? "Collegato ✓" : "Non collegato"}
            removable={data.gen}
            removeLabel="Scollega"
            onSave={saveHook("gen")}
          />
          {msg && <div style={{ fontSize: 12, fontWeight: 700, color: "#fcd34d" }}>{msg}</div>}
        </div>
      )}
    </div>
  );
}
