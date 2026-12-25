// Rang sur 100 au poste. Sous 50, la barre change de couleur ; le nombre
// reste affiché, la couleur ne porte donc jamais seule l'information.
export function PctBars({
  metrics,
  title,
}: {
  metrics: Record<string, number | null | undefined>;
  title?: string;
}) {
  const entries = Object.entries(metrics).filter(([, v]) => v != null) as [string, number][];
  if (entries.length === 0) return null;

  return (
    <section>
      {title && <h3 className="sous-titre mb-3">{title}</h3>}
      <dl className="flex flex-col gap-3">
        {entries.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_34px] gap-3 items-center">
            <dt className="font-semibold leading-tight">{label}</dt>
            <span aria-hidden className="h-3.5 rounded-[3px] bg-track overflow-hidden">
              <span
                className={`block h-full rounded-[3px] ${value >= 50 ? "bg-primary" : "bg-versus"}`}
                style={{ width: `${value}%` }}
              />
            </span>
            <dd className="font-bold text-right tabular-nums">{Math.round(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
