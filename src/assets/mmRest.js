// Recupero dei giorni di gioco che passano (ferite, punti magia, addestramento).
// I dati arrivano dal server con la data: `log` = [{from,to,rec}] (ogni salto di data e il suo recupero),
// `assist` = [{by,to,from,until}] (chi assiste chi). Numeri progressivi dei giorni come in mmCalendar.js.
// Se per un giorno non c'è scritto niente vale il recupero pieno.
export const REC_FACTOR = { full: 1, half: 0.5, none: 0 };
export const REC_LABEL = { full: "recupero pieno", half: "mezzo recupero", none: "nessun recupero" };
export const recOf = (r) => (r === "half" || r === "none" ? r : "full");

// Un elemento per ogni giorno passato tra fromAbs (escluso) e toAbs (incluso).
export function daysIn(info, fromAbs, toAbs, pgId) {
  const out = [];
  if (!Number.isFinite(fromAbs) || !Number.isFinite(toAbs) || toAbs <= fromAbs) return out;
  const log = (info && info.log) || [];
  const assist = (info && info.assist) || [];
  const last = Math.min(toAbs, fromAbs + 400);
  for (let abs = fromAbs + 1; abs <= last; abs++) {
    const e = log.find((x) => x && x.from < abs && abs <= x.to);
    const rec = recOf(e && e.rec);
    const inRange = (a) => a.from < abs && (a.until === null || a.until === undefined || abs <= a.until);
    out.push({
      abs,
      rec,
      f: REC_FACTOR[rec],
      assisted: !!pgId && assist.some((a) => a && a.to === pgId && inRange(a)),
      assisting: !!pgId && assist.some((a) => a && a.by === pgId && inRange(a)),
    });
  }
  return out;
}

// Giorni utili all'addestramento: recupero pieno 1, mezzo ½, nessuno 0; zero se in quei giorni assistevi un altro PG.
export function trainDays(info, fromAbs, toAbs, pgId) {
  return daysIn(info, fromAbs, toAbs, pgId).reduce((a, d) => a + (d.assisting ? 0 : d.f), 0);
}

export function summarize(days) {
  const n = { full: 0, half: 0, none: 0, assisting: 0 };
  for (const d of days) {
    n[d.rec]++;
    if (d.assisting) n.assisting++;
  }
  return n;
}

export { fmtDate, fromAbs } from "./mmCalendar.js";
