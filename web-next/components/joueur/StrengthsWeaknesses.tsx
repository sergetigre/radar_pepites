import { statsDuPoste } from "@/lib/charts-config";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { estFaible, estFort } from "@/lib/rangs";

type Ligne = { stat: string; rang: string; phrase: string };

function Liste({ titre, classe, lignes }: { titre: string; classe: string; lignes: Ligne[] }) {
  if (lignes.length === 0) return null;
  return (
    <section>
      <h3 className={`sous-titre mb-2 ${classe}`}>{titre}</h3>
      <ul className="flex flex-col gap-3">
        {lignes.map((l) => (
          <li key={l.stat}>
            <b className="text-[1.05rem]">{l.stat}</b>
            <span className={`font-bold ml-2 ${classe}`}>{l.rang}</span>
            <span className="block text-text-muted leading-snug">{l.phrase}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Seules les stats qui comptent au poste sont jugées (STATS_POSTE). Sans point
// fort ou sans point faible, la rubrique n'est pas affichée du tout.
export async function StrengthsWeaknesses({ row, poste }: { row: object; poste: string }) {
  const t = getDictionary(await getLocale());
  const tries = statsDuPoste(poste)
    .flatMap((col) => {
      const v = (row as Record<string, unknown>)[col];
      return typeof v === "number" ? [[col as keyof typeof t.pctInterpretations, v] as const] : [];
    })
    .sort((a, b) => b[1] - a[1]);
  const forces = tries.filter(([, v]) => estFort(v)).slice(0, 3);
  const faiblesses = tries.reverse().filter(([, v]) => estFaible(v)).slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <Liste
        titre={t.radar.strengths}
        classe="text-primary"
        lignes={forces.map(([c, v]) => ({
          stat: t.metrics[c],
          rang: interpolate(t.radar.topAtPosition, { pct: Math.max(1, 100 - Math.trunc(v)) }),
          phrase: t.pctInterpretations[c][0],
        }))}
      />
      <Liste
        titre={t.radar.weaknesses}
        classe="text-versus"
        lignes={faiblesses.map(([c, v]) => ({
          stat: t.metrics[c],
          rang: interpolate(t.radar.amongWeakest, { pct: Math.max(1, Math.trunc(v)) }),
          phrase: t.pctInterpretations[c][1],
        }))}
      />
    </div>
  );
}
