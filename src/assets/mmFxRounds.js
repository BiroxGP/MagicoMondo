// Effetti temporanei a round. Il server tiene per ogni PG un «orologio» dei round passati in combattimento;
// ogni effetto a round ricorda quanti ne restano (rnd) e a che punto dell'orologio è stato aggiornato (r0).

// quanti round ha davanti un effetto (0 = non si conta a round)
export function roundsOf(e) {
  if (!e || e.conc || e.noRnd) return 0;
  if (Number.isFinite(e.rnd) && e.rnd > 0) return e.rnd;
  // effetti creati prima del conto dei round: «12 round (3d6 = 12)»
  const m = /^(\d+)\s*(?:round|rnd)\b/i.exec(String(e.dur || ""));
  return m ? Number(m[1]) : 0;
}

export const unstamped = (list) => (list || []).some((e) => roundsOf(e) > 0 && !Number.isFinite(e.r0));

// scala i round passati e toglie gli effetti finiti; se non cambia niente restituisce la stessa lista
export function tick(list, clock) {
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
    if (!Number.isFinite(e.r0) || e.r0 > clock) {
      changed = true;
      out.push({ ...e, rnd: n, r0: clock });
      continue;
    }
    const left = n - (clock - e.r0);
    if (left <= 0) {
      changed = true;
      ended.push(e.name || "Effetto");
    } else if (left !== e.rnd) {
      changed = true;
      out.push({ ...e, rnd: left, r0: clock });
    } else out.push(e);
  }
  return { list: changed ? out : all, ended, changed };
}

// la posta degli effetti come arriva dal server: già scalata, con l'orologio e gli effetti che il master ha annullato
export function box(data) {
  const clock = data && Number.isFinite(data.clock) ? data.clock : null;
  const view = tick((data && data.fx) || [], clock).list;
  return Object.assign([...view], { clock, wipe: (data && Array.isArray(data.wipe) && data.wipe) || [] });
}
