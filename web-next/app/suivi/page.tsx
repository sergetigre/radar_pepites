import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { arreter, lancer, sortir } from "@/app/suivi/actions";
import { BoutonEnvoi } from "@/components/suivi/BoutonEnvoi";
import { MotDePasse } from "@/components/suivi/MotDePasse";
import { Rafraichir } from "@/components/suivi/Rafraichir";
import { LONGUEUR_MIN, peutVoirSuivi, reglageManquant } from "@/lib/acces-suivi";
import { titrePage } from "@/lib/fiche-meta";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { getDemande, getSuivi } from "@/lib/queries/suivi";
import { corrigerCoupures, ETAPES, LIENS, passages, PLACES, premiereEtape, verdict, type Bilan, type Etape, type Operation, type Run } from "@/lib/suivi";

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

// Schéma, en pixels de haut et en fractions de large : cinq cases par ligne.
const [LARGEUR, PAS, HAUT, LIGNE] = [100 / 6, 100 / 4.8, 106, 160];
const gauche = (e: Etape) => PLACES[e][0] * PAS;
const sommet = (e: Etape) => PLACES[e][1] * LIGNE;

function trait([de, vers]: [Etape, Etape]) {
  const milieu = (e: Etape) => gauche(e) + LARGEUR / 2;
  if (sommet(de) === sommet(vers)) return `M${gauche(de) + LARGEUR} ${sommet(de) + HAUT / 2} H${gauche(vers)}`;
  const [y1, y2] = [sommet(de) + HAUT, sommet(vers)];
  const m = (y1 + y2) / 2;
  return `M${milieu(de)} ${y1} C${milieu(de)} ${m} ${milieu(vers)} ${m} ${milieu(vers)} ${y2}`;
}

const CARRE = <svg viewBox="0 0 16 16" aria-hidden><rect x="3" y="3" width="10" height="10" rx="1.5" /></svg>;
const TRIANGLE = <svg viewBox="0 0 16 16" aria-hidden><path d="M4 2.5v11l9.5-5.5z" /></svg>;

// L'état des mises à jour, et les boutons qui les demandent au PC. Les messages
// d'erreur et les journaux restent dans l'outil local.
export default async function SuiviPage() {
  // Avant toute lecture de la base : rien ne sort sans le mot de passe.
  const manque = reglageManquant();
  if (manque) {
    const { suivi } = getDictionary(await getLocale());
    return <p className="wrap pt-10 text-lg">{interpolate(suivi[manque], { n: LONGUEUR_MIN })}</p>;
  }
  if (!(await peutVoirSuivi())) return <MotDePasse />;

  const [locale, { runs: bruts, succes, maintenant }, demande] = await Promise.all([getLocale(), getSuivi(), getDemande()]);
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
  // « hier 07:00 » : court, pour les cases du schéma.
  const jourDe = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(ms);
  const quand = (ms: number) => {
    const ecart = Math.round((Date.parse(jourDe(ms)) - Date.parse(jourDe(maintenant))) / 86_400_000);
    const jour = ecart >= -1
      ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(ecart, "day")
      : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(ms);
    return `${jour} ${new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(ms)}`;
  };

  const nom = (o: Operation) => {
    const e = premiereEtape(o);
    if (e === "maj") return ts.updateAll;
    if (e === "charger") return ts.load;
    return e === o ? ts.steps[e] : interpolate(ts.andNext, { step: ts.steps[e] });
  };
  const attend = demande?.statut === "attente";
  const active = attend || demande?.statut === "encours";
  const etapeActive = runs.find((r) => r.statut === "running")?.etape;
  const occupe = active || etapeActive !== undefined;
  // La collecte est faite : inutile de la reprendre pour finir le travail.
  const aCharger = v.etat === "pending" || (v.etat === "blocked" && v.etape !== "sofascore");
  const muet = attend && maintenant - demande.demandee > 2 * 60_000;

  const texte = { step: v.etape ? ts.steps[v.etape] : "", date: v.date ? format.format(v.date) : "" };

  let titre = interpolate(ts.verdict[v.etat], texte);
  let detail = interpolate(ts.detail[v.etat], texte);
  if (active) {
    // Entre deux étapes, rien n'est « en cours » dans l'historique.
    if (!etapeActive) titre = interpolate(attend ? ts.sent : ts.verdict.running, { step: nom(demande.operation) });
    if (demande.arret) detail = ts.stopping;
    else if (attend) detail = muet ? ts.pcSilent : ts.pcSoon;
    else if (!etapeActive) detail = ts.between;
  }

  return (
    <>
      <Rafraichir secondes={active ? 5 : occupe ? 20 : null} />
      <section className="hero">
        <div className="wrap py-7 flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
          <div className="flex-[1_1_420px]" role="status">
            <p className="text-hero-muted">{ts.title}, <Link href="/suivi/studio" className="underline">{ts.studio}</Link></p>
            <h1 className="titre-page mt-1">{titre}</h1>
            <p className="text-hero-muted text-lg mt-1.5 max-w-[65ch]">{detail}</p>
          </div>
          {demande !== undefined && (
            <div className="flex flex-wrap gap-2.5">
              {active && !demande.arret && (
                <form action={arreter}><BoutonEnvoi className="btn btn-hero">{attend ? ts.cancel : ts.stop}</BoutonEnvoi></form>
              )}
              {!occupe && (
                <form action={lancer} className="contents">
                  {aCharger && <BoutonEnvoi operation="charger" className="btn btn-accent">{ts.load}</BoutonEnvoi>}
                  <BoutonEnvoi operation="maj" className={`btn ${aCharger ? "btn-hero" : "btn-accent"}`}>{ts.updateAll}</BoutonEnvoi>
                </form>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="wrap pt-8">
        {demande === undefined && (
          <p className="mb-6 max-w-[75ch]">
            {ts.install} <code className="block mt-1.5 overflow-x-auto whitespace-nowrap">powershell -ExecutionPolicy Bypass -File tools\ecouter_site.ps1</code>
          </p>
        )}
        {demande?.statut === "echec" && (
          <p className="mb-6 text-danger font-semibold">{interpolate(ts.requestFailed, { step: nom(demande.operation) })}</p>
        )}
        {demande?.statut === "expiree" && (
          <p className="mb-6 text-text-muted">{interpolate(ts.requestExpired, { step: nom(demande.operation) })}</p>
        )}
        <h2 className="titre mb-3">{ts.stepsTitle}</h2>
        <form action={lancer} className="border border-border rounded-lg bg-card p-3 lg:p-5">
          {demande !== undefined && (
            <label className="inline-flex items-center gap-2.5 mb-4 min-h-[32px] font-semibold cursor-pointer">
              <input type="checkbox" name="suite" defaultChecked className="w-5 h-5 accent-primary" />
              {ts.chain}
            </label>
          )}
          <div className="lg:relative">
            <svg viewBox="0 0 100 426" preserveAspectRatio="none" aria-hidden className="hidden lg:block w-full h-[426px]">
              {LIENS.map((l) => (
                <path
                  key={l.join()}
                  d={trait(l)}
                  fill="none"
                  stroke={l[1] === etapeActive ? "var(--color-primary)" : "var(--color-field)"}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <ul className="grid sm:grid-cols-2 gap-2.5">
              {ETAPES.map((e, i) => {
                const r = runs.find((x) => x.etape === e) ?? succes.find((x) => x.etape === e);
                const bilan = r && bilanEtape(r);
                const tourne = bilan === "running";
                const demandee = attend && premiereEtape(demande.operation) === e;
                return (
                  <li
                    key={e}
                    className="etape-suivi"
                    style={{ "--x": `${gauche(e)}%`, "--y": `${sommet(e)}px`, "--l": `${LARGEUR}%`, "--h": `${HAUT}px` } as CSSProperties}
                  >
                    {demande !== undefined && (tourne && active ? (
                      <BoutonEnvoi action={arreter} disabled={demande?.arret} className="lecture-suivi bg-danger" nom={`${ts.stop} : ${ts.steps[e]}`}>{CARRE}</BoutonEnvoi>
                    ) : (
                      <BoutonEnvoi operation={e} disabled={occupe} className="lecture-suivi" nom={`${ts.run} : ${ts.steps[e]}`}>{TRIANGLE}</BoutonEnvoi>
                    ))}
                    <div>
                      <b className="block leading-tight">{i + 1}. {ts.steps[e]}</b>
                      <span className="text-[0.93rem]">
                        {demandee ? <Etat bilan="running" texte={ts.waiting} />
                          : bilan ? <Etat bilan={bilan} texte={bilan === "partial" ? ts.toCheck : ts.status[bilan]} />
                          : <Etat bilan="stopped" texte={ts.never} />}
                      </span>
                      {r && <small className="block whitespace-nowrap text-[0.86rem] text-text-muted">{quand(r.debut)}, {duree((r.fin ?? maintenant) - r.debut)}</small>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </form>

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
