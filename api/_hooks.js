// Canale Discord dei tiri: quello indicato nella pagina Impostazioni, altrimenti la variabile su Vercel.
// L'indirizzo resta sul server: il browser non lo rilegge mai.
import { kGet, storeKind } from './_store.js';

export const ROLL_HOOK_KEY = 'mm:roll_hook';

export async function rollHook() {
  try {
    if (storeKind() !== 'none') {
      const saved = await kGet(ROLL_HOOK_KEY);
      if (saved) return saved;
    }
  } catch {
    /* archivio non raggiungibile: si usa la variabile */
  }
  return process.env.DISCORD_WEBHOOK_URL || '';
}
