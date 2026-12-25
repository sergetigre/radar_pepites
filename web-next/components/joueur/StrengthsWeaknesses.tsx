import { getLocale } from "@/lib/i18n/getLocale";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";

function Liste({ titre, vide, classe, lignes }: { titre: string; vide: string; classe: string; lignes: { phrase: string; detail: string }[] }) {
  return (
    <section>
      <h3 className={`sous-titre mb-2 ${classe}`}>{titre}</h3>
      {lignes.length === 0 ? (
        <p className="text-text-muted">{vide}</p>
      ) : (
        <ul className="list-disc pl-5 flex flex-col gap-2">
          {lignes.map((l) => (
            <li key={l.detail}>
              {l.phrase}
              <span className="block text-sm text-text-muted">{l.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Points forts : dans les 25 % les plus hauts au poste. Points faibles : dans
// les 30 % les plus bas. Phrases dans les dictionnaires (pctInterpretations).
export async function StrengthsWeaknesses({ row }: { row: Record<string, unknown> }) {
  const t = getDictionary(await getLocale());
  const pcts = Object.keys(t.pctInterpretations).flatMap((col) => {
    const v = row[col];
    return typeof v === "number" ? [[col as keyof typeof t.pctInterpretations, v] as const] : [];
  });
  if (pcts.length === 0) return null;

  const tries = [...pcts].sort((a, b) => b[1] - a[1]);
  const forces = tries.filter(([, v]) => v >= 75).slice(0, 3);
  const faiblesses = tries.reverse().filter(([, v]) => v <= 30).slice(0, 3);

  return (
    <div className="flex flex-col gap-5">
      <Liste
        titre={t.radar.strengths}
        vide={t.fiche.noStrength}
        classe="text-primary"
        lignes={forces.map(([c, v]) => ({
          phrase: t.pctInterpretations[c][0],
          detail: `${t.metrics[c]} · ${interpolate(t.radar.topAtPosition, { pct: Math.max(1, 100 - Math.trunc(v)) })}`,
        }))}
      />
      <Liste
        titre={t.radar.weaknesses}
        vide={t.fiche.noWeakness}
        classe="text-versus"
        lignes={faiblesses.map(([c, v]) => ({
          phrase: t.pctInterpretations[c][1],
          detail: `${t.metrics[c]} · ${interpolate(t.radar.amongWeakest, { pct: Math.max(1, Math.trunc(v)) })}`,
        }))}
      />
    </div>
  );
}
