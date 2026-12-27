import { C } from "@/components/image/cadre";
import { Empreinte } from "@/components/image/Empreinte";
import fr from "@/lib/i18n/dictionaries/fr";
import type { Dossier } from "@/lib/queries/dossier";
import { euros, jourCourt, jourLong, moyenne, nomPoste, nomStat, note, place, postePluriel, valeurStat } from "@/lib/studio";
import type { Sujet } from "@/lib/vedette";

// Pages du carrousel LinkedIn (1080 × 1350), dessinées côté serveur : styles en
// ligne, et `display: flex` sur tout bloc à plusieurs enfants. Ni photo ni
// joueur dessiné : les droits des photos ne nous appartiennent pas.
export type Page = { cle: string; legende: string; contenu: React.ReactElement };

const LARGEUR = 968;
const colonne = { display: "flex", flexDirection: "column" } as const;
const coupe = { overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" } as const;

function Cadre({ titre, texte, children }: { titre: string; texte?: string; children: React.ReactNode }) {
  return (
    <div style={{ ...colonne, flex: 1, padding: "64px 56px 0" }}>
      <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 0.98 }}>{titre}</div>
      {texte && <div style={{ fontSize: 44, color: C.clair, lineHeight: 1.15, marginTop: 16 }}>{texte}</div>}
      {children}
    </div>
  );
}

const centre = { display: "flex", flex: 1, alignItems: "center", justifyContent: "center" } as const;

function Couverture({ d }: { d: Dossier }) {
  const [prenom, ...reste] = d.nom.split(" ");
  const nom = reste.join(" ");
  const long = Math.max(prenom.length, nom.length);
  return (
    <div style={{ ...colonne, flex: 1, padding: "56px 56px 0" }}>
      <div style={{ ...colonne, fontSize: long > 19 ? 92 : long > 14 ? 116 : 146, fontWeight: 700, lineHeight: 0.92 }}>
        <div>{prenom}</div>
        {nom && <div>{nom}</div>}
      </div>
      <div style={{ fontSize: 46, color: C.clair, marginTop: 18, ...coupe }}>{`${nomPoste(d.poste)}, ${d.age} ans, ${d.equipe}`}</div>
      <div style={centre}>
        <Empreinte familles={d.familles} taille={690} score={d.score === null ? "–" : String(Math.round(d.score))} legende="Score Pépite" />
      </div>
      {place(d) && (
        <div style={{ display: "flex", justifyContent: "center", color: C.accent, fontSize: 50, fontWeight: 700, marginBottom: 34 }}>{place(d)}</div>
      )}
    </div>
  );
}

function Profil({ d }: { d: Dossier }) {
  return (
    <Cadre titre="Chaque joueur a son empreinte" texte={`Plus la barre est longue, mieux il se classe parmi les ${postePluriel(d.poste)}.`}>
      <div style={centre}>
        <Empreinte familles={d.familles} taille={820} score={d.score === null ? "–" : String(Math.round(d.score))} legende="Score Pépite" noms={(s) => nomStat(s).replace("/90", "").replace("Précision passes", "Passes")} />
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 44, fontSize: 40, marginBottom: 34 }}>
        {d.familles.map((f) => (
          <div key={f.cle} style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 34, height: 34, borderRadius: 8, background: f.couleur }} />
            {fr.vedette[f.cle]}
          </div>
        ))}
      </div>
    </Cadre>
  );
}

function Forts({ d }: { d: Dossier }) {
  return (
    <Cadre titre="Ce qu'il fait mieux que les autres" texte={`Rang sur 100 parmi les ${postePluriel(d.poste)}, saison ${d.saison}.`}>
      <div style={{ ...colonne, flex: 1, justifyContent: "center", gap: 46 }}>
        {d.forts.map((f) => (
          <div key={f.stat} style={{ ...colonne, gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 50 }}>
              <div>{nomStat(f.stat)}</div>
              <div style={{ fontWeight: 700 }}>{valeurStat(f)}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
              <div style={{ display: "flex", flex: 1, height: 28, borderRadius: 14, background: C.piste }}>
                <div style={{ width: `${f.rang}%`, height: 28, borderRadius: 14, background: C.accent }} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", width: 70, fontSize: 46, fontWeight: 700, color: C.accent }}>{String(Math.round(f.rang))}</div>
            </div>
          </div>
        ))}
      </div>
    </Cadre>
  );
}

function Forme({ d }: { d: Dossier }) {
  const H = 620;
  const notes = d.notes.map((n) => n.note);
  const [bas, haut] = [Math.floor(Math.min(...notes, 6.5)), Math.min(10, Math.ceil(Math.max(...notes, 7.5) + 0.2))];
  const x = (i: number) => 110 + (i * (LARGEUR - 200)) / (notes.length - 1);
  const y = (v: number) => H - 30 - ((v - bas) / (haut - bas)) * (H - 130);
  return (
    <Cadre titre="La forme, match après match" texte={`Note moyenne de ${note(moyenne(d))} sur ses ${notes.length} derniers matchs.`}>
      <div style={{ ...centre, flexDirection: "column" }}>
        <div style={{ display: "flex", position: "relative", width: LARGEUR, height: H }}>
          <svg width={LARGEUR} height={H} viewBox={`0 0 ${LARGEUR} ${H}`}>
            {Array.from({ length: haut - bas + 1 }, (_, i) => (
              <path key={i} d={`M50 ${y(bas + i)} H${LARGEUR}`} stroke={C.piste} strokeWidth="2" />
            ))}
            <path d={notes.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ")} fill="none" stroke={C.accent} strokeWidth="7" strokeLinejoin="round" />
            {notes.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="14" fill={C.accent} />)}
          </svg>
          {Array.from({ length: haut - bas + 1 }, (_, i) => (
            <div key={i} style={{ display: "flex", position: "absolute", left: 0, top: y(bas + i) - 20, fontSize: 32, color: C.clair }}>{String(bas + i)}</div>
          ))}
          {notes.map((v, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "center", position: "absolute", width: 140, left: x(i) - 70, top: y(v) - 82, fontSize: 54, fontWeight: 700 }}>{note(v)}</div>
          ))}
        </div>
        <div style={{ display: "flex", position: "relative", width: LARGEUR, height: 110, marginTop: 14 }}>
          {d.notes.map((n, i) => (
            <div key={i} style={{ ...colonne, alignItems: "center", position: "absolute", width: 176, left: x(i) - 88 }}>
              <div style={{ fontSize: 34 }}>{jourCourt(n.debut)}</div>
              <div style={{ fontSize: 28, color: C.clair, maxWidth: 172, ...coupe }}>{n.adversaire}</div>
            </div>
          ))}
        </div>
      </div>
    </Cadre>
  );
}

function Profils({ joueurs, chiffre }: { joueurs: { nom: string; detail: string; droite: string; sous: string }[]; chiffre: string }) {
  return (
    <div style={{ ...colonne, flex: 1, justifyContent: "center" }}>
      {joueurs.map((j) => (
        <div key={j.nom + j.detail} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `3px solid ${C.piste}`, padding: "44px 0" }}>
          <div style={{ ...colonne, width: 640 }}>
            <div style={{ fontSize: j.nom.length > 20 ? 50 : 64, fontWeight: 700, lineHeight: 1 }}>{j.nom}</div>
            <div style={{ fontSize: 36, color: C.clair, marginTop: 10, maxWidth: 630, ...coupe }}>{j.detail}</div>
          </div>
          <div style={{ ...colonne, alignItems: "flex-end" }}>
            <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 0.95, color: chiffre }}>{j.droite}</div>
            <div style={{ fontSize: 34, color: C.clair, marginTop: 8 }}>{j.sous}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Affaire({ d }: { d: Dossier }) {
  const reference = d.reference ?? 0;
  const barre = (nom: string, valeur: number, couleur: string) => (
    <div style={{ ...colonne, gap: 18 }}>
      <div style={{ fontSize: 46 }}>{nom}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ width: Math.max(14, (valeur / reference) * 640), height: 96, borderRadius: 14, background: couleur }} />
        <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1 }}>{euros(valeur)}</div>
      </div>
    </div>
  );
  return (
    <Cadre titre="Une bonne affaire ?" texte="RadarPépites compare son prix à celui des jeunes du même niveau.">
      <div style={{ ...colonne, flex: 1, justifyContent: "center", gap: 74 }}>
        {barre(d.nom, d.valeur ?? 0, C.accent)}
        {barre("Jeunes de même niveau, même secteur de jeu", reference, "#8fb0ff")}
      </div>
    </Cadre>
  );
}

function Match({ d }: { d: Dossier }) {
  const [m] = d.matchs;
  return (
    <Cadre titre="Le match à ne pas manquer" texte={jourLong(m.debut)}>
      <div style={{ ...colonne, flex: 1, justifyContent: "center", gap: 34 }}>
        {[m.a_domicile ? d.equipe : m.adversaire, m.a_domicile ? m.adversaire : d.equipe].map((club) => (
          <div key={club} style={{ display: "flex", alignItems: "center", background: C.bandeau, borderRadius: 24, padding: "50px 44px", fontSize: club.length > 20 ? 64 : 88, fontWeight: 700, lineHeight: 1, color: club === d.equipe ? C.accent : "#fff" }}>{club}</div>
        ))}
        {d.matchs.length > 1 && (
          <div style={{ fontSize: 40, color: C.clair }}>
            {`Ensuite : ${d.matchs.slice(1).map((x) => `${x.adversaire} (${jourCourt(x.debut)})`).join(", ")}`}
          </div>
        )}
      </div>
    </Cadre>
  );
}

// Un téléphone avec l'appli : la phrase cherchée, et ses vrais résultats.
function Telephone({ d }: { d: Dossier }) {
  return (
    <div style={{ ...colonne, width: 720, background: "#f5f7fc", color: "#0a1536", border: `14px solid ${C.bandeau}`, borderRadius: 54, overflow: "hidden" }}>
      <div style={{ ...colonne, background: C.fond, color: "#fff", padding: "34px 34px 38px", gap: 22 }}>
        <div style={{ fontSize: 38, fontWeight: 700 }}>RadarPépites</div>
        <div style={{ display: "flex", background: "#fff", color: "#0a1536", borderRadius: 14, padding: "20px 22px", fontSize: 32, lineHeight: 1.15 }}>{d.recherche.phrase}</div>
      </div>
      {d.recherche.joueurs.map((j, i) => (
        <div key={j.joueur_id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "17px 34px", borderTop: i ? "2px solid #dbe3f7" : "none", background: j.joueur_id === d.id ? C.accent : "#f5f7fc" }}>
          <div style={{ ...colonne, width: 500 }}>
            <div style={{ fontSize: 38, fontWeight: 700, lineHeight: 1.1, maxWidth: 490, ...coupe }}>{j.joueur}</div>
            <div style={{ fontSize: 28, maxWidth: 490, ...coupe }}>{`${j.age} ans, ${j.equipes}`}</div>
          </div>
          <div style={{ fontSize: 52, fontWeight: 700 }}>{j.score === null ? "–" : String(Math.round(j.score))}</div>
        </div>
      ))}
    </div>
  );
}

const Recherche = ({ d }: { d: Dossier }) => (
  <Cadre titre="Une phrase suffit" texte="Décris le joueur que tu cherches, l'appli le trouve.">
    <div style={centre}><Telephone d={d} /></div>
  </Cadre>
);

function Fin({ d }: { d: Dossier }) {
  return (
    <Cadre titre="À toi de chercher" texte="Choisis un poste, un âge, un budget.">
      <div style={centre}><Telephone d={d} /></div>
      <div style={{ display: "flex", justifyContent: "center", color: C.accent, fontSize: 54, fontWeight: 700, marginBottom: 34 }}>radarpepites.vercel.app</div>
    </Cadre>
  );
}

function pageSujet(d: Dossier, sujet: Sujet): Page {
  const legende = "Joueur en vedette";
  const page = (contenu: React.ReactElement, l = legende): Page => ({ cle: sujet, legende: l, contenu });
  switch (sujet) {
    case "profil": return page(<Profil d={d} />, "Son empreinte");
    case "forme": return page(<Forme d={d} />, "Courbe de forme");
    case "affaire": return page(<Affaire d={d} />, "Bonnes affaires");
    case "match": return page(<Match d={d} />, "Prochains matchs");
    case "recherche": return page(<Recherche d={d} />, "Recherche en une phrase");
    case "remplacants": return page(
      <Cadre titre={`${euros(d.valeur)}, trop cher ?`} texte="RadarPépites trouve des profils proches, moins chers.">
        <Profils chiffre={C.accent} joueurs={d.remplacants.map((r) => ({ nom: r.joueur, detail: `${r.age} ans, ${r.equipe}`, droite: euros(r.valeur_marchande), sous: `${Math.round(r.ressemblance)} % de ressemblance` }))} />
      </Cadre>, "Trouver un remplaçant");
    case "ressemble": return page(
      <Cadre titre="À qui ressemble-t-il ?" texte="Les joueurs confirmés au style le plus proche, selon leurs statistiques.">
        <Profils chiffre={C.accent} joueurs={d.confirmes.map((r) => ({ nom: r.joueur, detail: `${r.age} ans, ${r.equipe}`, droite: `${Math.round(r.ressemblance)} %`, sous: "de ressemblance" }))} />
      </Cadre>, "À qui il ressemble");
  }
}

/** Couverture, empreinte, points forts, forme si elle est connue, la fonction à
 *  montrer (un remplaçant à défaut), puis l'invitation. Six pages au plus. */
export function pagesCarrousel(d: Dossier, sujet: Sujet, possibles: Sujet[]): Page[] {
  const milieu = [
    ...(["profil"] as const),
    ...(d.forts.length > 0 ? (["forts"] as const) : []),
    ...(possibles.includes("forme") ? (["forme"] as const) : []),
    ...(sujet !== "profil" && sujet !== "forme" ? [sujet] : possibles.includes("remplacants") ? (["remplacants"] as const) : []),
  ];
  return [
    { cle: "couverture", legende: "Joueur en vedette", contenu: <Couverture d={d} /> },
    ...milieu.map((m) => (m === "forts" ? { cle: "forts", legende: "Ses points forts", contenu: <Forts d={d} /> } : pageSujet(d, m))),
    // La recherche a déjà montré le téléphone.
    ...(sujet === "recherche" ? [] : [{ cle: "fin", legende: "Lien en commentaire", contenu: <Fin d={d} /> }]),
  ];
}
