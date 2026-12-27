import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { publier, retirer } from "@/app/suivi/studio/actions";
import { ACopier } from "@/components/studio/ACopier";
import { pagesCarrousel } from "@/components/studio/Pages";
import { BoutonEnvoi } from "@/components/suivi/BoutonEnvoi";
import { MotDePasse } from "@/components/suivi/MotDePasse";
import { peutVoirSuivi } from "@/lib/acces-suivi";
import { getParam } from "@/lib/filters";
import { getCandidats } from "@/lib/queries/candidats";
import { getDossier, sujetsPossibles } from "@/lib/queries/dossier";
import { getSaisons } from "@/lib/queries/referentiels";
import { chercherPartout } from "@/lib/queries/search";
import { getVedettes } from "@/lib/queries/vedettes";
import { SITE } from "@/lib/site";
import { brouillon, jourCourt, NOM_SUJET, nomPoste } from "@/lib/studio";
import { lienSujet, lireSujet, type Sujet } from "@/lib/vedette";

export const metadata: Metadata = { title: "Studio LinkedIn, RadarPépites", robots: { index: false, follow: false } };

const lien = (joueur: number, sujet?: Sujet) => `/suivi/studio?joueur=${joueur}${sujet ? `&sujet=${sujet}` : ""}`;

// Prépare une publication LinkedIn : le joueur, la fonction de l'appli à
// montrer, puis le carrousel, le texte et le lien. En français seulement.
export default async function StudioPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await peutVoirSuivi())) return <MotDePasse />;

  const sp = await searchParams;
  const nom = getParam(sp, "nom")?.trim().slice(0, 60) ?? "";
  const id = Number(getParam(sp, "joueur"));
  const [saisons, vedettes, trouves, dossier] = await Promise.all([
    getSaisons(),
    getVedettes(200),
    nom.length >= 2 ? chercherPartout(nom) : [],
    Number.isSafeInteger(id) && id > 0 ? getDossier(id) : null,
  ]);
  const deja = new Set(vedettes?.map((v) => v.joueur_id));
  // eslint-disable-next-line react-hooks/purity -- page serveur, rendue une fois par demande
  const candidats = dossier || nom ? [] : await getCandidats(saisons[0] ?? "", [...deja], Date.now());

  const possibles = dossier ? sujetsPossibles(dossier) : [];
  const sujet = possibles.find((s) => s === lireSujet(getParam(sp, "sujet"))) ?? possibles[0];
  const numero = vedettes?.find((v) => v.joueur_id === dossier?.id && v.sujet === sujet)?.numero;

  return (
    <>
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div>
            <p className="text-hero-muted"><Link href="/suivi" className="underline">Suivi des mises à jour</Link></p>
            <h1 className="titre-page mt-1">Studio LinkedIn</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[60ch]">Choisis un joueur et ce que tu veux montrer de l&apos;appli. Le carrousel, le texte et le lien sont prêts.</p>
          </div>
          <Form action="/suivi/studio" className="flex flex-wrap gap-2.5">
            <input name="nom" defaultValue={nom} required minLength={2} maxLength={60} placeholder="Nom du joueur ou du club" aria-label="Nom du joueur ou du club" className="champ champ-hero !w-[260px]" />
            <button type="submit" className="btn btn-accent">Chercher</button>
          </Form>
        </div>
      </section>

      <div className="wrap pt-8">
        {nom && (
          <>
            <h2 className="titre mb-3">Résultats pour « {nom} »</h2>
            {trouves.length === 0 && <p>Aucun joueur trouvé.</p>}
            <ul className="max-w-[760px]">
              {trouves.map((j) => (
                <li key={j.joueur_id} className="border-t border-border">
                  <Link href={lien(j.joueur_id)} className="block py-3 hover:underline"><b>{j.joueur}</b>, {nomPoste(j.poste_id)}, {j.equipe}</Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {candidats.length > 0 && (
          <>
            <h2 className="titre">Les idées de la semaine</h2>
            <p className="text-text-muted mt-1 mb-3">Une raison différente pour chacun. La liste change toutes les semaines et écarte les joueurs déjà mis en vedette.</p>
            <ul className="max-w-[1080px]">
              {candidats.map((c) => (
                <li key={c.sujet} className="border-t border-border py-4 grid gap-x-6 gap-y-2.5 md:grid-cols-[180px_minmax(0,1fr)_auto] items-center">
                  <b className="font-display text-[1.3rem] text-primary">{c.titre}</b>
                  <div>
                    <b className="text-[1.1rem]">{c.nom}</b> <span className="text-text-muted">{nomPoste(c.poste)}, {c.age} ans, {c.equipe}</span>
                    <p>{c.raison[0].toUpperCase() + c.raison.slice(1)}</p>
                    <p className="text-text-muted">À montrer : {NOM_SUJET[c.sujet].toLowerCase()}</p>
                  </div>
                  <Link href={lien(c.id, c.sujet)} className="btn btn-primary">Préparer</Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {!nom && getParam(sp, "joueur") && !sujet && <p className="text-lg">Pas assez de données pour raconter ce joueur.</p>}

        {!nom && dossier && sujet && (
          <>
            <h2 className="titre">{dossier.nom}</h2>
            <p className="text-text-muted mt-1">{nomPoste(dossier.poste)}, {dossier.age} ans, {dossier.equipe}, saison {dossier.saison}</p>
            {deja.has(dossier.id) && <p className="font-semibold mt-1">Déjà en vedette : {vedettes?.filter((v) => v.joueur_id === dossier.id).map((v) => `n° ${v.numero}`).join(", ")}</p>}

            <h3 className="font-semibold mt-5 mb-2">Ce que tu montres de l&apos;appli</h3>
            <nav className="flex flex-wrap gap-2">
              {possibles.map((s) => (
                <Link key={s} href={lien(dossier.id, s)} scroll={false} aria-current={s === sujet ? "true" : undefined} className="puce">{NOM_SUJET[s]}</Link>
              ))}
            </nav>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-8 mb-3">
              <h3 className="titre">Le carrousel</h3>
              <a href={`/suivi/studio/carrousel?joueur=${dossier.id}&sujet=${sujet}`} download className="btn btn-accent">Télécharger le PDF</a>
            </div>
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {pagesCarrousel(dossier, sujet, possibles).map((p, i) => {
                const src = `/suivi/studio/image?joueur=${dossier.id}&sujet=${sujet}&page=${p.cle}`;
                return (
                  <li key={p.cle}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- image privée, dessinée à la demande */}
                    <img src={src} alt={`Page ${i + 1} : ${p.legende}`} width={1080} height={1350} className="w-full h-auto rounded-lg bg-track" />
                    <a href={src} download={`${dossier.nom} ${i + 1}.png`} className="block mt-1.5 text-center font-semibold text-primary underline">Cette image seule</a>
                  </li>
                );
              })}
            </ul>

            <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-10 gap-y-8 mt-9">
              <ACopier key={`t${dossier.id}${sujet}`} id="texte" nom="Le texte, à relire et à adapter" texte={brouillon(dossier, sujet)} lignes={22} />
              <div className="flex flex-col gap-6">
                <ACopier
                  key={`l${dossier.id}${sujet}${numero}`}
                  id="lien"
                  nom="Le lien, à mettre en premier commentaire"
                  texte={numero ? `${SITE}/vedette/${numero}` : SITE + lienSujet(sujet, { id: dossier.id, poste: dossier.poste, phrase: dossier.recherche.phrase })}
                  lignes={3}
                />
                {vedettes && !numero && (
                  <form action={publier} className="border border-border rounded-lg bg-card p-4">
                    <input type="hidden" name="joueur" value={dossier.id} />
                    <input type="hidden" name="sujet" value={sujet} />
                    <p className="mb-3">Crée la page publique de ce numéro. Le lien ci-dessus devient court, et tes visites se comptent numéro par numéro.</p>
                    <BoutonEnvoi className="btn btn-primary">Mettre en vedette sur le site</BoutonEnvoi>
                  </form>
                )}
                {numero && <p><Link href={`/vedette/${numero}`} className="font-bold text-primary underline">Voir la page du n° {numero}</Link></p>}
              </div>
            </div>
          </>
        )}

        {!nom && !dossier && vedettes && vedettes.length > 0 && (
          <section className="mt-10">
            <h2 className="titre mb-3">Numéros publiés</h2>
            <form action={retirer}>
              <ul className="max-w-[1080px]">
                {vedettes.map((v) => (
                  <li key={v.numero} className="border-t border-border py-3 flex flex-wrap items-center justify-between gap-3">
                    <Link href={`/vedette/${v.numero}`} className="hover:underline">N° {v.numero}, <b>{v.joueur}</b>, {NOM_SUJET[v.sujet].toLowerCase()}, {jourCourt(v.publiee)}</Link>
                    <BoutonEnvoi operation={String(v.numero)} className="font-semibold text-danger underline min-h-[32px]">Retirer</BoutonEnvoi>
                  </li>
                ))}
              </ul>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
