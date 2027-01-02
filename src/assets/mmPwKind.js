// Tipo di un potere: "stirpe" (Sacra Stirpe), "reinc" (Reincarnazione) o "". Vale quello scelto nel potere;
// se non è stato scelto si riconosce dal nome e dal testo. Lo usano la scheda e il server.
export function pwKind(p) {
  if (!p) return "";
  if (p.kind) return p.kind === "stirpe" || p.kind === "reinc" ? p.kind : "";
  const s = (p.name || "") + " " + (p.text || "");
  return /reincarnazion/i.test(s) ? "reinc" : /(sacra|vera)\s+stirpe/i.test(s) ? "stirpe" : "";
}

const powers = (c) => (c && Array.isArray(c.powers) ? c.powers : []);

// Stirpi e reincarnazioni della scheda vecchia che nella nuova non ci sono più (o hanno cambiato tipo): le toglie solo il master o il developer.
export function lostKinds(before, after) {
  const now = new Map(powers(after).map((p) => [p && p.id, p]));
  return powers(before).filter((p) => pwKind(p) && !pwKind(now.get(p.id)));
}
