import type { Famille } from "@/lib/empreinte";

const [CENTRE, BORD] = [92, 300]; // rayons du dessin, dans un repère de 600
const PISTE = "#2b4186";

/** Dessin de l'empreinte. Sert aux images (styles en ligne, texte hors du SVG)
 *  et aux pages. `noms` : libellé de chaque part, si la place le permet. */
export function Empreinte({
  familles, taille, score, legende, noms,
}: {
  familles: Famille[];
  taille: number;
  score: string;
  legende: string;
  noms?: (stat: string) => string;
}) {
  const parts = familles.flatMap((f) => f.parts.map((p) => ({ ...p, couleur: f.couleur })));
  const pas = (2 * Math.PI) / parts.length;
  const demi = noms ? 372 : 304; // de la place autour pour les libellés
  const echelle = taille / (2 * demi);
  const point = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;

  return (
    <div style={{ display: "flex", position: "relative", alignItems: "center", justifyContent: "center", width: taille, height: taille }}>
      <svg width={taille} height={taille} viewBox={`${-demi} ${-demi} ${2 * demi} ${2 * demi}`} aria-hidden>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <circle key={k} r={CENTRE + (BORD - CENTRE) * k} fill="none" stroke={PISTE} strokeWidth="2" />
        ))}
        {parts.map((p, i) => {
          const [a, b] = [i * pas - Math.PI / 2 + 0.035, (i + 1) * pas - Math.PI / 2 - 0.035];
          const r = CENTRE + (BORD - CENTRE) * (Math.max(p.rang, 2) / 100);
          const large = b - a > Math.PI ? 1 : 0;
          return (
            <path
              key={p.stat}
              fill={p.couleur}
              d={`M${point(CENTRE, a)} L${point(r, a)} A${r} ${r} 0 ${large} 1 ${point(r, b)} L${point(CENTRE, b)} A${CENTRE} ${CENTRE} 0 ${large} 0 ${point(CENTRE, a)} Z`}
            />
          );
        })}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
        <div style={{ fontSize: 118 * echelle, fontWeight: 700, lineHeight: 0.9 }}>{score}</div>
        <div style={{ fontSize: 26 * echelle, color: "#dbe3f7" }}>{legende}</div>
      </div>
      {noms && parts.map((p, i) => {
        const a = (i + 0.5) * pas - Math.PI / 2;
        const [x, y] = [taille / 2 + 322 * echelle * Math.cos(a), taille / 2 + 322 * echelle * Math.sin(a)];
        const [l, h] = [260, 40];
        const cote = Math.abs(Math.cos(a)) < 0.35 ? "center" : Math.cos(a) > 0 ? "flex-start" : "flex-end";
        return (
          <div
            key={p.stat}
            style={{
              display: "flex", position: "absolute", width: l, height: h, alignItems: "center", justifyContent: cote,
              top: y - h / 2, left: cote === "center" ? x - l / 2 : cote === "flex-start" ? x : x - l,
              fontSize: 34, color: "#dbe3f7",
            }}
          >
            {noms(p.stat)}
          </div>
        );
      })}
    </div>
  );
}
