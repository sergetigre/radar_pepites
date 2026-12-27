import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empreinte } from "@/components/image/Empreinte";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { Apercu } from "@/components/vedette/Apercu";
import { lienFiche } from "@/lib/fiche";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDossier, sujetsPossibles } from "@/lib/queries/dossier";
import { getVedettes } from "@/lib/queries/vedettes";
import { lienSujet } from "@/lib/vedette";

const ARCHIVES = 200;

async function lireNumero(params: Promise<{ numero: string }>) {
  const vedettes = (await getVedettes(ARCHIVES)) ?? [];
  const numero = Number((await params).numero);
  return { vedettes, vedette: vedettes.find((v) => v.numero === numero) };
}

export async function generateMetadata({ params }: PageProps<"/vedette/[numero]">): Promise<Metadata> {
  const [{ vedette }, locale] = await Promise.all([lireNumero(params), getLocale()]);
  if (!vedette) return {};
  const t = getDictionary(locale);
  const titre = `${vedette.joueur}, ${t.vedette.title.toLowerCase()}`;
  const description = t.vedette[`${vedette.sujet}Text`];
  const images = [{ url: `/api/vedette-image?numero=${vedette.numero}&lang=${locale}`, width: 1200, height: 630, alt: vedette.joueur }];
  return {
    title: `${titre}, RadarPépites`,
    description,
    alternates: { canonical: `/vedette/${vedette.numero}` },
    openGraph: { title: titre, description, siteName: "RadarPépites", images },
    twitter: { card: "summary_large_image", title: titre, images },
  };
}

// Page d'arrivée d'une publication LinkedIn : le joueur, puis la fonction de
// l'appli montrée ce jour-là, à essayer tout de suite.
export default async function VedettePage({ params }: PageProps<"/vedette/[numero]">) {
  const [{ vedettes, vedette }, locale] = await Promise.all([lireNumero(params), getLocale()]);
  const dossier = vedette ? await getDossier(vedette.joueur_id) : null;
  if (!vedette || !dossier) notFound();
  const t = getDictionary(locale);
  const tv = t.vedette;
  // Les données ont pu changer depuis la publication.
  const sujet = sujetsPossibles(dossier).includes(vedette.sujet) ? vedette.sujet : "profil";
  const poste = t.postes.labels[dossier.poste as keyof typeof t.postes.labels] ?? dossier.poste;
  const autres = vedettes.filter((v) => v.numero !== vedette.numero);
  const essai = lienSujet(sujet, { id: dossier.id, poste: dossier.poste, phrase: dossier.recherche.phrase });
  const jour = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 md:py-9 grid md:grid-cols-[minmax(0,1fr)_auto] gap-x-12 gap-y-7 items-center">
          <div>
            <p className="text-hero-muted">{interpolate(tv.issue, { n: vedette.numero, date: jour.format(vedette.publiee) })}</p>
            <h1 className="titre-page mt-1 !text-[clamp(2.6rem,6vw,4.4rem)]">{dossier.nom}</h1>
            <p className="text-lg text-hero-muted mt-2">{poste}, {dossier.age} {t.common.years}, {dossier.equipe}</p>
            {dossier.rang !== null && (
              <p className="text-lg font-semibold text-accent mt-1">
                {interpolate(t.fiche.rankPosition, { n: dossier.rang, position: poste.toLowerCase() })}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5 mt-6">
              <Link href={lienFiche({ joueur_id: dossier.id, poste_id: dossier.poste })} className="btn btn-accent">{tv.fullProfile}</Link>
              <BoutonPartager titre={dossier.nom} />
            </div>
          </div>
          {dossier.familles.length > 0 && (
            <figure className="flex flex-col items-center gap-3">
              <Empreinte familles={dossier.familles} taille={330} score={dossier.score === null ? "–" : String(Math.round(dossier.score))} legende="Score Pépite" />
              <figcaption className="max-w-[340px] text-center text-hero-muted">
                <span className="flex flex-wrap justify-center gap-x-4 text-white font-semibold">
                  {dossier.familles.map((f) => (
                    <span key={f.cle} className="inline-flex items-center gap-1.5">
                      <span aria-hidden className="w-3.5 h-3.5 rounded-[3px]" style={{ background: f.couleur }} />{tv[f.cle]}
                    </span>
                  ))}
                </span>
                {tv.printHint}
              </figcaption>
            </figure>
          )}
        </div>
      </section>

      <div className="wrap pt-8">
        <h2 className="titre">{tv[`${sujet}Title`]}</h2>
        <p className="text-lg mt-1.5 mb-5 max-w-[65ch]">{tv[`${sujet}Text`]}</p>
        <Apercu dossier={dossier} sujet={sujet} locale={locale} t={t} />
        <div className="flex flex-wrap gap-2.5 mt-6">
          <Link href={essai} className="btn btn-primary">{tv[`${sujet}Try`]}</Link>
          <Link href="/" className="btn btn-contour">{tv.discover}</Link>
        </div>

        {autres.length > 0 && (
          <section className="border-t border-border mt-10 pt-7">
            <h2 className="titre mb-3">{tv.others}</h2>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {autres.map((v) => (
                <li key={v.numero}>
                  <Link href={`/vedette/${v.numero}`} className="appui h-full block bg-card border border-border rounded-lg p-4 hover:border-primary">
                    <b className="block text-[1.1rem]">{v.joueur}</b>
                    <span className="block text-text-muted mt-1">{tv[`${v.sujet}Title`]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
