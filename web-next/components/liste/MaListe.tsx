"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LigneListe } from "@/components/liste/LigneListe";
import { Icon } from "@/components/ui/Icon";
import { celluleCsv } from "@/lib/csv";
import { formatNumber, formatValeur } from "@/lib/format";
import {
  abonnerListe, annoter, lireListe, listeBrute, MAX_NOTE, modifierListe, remettre, retirer, type Suivi,
} from "@/lib/liste";
import type { JoueurListe } from "@/lib/queries/liste";

const DELAI_ANNULATION = 7000;
const MAX_COMPARES = 3;

function Ecart({ valeur, texte }: { valeur: number; texte: string }) {
  if (valeur === 0) return null;
  return <span className={`block text-sm font-semibold ${valeur > 0 ? "text-good" : "text-versus"}`}>{valeur > 0 ? "+" : "−"}{texte}</span>;
}

export function MaListe() {
  const { t, tf, locale } = useI18n();
  const tl = t.liste;
  const brut = useSyncExternalStore(abonnerListe, listeBrute, () => null);
  const liste = lireListe(brut);
  const ids = liste.map((s) => s.id).sort((a, b) => a - b).join();

  const [joueurs, setJoueurs] = useState<Map<number, JoueurListe> | null>(null);
  const [erreur, setErreur] = useState(false);
  const [choisis, setChoisis] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const [retire, setRetire] = useState<{ suivi: Suivi; position: number; nom: string } | null>(null);

  useEffect(() => {
    if (!ids) return;
    const controle = new AbortController();
    fetch(`/api/joueurs?ids=${ids}`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((lus: JoueurListe[]) => {
        // Les joueurs déjà lus restent : « Annuler » les réaffiche sans attendre.
        setJoueurs((avant) => new Map([...(avant ?? []), ...lus.map((j) => [j.joueur_id, j] as const)]));
        setErreur(false);
      })
      .catch((e: Error) => e.name !== "AbortError" && setErreur(true));
    return () => controle.abort();
  }, [ids]);

  useEffect(() => {
    if (!retire) return;
    const minuteur = setTimeout(() => setRetire(null), DELAI_ANNULATION);
    return () => clearTimeout(minuteur);
  }, [retire]);

  if (brut === null) return null; // rendu serveur : la liste est dans le navigateur
  if (liste.length === 0 && !retire) {
    return (
      <div className="max-w-[60ch]">
        <p className="text-lg mb-5">{tl.empty}</p>
        <Link href="/recherche" className="btn btn-primary">{t.decouvrir.startSearch}</Link>
      </div>
    );
  }

  const compares = choisis.flatMap((id) => (liste.some((s) => s.id === id) && joueurs?.get(id)) || []);
  const gardiens = compares.filter((j) => j.poste_id === "GK").length;
  const melange = gardiens > 0 && gardiens < compares.length;
  const lienComparer = `/comparaison${gardiens ? "-gk" : ""}?${compares
    .map((j, i) => `joueur_${"abc"[i]}=${j.joueur_id}&saison_${"abc"[i]}=${j.saison_id}`)
    .join("&")}`;

  async function copier() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/ma-liste?ids=${liste.map((s) => s.id).join()}`);
      setMessage(tl.linkCopied);
    } catch {
      setMessage(t.recherche.copyError);
    }
  }

  function exporter() {
    const entete = [t.recherche.player, t.recherche.position, t.recherche.age, tl.club, t.recherche.marketValue, "Score Pépite", t.common.season, tl.noteColumn];
    const corps = liste.flatMap((s) => {
      const j = joueurs?.get(s.id);
      return j ? [[j.joueur, j.poste_id, j.age, j.equipe, j.valeur_marchande, j.score, j.saison_id, s.note]] : [];
    });
    // \uFEFF : sans cette marque, Excel affiche mal les accents.
    const texte = "\uFEFF" + [entete, ...corps].map((l) => l.map(celluleCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([texte], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "radarpepites-ma-liste.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const lignes: { suivi: Suivi; attente: boolean }[] = liste.map((suivi) => ({ suivi, attente: false }));
  if (retire && !liste.some((s) => s.id === retire.suivi.id)) {
    lignes.splice(retire.position, 0, { suivi: retire.suivi, attente: true });
  }

  return (
    <>
      <div className="max-w-[1080px] flex flex-wrap items-center gap-3 mb-2">
        {compares.length >= 2 && !melange ? (
          <Link href={lienComparer} className="btn btn-primary">{tf(tl.compareN, { n: compares.length })}</Link>
        ) : (
          <span className="text-text-muted">{melange ? tl.noMix : tl.compareHint}</span>
        )}
        <button type="button" onClick={exporter} disabled={!joueurs} className="btn btn-contour ml-auto">
          <Icon name="download" size={20} />
          {t.recherche.exportCsv}
        </button>
        <button type="button" onClick={copier} className="btn btn-contour">
          <Icon name="link" size={20} />
          {t.recherche.copyLink}
        </button>
      </div>
      <p role="status" className="max-w-[1080px] text-text-muted text-right empty:hidden mb-2">{message}</p>
      {erreur && <p role="alert" className="text-danger mb-3">{tl.error}</p>}

      <ul className="max-w-[1080px]">
        {lignes.map(({ suivi: s, attente }, position) => {
          const j = joueurs?.get(s.id);
          if (attente) {
            return (
              <li key={`${s.id}-retire`} className="apparait border-t border-border py-4 flex flex-wrap items-center gap-3">
                <span role="status" className="text-text-muted">{tf(tl.removed, { name: retire?.nom ?? "" })}</span>
                <button
                  type="button"
                  autoFocus
                  onClick={() => retire && modifierListe(remettre(retire.suivi, retire.position)) && setRetire(null)}
                  className="font-bold text-primary underline cursor-pointer min-h-[38px]"
                >
                  {t.recherche.undo}
                </button>
              </li>
            );
          }
          const nom = j?.joueur ?? "";
          const coche = choisis.includes(s.id);
          // Un score ne se compare qu'à lui-même : même saison qu'à l'ajout.
          const dScore = j?.score != null && s.score != null && j.saison_id === s.saison ? Math.round(j.score) - Math.round(s.score) : 0;
          const dValeur = j?.valeur_marchande != null && s.valeur != null ? j.valeur_marchande - s.valeur : 0;
          return (
            <li key={s.id} className="border-t border-border py-4 flex items-start gap-3">
              <input
                type="checkbox"
                aria-label={tf(tl.pick, { name: nom })}
                checked={coche}
                disabled={!j || (!coche && compares.length >= MAX_COMPARES)}
                onChange={() => setChoisis(coche ? choisis.filter((x) => x !== s.id) : [...compares.map((c) => c.joueur_id), s.id])}
                className="w-5 h-5 mt-1.5 shrink-0 accent-(--color-primary)"
              />
              <div className="flex-1 min-w-0">
                {j ? (
                  <LigneListe
                    joueur={j}
                    locale={locale}
                    t={t}
                    sousValeur={<Ecart valeur={dValeur} texte={formatValeur(Math.abs(dValeur), locale)} />}
                    sousScore={<Ecart valeur={dScore} texte={formatNumber(Math.abs(dScore), 0, locale)} />}
                  />
                ) : (
                  <p className="text-text-muted">{joueurs ? tl.unknown : "…"}</p>
                )}
                <input
                  type="text"
                  aria-label={tf(tl.noteFor, { name: nom })}
                  placeholder={tl.note}
                  maxLength={MAX_NOTE}
                  defaultValue={s.note}
                  onChange={(e) => modifierListe(annoter(s.id, e.target.value))}
                  className="champ mt-2 max-w-[560px]"
                />
              </div>
              <button
                type="button"
                aria-label={tf(t.recherche.remove, { name: nom })}
                onClick={() => modifierListe(retirer(s.id)) && setRetire({ suivi: s, position, nom })}
                className="appui shrink-0 grid place-items-center w-[38px] h-[38px] rounded-md cursor-pointer text-text-muted hover:bg-overlay"
              >
                <Icon name="close" size={22} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-text-muted mt-5 max-w-[70ch]">{tl.localHint}</p>
    </>
  );
}
