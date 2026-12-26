/** Une valeur prête pour un fichier CSV. */
export function celluleCsv(v: unknown): string {
  if (v == null) return "";
  let s = String(v);
  // Un texte commençant ainsi serait lu comme une formule par Excel.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
