import { getLigues, getNationalites, getSaisons } from "@/lib/queries/referentiels";
import { rechercherJoueurs } from "@/lib/queries/recherche";
import { lireRecherche } from "@/lib/recherche";
import { RechercheForm } from "@/components/recherche/RechercheForm";
import { RecherchesEnregistrees } from "@/components/recherche/RecherchesEnregistrees";
import { ResultatsRecherche } from "@/components/recherche/ResultatsRecherche";
import { Icon } from "@/components/ui/Icon";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary } from "@/lib/i18n/dictionaries";

// Recherche recruteur. Tous les critères sont dans l'URL (lib/recherche.ts) :
// la page est donc partageable, et le bouton Précédent du navigateur marche.
export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, ligues, saisons, nationalites, locale] = await Promise.all([
    searchParams,
    getLigues(),
    getSaisons(),
    getNationalites(),
    getLocale(),
  ]);
  const t = getDictionary(locale);
  const recherche = lireRecherche(sp, ligues.map((l) => l.ligue_id), saisons);
  const resultats = await rechercherJoueurs(recherche);

  const params = new URLSearchParams();
  for (const [cle, v] of Object.entries(sp)) {
    const valeur = Array.isArray(v) ? v[0] : v;
    if (valeur) params.set(cle, valeur);
  }
  const url = params.toString();

  return (
    <div>
      <h1 className="text-[1.8rem] font-extrabold mb-1 flex items-center gap-2">
        <Icon name="person_search" size={28} />
        {t.recherche.title}
      </h1>
      <p className="text-text-muted text-sm mb-5">{t.recherche.subtitle}</p>

      <RecherchesEnregistrees url={url} />
      {/* key : le formulaire repart de l'URL à chaque navigation */}
      <RechercheForm
        key={url}
        url={url}
        saison={recherche.saison}
        saisons={saisons}
        ligues={ligues}
        nationalites={nationalites}
      />
      <ResultatsRecherche resultats={resultats} recherche={recherche} url={url} locale={locale} t={t} />
    </div>
  );
}
