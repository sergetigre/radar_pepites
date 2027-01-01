"use client";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "@/components/i18n/I18nProvider";
import { SafeImg } from "@/components/ui/SafeImg";
import { lienFiche } from "@/lib/fiche";
import { formatNumber } from "@/lib/format";
import { teamLogoUrl } from "@/lib/media";

export type Categorie = "scorers" | "playmakers" | "dribblers" | "creators" | "defenders" | "goalkeepers";
export type LigneCategorie = {
  joueur_id: number;
  joueur: string;
  equipe: string;
  team_id_ss: number | null;
  poste_id: string;
  valeur: number;
};

export function MeilleursParCategorie({
  categories,
  saison,
}: {
  categories: { cle: Categorie; stat: "buts_p90" | "passes_dec_p90" | "dribbles_p90" | "key_passes_p90" | "duels_sol_pct" | "saves_p90"; lignes: LigneCategorie[] }[];
  saison: string;
}) {
  const { t, tf, locale } = useI18n();
  const [active, setActive] = useState(0);
  const { stat, lignes } = categories[active];
  const max = Math.max(...lignes.map((l) => l.valeur), 0.01);

  return (
    <section>
      <h2 className="titre mb-3">{t.decouvrir.bestTitle}</h2>
      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label={t.decouvrir.bestTitle}>
        {categories.map((c, i) => (
          <button key={c.cle} type="button" className="puce" aria-pressed={i === active} onClick={() => setActive(i)}>
            {t.decouvrir.categories[c.cle]}
          </button>
        ))}
      </div>
      <p className="text-text-muted mb-2">{tf(t.decouvrir.rankedBy, { metric: t.recherche.statLabels[stat] })}</p>
      {lignes.length === 0 && <p className="text-text-muted">{t.common.noData}</p>}
      <ol>
        {lignes.map((l, i) => (
          <li key={l.joueur_id} className="border-t border-border">
            <Link
              href={lienFiche(l, saison)}
              className="grid grid-cols-[18px_minmax(0,1fr)_minmax(50px,34%)_44px] gap-3 items-center py-2.5 hover:bg-overlay"
            >
              <b className="text-text-muted">{i + 1}</b>
              <span className="min-w-0">
                <b className="block text-[1.05rem]">{l.joueur}</b>
                <span className="flex items-center gap-1.5 text-[0.95rem] text-text-muted">
                  <SafeImg src={teamLogoUrl(l.team_id_ss)} className="club-logo" />
                  <span className="truncate">{l.equipe}</span>
                </span>
              </span>
              <span className="h-3 rounded-[3px] bg-track overflow-hidden" aria-hidden>
                <span className="block h-full rounded-[3px] bg-primary" style={{ width: `${Math.max(2, (l.valeur / max) * 100)}%` }} />
              </span>
              <b className="text-right tabular-nums">{formatNumber(l.valeur, 2, locale)}</b>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
