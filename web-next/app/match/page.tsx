import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Note } from "@/components/matchs/Note";
import { SafeImg } from "@/components/ui/SafeImg";
import { lienFiche } from "@/lib/fiche";
import { getParam } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";
import { teamLogoUrl } from "@/lib/media";
import { getMatch } from "@/lib/queries/matchs";

type Params = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const lireId = async (searchParams: Params["searchParams"]) => {
  const id = Number(getParam(await searchParams, "id"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

export async function generateMetadata({ searchParams }: Params): Promise<Metadata> {
  const id = await lireId(searchParams);
  const match = id && (await getMatch(id))?.match;
  return match
    ? { title: `${match.domicile} ${match.buts_domicile}-${match.buts_exterieur} ${match.exterieur}, RadarPépites`, alternates: { canonical: `/match?id=${id}` } }
    : {};
}

// Un match : ce que chaque joueur y a fait.
export default async function MatchPage({ searchParams }: Params) {
  const [id, locale] = await Promise.all([lireId(searchParams), getLocale()]);
  if (id === null) redirect("/matchs");
  const t = getDictionary(locale);
  const tm = t.matchs;
  const trouve = await getMatch(id);
  if (!trouve) return <p className="wrap pt-10 text-lg">{tm.unknown}</p>;
  const { match: m, joueurs } = trouve;
  const date = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

  const equipes = [
    { id: m.domicile_id, nom: m.domicile, buts: m.buts_domicile, joueurs: joueurs.filter((j) => j.a_domicile) },
    { id: m.exterieur_id, nom: m.exterieur, buts: m.buts_exterieur, joueurs: joueurs.filter((j) => !j.a_domicile) },
  ];

  return (
    <>
      <section className="hero">
        <div className="wrap py-7">
          <p className="text-hero-muted">
            {date.format(m.debut)}, {m.ligue}{m.journee !== null && `, ${tm.round} ${m.journee}`}
          </p>
          <h1 className="mt-3 max-w-[760px] font-display font-bold text-[2rem] md:text-[2.7rem] leading-tight">
            {equipes.map((e) => (
              <span key={e.id} className="flex items-center gap-4">
                <SafeImg src={teamLogoUrl(e.id)} className="w-9 h-9 object-contain" />
                <span className="flex-1 min-w-0">{e.nom}</span>
                <span className="tabular-nums">{e.buts}</span>
              </span>
            ))}
          </h1>
        </div>
      </section>
      <div className="wrap pt-8 flex flex-col gap-10">
        {equipes.map((e) => (
          <section key={e.id}>
            <h2 className="titre mb-3">
              <Link href={`/club?id=${e.id}`} className="hover:underline">{e.nom}</Link>
            </h2>
            <div className="relative overflow-x-auto">
              <table className="tableau tabular-nums">
                <thead>
                  <tr>
                    <th scope="col">{tm.player}</th>
                    <th scope="col">{t.progression.colMinutes}</th>
                    <th scope="col">{t.fiche.goals}</th>
                    <th scope="col">{t.fiche.assists}</th>
                    <th scope="col">xG</th>
                    <th scope="col">{tm.shots}</th>
                    <th scope="col">Key Passes</th>
                    <th scope="col">Dribbles</th>
                    <th scope="col">{tm.tackles}</th>
                    <th scope="col">Interceptions</th>
                    <th scope="col">{tm.saves}</th>
                    <th scope="col">{tm.rating}</th>
                  </tr>
                </thead>
                <tbody>
                  {e.joueurs.map((j) => (
                    <tr key={j.joueur_id}>
                      <td className="min-w-[165px]">
                        {j.poste_id
                          ? <Link href={lienFiche(j, m.saison)} className="font-semibold hover:underline">{j.nom}</Link>
                          : <span className="font-semibold">{j.nom}</span>}
                        {!j.titulaire && <span className="block text-[0.93rem] text-text-muted">{tm.substitute}</span>}
                      </td>
                      <td>{j.minutes}</td>
                      {[j.buts, j.passes_dec, j.xg, j.tirs, j.passes_cles, j.dribbles, j.tacles, j.interceptions, j.arrets].map((v, i) => (
                        <td key={i} className={v ? "font-semibold" : "text-text-muted"}>{i === 2 ? formatNumber(v, 2, locale) : v}</td>
                      ))}
                      <td><Note valeur={j.note} locale={locale} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        <p><Link href="/matchs" className="font-bold text-primary underline">{tm.back}</Link></p>
      </div>
    </>
  );
}
