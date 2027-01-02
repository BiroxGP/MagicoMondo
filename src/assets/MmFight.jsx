/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// Lavagna in modalità «Gioco», solo per il master: ferite apparenti e danni veri delle pedine, e l'attacco
// di una pedina contro un'altra (tiro, dove colpisce, danni). I dati vengono dalla scheda NPC o da quella del PG.

// React arriva dal programma principale (una seconda copia non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const box = { background: "rgba(15,23,42,0.97)", border: "1px solid #334155", borderRadius: 12, padding: 10, color: "#e2e8f0", display: "flex", flexDirection: "column", gap: 7, boxShadow: "0 6px 18px rgba(0,0,0,0.55)", textAlign: "left" };
const btn = { padding: "5px 9px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fcd34d", fontWeight: 700, fontSize: 11, cursor: "pointer" };
const btnOn = { ...btn, background: "#f59e0b", color: "#0f172a", borderColor: "#f59e0b" };
const field = { boxSizing: "border-box", background: "#020617", border: "1px solid #475569", borderRadius: 8, padding: "5px 7px", fontSize: 12, color: "#e2e8f0", minWidth: 0, width: "100%" };
const small = { ...field, width: 58, textAlign: "center" };
const lab = { fontSize: 11, fontWeight: 800, color: "#94a3b8" };
const note = { fontSize: 11, color: "#94a3b8", lineHeight: 1.4 };
const row = { display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" };
const secret = { border: "1px dashed #a78bfa", borderRadius: 10, padding: 7, display: "flex", flexDirection: "column", gap: 5 };
const result = { background: "#020617", border: "1px solid #334155", borderRadius: 10, padding: "6px 8px", textAlign: "center" };

// gradi dei danni veri, gli stessi casellini vita delle schede
export const GRADES = [["lieveBoxes", "Lieve", "L"], ["graveBoxes", "Grave", "G"], ["criticaBoxes", "Critica", "C"], ["mortale0Boxes", "Mortale 0", "M0"], ["mortale1Boxes", "Mortale 1", "M1"], ["mortale2Boxes", "Mortale 2", "M2"], ["mortale3Boxes", "Mortale 3", "M3"], ["mortale4Boxes", "Mortale 4", "M4"], ["mortale5Boxes", "Mortale 5", "M5"], ["mortale6Boxes", "Mortale 6", "M6"]];
// malus alle azioni del grado peggiore (Lieve e Grave danno solo bonus al TS)
export const ACTION_MOD = [0, 0, 0, -2, -3, -4, -5, -6, -7, -8];
export const DROPS = [[0, "Illeso"], [1, "🩸 Leggere"], [2, "🩸🩸 Serie"], [3, "🩸🩸🩸 Sanguinanti"]];
const VIS_KEY = "mm_npc_roll_vis";
const VIS = [["silent", "🤫 Solo a schermo"], ["announce", "🎲 «Il master ha lanciato…»"], ["public", "📣 Tutto su Discord"]];

const has = (v) => v !== "" && v !== null && v !== undefined;
const signed = (v) => (v > 0 ? "+" : "") + v;
const int = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
};

export const worstIx = (...maps) => {
  for (let k = GRADES.length - 1; k >= 0; k--) if (maps.some((w) => w && (w[GRADES[k][0]] || 0) > 0)) return k;
  return -1;
};
// sigla del danno peggiore, per il segnalino sulla pedina (lo vede solo il master)
export const shortWound = (token) => {
  const k = worstIx(token && token.gm && token.gm.w);
  return k < 0 ? "" : GRADES[k][2];
};

export const sheetIdOf = (t, npcs) => (t && !t.pgId ? [t.npcId, t.sheet].find((x) => x && npcs.some((n) => n.id === x)) || "" : "");

const fromNpc = (sheet) => ({
  rows: (sheet.attacks || []).map((r, k) => ({ id: "a" + k, name: r.n || "Attacco", ocv: has(r.v) ? int(r.v) : null, dmg: r.dmg || "", note: r.note || "", crit: int(sheet.crit) > 0 ? Math.min(19, int(sheet.crit)) : 1 })),
  dcv: has(sheet.dcv) ? int(sheet.dcv) : null,
  sheetWounds: sheet.wounds || {},
  zone: (loc) => {
    const prot = (sheet.prot || []).filter((p) => !p.off && (p.locs || []).indexOf(loc) >= 0);
    return { vp: prot.reduce((a, p) => a + int(p.vp), 0), ap: prot.some((p) => p.ap), what: prot.map((p) => p.n + " " + int(p.vp) + (p.ap ? " (annulla AP)" : "")).join(", ") };
  },
});

// stati e effetti segnati sulle pedine: [chiave, icona, nome, round di partenza]
// Durate e DCV vengono dal manuale: stordito −2 DCV per 1 round, svenuto 7 round, svenuto/addormentato/immobilizzato/paralizzato DCV 0.
export const STATES = [["buff", "✨", "Potenziato"], ["debuff", "🔻", "Indebolito"], ["shield", "🛡️", "Protetto"], ["conc", "🌀", "Concentrato"], ["invis", "👻", "Invisibile"], ["stun", "😵", "Stordito", 1], ["ko", "💫", "Svenuto", 7], ["sleep", "💤", "Addormentato"], ["par", "🗿", "Paralizzato"], ["imm", "⛓️", "Immobilizzato"], ["blind", "🕶️", "Accecato"], ["fear", "😱", "Spaventato"], ["calm", "😌", "Calmato"], ["poison", "☠️", "Avvelenato"], ["sick", "🤢", "Malato"], ["bleed", "🩹", "Emorragia"], ["fire", "🔥", "In fiamme"], ["dodge", "🤸", "Schivata: salta il turno", 1], ["other", "⭐", "Altro"]];
// tipi di danno (richiesta del master): quanto conta la VP della zona colpita
export const DMG_TYPES = [["", "Normale", "La VP della zona si toglie per intero."], ["AP", "AP", "Danno AP: la VP della zona colpita vale la metà."], ["RND", "RND", "Danno RND: la VP non conta."], ["NND", "NND", "Danno NND: nessuna difesa, passa tutto."]];
// Mischia: si colpisce con d20 ≤ 10 + OCV − DCV (a valori pari è il 50%). 20 fallisce sempre, 1 colpisce sempre;
// il critico vale solo se il colpo va a segno. Senza la DCV si dice fino a quale DCV il tiro arriva.
export const meleeOutcome = (r, ocv, dcv, critTo) => {
  if (r === 20) return { kind: "fumble", hit: false, tag: "💀 Fallimento critico" };
  const crit = r <= (critTo || 1);
  if (dcv === null || dcv === undefined) {
    if (r === 1) return { kind: "crit", hit: true, tag: "🌟 Critico" };
    const max = Math.floor(10 + ocv - r);
    return max < 0 ? { kind: "miss", hit: false, tag: "❌ Mancato" } : { kind: crit ? "crit" : "", hit: null, max, tag: (crit ? "🌟 Critico · " : "") + "a segno fino a DCV " + max };
  }
  const thr = 10 + ocv - dcv;
  const hit = r === 1 || r <= thr;
  return { kind: !hit ? "miss" : crit ? "crit" : "", hit, thr, tag: !hit ? "❌ Mancato" : crit ? "🌟 Critico" : "✅ A segno" };
};
// VP che conta contro un colpo; «annulla AP» su una protezione della zona toglie il dimezzamento (metà arrotondata per difetto)
export const vpAgainst = (type, armor) => (type === "RND" || type === "NND" ? 0 : !armor ? null : type === "AP" && !armor.ap ? Math.floor(armor.vp / 2) : armor.vp);

const DCV_ZERO = ["ko", "sleep", "par", "imm"];
const stateOf = (k) => STATES.find((s) => s[0] === k);
const stateName = (s) => ((stateOf(s.k) || [])[2] || "Stato") + (s.n ? ": " + s.n : "") + (s.r ? " (" + s.r + " round)" : "");
// quelli dei PG letti dalla loro scheda (campo «tfx»): si aggiornano da soli
const AUTO = { conc: ["🌀", "Concentrato"], buff: ["✨", "Potenziato"], debuff: ["🔻", "Indebolito"], magic: ["🔮", "Effetto in corso"] };
export const stateList = (token) => {
  const out = ((token && token.st) || []).filter((s) => stateOf(s.k)).map((s) => ({ k: s.k, icon: stateOf(s.k)[1], text: stateName(s), secret: !!s.h }));
  if (token && token.shot) out.push({ k: "shot", icon: "🏹", text: "DCV 1: ha lanciato o tirato", secret: false });
  for (const a of (token && token.tfx) || []) {
    if (!AUTO[a.k]) continue;
    const text = AUTO[a.k][1] + ": " + a.n;
    const same = out.find((s) => s.k === a.k && !s.secret);
    if (same) same.text += " · dalla scheda: " + a.n;
    else out.push({ k: "auto_" + a.k, icon: AUTO[a.k][0], text, secret: false });
  }
  return out;
};
// Passaggio di turno. Gli stati di una pedina scalano nel suo turno: si segnano quando inizia (w) e calano
// quando finisce, così «stordito 1 round» fa perdere proprio un turno e uno stato preso durante il proprio turno
// non si consuma subito. Chi non è nell'ordine dei turni scala al cambio di round.
export const passTurn = (tokens, turn, order, nextId, round) => {
  const ended = [];
  const prev = turn.active || "";
  const newRound = round !== (turn.round || 1);
  const got = { ...(turn.got || {}) };
  const outside = newRound ? tokens.filter((t) => order.indexOf(t.id) < 0).map((t) => t.id) : [];
  for (const id of [nextId, ...outside]) if (id && !(got[id] >= round)) got[id] = round;
  const down = (t, which) => {
    const st = t.st
      .map(({ w, ...s }) => (which(w) && s.r ? { ...s, r: s.r - 1, done: !(s.r - 1) } : { ...s, ...(w ? { w } : {}) }))
      .filter((s) => {
        if (s.done) ended.push(((stateOf(s.k) || [])[2] || "Stato") + " (" + (t.name || "pedina") + ")");
        return !s.done;
      })
      .map(({ done, ...s }) => s);
    return { ...t, st: st.length ? st : undefined };
  };
  const next = tokens.map((token) => {
    let t = newRound && (token.inst || token.shot) ? { ...token, inst: undefined, shot: undefined } : token;
    if (!t.st) return t;
    if (t.id === prev) t = down(t, (w) => w);
    else if (outside.indexOf(t.id) >= 0) t = down(t, () => true);
    if (t.id === nextId && t.st) t = { ...t, st: t.st.map((s) => (s.r ? { ...s, w: true } : s)) };
    return t;
  });
  return { tokens: next, ended, got };
};
// la DCV con gli stati addosso; chi ha già lanciato o tirato parte da DCV 1 (con i suoi bonus, se la scheda li sa)
const dcvWith = (token, dcv, shotDcv) => {
  const keys = ((token && token.st) || []).map((s) => s.k);
  const zero = keys.find((k) => DCV_ZERO.includes(k));
  if (zero) return { dcv: 0, why: stateOf(zero)[2].toLowerCase() };
  const shot = !!(token && token.shot);
  const base = shot ? (shotDcv > 0 ? shotDcv : 1) : dcv;
  const why = shot ? ["ha lanciato o tirato"] : [];
  if (keys.includes("stun") && base !== null) return { dcv: shot ? Math.max(1, base - 2) : base - 2, why: [...why, "stordito −2"].join(", ") };
  return { dcv: base, why: why.join(", ") };
};

// l'instant del giro: si segna quando è usato e torna da solo al nuovo round
function Instant({ token, onPatch, label }) {
  const used = !!token.inst;
  return (
    <button type="button" aria-pressed={used} style={{ ...btn, padding: 7, fontSize: 12, width: "100%", ...(used ? { background: "#450a0a", borderColor: "#f87171", color: "#fecaca" } : { borderColor: "#4ade80", color: "#bbf7d0" }) }}
      title={used ? "Tocca per renderlo di nuovo disponibile" : "Tocca quando lo usa"} onClick={() => onPatch(token.id, { inst: used ? undefined : true })}>
      {used ? "⚡✕ Instant già usato" : "⚡ Instant disponibile"}
      {label ? " (" + label + ")" : ""}
    </button>
  );
}

function States({ token, onPatch }) {
  const list = token.st || [];
  const put = (next) => onPatch(token.id, { st: next.length ? next : undefined });
  const toggle = ([k, , , r]) => put(list.some((s) => s.k === k) ? list.filter((s) => s.k !== k) : [...list, { k, ...(r ? { r } : {}) }]);
  const set = (k, patch) =>
    put(list.map((s) => {
      if (s.k !== k) return s;
      const out = { ...s, ...patch };
      Object.keys(out).forEach((x) => !out[x] && delete out[x]);
      return out;
    }));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {token.pgId && (
        <div style={{ ...note, border: "1px solid #334155", borderRadius: 8, padding: "4px 7px" }}>
          Dalla scheda, da soli: {(token.tfx || []).length ? token.tfx.filter((a) => AUTO[a.k]).map((a) => AUTO[a.k][0] + " " + a.n).join(" · ") : "nessun effetto attivo"}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
        {STATES.map((s) => {
          const on = list.some((x) => x.k === s[0]);
          return (
            <button key={s[0]} type="button" aria-pressed={on} style={{ ...(on ? btnOn : btn), textAlign: "left", padding: "4px 6px" }} onClick={() => toggle(s)}>{s[1]} {s[2]}</button>
          );
        })}
      </div>
      {list.filter((s) => stateOf(s.k)).map((s) => (
        <div key={s.k} style={{ border: "1px solid " + (s.h ? "#a78bfa" : "#334155"), borderStyle: s.h ? "dashed" : "solid", borderRadius: 8, padding: 5, display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ ...row, justifyContent: "space-between" }}>
            <strong style={{ fontSize: 12 }}>{stateOf(s.k)[1]} {stateOf(s.k)[2]}</strong>
            <span style={{ ...row, gap: 3 }}>
              <button type="button" style={{ ...btn, padding: "2px 7px" }} aria-label="Un round in meno" disabled={!s.r} onClick={() => set(s.k, { r: s.r - 1 })}>−</button>
              <span style={{ fontSize: 11, minWidth: 48, textAlign: "center" }}>{s.r ? s.r + " round" : "∞"}</span>
              <button type="button" style={{ ...btn, padding: "2px 7px" }} aria-label="Un round in più" onClick={() => set(s.k, { r: Math.min(99, (s.r || 0) + 1) })}>+</button>
            </span>
          </div>
          <input type="text" aria-label={"Nota su " + stateOf(s.k)[2]} placeholder="Nota (es. Benedizione +1)" maxLength={60} value={s.n || ""} onChange={(e) => set(s.k, { n: e.target.value })} style={field} />
          <label style={{ ...row, fontSize: 11 }}>
            <input type="checkbox" checked={!!s.h} onChange={(e) => set(s.k, { h: e.target.checked })} />
            🔒 Lo vedo solo io
          </label>
        </div>
      ))}
      <div style={note}>Le icone compaiono sopra la pedina. Con un numero di round calano di uno quando finisce il turno di quella pedina.</div>
    </div>
  );
}

// ha lanciato un incantesimo o tirato a distanza: DCV 1 fino alla fine del giro (lo si segna da sé, si può togliere)
function Shot({ token, onPatch, label }) {
  const on = !!token.shot;
  return (
    <button type="button" aria-pressed={on} style={{ ...btn, padding: 6, fontSize: 12, width: "100%", ...(on ? { background: "#422006", borderColor: "#fbbf24", color: "#fde68a" } : {}) }}
      title={on ? "Tocca per ridargli la sua DCV" : "Tocca se ha lanciato un incantesimo o tirato a distanza. Chi non ha ancora mosso può tenere la sua DCV, ma allora non lancia e non tira."} onClick={() => onPatch(token.id, { shot: on ? undefined : true })}>
      {on ? "🏹 DCV 1: ha lanciato o tirato" : "🏹 Non ha lanciato né tirato"}
      {label ? " (" + label + ")" : ""}
    </button>
  );
}

// solo gli stati, per la modalità di preparazione
export function MmStatesPanel({ React, token, onPatch }) {
  ReactRef = React;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <Instant token={token} onPatch={onPatch} />
      <Shot token={token} onPatch={onPatch} />
      <div style={lab}>Stati ed effetti</div>
      <States token={token} onPatch={onPatch} />
    </div>
  );
}

// scheda della pedina (NPC o PG): si legge quando serve e si rilegge poco dopo, se la si è appena cambiata
function useData(lib, npcs, token) {
  const { useEffect, useState } = ReactRef;
  const sid = sheetIdOf(token, npcs);
  const key = !token ? "" : token.pgId ? "pg:" + token.pgId : sid ? "npc:" + sid : "";
  const [got, setGot] = useState({ key: "", data: null });
  useEffect(() => {
    if (!key) return undefined;
    let dead = false;
    const load = () => {
      const p = key.startsWith("pg:") ? lib.pg(key.slice(3)) : lib.api("POST", "", { action: "npcGet", npcId: key.slice(4), token: lib.token() }).then((r) => (r.ok ? fromNpc(r.data.sheet || {}) : null));
      p.then((data) => !dead && data && setGot({ key, data })).catch(() => {});
    };
    load();
    const t = setTimeout(load, 1500);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [key]);
  return got.key === key ? got.data : null;
}

function Drops({ token, onPatch }) {
  return (
    <div style={row}>
      {DROPS.map(([v, l]) => (
        <button key={v} type="button" style={(token.wound || 0) === v ? btnOn : btn} onClick={() => onPatch(token.id, { wound: v, wl: undefined, ...(token.pgId ? { syncAt: (token.syncAt || 0) + 1 } : {}) })}>{l}</button>
      ))}
    </div>
  );
}

const setGm = (token, onPatch, patch) => {
  const gm = { ...(token.gm || {}), ...patch };
  Object.keys(gm).forEach((k) => !has(gm[k]) && delete gm[k]);
  onPatch(token.id, { gm: Object.keys(gm).length ? gm : undefined });
};
const addWound = (token, onPatch, key, d) => {
  const w = { ...((token.gm && token.gm.w) || {}) };
  w[key] = Math.max(0, (w[key] || 0) + d);
  if (!w[key]) delete w[key];
  setGm(token, onPatch, { w: Object.keys(w).length ? w : undefined });
};

const numInput = (value, placeholder, onChange, label) => (
  <input type="text" inputMode="numeric" aria-label={label} value={has(value) ? value : ""} placeholder={has(placeholder) ? String(placeholder) : "—"} onFocus={(e) => e.target.select()}
    onChange={(e) => {
      const v = e.target.value.replace(/[^0-9-]/g, "").slice(0, 3);
      onChange(v === "" ? undefined : v === "-" ? "-" : int(v));
    }} style={small} />
);

// il riquadro che vede solo il master: casellini segnati, DCV, appunti
function Damage({ token, onPatch, sheet }) {
  const { useState } = ReactRef;
  const [all, setAll] = useState(false);
  const gm = token.gm || {};
  const w = gm.w || {};
  const worst = worstIx(w);
  const onSheet = sheet ? worstIx(sheet.sheetWounds) : -1;
  const shown = GRADES.filter(([k], n) => all || n < 4 || w[k]);
  return (
    <div style={secret}>
      <div style={{ ...lab, color: "#c4b5fd" }}>🔒 Danni veri (solo tu)</div>
      {token.pgId ? (
        <div style={note}>Le ferite del PG le segna chi lo gioca sulla sua scheda{token.wl ? ": ora è a " + token.wl : ""}.</div>
      ) : (
        <>
          <div style={{ fontSize: 12, fontWeight: 800, color: worst < 0 ? "#6ee7b7" : "#fcd34d" }}>
            {worst < 0 ? "Illeso" : "Peggiore: " + GRADES[worst][1] + (ACTION_MOD[worst] ? " (" + ACTION_MOD[worst] + " ai tiri)" : "")}
            {onSheet >= 0 && <span style={note}> · sulla scheda: {GRADES[onSheet][1]}</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
            {shown.map(([k, l]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 3, border: "1px solid " + (w[k] ? "#f59e0b" : "#334155"), borderRadius: 8, padding: "2px 4px" }}>
                <span style={{ fontSize: 11 }}>{l}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <button type="button" style={{ ...btn, padding: "2px 7px" }} aria-label={l + " meno"} disabled={!w[k]} onClick={() => addWound(token, onPatch, k, -1)}>−</button>
                  <strong style={{ fontSize: 12, width: 14, textAlign: "center" }}>{w[k] || 0}</strong>
                  <button type="button" style={{ ...btn, padding: "2px 7px" }} aria-label={l + " più"} onClick={() => addWound(token, onPatch, k, 1)}>+</button>
                </span>
              </div>
            ))}
          </div>
          <button type="button" style={{ ...btn, alignSelf: "flex-start" }} onClick={() => setAll(!all)}>{all ? "Meno gradi" : "Tutti i gradi"}</button>
          <input type="text" aria-label="Appunti su questa pedina" placeholder="Appunti (stordito, sanguina…)" maxLength={200} value={gm.note || ""} onChange={(e) => setGm(token, onPatch, { note: e.target.value })} style={field} />
        </>
      )}
      <label style={{ ...row, ...lab }}>
        DCV {numInput(gm.dcv, sheet && sheet.dcv, (v) => setGm(token, onPatch, { dcv: v }), "DCV di questa pedina")}
      </label>
    </div>
  );
}

// solo il riquadro dei danni veri, per la modalità di preparazione
export function MmDamagePrivate({ React, token, onPatch }) {
  ReactRef = React;
  return <Damage key={token.id} token={token} onPatch={onPatch} />;
}

// l'ultima scheda aperta resta quella anche passando da una pedina all'altra
let lastTab = "atk";

function Fight({ lib, token, tokens, npcs, mem, setMem, picking, setPicking, onPatch, onSheet }) {
  const { useState } = ReactRef;
  const [tab, setTabNow] = useState(lastTab);
  const setTab = (v) => {
    lastTab = v;
    setTabNow(v);
  };
  const [vis, setVis] = useState(() => {
    try {
      return localStorage.getItem(VIS_KEY) || "silent";
    } catch {
      return "silent";
    }
  });
  const target = tokens.find((t) => t.id === mem.target && t.id !== token.id) || null;
  const mine = useData(lib, npcs, token);
  const theirs = useData(lib, npcs, target);
  const up = (patch) => setMem({ ...mem, ...patch });
  const clear = { roll: null, hit: null, dmg: null, done: "" };

  if (picking) {
    return (
      <div style={box}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#fca5a5" }}>🎯 Tocca sulla mappa il bersaglio di {token.name || "questa pedina"}</div>
        <button type="button" style={btn} onClick={() => setPicking(false)}>Annulla</button>
      </div>
    );
  }

  const rows = (mine && mine.rows) || [];
  const weapon = rows.find((r) => r.id === mem.wid) || rows.find((r) => r.mine) || rows[0] || null;
  const gm = token.gm || {};
  const tgm = (target && target.gm) || {};
  const sheetW = mine && mine.sheetWounds;
  const ix = worstIx(gm.w, sheetW);
  const wound = token.pgId ? (mine && mine.wound ? mine.wound.mod : 0) : ix < 0 ? 0 : ACTION_MOD[ix];
  const baseOcv = weapon ? weapon.ocv : has(gm.ocv) ? int(gm.ocv) : null;
  const mod = mem.mod || 0;
  // la schivata si dichiara prima del tiro: +3 DCV in mischia, −3 alla soglia di chi tira
  const ranged = !!(weapon && weapon.ranged);
  const helpless = !!target && (target.st || []).some((s) => DCV_ZERO.includes(s.k));
  const dodging = !!target && !helpless && mem.dodge === target.id;
  const ocv = baseOcv === null ? null : baseOcv + wound + mod - (dodging && ranged ? 3 : 0);
  const formula = weapon ? weapon.dmg : gm.dmg || "";
  const dtype = mem.dtype || "";
  const baseDcv = !target ? null : has(tgm.dcv) ? int(tgm.dcv) : theirs && theirs.dcv !== null && theirs.dcv !== undefined ? theirs.dcv : null;
  const guard = dcvWith(target, baseDcv, theirs && theirs.dcvShot);
  const dcv = guard.dcv === null ? null : guard.dcv + (dodging && !ranged ? 3 : 0);
  const dcvWhy = [guard.why, dodging && !ranged ? "schivata +3" : ""].filter(Boolean).join(", ");
  const mineStates = stateList(token);
  const theirStates = stateList(target);
  const who = token.name || "PNG";
  const at = target ? target.name || "bersaglio" : "";
  const what = weapon ? weapon.name : "";

  const chooseVis = (v) => {
    setVis(v);
    try {
      localStorage.setItem(VIS_KEY, v);
    } catch {
      /* resta per questa volta */
    }
  };
  // su Discord non vanno mai DCV, VP, danni veri e l'OCV dei PNG
  const send = (publicText, announced) => {
    if (vis === "silent") return;
    lib.send({ username: vis === "public" ? who : "Master", content: vis === "public" ? publicText : "🎲 Il master ha lanciato " + announced });
  };

  const rollHit = () => {
    const r = lib.mmRoll(20);
    const critTo = (weapon && weapon.crit) || 1;
    const fumble = r === 20;
    const crit = !fumble && r <= critTo;
    const ok = ranged && ocv !== null ? !fumble && (crit || r <= ocv) : null;
    const melee = !ranged && ocv !== null && target ? meleeOutcome(r, ocv, dcv, critTo) : null;
    const tag = melee ? melee.tag : fumble ? "💀 Fallimento critico" : crit ? "🌟 Critico" : ok === null ? "" : ok ? "✅ A segno" : "❌ Mancato";
    const thr = melee && melee.thr !== undefined ? melee.thr : null;
    up({ ...clear, roll: { r, ocv, dcv, ranged, tag, critTo, thr, dodge: dodging } });
    // chi schiva salta il suo prossimo turno; chi tira resta a DCV 1 fino a fine giro
    if (dodging && !(target.st || []).some((s) => s.k === "dodge")) onPatch(target.id, { st: [...(target.st || []), { k: "dodge", r: 1 }] });
    if (ranged && !token.shot) onPatch(token.id, { shot: true });
    if (lib.log) lib.log(["⚔ " + who + " attacca" + (at ? " " + at : "") + (what ? " con " + what : "") + ": d20 " + r + (thr !== null ? " (serve ≤ " + thr + ")" : ocv !== null ? " su " + ocv : "") + (dodging ? " · schivata" : "") + (tag ? " " + tag : "")]);
    send("**" + who + "** attacca" + (at ? " **" + at + "**" : "") + (what ? " con **" + what + "**" : "") + "\n🎲 d20 **" + r + "**" + (ocv !== null && token.pgId ? " · " + (ranged ? "soglia" : "OCV") + " **" + ocv + "**" : "") + (tag && !(melee && melee.hit === null) ? "\n**" + tag + "**" : "") + (dodging ? "\n🤸 " + at + " schiva" : ""), "1d20");
  };
  const rollWhere = () => {
    const dice = [lib.mmRoll(6), lib.mmRoll(6), lib.mmRoll(6)];
    const sum = dice[0] + dice[1] + dice[2];
    const locs = lib.locs.filter((l) => l.split(" ")[0].split("-").map(Number).indexOf(sum) >= 0);
    const side = locs.length > 1 ? lib.mmRoll(2) : 0;
    const loc = locs[side ? side - 1 : 0] || "";
    const zone = loc.slice(loc.indexOf(" ") + 1);
    up({ hit: { dice, sum, loc, zone, head: /Testa/.test(loc) } });
    if (lib.log) lib.log(["📍 " + who + " colpisce" + (at ? " " + at : "") + ": " + zone]);
    send("**" + who + "** colpisce" + (at ? " **" + at + "**" : "") + "\n🎲 3d6 **" + sum + "** → **" + zone + "**", "3d6 (dove arriva il colpo)");
  };
  const rollDamage = () => {
    const q = lib.parseDmg(formula);
    if (!q) return up({ done: "Non trovo i dadi nei danni: scrivili come 2d6+3." });
    const r = lib.rollDmg(q, 0);
    up({ dmg: { total: r.total, text: r.text, tag: r.tag || "" }, done: "" });
    if (lib.log) lib.log(["💥 " + who + " danni" + (dtype ? " " + dtype : "") + (what ? " (" + what + ")" : "") + ": " + r.total + (at ? " su " + at : "")]);
    send("**" + who + "** tira i danni" + (what ? " di **" + what + "**" : "") + "\n🎲 " + r.text + " = **" + r.total + "**" + (dtype ? " (" + dtype + ")" : "") + (r.tag ? " " + r.tag : ""), formula);
  };
  // la protezione si legge dalla scheda del bersaglio al momento di mostrarla
  const armor = mem.hit && theirs ? theirs.zone(mem.hit.loc) : null;
  const vpNow = vpAgainst(dtype, armor);
  // quanto passa: serve la VP della zona, salvo i danni che non la considerano
  const through = mem.dmg && vpNow !== null ? Math.max(0, mem.dmg.total - vpNow) : null;

  return (
    <div style={box}>
      <div style={{ ...row, justifyContent: "space-between" }}>
        <strong style={{ fontSize: 14, color: "#fde68a", overflowWrap: "anywhere" }}>{who}</strong>
        <span style={note}>{token.pgId ? "PG" : sheetIdOf(token, npcs) ? "con scheda" : "senza scheda"}</span>
      </div>
      <Instant token={token} onPatch={onPatch} />
      <Shot token={token} onPatch={onPatch} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4 }}>
        {[["atk", "⚔ Attacco"], ["hp", "🩸 Ferite" + (shortWound(token) ? " · " + shortWound(token) : "")], ["st", "✨ Stati" + (mineStates.length ? " · " + mineStates.length : "")]].map(([v, l]) => (
          <button key={v} type="button" aria-pressed={tab === v} style={{ ...(tab === v ? btnOn : btn), padding: 7, fontSize: 12 }} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === "st" ? (
        <States key={token.id} token={token} onPatch={onPatch} />
      ) : tab === "hp" ? (
        <>
          <div style={lab}>Ferite apparenti (le vedono tutti)</div>
          <Drops token={token} onPatch={onPatch} />
          <Damage key={token.id} token={token} onPatch={onPatch} sheet={mine} />
        </>
      ) : (
        <>
      {mineStates.length > 0 && <div style={{ fontSize: 11 }}>{mineStates.map((s) => s.icon + " " + s.text).join(" · ")}</div>}
      <div style={{ ...row, flexWrap: "nowrap" }}>
        <select aria-label="Bersaglio" value={target ? target.id : ""} onChange={(e) => up({ ...clear, target: e.target.value })} style={field}>
          <option value="">— bersaglio —</option>
          {tokens.filter((t) => t.id !== token.id).map((t) => <option key={t.id} value={t.id}>{t.name || "Pedina"}{t.hid ? " 🙈" : ""}</option>)}
        </select>
        <button type="button" style={btn} title="Scegli il bersaglio toccandolo sulla mappa" onClick={() => setPicking(true)}>🎯</button>
      </div>
      {rows.length > 0 ? (
        <select aria-label="Arma o mossa" value={weapon ? weapon.id : ""} onChange={(e) => up({ ...clear, wid: e.target.value, dtype: "" })} style={field}>
          {rows.map((r) => <option key={r.id} value={r.id}>{r.name + (r.ocv !== null ? " (" + (r.ranged ? "tiro " : "OCV ") + r.ocv + ")" : "") + (r.dmg ? " · " + r.dmg : "")}</option>)}
        </select>
      ) : (
        <div style={row}>
          <span style={lab}>OCV</span>
          {numInput(gm.ocv, "", (v) => setGm(token, onPatch, { ocv: v }), "OCV di questa pedina")}
          <span style={lab}>Danni</span>
          <input type="text" aria-label="Danni" placeholder="2d6+3" maxLength={40} value={gm.dmg || ""} onChange={(e) => setGm(token, onPatch, { dmg: e.target.value })} style={{ ...field, flex: "1 1 70px", width: "auto" }} />
        </div>
      )}
      {weapon && weapon.note && <div style={note}>{weapon.note}</div>}
      <div style={row}>
        <span style={lab}>Mod.</span>
        <button type="button" style={btn} onClick={() => up({ mod: mod - 1 })}>−</button>
        <strong style={{ width: 26, textAlign: "center", fontSize: 12 }}>{signed(mod)}</strong>
        <button type="button" style={btn} onClick={() => up({ mod: mod + 1 })}>+</button>
        {wound !== 0 && <span style={note}>ferite {signed(wound)}</span>}
      </div>
      <div style={{ fontSize: 12, fontWeight: 700 }}>
        {weapon && weapon.ranged ? "Soglia" : "OCV"} {ocv === null ? "?" : ocv}
        {target && <span> · DCV di {at}: {dcv === null ? "?" : dcv}{dcvWhy ? " (" + dcvWhy + ")" : ""}</span>}
      </div>
      {theirStates.length > 0 && <div style={note}>{at}: {theirStates.map((s) => s.icon + " " + s.text).join(" · ")}</div>}
      {target && (
        <button type="button" aria-pressed={dodging} disabled={helpless} style={{ ...(dodging ? btnOn : btn), padding: 7, fontSize: 12, opacity: helpless ? 0.45 : 1 }}
          title="Si dichiara prima del tiro. Chi schiva salta il suo prossimo turno." onClick={() => up({ ...clear, dodge: dodging ? "" : target.id })}>
          {helpless ? "🤸 " + at + " non può schivare" : dodging ? "✓ 🤸 " + at + " schiva (" + (ranged ? "−3 al tiro" : "+3 DCV") + ")" : "🤸 " + at + " schiva?"}
        </button>
      )}
      <button type="button" style={{ ...btnOn, padding: 9, fontSize: 13 }} onClick={rollHit}>🎲 Tira per colpire</button>
      {mem.roll && (
        <div style={result}>
          <div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.05, color: "#fcd34d" }}>{mem.roll.r}</div>
          <div style={{ fontSize: 12, fontWeight: 700 }}>
            {(mem.roll.ranged ? "soglia " : "OCV ") + (mem.roll.ocv === null ? "?" : mem.roll.ocv) + (mem.roll.dcv !== null && !mem.roll.ranged ? " · DCV " + mem.roll.dcv : "") + (mem.roll.thr !== null && mem.roll.thr !== undefined ? " · serve ≤ " + mem.roll.thr : "") + (mem.roll.critTo > 1 ? " · critico 1–" + mem.roll.critTo : "")}
          </div>
          {mem.roll.tag && <div style={{ fontSize: 13, fontWeight: 900 }}>{mem.roll.tag}</div>}
        </div>
      )}
      <div style={{ ...row, flexWrap: "nowrap" }} role="group" aria-label="Tipo di danno">
        <span style={lab}>Danno</span>
        {DMG_TYPES.map(([v, l, help]) => (
          <button key={l} type="button" title={help} aria-pressed={dtype === v} style={{ ...(dtype === v ? btnOn : btn), flex: 1, padding: "4px 2px" }} onClick={() => up({ dtype: v })}>{l}</button>
        ))}
      </div>
      {dtype && <div style={note}>{DMG_TYPES.find((d) => d[0] === dtype)[2]}</div>}
      <div style={row}>
        <button type="button" style={{ ...btn, flex: 1 }} onClick={rollWhere}>📍 Dove colpisce</button>
        <button type="button" style={{ ...btn, flex: 1, opacity: formula ? 1 : 0.45 }} disabled={!formula} onClick={rollDamage}>💥 Danni</button>
      </div>
      {mem.hit && (
        <div style={result}>
          <div style={{ fontSize: 20, fontWeight: 900, color: "#fcd34d" }}>{mem.hit.zone}</div>
          <div style={{ fontSize: 11 }}>3d6: {mem.hit.dice.join(" + ")} = {mem.hit.sum}{mem.hit.head ? " · alla testa i danni raddoppiano" : ""}</div>
          {target && <div style={{ fontSize: 12, fontWeight: 700 }}>{armor ? "VP " + armor.vp + (armor.what ? " (" + armor.what + ")" : " (nessuna protezione)") : "Protezioni di " + at + " non note"}</div>}
          {armor && dtype && (
            <div style={{ fontSize: 12, fontWeight: 900, color: "#fcd34d" }}>
              {dtype === "AP" && armor.ap ? "🛡 Annulla AP: la VP resta " + armor.vp : "Contro " + dtype + " la VP vale " + vpNow}
            </div>
          )}
        </div>
      )}
      {mem.dmg && (
        <div style={result}>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fca5a5" }}>{mem.dmg.total}</div>
          <div style={{ fontSize: 11 }}>{mem.dmg.text} {mem.dmg.tag}</div>
          {through !== null ? (
            <div data-through="1" style={{ fontSize: 14, fontWeight: 900, color: "#fcd34d" }}>
              Passano {through}
              <span style={{ fontSize: 11, fontWeight: 700 }}> ({dtype === "NND" ? "NND: nessuna difesa" : dtype === "RND" ? "RND: senza VP" : mem.dmg.total + " − VP " + vpNow})</span>
            </div>
          ) : (
            <div style={note}>{mem.hit ? "VP del bersaglio non nota: toglila tu." : "Tira «Dove colpisce» per sapere quanto passa."}</div>
          )}
          {mem.hit && mem.hit.head && <div style={note}>Alla testa raddoppiano solo i danni dell'arma: aggiungili tu.</div>}
        </div>
      )}
      {mem.done && <div style={note}>{mem.done}</div>}

      {target && (
        <div style={secret}>
          <div style={{ ...lab, color: "#c4b5fd" }}>Segna su {at}</div>
          <Instant token={target} onPatch={onPatch} label={at} />
          <Shot token={target} onPatch={onPatch} label={at} />
          {target.pgId ? (
            <div style={note}>È un PG: le ferite le segna chi lo gioca.</div>
          ) : (
            <>
              <div style={row}>
                {GRADES.map(([k, l, s]) => (
                  <button key={k} type="button" style={btn} title={"Segna un casellino " + l} onClick={() => addWound(target, onPatch, k, 1)}>
                    {s}{tgm.w && tgm.w[k] ? " " + tgm.w[k] : ""}
                  </button>
                ))}
              </div>
              <div style={note}>Per togliere un casellino tocca la sua pedina, scheda Ferite.</div>
              <Drops token={target} onPatch={onPatch} />
            </>
          )}
        </div>
      )}

      <select value={vis} onChange={(e) => chooseVis(e.target.value)} style={field} aria-label="Dove vanno i tiri">
        {VIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
        </>
      )}
      {!token.pgId && (
        <div style={{ ...row, justifyContent: "space-between" }}>
          <button type="button" style={btn} onClick={onSheet}>📋 Scheda NPC</button>
          <label style={{ ...row, fontSize: 11 }}>
            <input type="checkbox" checked={!!token.hid} onChange={(e) => onPatch(token.id, { hid: e.target.checked ? true : undefined })} />
            🙈 Nascosta
          </label>
        </div>
      )}
    </div>
  );
}

// il menu rapido apre il riquadro direttamente sull'attacco
export const openAttack = () => {
  lastTab = "atk";
};

export default function MmFight(props) {
  ReactRef = props.React;
  return <Fight key={props.token.id} {...props} />;
}
