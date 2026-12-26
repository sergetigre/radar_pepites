"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import { STATS, type Tri } from "@/lib/recherche";

export function TriRecherche({ url, tri, matchs }: { url: string; tri: Tri; matchs: boolean }) {
  const router = useRouter();
  const tr = useI18n().t.recherche;
  return (
    <label className="flex items-center gap-2 font-semibold whitespace-nowrap">
      {tr.sortBy}
      <select
        value={tri}
        onChange={(e) => {
          const p = new URLSearchParams(url);
          p.set("tri", e.target.value);
          p.delete("page");
          router.push(`/recherche?${p}`, { scroll: false });
        }}
        className="champ !w-auto font-normal"
      >
        <option value="score">{tr.sortScore}</option>
        <option value="valeur_asc">{tr.sortValueAsc}</option>
        <option value="valeur_desc">{tr.sortValueDesc}</option>
        <option value="age">{tr.sortAge}</option>
        <option value="minutes">{tr.sortMinutes}</option>
        {(matchs || tri === "forme") && <option value="forme">{tr.sortForm}</option>}
        {STATS.map((s) => (
          <option key={s} value={s}>{tr.statLabels[s]}</option>
        ))}
      </select>
    </label>
  );
}
