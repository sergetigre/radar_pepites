// Rang sur 100 des stats secondaires au poste : volontairement en gris, pour
// laisser les couleurs aux stats qui comptent (StatsCles).
export function PctBars({ metrics, title }: { metrics: [string, number][]; title: string }) {
  if (metrics.length === 0) return null;

  return (
    <section>
      <h2 className="sous-titre mb-3">{title}</h2>
      <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-3">
        {metrics.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_34px] gap-3 items-center text-text-muted">
            <dt className="leading-tight">{label}</dt>
            <span aria-hidden className="h-2 rounded-[3px] bg-track overflow-hidden">
              <span className="barre block h-full rounded-[3px] bg-text-muted" style={{ width: `${value}%` }} />
            </span>
            <dd className="text-right tabular-nums">{Math.round(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
