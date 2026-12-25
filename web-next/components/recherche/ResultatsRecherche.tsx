import Link from "next/link";
import { TriRecherche } from "@/components/recherche/TriRecherche";
import { SafeImg } from "@/components/ui/SafeImg";
import { formatNumber, formatValeur } from "@/lib/format";
import { flagImageUrl, ligueLogoInvert, ligueLogoUrl, teamLogoUrl } from "@/lib/media";
import type { ResultatRecherche } from "@/lib/queries/recherche";
import { PAR_PAGE, STATS, type Recherche, type Stat } from "@/lib/recherche";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";

const STATS_PAR_DEFAUT: Stat[] = ["buts_p90", "key_passes_p90", "tackles_p90"];
const STATS_GARDIEN_PAR_DEFAUT: Stat[] = ["saves_p90", "goals_prevented"];

export function ResultatsRecherche({
  resultats,
  recherche,
  url,
  locale,
  t,
}: {
  resultats: ResultatRecherche[];
  recherche: Recherche;
  url: string;
  locale: string;
  t: Dictionary;
}) {
  const tr = t.recherche;
  const total = resultats[0]?.total ?? 0;
  const pages = Math.ceil(total / PAR_PAGE);

  if (total === 0) return <p className="text-text-muted text-sm">{tr.noResults}</p>;

  // Colonnes : les stats filtrées ou triées, sinon quelques repères.
  const choisies = STATS.filter((s) => recherche.stats[s] !== undefined || recherche.tri === s);
  const gardiens = recherche.postes.every((p) => p === "GK");
  const colonnes = choisies.length ? choisies : gardiens ? STATS_GARDIEN_PAR_DEFAUT : STATS_PAR_DEFAUT;

  const lienPage = (page: number) => {
    const p = new URLSearchParams(url);
    p.set("page", String(page));
    return `/recherche?${p}`;
  };
  const lienFiche = (r: ResultatRecherche) =>
    `/${r.poste_id === "GK" ? "radar-gk" : "radar-joueur"}?joueur_id=${r.joueur_id}&saison=${recherche.saison}`;
  const poste = (r: ResultatRecherche) =>
    t.postes.labels[r.poste_id as keyof typeof t.postes.labels] ?? r.poste_id;
  const dateValeur = (r: ResultatRecherche) =>
    r.valeur_maj
      ? interpolate(tr.valueDate, { date: new Date(r.valeur_maj).toLocaleDateString(locale, { timeZone: "UTC" }) })
      : undefined;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-[1.05rem] font-bold">
          {interpolate(tr.results, { n: total.toLocaleString(locale) })}
        </h2>
        <TriRecherche url={url} tri={recherche.tri} />
      </div>

      {/* Ordinateur : tableau */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border text-text-muted text-left">
              {[tr.player, tr.position].map((c) => (
                <th key={c} className="py-2 pr-4 font-semibold">{c}</th>
              ))}
              {[tr.age, tr.sortMinutes, ...colonnes.map((s) => tr.statLabels[s]), tr.marketValue, "Score ★"].map((c) => (
                <th key={c} className="py-2 pl-3 font-semibold text-right">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {resultats.map((r) => (
              <tr key={r.joueur_id} className="border-b border-border/50 hover:bg-overlay">
                <td className="py-2 pr-4">
                  <Link href={lienFiche(r)} className="font-semibold hover:text-primary flex items-center">
                    <SafeImg src={flagImageUrl(r.nationalite_principale)} className="flag-icon" />
                    {r.joueur}
                  </Link>
                  <span className="flex items-center gap-1 text-xs text-text-muted mt-0.5">
                    <SafeImg src={teamLogoUrl(r.team_id_ss)} className="club-logo" />
                    {r.equipes} ·{" "}
                    <SafeImg
                      src={ligueLogoUrl(r.ligue_id)}
                      className={`ligue-logo${ligueLogoInvert(r.ligue_id) ? " ligue-logo-invert" : ""}`}
                    />
                    {r.ligue}
                  </span>
                </td>
                <td className="py-2 pr-4 text-text-nav">{poste(r)}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{r.age}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{r.minutes.toLocaleString(locale)}</td>
                {colonnes.map((s) => (
                  <td key={s} className="py-2 pl-3 text-right tabular-nums">{formatNumber(r[s])}</td>
                ))}
                <td className="py-2 pl-3 text-right tabular-nums whitespace-nowrap" title={dateValeur(r)}>
                  {formatValeur(r.valeur_marchande, locale)}
                </td>
                <td className="py-2 pl-3 text-right">
                  {r.score == null ? "—" : <span className="score-badge-sm">{formatNumber(r.score, 1)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile : une carte par joueur, le tableau ne tiendrait pas */}
      <div className="md:hidden">
        {resultats.map((r) => (
          <Link key={r.joueur_id} href={lienFiche(r)} className="card block">
            <span className="flex items-start justify-between gap-3">
              <span>
                <span className="font-bold">{r.joueur}</span>
                <span className="block text-xs text-text-muted mt-0.5">{r.equipes} · {r.ligue}</span>
              </span>
              {r.score != null && <span className="score-badge-sm shrink-0">{formatNumber(r.score, 1)}</span>}
            </span>
            <span className="block text-xs text-text-nav mt-2">
              {poste(r)} · {r.age} {t.common.years} · {formatValeur(r.valeur_marchande, locale)}
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted mt-2">
              {colonnes.map((s) => (
                <span key={s}>
                  {tr.statLabels[s]} <b className="text-text tabular-nums">{formatNumber(r[s])}</b>
                </span>
              ))}
            </span>
          </Link>
        ))}
      </div>

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-4 text-sm mt-5">
          {recherche.page > 1 && <Link href={lienPage(recherche.page - 1)} className="text-primary">← {tr.prev}</Link>}
          <span className="text-text-muted text-xs">{interpolate(tr.page, { page: recherche.page, pages })}</span>
          {recherche.page < pages && <Link href={lienPage(recherche.page + 1)} className="text-primary">{tr.next} →</Link>}
        </nav>
      )}
    </section>
  );
}
