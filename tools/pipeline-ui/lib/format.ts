const JOUR = 86_400_000;

const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function jour(date: string, maintenant: number): string {
  const debutJour = (n: number) => new Date(n).setHours(0, 0, 0, 0);
  // round : un changement d'heure donne un jour de 23 ou 25 heures.
  const ecart = Math.round((debutJour(maintenant) - debutJour(new Date(date).getTime())) / JOUR);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "hier";
  return new Date(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export const jourHeure = (date: string, maintenant: number) => `${jour(date, maintenant)} à ${heure(new Date(date))}`;

export function formatDuree(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}
