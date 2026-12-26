import Link from "next/link";
import { lienFiche } from "@/lib/fiche";
import { formatNumber } from "@/lib/format";
import type { PlaceOnze } from "@/lib/onze";
import type { Dictionary } from "@/lib/i18n/dictionaries";

function Maillot({ score }: { score: number | null }) {
  return (
    <svg aria-hidden viewBox="0 0 54 54" className="w-[46px] h-[46px] md:w-[54px] md:h-[54px] mx-auto [text-shadow:none]">
      <path d="M17 5 L4 13 L9 25 L14 22 L14 49 L40 49 L40 22 L45 25 L50 13 L37 5 C34 11 20 11 17 5 Z" fill="var(--color-accent)" />
      <path d="M40 22 L45 25 L50 13 L37 5 C36 7 34 8.5 32 9.2 L32 49 L40 49 Z" fill="var(--color-accent-dark)" />
      <text x="27" y="36" textAnchor="middle" fontWeight="700" fontSize="20" fill="var(--color-on-accent)" className="font-display">
        {score == null ? "" : formatNumber(score, 0)}
      </text>
    </svg>
  );
}

// Dernier mot du nom : "Lamine Yamal" -> "Yamal", mais "van Oevelen" reste
// entier (particule en minuscules).
function nomMaillot(nom: string): string {
  const mots = nom.split(" ");
  let i = mots.length - 1;
  while (i > 1 && mots[i - 1] === mots[i - 1].toLowerCase()) i--;
  return mots.slice(i).join(" ");
}

const LIGNES =
  "M380 8 V492 M8 120 H122 V380 H8 M752 120 H638 V380 H752 M8 190 H50 V310 H8 M752 190 H710 V310 H752";

function Pelouse({ vertical }: { vertical: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox={vertical ? "0 0 500 760" : "0 0 760 500"}
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full"
    >
      <g transform={vertical ? "translate(0 760) rotate(-90)" : undefined}>
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={i * 95} width="95" height="500" fill={i % 2 ? "var(--color-pitch-alt)" : "var(--color-pitch)"} />
        ))}
        <g fill="none" stroke="var(--color-pitch-line)" strokeWidth="2.5">
          <rect x="8" y="8" width="744" height="484" />
          <circle cx="380" cy="250" r="66" />
          <path d={LIGNES} />
        </g>
      </g>
    </svg>
  );
}

function Vue({ places, saison, vertical, t }: { places: PlaceOnze[]; saison: string; vertical: boolean; t: Dictionary }) {
  return (
    <div className={`relative rounded-[10px] overflow-hidden ${vertical ? "md:hidden aspect-[500/760]" : "hidden md:block aspect-[760/500]"}`}>
      <Pelouse vertical={vertical} />
      {places.map((p) => {
        const j = p.joueurs[0];
        if (!j) return null;
        const pos = vertical
          ? { left: `${12 + p.y * 0.76}%`, top: `${7 + (100 - p.x) * 0.84}%` }
          : { left: `${3 + p.x * 0.94}%`, top: `${12 + p.y * 0.76}%` };
        return (
          <Link
            key={p.cle}
            href={lienFiche(j, saison)}
            title={`${j.joueur}, ${t.postes.labels[p.poste as keyof typeof t.postes.labels]}, ${j.equipe}`}
            style={pos}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-[84px] md:w-[116px] text-center leading-tight rounded [text-shadow:0_0_4px_var(--color-pitch),0_0_4px_var(--color-pitch),0_0_4px_var(--color-pitch)]"
          >
            <Maillot score={j.score} />
            <span className="block font-display text-[1.05rem] md:text-lg font-bold truncate">{nomMaillot(j.joueur)}</span>
            <span className="block text-xs md:text-[0.8rem] text-hero-muted truncate">{j.equipe}</span>
          </Link>
        );
      })}
    </div>
  );
}

// Le terrain est couché sur ordinateur et debout sur mobile. Une seule des
// deux vues est affichée (display: none retire l'autre des lecteurs d'écran).
export function Terrain(props: { places: PlaceOnze[]; saison: string; t: Dictionary }) {
  return (
    <>
      <Vue {...props} vertical={false} />
      <Vue {...props} vertical />
    </>
  );
}

export function Remplacants({ places, saison, t }: { places: PlaceOnze[]; saison: string; t: Dictionary }) {
  const lignes = places.filter((p) => p.joueurs.length > 1);
  if (lignes.length === 0) return null;
  return (
    <div className="border-t border-hero-line/50 pt-5">
      <h2 className="sous-titre mb-3">{t.decouvrir.subs}</h2>
      <dl className="grid grid-cols-2 lg:grid-cols-6 gap-x-6 gap-y-4">
        {lignes.map((p) => (
          <div key={p.cle}>
            <dt className="text-hero-muted text-[0.95rem]">
              {t.postes.labels[p.poste as keyof typeof t.postes.labels]}
            </dt>
            {p.joueurs.slice(1).map((j) => (
              <dd key={j.joueur_id} className="font-semibold">
                <Link href={lienFiche(j, saison)} className="hover:underline inline-block py-0.5">
                  {nomMaillot(j.joueur)} <span className="text-accent">{formatNumber(j.score, 0)}</span>
                </Link>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}
