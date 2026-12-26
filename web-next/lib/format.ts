// Formatage des nombres décimaux à travers tout le site : 2 décimales
// partout, de façon cohérente (demande explicite utilisateur — le site
// mélangeait auparavant 1, 2 et 3 décimales selon les pages/colonnes).
// Les percentiles (PctBars) restent des entiers par design (comme
// Streamlit `{val:.0f}`), donc hors du champ de ce helper.
export function formatNumber(v: number | null | undefined, decimals = 2, locale = "en"): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const texte = v.toFixed(decimals);
  return locale === "en" ? texte : texte.replace(".", ",");
}

// Équivalent côté client de unaccent() + LOWER() utilisé dans les requêtes
// SQL de recherche (lib/queries/search.ts) — pour les listes filtrées
// entièrement en JS (ex. ChampionnatFilters), où "e" doit aussi trouver
// "é", "è", "ê"...
export function unaccent(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

// Valeur marchande en euros -> "4,2 M€" / "350 k€", selon la langue.
export function formatValeur(euros: number | null | undefined, locale: string): string {
  if (euros == null) return "—";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(euros);
}

/** « 2028-06-30 » -> « juin 2028 ». */
export function moisAnnee(jour: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${jour}T00:00:00Z`));
}
