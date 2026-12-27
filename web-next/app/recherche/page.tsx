import { redirect } from "next/navigation";
import { ActionsRecherche } from "@/components/recherche/ActionsRecherche";
import { ChampPhrase } from "@/components/recherche/ChampPhrase";
import { PanneauCriteres } from "@/components/recherche/PanneauCriteres";
import { ResultatsRecherche } from "@/components/recherche/ResultatsRecherche";
import { Compteur } from "@/components/ui/Compteur";
import { criteresActifs } from "@/lib/criteres";
import { titrePage } from "@/lib/fiche-meta";
import { getParam } from "@/lib/filters";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { nomPays } from "@/lib/media";
import { lirePhrase } from "@/lib/phrase";
import { contratsConnus, rechercherJoueurs } from "@/lib/queries/recherche";
import { matchsCollectes } from "@/lib/queries/matchs";
import { getLigues, getNationalites, getSaisons } from "@/lib/queries/referentiels";
import { lireRecherche, MAX_GRAPHIQUE, PAR_PAGE } from "@/lib/recherche";

export const generateMetadata = () => titrePage((t) => t.nav.scout, "/recherche");

// Recherche recruteur. Tous les critères sont dans l'URL (lib/recherche.ts) :
// la page est donc partageable, et le bouton Précédent du navigateur marche.
export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, ligues, saisons, nationalites, locale, contrats, matchs] = await Promise.all([
    searchParams,
    getLigues(),
    getSaisons(),
    getNationalites(),
    getLocale(),
    contratsConnus(),
    matchsCollectes(),
  ]);
  const t = getDictionary(locale);

  // Une phrase devient des critères ; `demande` la garde sous les yeux.
  const phrase = getParam(sp, "phrase")?.trim().slice(0, 300);
  if (phrase) {
    const lue = lirePhrase(
      phrase,
      ligues.map((l) => ({ id: l.ligue_id, noms: [l.nom_complet] })),
      nationalites.map((n) => ({ id: n.nationalite_id, noms: ["fr", "en", "es"].map((l) => nomPays(n.nationalite_id, n.nom_fr, l)) })),
      saisons
    );
    lue.set("demande", phrase);
    redirect(`/recherche?${lue}`);
  }
  const demande = getParam(sp, "demande");
  const recherche = lireRecherche(sp, ligues.map((l) => l.ligue_id), saisons);
  const graphique = recherche.vue === "graphique";
  const resultats = await rechercherJoueurs(
    graphique ? { ...recherche, page: 1 } : recherche,
    graphique ? MAX_GRAPHIQUE : PAR_PAGE
  );
  const total = resultats[0]?.total ?? 0;

  const [avantNombre, apresNombre] = (total === 1 ? t.recherche.matchesOne : t.recherche.matches).split("{n}");

  const params = new URLSearchParams();
  for (const [cle, v] of Object.entries(sp)) {
    const valeur = Array.isArray(v) ? v[0] : v;
    if (valeur) params.set(cle, valeur);
  }
  const url = params.toString();
  const criteres = criteresActifs(recherche, params, ligues, nationalites, t, locale);

  return (
    <>
      <section className="hero">
        <div className="wrap py-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h1 className="titre-page">
              {avantNombre}
              <Compteur valeur={total} locale={locale} />
              {apresNombre}
            </h1>
            <p className="text-hero-muted text-lg mt-1.5">
              {interpolate(t.recherche.scope, { season: recherche.saison })}
            </p>
          </div>
          <ActionsRecherche url={url} vide={total === 0} />
          <div className="basis-full">
            <ChampPhrase valeur={demande} t={t} />
            {demande && (
              <p role="status" className="mt-2">{params.size > 1 ? t.phrase.check : t.phrase.unknown}</p>
            )}
          </div>
        </div>
      </section>
      <div className="wrap pt-6 grid lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)] gap-x-8 xl:gap-x-10 gap-y-6 items-start">
        {/* key : le formulaire repart de l'URL à chaque navigation */}
        <PanneauCriteres
          key={url}
          url={url}
          saison={recherche.saison}
          saisons={saisons}
          ligues={ligues}
          nationalites={nationalites}
          contrats={contrats}
          matchs={matchs}
          nbCriteres={criteres.length}
        />
        <ResultatsRecherche
          resultats={resultats}
          recherche={recherche}
          criteres={criteres}
          url={url}
          matchs={matchs}
          locale={locale}
          t={t}
        />
      </div>
    </>
  );
}
