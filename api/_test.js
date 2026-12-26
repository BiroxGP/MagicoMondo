// Area di prova (sviluppo): si entra con la password master e si riceve un "pass" firmato che vale 7 giorni.
// Il pass non è salvato da nessuna parte: si controlla ricalcolando la firma, quindi non consuma il database
// e decade da solo se cambia la password master.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { kGet, kSet } from './_store.js';

const DAYS = 7;

const sign = (master, exp) => crypto.createHmac('sha256', master).update('mm-test:' + exp).digest('hex');

const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a || '')).digest(), crypto.createHash('sha256').update(String(b)).digest());

// Developer (variabile DEV_PASSWORD): fa tutto quello che fa il master, tranne la sezione Master della home.
export function isDev(password) {
  const dev = process.env.DEV_PASSWORD;
  return !!dev && same(password, dev);
}

// La password master che il master si è scelto dalla sua pagina: si salva solo come impronta (scrypt), nessuno la può rileggere.
// Vale al posto di GM_PASSWORD finché quella su Vercel non cambia: cambiandola lì si azzera (serve se il master la dimentica).
const MASTER_KEY = 'mm:master_pw';
const scrypt = promisify(crypto.scrypt);
const envPrint = () => crypto.createHash('sha256').update('mm-env:' + process.env.GM_PASSWORD).digest('hex');

async function chosenMaster() {
  const raw = await kGet(MASTER_KEY);
  if (!raw) return null;
  const rec = JSON.parse(raw);
  if (rec.env === envPrint()) return rec;
  // GM_PASSWORD è cambiata: la scelta si butta, così rimettendo quella di prima non torna in vigore di nascosto
  await kSet(MASTER_KEY, '');
  return null;
}

export async function isMaster(password) {
  const master = process.env.GM_PASSWORD;
  if (!master || !password) return false;
  const rec = await chosenMaster();
  if (!rec) return same(password, master);
  const key = await scrypt(String(password), rec.salt, 32);
  const stored = Buffer.from(rec.hash, 'hex');
  return stored.length === key.length && crypto.timingSafeEqual(stored, key);
}

export async function setMasterPassword(next) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(String(next), salt, 32);
  await kSet(MASTER_KEY, JSON.stringify({ salt, hash: key.toString('hex'), env: envPrint(), at: Date.now() }));
}

export const isStaff = async (password) => isDev(password) || (await isMaster(password));

export function makeTestPass() {
  const exp = Date.now() + DAYS * 86_400_000;
  return 'mmt.' + exp + '.' + sign(process.env.GM_PASSWORD, exp);
}

export function validTestPass(pass) {
  const master = process.env.GM_PASSWORD;
  const [tag, exp, mac] = String(pass || '').split('.');
  if (!master || tag !== 'mmt' || !/^\d{10,16}$/.test(exp || '') || Number(exp) < Date.now()) return false;
  const a = Buffer.from(String(mac || ''));
  const b = Buffer.from(sign(master, exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
