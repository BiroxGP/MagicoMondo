// Spareggio di iniziativa: chi ha lo stesso totale ritira (d10 che si ritira sul 10 + INI) finché c'è un ordine.
// Sulla pedina: ini = totale dell'iniziativa, iniB = INI usata per tirare, tb = { i: iniziativa per cui vale, r: [tiri] }.

const hasIni = (t) => typeof t.ini === "number" && Number.isFinite(t.ini);

// i tiri di spareggio valgono solo finché l'iniziativa della pedina resta quella per cui sono stati fatti
export const tbOf = (t) => (t.tb && t.tb.i === t.ini && Array.isArray(t.tb.r) ? t.tb.r : []);

// ordine decrescente tra due serie di tiri; a parità di inizio, chi ha più tiri sta davanti
export function cmpTb(a, b) {
  const x = tbOf(a);
  const y = tbOf(b);
  for (let k = 0; k < Math.max(x.length, y.length); k++) {
    const p = k < x.length ? x[k] : -1e9;
    const q = k < y.length ? y[k] : -1e9;
    if (p !== q) return q - p;
  }
  return 0;
}

// fra questi due un ordine non c'è ancora (una serie è l'inizio dell'altra)
function open(a, b) {
  const x = tbOf(a);
  const y = tbOf(b);
  for (let k = 0; k < Math.min(x.length, y.length); k++) if (x[k] !== y[k]) return false;
  return true;
}

function groups(tokens) {
  const by = new Map();
  for (const t of tokens) {
    if (!hasIni(t)) continue;
    if (!by.has(t.ini)) by.set(t.ini, []);
    by.get(t.ini).push(t);
  }
  return [...by.values()].filter((g) => g.length > 1);
}

// le pedine in pari che non hanno ancora un ordine tra loro (dalla iniziativa più alta)
export function pending(tokens) {
  return groups(tokens || [])
    .sort((a, b) => b[0].ini - a[0].ini)
    .flatMap((g) => g.filter((t) => g.some((u) => u !== t && open(t, u))));
}

// tira gli spareggi: baseOf(pedina) = INI con cui tira (numero) oppure null se non si conosce
export function rollOff(tokens, baseOf, d10) {
  const copy = tokens.map((t) => ({ ...t }));
  const changed = new Set();
  for (const g of groups(copy)) {
    for (let guard = 0; guard < 40; guard++) {
      const need = g.filter((t) => typeof baseOf(t) === "number" && g.some((u) => u !== t && open(t, u) && tbOf(t).length <= tbOf(u).length));
      if (!need.length) break;
      const rolls = need.map((t) => {
        let sum = 0;
        let r;
        let n = 0;
        do {
          r = d10();
          sum += r;
        } while (r === 10 && ++n < 30);
        return [t, [...tbOf(t), sum + Math.round(baseOf(t))]];
      });
      for (const [t, r] of rolls) {
        t.tb = { i: t.ini, r };
        changed.add(t.id);
      }
    }
  }
  return tokens.map((t, n) => (changed.has(t.id) ? copy[n] : t));
}

// il master sposta a mano due pedine in pari: i tiri seguono il nuovo ordine, così il fumetto resta coerente
export function moveTb(oldList, ids, tokens) {
  const next = new Map();
  for (const g of groups(oldList)) {
    const values = g.map((t) => t.tb);
    const group = new Set(g.map((t) => t.id));
    ids.filter((id) => group.has(id)).forEach((id, n) => next.set(id, values[n]));
  }
  return tokens.map((t) => (next.has(t.id) && next.get(t.id) !== t.tb ? { ...t, tb: next.get(t.id) } : t));
}

// testo tra parentesi accanto all'iniziativa
export const tbText = (t) => tbOf(t).join(", poi ");
