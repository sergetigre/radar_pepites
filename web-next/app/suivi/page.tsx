import type { Metadata } from "next";
import { sortir } from "@/app/suivi/actions";
import { MotDePasse } from "@/components/suivi/MotDePasse";
import { Rafraichir } from "@/components/suivi/Rafraichir";
import { LONGUEUR_MIN, peutVoirSuivi, reglageManquant } from "@/lib/acces-suivi";
import { titrePage } from "@/lib/fiche-meta";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { getSuivi } from "@/lib/queries/suivi";
import { corrigerCoupures, passages, verdict, type Bilan, type Run } from "@/lib/suivi";

// Page sans intérêt pour un moteur de recherche, et liée depuis nulle part.
export async function generateMetadata(): Promise<Metadata> {
  return { ...(await titrePage((t) => t.suivi.private, "/suivi")), robots: { index: false, follow: false } };
}

const COULEURS: Record<Bilan, string> = {
  running: "var(--color-primary)",
  success: "var(--color-good)",
  partial: "var(--color-warning)",
  failed: "var(--color-danger)",
  stopped: "var(--color-text-muted)",
};

// Le contrôle n'échoue pas : il signale des données à regarder.
const bilanEtape = (r: Run): Bilan => (r.etape === "controle" && r.statut === "failed" ? "partial" : r.statut);

function Etat({ bilan, texte }: { bilan: Bilan; texte: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold whitespace-nowrap" style={{ color: COULEURS[bilan] }}>
      <span aria-hidden className="w-2.5 h-2.5 rounded-full bg-current" />
      {texte}
    </span>
  );
}

// L'état des mises à jour, sans bouton ni détail technique.
export default async function SuiviPage() {
  // Avant toute lecture de la base : rien ne sort sans le mot de passe.
  const manque = reglageManquant();
  if (manque) {
    const { suivi } = getDictionary(await getLocale());
    return <p className="wrap pt-10 text-lg">{interpolate(suivi[manque], { n: LONGUEUR_MIN })}</p>;
  }
  if (!(await peutVoirSuivi())) return <MotDePasse />;

  const [locale, { runs: bruts, succes, maintenant }] = await Promise.all([getLocale(), getSuivi()]);
  const t = getDictionary(locale);
  const ts = t.suivi;
  const runs = corrigerCoupures(bruts, maintenant);
  const v = verdict(runs, succes, maintenant);

  const format = new Intl.DateTimeFormat(locale, {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
  });
  const duree = (ms: number) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const min = Math.round(s / 60);
    return s < 60 ? `${s} s` : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
  };
  const texte = { step: v.etape ? ts.steps[v.etape] : "", date: v.date ? format.format(v.date) : "" };

  return (
    <>
      <Rafraichir actif={v.etat === "running"} />
      <section className="hero">
        <div className="wrap py-7">
          <p className="text-hero-muted">{ts.title}</p>
          <h1 className="titre-page mt-1">{interpolate(ts.verdict[v.etat], texte)}</h1>
          <p className="text-hero-muted text-lg mt-1.5 max-w-[65ch]">{interpolate(ts.detail[v.etat], texte)}</p>
        </div>
      </section>

      <div className="wrap pt-8">
        <h2 className="titre mb-3">{ts.stepsTitle}</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10">
          {(Object.keys(ts.steps) as Run["etape"][]).map((e) => {
            const r = runs.find((x) => x.etape === e) ?? succes.find((x) => x.etape === e);
            // Une étape jamais lancée n'apprend rien.
            if (!r) return null;
            const bilan = bilanEtape(r);
            return (
              <li key={e} className="border-t border-border py-3">
                <div className="flex items-baseline justify-between gap-4">
                  <b className="text-[1.05rem]">{ts.steps[e]}</b>
                  <Etat bilan={bilan} texte={bilan === "partial" ? ts.toCheck : ts.status[bilan]} />
                </div>
                <p className="text-text-muted">{format.format(r.debut)}, {duree((r.fin ?? maintenant) - r.debut)}</p>
              </li>
            );
          })}
        </ul>

        <h2 className="titre mt-10 mb-3">{ts.historyTitle}</h2>
        {runs.length === 0 && <p className="text-lg">{ts.noHistory}</p>}
        <ol>
          {passages(runs).map((p) => {
            const rates = p.runs.filter((r) => r.statut === "failed").map((r) => ts.steps[r.etape]);
            return (
              <li key={p.debut} className="border-t border-border py-3.5 grid md:grid-cols-[minmax(0,1.3fr)_170px_80px_minmax(0,1.6fr)] gap-x-6 gap-y-1.5 md:items-center">
                <b>{format.format(p.debut)}</b>
                <Etat bilan={p.bilan} texte={ts.status[p.bilan]} />
                <span className="tabular-nums">{duree((p.fin ?? maintenant) - p.debut)}</span>
                <div>
                  <span aria-hidden className="flex gap-[3px] h-3">
                    {p.runs.map((r) => (
                      <span
                        key={r.id}
                        className="rounded-[3px] min-w-[6px]"
                        style={{ flexGrow: Math.max(1, (r.fin ?? maintenant) - r.debut), background: COULEURS[bilanEtape(r)] }}
                      />
                    ))}
                  </span>
                  {/* Un passage complet réussi se passe de légende. */}
                  {(rates.length > 0 || p.runs.length <= 3) && (
                    <p className="text-text-muted text-[0.95rem] mt-1">
                      {rates.length > 0
                        ? interpolate(ts.look, { steps: rates.join(", ") })
                        : p.runs.map((r) => ts.steps[r.etape]).join(", ")}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="text-text-muted mt-4">{ts.timezone}</p>
        <form action={sortir} className="mt-4">
          <button type="submit" className="font-bold text-primary underline min-h-[32px]">{ts.leave}</button>
        </form>
      </div>
    </>
  );
}
