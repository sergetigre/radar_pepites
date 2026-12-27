import Link from "next/link";
import { CourbeForme } from "@/components/charts/CourbeForme";
import { ProchainsMatchs } from "@/components/matchs/ProchainsMatchs";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { formatValeur } from "@/lib/format";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Dossier } from "@/lib/queries/dossier";
import type { Sujet } from "@/lib/vedette";

type Ligne = { id: number; nom: string; detail: string; droite: React.ReactNode };

/** La fonction du jour, sur le joueur en vedette. */
export function Apercu({ dossier: d, sujet, locale, t }: { dossier: Dossier; sujet: Sujet; locale: string; t: Dictionary }) {
  const ans = (age: number) => `${age} ${t.common.years}`;
  const liste = (lignes: Ligne[]) => (
    <ul className="max-w-[860px]">
      {lignes.map((l) => (
        <li key={l.id} className={`border-t border-border py-3 flex items-center justify-between gap-4 ${l.id === d.id ? "font-bold" : ""}`}>
          <span className="min-w-0">
            <Link href={lienFiche({ joueur_id: l.id, poste_id: d.poste })} className="font-bold text-[1.1rem] hover:underline">{l.nom}</Link>
            <span className="block font-normal text-text-muted">{l.detail}</span>
          </span>
          <span className="text-right shrink-0">{l.droite}</span>
        </li>
      ))}
    </ul>
  );

  switch (sujet) {
    case "profil":
      return (
        <ul className="max-w-[860px] grid gap-4">
          {d.forts.map((f) => (
            <li key={f.stat}>
              <p className="flex justify-between font-semibold">
                <span>{t.metrics[f.stat as keyof typeof t.metrics]}</span>
                <span className="tabular-nums">{Math.round(f.rang)}</span>
              </p>
              <div className="h-3 rounded bg-track mt-1 overflow-hidden"><div className="barre h-full bg-primary rounded" style={{ width: `${f.rang}%` }} /></div>
            </li>
          ))}
          <li className="text-text-muted">{t.fiche.bestAt}</li>
        </ul>
      );
    case "forme": {
      const jour = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Europe/Paris" });
      return (
        <CourbeForme
          points={d.notes.map((n) => ({ jour: jour.format(n.debut), match: interpolate(t.pepites.against, { team: n.adversaire }), note: n.note, detail: "" }))}
        />
      );
    }
    case "remplacants":
    case "ressemble":
      return liste(d[sujet === "remplacants" ? "remplacants" : "confirmes"].map((r) => ({
        id: r.joueur_id,
        nom: r.joueur,
        detail: `${ans(r.age)}, ${r.equipe}`,
        droite: (
          <>
            <b className="block text-[1.15rem]">{sujet === "remplacants" ? formatValeur(r.valeur_marchande, locale) : `${Math.round(r.ressemblance)} %`}</b>
            <span className="text-text-muted">{sujet === "remplacants" ? `${t.remplacants.likeness} ${Math.round(r.ressemblance)} %` : t.remplacants.likeness}</span>
          </>
        ),
      })));
    case "affaire":
      return (
        <dl className="flex flex-wrap gap-x-14 gap-y-4">
          {([[d.nom, d.valeur], [t.vedette.sameLevel, d.reference]] as const).map(([nom, v]) => (
            <div key={nom}>
              <dt className="text-text-muted">{nom}</dt>
              <dd className="font-display font-bold text-[2.6rem] leading-tight">{formatValeur(v, locale)}</dd>
            </div>
          ))}
        </dl>
      );
    case "recherche":
      return (
        <>
          <p className="font-display font-bold text-[1.6rem] leading-tight mb-3">« {d.recherche.phrase} »</p>
          {liste(d.recherche.joueurs.map((j) => ({
            id: j.joueur_id, nom: j.joueur, detail: `${ans(j.age)}, ${j.equipes}, ${formatValeur(j.valeur_marchande, locale)}`, droite: <Score valeur={j.score} />,
          })))}
        </>
      );
    case "match":
      return <div className="-mt-8"><ProchainsMatchs matchs={d.matchs} locale={locale} t={t} /></div>;
  }
}
