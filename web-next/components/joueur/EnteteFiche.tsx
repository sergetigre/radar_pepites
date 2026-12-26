import Link from "next/link";
import { BoutonSuivre } from "@/components/liste/BoutonSuivre";
import { BoutonPartager } from "@/components/partage/BoutonPartager";
import { ChoixSaison } from "@/components/ui/ChoixSaison";
import { Compteur } from "@/components/ui/Compteur";
import { Icon } from "@/components/ui/Icon";
import { Onglets } from "@/components/ui/Onglets";
import { SafeImg } from "@/components/ui/SafeImg";
import { imageFiche } from "@/lib/fiche-meta";
import { formatValeur, moisAnnee } from "@/lib/format";
import { flagImageUrl, ligueLogoInvert, ligueLogoUrl, playerPhotoUrl, teamLogoUrl } from "@/lib/media";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import type { GkFiche } from "@/lib/queries/gardiens";
import type { JoueurFiche } from "@/lib/queries/joueurs";

export const VUES = ["profil", "progression", "similaires"] as const;
export type VueFiche = (typeof VUES)[number];

export function lireVue(v: unknown): VueFiche {
  return VUES.find((x) => x === v) ?? "profil";
}

export function EnteteFiche({
  row,
  poste,
  pays,
  rangPoste,
  saisons,
  vue,
  locale,
  t,
}: {
  row: JoueurFiche | GkFiche;
  poste: string;
  pays: string | null;
  rangPoste: number | null;
  saisons: string[];
  vue: VueFiche;
  locale: string;
  t: Dictionary;
}) {
  const tf = t.fiche;
  const gk = poste === "GK";
  const page = gk ? "/radar-gk" : "/radar-joueur";
  const nomPoste = t.postes.labels[poste as keyof typeof t.postes.labels] ?? poste;
  const score = row.score_pepite_corrige ?? row.score_pepite;
  const pied = { Right: t.recherche.footRight, Left: t.recherche.footLeft, Both: t.recherche.footBoth }[row.pied_dominant ?? ""];

  const rangs = [
    rangPoste && interpolate(tf.rankPosition, { n: rangPoste, position: nomPoste.toLowerCase() }),
    row.score_rang_ligue && interpolate(tf.rankLeague, { n: row.score_rang_ligue, league: row.ligue }),
    row.score_rang_global && interpolate(tf.rankAll, { n: row.score_rang_global }),
  ].filter(Boolean);

  const faits: [string, string | null][] = [
    [t.recherche.marketValue, row.valeur_marchande == null ? null : formatValeur(row.valeur_marchande, locale)],
    [tf.contractEnd, row.fin_contrat ? moisAnnee(row.fin_contrat, locale) : null],
    [t.progression.colMinutes, row.minutes.toLocaleString(locale)],
    [t.progression.colMatches, String(row.matchs_joues)],
    ...("buts" in row
      ? ([
          [tf.goals, row.buts == null ? null : String(row.buts)],
          [tf.assists, row.passes_dec == null ? null : String(row.passes_dec)],
        ] as [string, string | null][])
      : []),
    [t.recherche.foot, pied ?? null],
    [tf.height, row.taille_cm == null ? null : `${(row.taille_cm / 100).toLocaleString(locale, { minimumFractionDigits: 2 })} m`],
  ];

  const onglet = (v: VueFiche) =>
    `${page}?joueur_id=${row.joueur_id}&saison=${row.saison_id}${v === "profil" ? "" : `&vue=${v}`}`;
  const libelles = { profil: tf.tabProfile, progression: tf.tabProgress, similaires: t.remplacants.tab };

  return (
    <section className="hero">
      <div className="wrap pt-7 flex flex-col gap-7">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
          <div className="relative w-[96px] h-[96px] md:w-[124px] md:h-[124px] rounded-[10px] bg-header overflow-hidden shrink-0">
            <svg aria-hidden viewBox="0 0 104 104" className="absolute inset-0 w-full h-full" fill="var(--color-silhouette)">
              <circle cx="52" cy="40" r="22" />
              <path d="M10 104 C10 78 30 68 52 68 C74 68 94 78 94 104 Z" />
            </svg>
            <SafeImg src={playerPhotoUrl(row.player_id_ss)} alt={row.nom_complet} className="absolute inset-0 w-full h-full object-cover bg-header" />
          </div>
          {score != null && (
            <div className="bg-accent text-on-accent rounded-[10px] px-4 md:px-6 pt-2.5 pb-2 text-center">
              <div className="font-display font-bold leading-[0.95] text-[4.2rem] md:text-[6rem]"><Compteur valeur={score} locale={locale} /></div>
              <div className="font-bold text-sm md:text-base">Score Pépite</div>
            </div>
          )}
          <div className="flex-1 basis-[300px] min-w-0">
            <h1 className="font-display font-bold leading-[0.95] text-[2.9rem] md:text-[4.6rem] break-words">{row.nom_complet}</h1>
            <p className="mt-2.5 text-lg text-hero-muted flex flex-wrap items-center gap-x-2">
              <span>{nomPoste}, {row.age} {t.common.years}{row.nationalite_principale && ","}</span>
              {row.nationalite_principale && (
                <span className="whitespace-nowrap">
                  <SafeImg src={flagImageUrl(row.nationalite_principale)} className="flag-icon" />
                  {pays ?? row.nationalite_principale}
                </span>
              )}
            </p>
            <p className="text-lg text-hero-muted flex flex-wrap items-center gap-x-2">
              <SafeImg src={teamLogoUrl(row.team_id_ss)} className="club-logo" />
              <span><Link href={`/club?id=${row.equipe_id}&saison=${row.saison_id}`} className="underline underline-offset-4 decoration-1 hover:text-white">{row.equipe}</Link>,</span>
              <SafeImg
                src={ligueLogoUrl(row.ligue_id)}
                className={`ligue-logo${ligueLogoInvert(row.ligue_id) ? " ligue-logo-invert" : ""}`}
              />
              <span>{row.ligue}</span>
            </p>
            {rangs.length > 0 && <p className="mt-1 text-lg font-bold text-accent">{rangs.join(", ")}</p>}
          </div>
          <div className="flex flex-wrap lg:grid lg:grid-cols-2 gap-2.5">
            <Link
              href={`/comparaison${gk ? "-gk" : ""}?joueur_a=${row.joueur_id}&saison_a=${row.saison_id}`}
              className="btn bg-white text-hero"
            >
              {gk ? tf.compareKeeper : tf.compare}
            </Link>
            <Link href={onglet("similaires")} scroll={false} className="btn btn-hero">{t.remplacants.open}</Link>
            <BoutonSuivre joueur={{ id: row.joueur_id, nom: row.nom_complet, saison: row.saison_id, score: row.score_pepite_corrige, valeur: row.valeur_marchande }} />
            <a href={imageFiche(row.joueur_id, row.saison_id, locale)} download={`${row.nom_complet} ${row.saison_id}.png`} className="btn btn-hero">
              <Icon name="download" size={20} />
              {tf.downloadImage}
            </a>
            <BoutonPartager titre={row.nom_complet} />
            <ChoixSaison param="saison" valeur={row.saison_id} saisons={saisons} nom={row.nom_complet} />
          </div>
        </div>

        <dl className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-6 gap-y-4">
          {faits.filter(([, v]) => v !== null).map(([l, v]) => (
            <div key={l}>
              <dt className="text-hero-muted text-[0.95rem]">{l}</dt>
              <dd className="font-display font-bold text-[1.75rem] leading-tight">{v}</dd>
            </div>
          ))}
        </dl>

        <Onglets actif={vue} aria-label={tf.sections} className="flex gap-1 relative">
          {VUES.map((v) => (
            <Link
              key={v}
              href={onglet(v)}
              scroll={false}
              aria-current={v === vue ? "page" : undefined}
              className={`onglet [--onglet:var(--color-bg)] font-display font-bold text-[1.15rem] md:text-[1.35rem] min-h-[50px] px-3 md:px-5 flex items-center rounded-t-lg text-center leading-none ${
                v === vue ? "text-text" : "bg-header hover:underline"
              }`}
            >
              {libelles[v]}
            </Link>
          ))}
        </Onglets>
      </div>
    </section>
  );
}
