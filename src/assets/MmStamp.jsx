/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// «Timbro» della lavagna: un ritaglio d'immagine (incollato, scelto da file o copiato dalla mappa stessa) si sposta,
// si ridimensiona, si ruota e si ribalta in anteprima, poi si fonde nell'immagine di sfondo: i giocatori lo vedono subito.

// React arriva dal programma principale (una seconda copia non funzionerebbe).
let ReactRef = null;
const h = (...a) => ReactRef.createElement(...a);
const Fragment = Symbol.for("react.fragment");

const BLANK = "#e2e8f0"; // il colore della lavagna senza mappa
const LIMIT = 2200000; // peso massimo della mappa, come nel caricamento
let lastPiece = null;

const loadImage = (url) =>
  new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Non riesco a leggere questa immagine."));
    img.src = url;
  });

const readData = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("Lettura dell'immagine non riuscita."));
    r.readAsDataURL(blob);
  });

const canvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

// immagine incollata o scelta: PNG (tiene le trasparenze), lato massimo 1400 px
export async function pieceFromBlob(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvas(img.naturalWidth * k, img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return { url: c.toDataURL("image/png"), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const imageInPaste = (e) => {
  const item = [...((e.clipboardData && e.clipboardData.items) || [])].find((i) => i.type.startsWith("image/"));
  return item ? item.getAsFile() : null;
};

export const fresh = (piece, extra) => ({ piece, rot: 0, flipX: false, flipY: false, multiply: false, ...extra });

export const asData = async (url) => readData(await (await fetch(url)).blob());

// la mappa (o la lavagna vuota) con il ritaglio sopra, stessa grandezza di prima: le pedine non si spostano
export async function compose({ imgUrl, w, h, stamp }) {
  const c = canvas(w, h);
  const x = c.getContext("2d");
  x.fillStyle = BLANK;
  x.fillRect(0, 0, c.width, c.height);
  if (imgUrl) x.drawImage(await loadImage(imgUrl), 0, 0, c.width, c.height);
  const piece = await loadImage(stamp.piece.url);
  const height = (stamp.width * stamp.piece.h) / stamp.piece.w;
  x.save();
  x.translate(stamp.x, stamp.y);
  x.rotate((stamp.rot * Math.PI) / 180);
  x.scale(stamp.flipX ? -1 : 1, stamp.flipY ? -1 : 1);
  if (stamp.multiply) x.globalCompositeOperation = "multiply";
  x.drawImage(piece, -stamp.width / 2, -height / 2, stamp.width, height);
  x.restore();
  let blob = null;
  for (let q = 0.92; q >= 0.45; q -= 0.09) {
    blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= LIMIT) return readData(blob);
  }
  throw new Error("Con questo timbro la mappa diventa troppo pesante da salvare.");
}

// il centro di quello che si vede adesso, in coordinate della mappa
function visibleCenter(anchor, zoom, w, h) {
  const root = anchor.getBoundingClientRect();
  let box = anchor.parentElement;
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflow + getComputedStyle(box).overflowY)) box = box.parentElement;
  const r = box ? box.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const mid = (a, b, max) => (Math.max(a, 0) + Math.min(b, max)) / 2;
  const clamp = (v, max) => Math.max(0, Math.min(max, v));
  return { x: clamp((mid(r.left, r.right, window.innerWidth) - root.left) / zoom, w), y: clamp((mid(r.top, r.bottom, window.innerHeight) - root.top) / zoom, h) };
}

export function Layer({ React, stamp, set, zoom, w, h: boardH, imgUrl, gs }) {
  ReactRef = React;
  const { useEffect, useRef, useState } = React;
  const anchor = useRef(null);
  const drag = useRef(null);
  const [rect, setRect] = useState(null); // il rettangolo mentre si copia un pezzo di mappa
  const piece = stamp.piece;
  if (piece) lastPiece = piece;

  // un ritaglio appena arrivato va al centro di ciò che si vede, largo al massimo 5 quadretti
  useEffect(() => {
    if (!piece || stamp.x !== undefined || !anchor.current) return;
    set((s) => (s && s.piece ? { ...s, ...visibleCenter(anchor.current, zoom, w, boardH), width: Math.min(s.piece.w, gs * 5) } : s));
  }, [piece, stamp.x]);

  const at = (e) => {
    const r = anchor.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  };
  const stop = (e) => e.stopPropagation();
  const grab = (e, what) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { what, from: at(e), x: stamp.x, y: stamp.y };
  };
  const move = (e) => {
    e.stopPropagation();
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (d.what === "move") set((s) => ({ ...s, x: d.x + p.x - d.from.x, y: d.y + p.y - d.from.y }));
    else {
      // l'angolo: la distanza dal centro decide la grandezza
      const diag = Math.hypot(1, piece.h / piece.w);
      set((s) => ({ ...s, width: Math.max(8, Math.min(Math.max(w, boardH), (2 * Math.hypot(p.x - s.x, p.y - s.y)) / diag)) }));
    }
  };
  const drop = (e) => {
    e.stopPropagation();
    drag.current = null;
  };

  const cropDown = (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    setRect({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
  };
  const cropMove = (e) => {
    e.stopPropagation();
    if (!rect) return;
    const p = at(e);
    setRect({ ...rect, x2: p.x, y2: p.y });
  };
  const cropUp = async (e) => {
    e.stopPropagation();
    if (!rect) return;
    const p = at(e);
    setRect(null);
    const x = Math.max(0, Math.min(rect.x1, p.x));
    const y = Math.max(0, Math.min(rect.y1, p.y));
    const cw = Math.min(w, Math.max(rect.x1, p.x)) - x;
    const ch = Math.min(boardH, Math.max(rect.y1, p.y)) - y;
    if (cw < 8 || ch < 8) return;
    const img = await loadImage(imgUrl);
    const k = img.naturalWidth / w;
    const c = canvas(cw * k, ch * k);
    c.getContext("2d").drawImage(img, x * k, y * k, cw * k, ch * k, 0, 0, c.width, c.height);
    // la copia nasce un po' spostata, così si vede che è un'altra cosa
    set(fresh({ url: c.toDataURL("image/png"), w: c.width, h: c.height }, { x: x + cw / 2 + gs, y: y + ch / 2 + gs, width: cw }));
  };

  const height = piece && stamp.width ? (stamp.width * piece.h) / piece.w : 0;
  const a = ((stamp.rot || 0) * Math.PI) / 180;
  const handle = 22 / zoom;
  return (
    <>
      <div ref={anchor} style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0 }} />
      {stamp.cropping && (
        <div data-nopan="1" data-stamp="crop" onPointerDown={cropDown} onPointerMove={cropMove} onPointerUp={cropUp} onPointerCancel={() => setRect(null)} style={{ position: "absolute", left: 0, top: 0, width: w, height: boardH, zIndex: 40, cursor: "crosshair", touchAction: "none" }}>
          {rect && <div style={{ position: "absolute", left: Math.min(rect.x1, rect.x2), top: Math.min(rect.y1, rect.y2), width: Math.abs(rect.x2 - rect.x1), height: Math.abs(rect.y2 - rect.y1), border: 2 / zoom + "px dashed #f59e0b", background: "rgba(245,158,11,0.15)" }} />}
        </div>
      )}
      {height > 0 && (
        <>
          <div data-nopan="1" data-stamp="piece" onPointerDown={(e) => grab(e, "move")} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onContextMenu={stop} style={{ position: "absolute", left: stamp.x - stamp.width / 2, top: stamp.y - height / 2, width: stamp.width, height, zIndex: 40, cursor: "move", touchAction: "none", transform: "rotate(" + stamp.rot + "deg) scale(" + (stamp.flipX ? -1 : 1) + "," + (stamp.flipY ? -1 : 1) + ")", outline: 2 / zoom + "px dashed #f59e0b", mixBlendMode: stamp.multiply ? "multiply" : "normal" }}>
            <img src={piece.url} alt="" draggable={false} style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />
          </div>
          <div data-nopan="1" data-stamp="corner" title="Trascina per ridimensionare" onPointerDown={(e) => grab(e, "size")} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} style={{ position: "absolute", left: stamp.x + (stamp.width / 2) * Math.cos(a) - (height / 2) * Math.sin(a) - handle / 2, top: stamp.y + (stamp.width / 2) * Math.sin(a) + (height / 2) * Math.cos(a) - handle / 2, width: handle, height: handle, borderRadius: "50%", background: "#f59e0b", border: 2 / zoom + "px solid #fff", zIndex: 41, cursor: "nwse-resize", touchAction: "none" }} />
        </>
      )}
    </>
  );
}

export function Panel({ React, stamp, set, hasBg, busy, onApply, onClose }) {
  ReactRef = React;
  const { useState } = React;
  const [msg, setMsg] = useState("");
  const piece = stamp.piece;
  const b = "px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border bg-slate-800 hover:bg-slate-700 text-amber-200 border-slate-600";
  const on = "px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border bg-amber-500 text-slate-950 border-amber-400";
  const note = { fontSize: 11, color: "#94a3b8", flexBasis: "100%" };
  const take = async (blob) => {
    setMsg("");
    try {
      set(fresh(await pieceFromBlob(blob)));
    } catch (e) {
      setMsg(e.message);
    }
  };
  const clipboard = async () => {
    setMsg("");
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return take(await item.getType(type));
      }
      setMsg("Negli appunti non c'è un'immagine.");
    } catch {
      setMsg("Il browser non mi lascia leggere gli appunti: premi Ctrl+V (⌘V sul Mac).");
    }
  };
  const patch = (p) => set((s) => ({ ...s, ...p }));
  const turn = (d) => patch({ rot: ((((stamp.rot + d + 180) % 360) + 360) % 360) - 180 });
  const size = (k) => patch({ width: Math.max(8, stamp.width * k) });

  return (
    <div data-stamp="panel" className="rounded-xl border border-slate-700 bg-slate-900 p-2" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <span className="text-xs font-bold text-amber-300">📌 Timbro</span>
      {!piece ? (
        <>
          <button type="button" className={b} onClick={clipboard}>📋 Incolla</button>
          <label className={b}>
            🖼 Scegli immagine
            <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) take(f); }} />
          </label>
          <button type="button" className={stamp.cropping ? on : b} disabled={!hasBg} style={{ opacity: hasBg ? 1 : 0.4 }} title={hasBg ? "Trascina un rettangolo sulla mappa per copiarne un pezzo" : "Serve una mappa di sfondo"} onClick={() => patch({ cropping: !stamp.cropping })}>✂ Copia un pezzo della mappa</button>
          {lastPiece && <button type="button" className={b} onClick={() => set(fresh(lastPiece))}>↺ Ultimo ritaglio</button>}
          <span style={note}>{stamp.cropping ? "Trascina un rettangolo sulla mappa di sfondo." : "Incolla con Ctrl+V (⌘V sul Mac), scegli un file o copia un pezzo dalla mappa."}</span>
        </>
      ) : (
        <>
          <button type="button" className={b} onClick={() => size(1 / 1.1)} title="Più piccolo">−</button>
          <button type="button" className={b} onClick={() => size(1.1)} title="Più grande">＋</button>
          <button type="button" className={b} onClick={() => turn(-90)}>⟲ 90°</button>
          <button type="button" className={b} onClick={() => turn(90)}>⟳ 90°</button>
          <label style={{ fontSize: 11, color: "#cbd5e1", display: "flex", alignItems: "center", gap: 4 }}>
            <input type="range" min={-180} max={180} value={stamp.rot} aria-label="Rotazione" onChange={(e) => patch({ rot: Number(e.target.value) })} style={{ width: 110 }} />
            {stamp.rot}°
          </label>
          <button type="button" className={stamp.flipX ? on : b} aria-pressed={stamp.flipX} onClick={() => patch({ flipX: !stamp.flipX })}>↔ Ribalta</button>
          <button type="button" className={stamp.flipY ? on : b} aria-pressed={stamp.flipY} onClick={() => patch({ flipY: !stamp.flipY })}>↕ Capovolgi</button>
          <label style={{ fontSize: 11, color: "#cbd5e1", display: "flex", alignItems: "center", gap: 4 }}>
            <input type="checkbox" checked={stamp.multiply} onChange={(e) => patch({ multiply: e.target.checked })} />
            Bianco trasparente
          </label>
          <button type="button" className={on} disabled={!!busy || !stamp.width} onClick={onApply}>✔ Timbra</button>
          <button type="button" className={b} onClick={() => set({})}>Scarta</button>
          <span style={note}>Trascina il ritaglio per spostarlo, il pallino per ridimensionarlo. Dopo «Timbra» fa parte della mappa: si toglie con «↶ Annulla».</span>
        </>
      )}
      <button type="button" className={b} style={{ marginLeft: "auto" }} onClick={onClose}>Chiudi</button>
      {msg && <span style={{ ...note, color: "#fca5a5" }}>{msg}</span>}
    </div>
  );
}
