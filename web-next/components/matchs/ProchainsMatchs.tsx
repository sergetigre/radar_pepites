import { SafeImg } from "@/components/ui/SafeImg";
import { interpolate, type Dictionary } from "@/lib/i18n/dictionaries";
import { teamLogoUrl } from "@/lib/media";
import type { ProchainMatch } from "@/lib/queries/calendrier";

/** « sam. 2 janv. 21:00 ». Heure de Paris, précisée hors du site français. */
export function dateMatch(debut: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    timeZone: "Europe/Paris", ...(locale === "fr" ? {} : { timeZoneName: "short" }),
  }).format(debut);
}

/** Les prochains matchs d'un club. Rien s'il n'y en a pas. */
export function ProchainsMatchs({ matchs, locale, t }: { matchs: ProchainMatch[]; locale: string; t: Dictionary }) {
  if (matchs.length === 0) return null;
  return (
    <section className="border-t border-border mt-8 pt-7">
      <h2 className="titre mb-3">{t.calendrier.title}</h2>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {matchs.map((m) => (
          <li key={m.match_id} className="bg-card border border-border rounded-lg p-4">
            <span className="block text-[0.93rem] text-text-muted">
              {dateMatch(m.debut, locale)}
              {m.journee !== null && `, ${t.matchs.round} ${m.journee}`}
            </span>
            <b className="block mt-1.5 text-[1.05rem]">
              <SafeImg src={teamLogoUrl(m.adversaire_id)} className="club-logo" /> {interpolate(t.pepites.against, { team: m.adversaire })}
            </b>
            <span className="block">{m.a_domicile ? t.matchs.home : t.matchs.away}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
