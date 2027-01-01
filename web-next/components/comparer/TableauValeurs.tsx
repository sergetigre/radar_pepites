import { ValeurTeintee } from "@/components/ui/ValeurTeintee";
import { formatNumber } from "@/lib/format";
import { lireRang, MOINS_EST_MIEUX } from "@/lib/rangs";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type LigneValeur = { label: string; col: string; type?: "entier" | "neutre" };

// Valeurs réelles. La meilleure est en gras et suivie d'une étoile, sauf pour
// les lignes "neutre" (minutes, matchs) : jouer plus n'est pas être meilleur.
export function TableauValeurs({
  lignes,
  joueurs,
  titre,
  meilleur,
  locale,
  t,
}: {
  lignes: LigneValeur[];
  joueurs: { nom: string; row: Record<string, unknown> }[];
  titre: string;
  meilleur: string;
  locale: string;
  t: Dictionary;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className="tableau tabular-nums">
        <thead>
          <tr>
            <th scope="col">{titre}</th>
            {joueurs.map((j, i) => <th scope="col" key={i}>{j.nom}</th>)}
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ label, col, type }) => {
            // Comparés tels qu'affichés : deux 0,31 à l'écran sont à égalité.
            const nombres = joueurs.map(({ row }) => {
              const v = row[col];
              return typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(type ? 0 : 2)) : null;
            });
            const connus = nombres.filter((n): n is number => n !== null);
            const meilleure = MOINS_EST_MIEUX.includes(col) ? Math.min(...connus) : Math.max(...connus);
            const comparable = !type && connus.length === joueurs.length && connus.some((n) => n !== meilleure);
            return (
              <tr key={col}>
                <th scope="row" className="font-semibold">{label}</th>
                {nombres.map((n, i) => {
                  const gagne = comparable && n === meilleure;
                  return (
                    <td key={i} className={gagne ? "stat-best" : ""}>
                      {gagne && <span title={meilleur} aria-label={meilleur}>★ </span>}
                      <ValeurTeintee rang={lireRang(joueurs[i].row, col)} t={t}>
                        {n === null ? "—" : type ? n.toLocaleString(locale) : formatNumber(n, 2, locale)}
                      </ValeurTeintee>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
