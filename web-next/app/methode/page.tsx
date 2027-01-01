import type { Metadata } from "next";
import { formatNumber } from "@/lib/format";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { getLigues } from "@/lib/queries/referentiels";
import { MINUTES_FIABLES, MINUTES_FIABLES_GARDIEN } from "@/lib/recherche";
import { COEFFICIENTS, poidsDuPoste } from "@/lib/score";
import { titrePage } from "@/lib/fiche-meta";

export const generateMetadata = (): Promise<Metadata> => titrePage((t) => t.score.pageTitle, "/methode");

const POSTES = ["FW", "LW", "RW", "AM", "CM", "LB", "RB", "CB", "GK"];

// Comment le Score Pépite est calculé. Les poids affichés sont ceux du calcul.
export default async function MethodePage() {
  const [locale, ligues] = await Promise.all([getLocale(), getLigues()]);
  const t = getDictionary(locale);
  const ts = t.score;
  const pct = (v: number) => `${Math.round(v * 100)} %`;

  return (
    <>
      <section className="hero">
        <div className="wrap py-7">
          <h1 className="titre-page">{ts.pageTitle}</h1>
          <p className="text-hero-muted text-lg mt-1.5 max-w-[70ch]">{ts.pageIntro}</p>
        </div>
      </section>
      <div className="wrap pt-8">
        <ol className="grid md:grid-cols-3 gap-x-10 gap-y-6">
          {[
            [ts.step1Title, ts.step1],
            [ts.step2Title, ts.step2],
            [ts.step3Title, ts.step3],
          ].map(([titre, texte]) => (
            <li key={titre}>
              <h2 className="sous-titre mb-1.5">{titre}</h2>
              <p>{texte}</p>
            </li>
          ))}
        </ol>

        <h2 className="titre mt-10 mb-4">{ts.weightsTitle}</h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {POSTES.map((p) => (
            <section key={p} className="bg-card border border-border rounded-lg p-5">
              <h3 className="sous-titre mb-2.5">{t.postes.labels[p as keyof typeof t.postes.labels]}</h3>
              <dl className="flex flex-col gap-1.5">
                {Object.entries(poidsDuPoste(p)).sort((a, b) => b[1] - a[1]).map(([stat, poids]) => (
                  <div key={stat} className="flex justify-between gap-4">
                    <dt>{t.metrics[stat as keyof typeof t.metrics]}</dt>
                    <dd className="font-bold tabular-nums">{pct(poids)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        <h2 className="titre mt-10 mb-2">{ts.leaguesTitle}</h2>
        <p className="text-text-muted mb-4 max-w-[75ch]">{ts.leaguesHint}</p>
        <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-6 gap-y-4 max-w-[900px]">
          {ligues.filter((l) => COEFFICIENTS[l.ligue_id]).sort((a, b) => COEFFICIENTS[b.ligue_id] - COEFFICIENTS[a.ligue_id]).map((l) => (
            <div key={l.ligue_id}>
              <dt className="text-text-muted">{l.nom_complet}</dt>
              <dd className="font-display font-bold text-[1.75rem] leading-tight">× {formatNumber(COEFFICIENTS[l.ligue_id], 2, locale)}</dd>
            </div>
          ))}
        </dl>

        <h2 className="titre mt-10 mb-3">{t.lexique.title}</h2>
        <dl className="grid md:grid-cols-2 gap-x-10 gap-y-4">
          {[
            ["/90", t.lexique.p90],
            ["xG", t.lexique.xg],
            ["xAG", t.lexique.xag],
            [t.metrics.pct_key_passes_p90.replace("/90", ""), t.lexique.keyPass],
            [t.metrics.pct_goals_prevented, t.lexique.prevented],
            [t.metrics.pct_clean_sheets_pct, t.lexique.cleanSheet],
            [t.lexique.tiersMot, t.lexique.tiers],
            [t.lexique.hautMot, t.lexique.haut],
            [t.lexique.dribbleMot, t.lexique.dribble],
          ].map(([mot, sens]) => (
            <div key={mot}>
              <dt className="font-bold">{mot}</dt>
              <dd className="max-w-[60ch]">{sens}</dd>
            </div>
          ))}
        </dl>

        <h2 className="titre mt-10 mb-2">{ts.limitsTitle}</h2>
        <ul className="list-disc pl-5 flex flex-col gap-1.5 max-w-[80ch]">
          <li>{interpolate(ts.limit1, { n: MINUTES_FIABLES, gk: MINUTES_FIABLES_GARDIEN })}</li>
          <li>{ts.limit2}</li>
          <li>{ts.limit3}</li>
          <li>{ts.limit4}</li>
        </ul>
      </div>
    </>
  );
}
