import { GarderListe } from "@/components/liste/GarderListe";
import { LigneListe } from "@/components/liste/LigneListe";
import { MaListe } from "@/components/liste/MaListe";
import { titrePage } from "@/lib/fiche-meta";
import { getParam } from "@/lib/filters";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { lireIds } from "@/lib/liste";
import { getJoueursListe } from "@/lib/queries/liste";

export const generateMetadata = () => titrePage((t) => t.liste.title, "/ma-liste");

// Sans paramètre : la liste de ce navigateur. Avec `ids` : une liste reçue par
// lien, à consulter ou à garder.
export default async function MaListePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [sp, locale] = await Promise.all([searchParams, getLocale()]);
  const t = getDictionary(locale);
  const ids = lireIds(getParam(sp, "ids"));
  const recus = await getJoueursListe(ids);
  const partage = ids.length > 0;

  return (
    <>
      <section className="hero">
        <div className="wrap py-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h1 className="titre-page">{partage ? t.liste.sharedTitle : t.liste.title}</h1>
            <p className="text-hero-muted text-lg mt-1.5">
              {partage ? interpolate(t.liste.sharedHint, { n: recus.length }) : t.liste.subtitle}
            </p>
          </div>
          {recus.length > 0 && <GarderListe joueurs={recus} />}
        </div>
      </section>
      <div className="wrap pt-6">
        {!partage && <MaListe />}
        {partage && recus.length === 0 && <p className="text-lg">{t.liste.unknown}</p>}
        {recus.length > 0 && (
          <ul className="max-w-[1080px]">
            {recus.map((j) => (
              <li key={j.joueur_id} className="border-t border-border py-4 flex">
                <LigneListe joueur={j} locale={locale} t={t} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
