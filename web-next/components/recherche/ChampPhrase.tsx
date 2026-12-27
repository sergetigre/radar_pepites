import Form from "next/form";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Recherche en une phrase : /recherche la traduit en critères (lib/phrase.ts). */
export function ChampPhrase({ valeur, etroit = false, t }: { valeur?: string; etroit?: boolean; t: Dictionary }) {
  return (
    <Form action="/recherche" className={`flex flex-wrap gap-2.5 w-full max-w-[760px] ${etroit ? "" : "sm:flex-nowrap"}`}>
      <input
        key={valeur}
        name="phrase"
        defaultValue={valeur}
        required
        maxLength={300}
        autoComplete="off"
        enterKeyHint="search"
        aria-label={t.phrase.label}
        placeholder={t.phrase.example}
        className="champ champ-hero"
      />
      <button type="submit" className="btn btn-accent">
        <Icon name="search" size={20} />
        {t.recherche.search}
      </button>
    </Form>
  );
}
