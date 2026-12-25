"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import { STATS, type Tri } from "@/lib/recherche";

export function TriRecherche({ url, tri }: { url: string; tri: Tri }) {
  const router = useRouter();
  const tr = useI18n().t.recherche;
  return (
    <label className="flex items-center gap-2 text-xs text-text-muted">
      {tr.sortBy}
      <select
        value={tri}
        onChange={(e) => {
          const p = new URLSearchParams(url);
          p.set("tri", e.target.value);
          p.delete("page");
          router.push(`/recherche?${p}`, { scroll: false });
        }}
        className="bg-card border border-border rounded-lg px-2 py-1.5 text-sm text-text"
      >
        <option value="score">{tr.sortScore}</option>
        <option value="valeur_asc">{tr.sortValueAsc}</option>
        <option value="valeur_desc">{tr.sortValueDesc}</option>
        <option value="age">{tr.sortAge}</option>
        <option value="minutes">{tr.sortMinutes}</option>
        {STATS.map((s) => (
          <option key={s} value={s}>{tr.statLabels[s]}</option>
        ))}
      </select>
    </label>
  );
}
