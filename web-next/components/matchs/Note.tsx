import { formatNumber } from "@/lib/format";

/** Note Sofascore du match : verte dès 7,5, orangée sous 6,3. */
export function Note({ valeur, locale }: { valeur: number | null; locale: string }) {
  const lue = valeur === null ? null : Math.round(valeur * 10) / 10; // la couleur suit le chiffre affiché
  const couleur = lue === null ? null : lue >= 7.5 ? "var(--color-good)" : lue < 6.3 ? "var(--color-versus)" : null;
  return (
    <b
      className="inline-block min-w-[42px] rounded-[5px] px-1.5 py-0.5 text-center"
      style={couleur ? { background: `color-mix(in srgb, ${couleur} 26%, transparent)` } : undefined}
    >
      {formatNumber(lue, 1, locale)}
    </b>
  );
}
