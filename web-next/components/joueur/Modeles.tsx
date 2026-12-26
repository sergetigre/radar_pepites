import Link from "next/link";
import { Score } from "@/components/ui/Score";
import { lienFiche } from "@/lib/fiche";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import type { Remplacant } from "@/lib/queries/remplacants";

// Les joueurs confirmés dont le jeu ressemble le plus à celui du jeune.
export function Modeles({ joueurs, nom, poste, saison, locale, t }: { joueurs: Remplacant[]; nom: string; poste: string; saison: string; locale: string; t: Dictionary }) {
  if (joueurs.length === 0) return null;
  return (
    <section className="border-t border-border mt-8 pt-7">
      <h2 className="titre mb-2">{interpolate(t.modeles.title, { name: nom })}</h2>
      <p className="text-text-muted mb-4 max-w-[75ch]">{t.modeles.hint}</p>
      <ul className="grid md:grid-cols-3 gap-4">
        {joueurs.map((j) => (
          <li key={j.joueur_id} className="bg-card border border-border rounded-lg p-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={lienFiche({ ...j, poste_id: poste }, saison)} className="font-bold text-[1.1rem] hover:underline">{j.joueur}</Link>
              <p className="text-text-muted">{j.age} {t.common.years}, {j.equipe}</p>
              <p className="mt-1.5 font-semibold">{t.remplacants.likeness} {Math.round(j.ressemblance)} %</p>
            </div>
            <Score valeur={j.score} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
