import { formatNumber } from "@/lib/format";

export function Score({ valeur, decimales = 0, locale }: { valeur: number | null | undefined; decimales?: number; locale?: string }) {
  if (valeur == null) return <span className="text-text-muted">—</span>;
  return <span className="score">{formatNumber(valeur, decimales, locale)}</span>;
}
