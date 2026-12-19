// ATTENZIONE: questa è una copia di api/_calendar.js (il server non può importare da src/ in sicurezza e il browser non può importare da api/). Se cambi una, cambia anche l altra.
// Calendario di gioco, condiviso tra il server (che legge la data da Discord) e le schede (che contano i giorni).
// Dodici mesi con i nomi e le lunghezze di quelli veri, anni di 365 giorni, nessun bisestile:
// per contare i giorni che passano basta e avanza.
export const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const CUM = DAYS.map((_, k) => DAYS.slice(0, k).reduce((a, b) => a + b, 0));
export const MONTH_DAYS = DAYS;

// numero progressivo del giorno (1 gennaio dell'anno 0 = 1)
export const toAbs = (y, m, d) => y * 365 + CUM[m - 1] + d;

export function fromAbs(abs) {
  const y = Math.floor((abs - 1) / 365);
  let r = abs - y * 365;
  let m = 0;
  while (m < 11 && r > DAYS[m]) {
    r -= DAYS[m];
    m++;
  }
  return { y, m: m + 1, d: r };
}

export const fmtDate = (dt) => (dt ? dt.d + ' ' + MONTHS[dt.m - 1] + ' ' + dt.y : '');

export const validDate = (y, m, d) => Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && y >= 0 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= DAYS[m - 1];

// Legge «11 dicembre 250», «11 dicembre» (senza anno), «11/12/250»; il master a volte scorda l'anno:
// in quel caso si usa quello della data già nota, passando all'anno dopo (o prima) se la data salta troppo.
export function parseDate(raw, ref) {
  const t = String(raw || '')
    .replace(/[*_~`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/1\s*\/\s*2\s+(?:del\s+|di\s+)?(?:recupero|riposo)/g, ' mezzo recupero ');
  let m = t.match(new RegExp('(?:^|[^0-9])(\\d{1,2})\\s*(?:°|º|\\u00ba)?\\s*(?:di\\s+)?(' + MONTHS.join('|') + ')(?:\\s*,?\\s*(?:del(?:l\')?\\s+|anno\\s+|a\\.?\\s*)?(\\d{1,4}))?(?![0-9])'));
  let d;
  let mo;
  let y;
  if (m) {
    d = Number(m[1]);
    mo = MONTHS.indexOf(m[2]) + 1;
    y = m[3] === undefined ? null : Number(m[3]);
  } else {
    m = t.match(/(?:^|[^0-9])(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{1,4}))?(?![0-9])/);
    if (!m) return null;
    d = Number(m[1]);
    mo = Number(m[2]);
    y = m[3] === undefined ? null : Number(m[3]);
  }
  if (y === null) {
    if (!ref) return null;
    const refAbs = toAbs(ref.y, ref.m, ref.d);
    y = ref.y;
    if (validDate(y, mo, d)) {
      const cand = toAbs(y, mo, d);
      if (cand < refAbs - 180) y = ref.y + 1;
      else if (cand > refAbs + 185) y = ref.y - 1;
    }
  }
  return validDate(y, mo, d) ? { y, m: mo, d } : null;
}
