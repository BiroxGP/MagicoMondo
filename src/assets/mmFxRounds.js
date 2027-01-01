// Effetti temporanei a round. Ogni PG ha un «orologio» sul server che avanza quando, sulla lavagna attiva,
// arriva il suo turno. Un effetto segue l'orologio di chi l'ha dato (by = id del PG; senza by, il proprio),
// così tutti quelli che ne beneficiano perdono il round insieme. Nell'effetto: rnd = round che restano,
// r0 = valore dell'orologio a cui rnd è stato aggiornato.

// quanti round ha davanti un effetto (0 = non si conta a round)
export function roundsOf(e) {
  if (!e || e.conc || e.noRnd) return 0;
  if (Number.isFinite(e.rnd) && e.rnd > 0) return e.rnd;
  // effetti creati prima del conto dei round: «12 round (3d6 = 12)»
  const m = /^(\d+)\s*(?:round|rnd)\b/i.exec(String(e.dur || ""));
  return m ? Number(m[1]) : 0;
}

export const unstamped = (list) => (list || []).some((e) => roundsOf(e) > 0 && !Number.isFinite(e.r0));

// l'orologio che vale per un effetto: quello di chi l'ha dato, oppure quello del PG che lo ha addosso
const clockOf = (e, clock, clocks) => (e.by ? Number(clocks && clocks[e.by]) || 0 : clock);

// scala i round passati e toglie gli effetti finiti; se non cambia niente restituisce la stessa lista
export function tick(list, clock, clocks) {
  const all = Array.isArray(list) ? list : [];
  if (!Number.isFinite(clock)) return { list: all, ended: [], changed: false };
  const out = [];
  const ended = [];
  let changed = false;
  for (const e of all) {
    const n = roundsOf(e);
    if (!n) {
      out.push(e);
      continue;
    }
    const now = clockOf(e, clock, clocks);
    if (!Number.isFinite(e.r0) || e.r0 > now) {
      changed = true;
      out.push({ ...e, rnd: n, r0: now });
      continue;
    }
    const left = n - (now - e.r0);
    if (left <= 0) {
      changed = true;
      ended.push(e.name || "Effetto");
    } else if (left !== e.rnd) {
      changed = true;
      out.push({ ...e, rnd: left, r0: now });
    } else out.push(e);
  }
  return { list: changed ? out : all, ended, changed };
}

// gli effetti di una scheda come valgono adesso: senza quelli annullati dal master, con i round che ha corretto
export function apply(list, data) {
  const all = Array.isArray(list) ? list : [];
  const wipe = (data && data.wipe) || [];
  const patch = (data && data.patch) || {};
  const wiped = all.filter((e) => wipe.indexOf(e.id) >= 0);
  let fixed = false;
  const kept = all
    .filter((e) => wipe.indexOf(e.id) < 0)
    .map((e) => {
      const p = patch[e.id];
      if (!p || (e.mv || 0) >= p.n) return e;
      fixed = true;
      const out = { ...e, rnd: p.rnd, r0: p.r0, mv: p.n };
      delete out.noRnd;
      return out;
    });
  const t = tick(kept, data && data.clock, data && data.clocks);
  const changed = wiped.length > 0 || fixed || t.changed;
  return { list: changed ? t.list : all, ended: t.ended, wiped, changed };
}

// la posta degli effetti come arriva dal server: già scalata, con gli orologi e le correzioni del master
export function box(data) {
  const clock = data && Number.isFinite(data.clock) ? data.clock : null;
  const clocks = (data && data.clocks) || {};
  const view = tick((data && data.fx) || [], clock, clocks).list;
  return Object.assign([...view], {
    clock,
    clocks,
    wipe: (data && Array.isArray(data.wipe) && data.wipe) || [],
    patch: (data && data.patch) || {},
  });
}
