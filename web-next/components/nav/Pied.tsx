import { getDateDonnees } from "@/lib/queries/referentiels";
import { getDictionary, interpolate } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/getLocale";

export async function Pied() {
  const [locale, jour] = await Promise.all([getLocale(), getDateDonnees()]);
  if (!jour) return <div className="pb-24 md:pb-0" />;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${jour}T00:00:00Z`));
  return (
    <footer className="wrap pb-24 md:pb-8 text-text-muted">
      {interpolate(getDictionary(locale).common.dataDate, { date })}
    </footer>
  );
}
