import Link from "next/link";
import { getDateDonnees } from "@/lib/queries/referentiels";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";

export async function Pied() {
  const [locale, jour] = await Promise.all([getLocale(), getDateDonnees()]);
  const t = getDictionary(locale);
  const date = jour && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${jour}T00:00:00Z`));
  return (
    <footer className="wrap pb-24 md:pb-8 text-text-muted">
      {date && <span className="mr-5">{interpolate(t.common.dataDate, { date })}</span>}
      <Link href="/methode" className="underline">{t.score.pageTitle}</Link>
      <p className="mt-2 font-semibold text-text">{t.pied.madeBy}</p>
    </footer>
  );
}
