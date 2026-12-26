"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";

/** Liste des saisons d'un joueur ; écrit `param` dans l'URL. */
export function ChoixSaison({ param, valeur, saisons, nom }: { param: string; valeur: string; saisons: string[]; nom: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  return (
    <select
      aria-label={`${t.common.season}, ${nom}`}
      value={valeur}
      onChange={(e) => {
        const p = new URLSearchParams(searchParams.toString());
        p.set(param, e.target.value);
        router.push(`${pathname}?${p}`, { scroll: false });
      }}
      className="champ champ-hero !w-auto lg:col-span-2"
    >
      {saisons.map((s) => <option key={s} value={s}>{t.common.season} {s}</option>)}
    </select>
  );
}
