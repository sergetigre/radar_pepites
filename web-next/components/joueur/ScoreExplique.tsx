import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import { estFaible, estFort } from "@/lib/rangs";
import { expliquerScore } from "@/lib/score";

// D'où vient la note : les points gagnés par chaque stat, et ce qui manque.
export function ScoreExplique({
  row,
  poste,
  locale,
  t,
}: {
  row: { score_pepite: number | null; score_pepite_corrige: number | null; ligue: string };
  poste: string;
  locale: string;
  t: Dictionary;
}) {
  const e = expliquerScore(row, poste);
  if (!e) return null;
  const ts = t.score;
  const nom = (stat: string) => t.metrics[stat as keyof typeof t.metrics] ?? stat;
  const perte = e.parts.reduce((a, b) => (b.maximum - b.points > a.maximum - a.points ? b : a));
  const n = (v: number, d = 0) => formatNumber(v, d, locale);
  const echelle = Math.max(...e.parts.map((p) => p.maximum));

  return (
    <section className="border-t border-border mt-8 pt-7">
      <h2 className="titre mb-2">{interpolate(ts.whyTitle, { score: n(e.apres) })}</h2>
      <p className="text-text-muted mb-4 max-w-[75ch]">{ts.whyHint}</p>
      <ul className="max-w-[860px] flex flex-col gap-2.5">
        {e.parts.map((p) => (
          <li key={p.stat} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[170px_minmax(0,1fr)_130px] gap-x-4 gap-y-1 items-center">
            <span className="font-semibold">{nom(p.stat)}</span>
            <span aria-hidden className="row-start-2 col-span-2 sm:row-auto sm:col-span-1">
              <span className="block h-3 rounded-full bg-track overflow-hidden" style={{ width: `${(100 * p.maximum) / echelle}%` }}>
                <span
                  className="barre block h-full rounded-full"
                  style={{
                    width: `${p.rang}%`,
                    background: estFort(p.rang) ? "var(--color-good)" : estFaible(p.rang) ? "var(--color-versus)" : "var(--color-primary)",
                  }}
                />
              </span>
            </span>
            <span className="text-right tabular-nums whitespace-nowrap">
              <b>{n(p.points, 1)}</b> / {n(p.maximum, 1)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 max-w-[75ch]">
        {interpolate(ts.total, { before: n(e.avant, 1), coef: n(e.coefficient, 2), league: row.ligue, after: n(e.apres, 1) })}
      </p>
      {perte.maximum - perte.points >= 5 && (
        <p className="mt-1.5 max-w-[75ch] font-semibold">
          {interpolate(ts.loss, { stat: nom(perte.stat), n: n(perte.maximum - perte.points) })}
        </p>
      )}
      <Link href="/methode" className="inline-block font-bold text-primary underline mt-3">{ts.link}</Link>
    </section>
  );
}
