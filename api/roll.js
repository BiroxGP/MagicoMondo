// Inoltra i tiri di dadi al canale Discord del gruppo.
// Il webhook è quello indicato nella pagina Impostazioni, altrimenti la variabile DISCORD_WEBHOOK_URL (Vercel): mai nel codice.

import { kGet, kSet, storeKind } from './_store.js';
import { rollHook } from './_hooks.js';

const MAX_PER_WINDOW = 20;
const WINDOW_MS = 60_000;
const hits = new Map();

function tooMany(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

// Registro dei tiri (lo legge solo il master, dalla sua pagina): chi, quando, cosa. Ultimi 150.
const LOG_KEY = 'mm:rolllog';
const LOG_MAX = 150;
async function logRoll(who, content, embed) {
  if (storeKind() === 'none') return;
  // i tiri dell'area di prova non entrano nel registro vero
  if (content.startsWith('🧪')) return;
  try {
    const fields = embed && Array.isArray(embed.fields) ? embed.fields.slice(0, 6).map((f) => text(f && f.name, 40) + ': ' + text(f && f.value, 80)).join(' · ') : '';
    const line = (content.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim() + (fields ? ' — ' + fields.replace(/[*_~`]/g, '') : '')).slice(0, 500);
    let list = [];
    try {
      list = JSON.parse((await kGet(LOG_KEY)) || '[]');
    } catch {
      list = [];
    }
    list.push({ at: Date.now(), who: who.slice(0, 60), text: line });
    await kSet(LOG_KEY, JSON.stringify(list.slice(-LOG_MAX)));
  } catch {
    /* il registro è un di più: un errore qui non deve fermare il tiro */
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const origin = req.headers.origin;
  if (origin) {
    let sameSite = false;
    try {
      sameSite = new URL(origin).host === req.headers.host;
    } catch {
      sameSite = false;
    }
    if (!sameSite) return res.status(403).json({ error: 'forbidden_origin' });
  }

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (tooMany(forwarded || 'unknown')) return res.status(429).json({ error: 'rate_limited' });

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'bad_request' });

  // Accetta solo messaggi di tiro (iniziano sempre con il dado) e ricostruisce il payload
  // campo per campo: niente menzioni, niente link o allegati arbitrari.
  const content = text(body.content, 1800);
  if (!content.includes('🎲')) return res.status(400).json({ error: 'not_a_roll' });

  const payload = {
    username: text(body.username, 80) || 'Giocatore',
    content,
    allowed_mentions: { parse: [] },
  };

  const embed = Array.isArray(body.embeds) ? body.embeds[0] : null;
  if (embed && typeof embed === 'object') {
    const fields = Array.isArray(embed.fields) ? embed.fields.slice(0, 10) : [];
    payload.embeds = [
      {
        color: Number.isInteger(embed.color) ? embed.color : 0,
        description: text(embed.description, 300) || undefined,
        fields: fields
          .map((f) => ({
            name: text(f && f.name, 100),
            value: text(f && f.value, 200) || '-',
            inline: !!(f && f.inline),
          }))
          .filter((f) => f.name),
      },
    ];
  }

  await logRoll(payload.username, content, payload.embeds && payload.embeds[0]);
  const hook = await rollHook();
  if (!hook) return res.status(503).json({ error: 'not_configured' });

  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) return res.status(502).json({ error: 'discord_error', status: r.status });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: 'discord_unreachable' });
  }
}
