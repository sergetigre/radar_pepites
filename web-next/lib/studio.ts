import { formatNumber, formatValeur, moisAnnee } from "@/lib/format";
import fr from "@/lib/i18n/dictionaries/fr";
import type { Dossier, Fort } from "@/lib/queries/dossier";
import type { Sujet } from "@/lib/vedette";

// Textes du studio LinkedIn, en français seulement : une page privée, et des
// publications écrites en français par le propriétaire du site.

export const NOM_SUJET: Record<Sujet, string> = {
  profil: "Le profil et le Score",
  forme: "La courbe de forme",
  remplacants: "Trouver un remplaçant",
  ressemble: "À qui il ressemble",
  affaire: "Les bonnes affaires",
  recherche: "La recherche en une phrase",
  match: "Les prochains matchs",
};

const PLURIEL: Record<string, string> = {
  FW: "avants-centres", LW: "ailiers gauches", RW: "ailiers droits", AM: "milieux offensifs", CM: "milieux centraux",
  DM: "milieux défensifs", CB: "défenseurs centraux", LB: "latéraux gauches", RB: "latéraux droits", GK: "gardiens",
  MF: "milieux", DF: "défenseurs",
};

export const nomPoste = (poste: string) => (fr.postes.labels[poste as keyof typeof fr.postes.labels] ?? poste).replace(/ \(.*/, "");
export const postePluriel = (poste: string) => PLURIEL[poste] ?? "joueurs de son poste";
export const nomStat = (stat: string) => fr.metrics[stat as keyof typeof fr.metrics] ?? stat;
export const valeurStat = (f: Fort) => (f.stat.endsWith("_pct") ? `${formatNumber(f.valeur, 0, "fr")} %` : formatNumber(f.valeur, 2, "fr"));
export const note = (v: number) => formatNumber(v, 1, "fr");
export const euros = (v: number | null) => formatValeur(v, "fr");
export const jourCourt = (ms: number) =>
  new Intl.DateTimeFormat("fr", { day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(ms);
export const jourLong = (ms: number) =>
  new Intl.DateTimeFormat("fr", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(ms);
export const place = (d: Dossier) => (d.rang === null ? null : `N° ${d.rang} des ${postePluriel(d.poste)} de 23 ans et moins`);
export const moyenne = (d: Dossier) => d.notes.reduce((s, n) => s + n.note, 0) / d.notes.length;

const liste = (lignes: string[]) => lignes.map((l) => `• ${l}`).join("\n");

/** Accroche, corps, et phrase qui présente la fonction de l'appli. */
function texteSujet(d: Dossier, sujet: Sujet): [string, string, string] {
  const qui = `${d.nom}, ${d.age} ans, ${d.equipe}`;
  const forts = liste(d.forts.slice(0, 3).map((f) => `${nomStat(f.stat)} : ${valeurStat(f)}, rang ${Math.round(f.rang)} sur 100 à son poste`));
  const classement = place(d) ? ` ${place(d)}, sur 10 championnats.` : "";
  switch (sujet) {
    case "profil":
      return [
        `${d.nom} a ${d.age} ans et un Score Pépite de ${Math.round(d.score ?? 0)} sur 100.`,
        `${nomPoste(d.poste)}, ${d.equipe}.${classement}` + (forts ? `\n\nCe qui le distingue :\n${forts}` : ""),
        "Dans RadarPépites, chaque joueur a son empreinte : plus une barre est longue, mieux il se classe à son poste. Ses qualités se voient en un coup d'œil.",
      ];
    case "forme":
      return [
        `${note(moyenne(d))} de moyenne sur ses ${d.notes.length} derniers matchs : ${d.nom} est-il en forme ?`,
        `${qui}. Ses notes, match après match :\n${liste(d.notes.map((n) => `${jourCourt(n.debut)} contre ${n.adversaire} : ${note(n.note)}`))}`,
        "Une saison entière cache les bonnes et les mauvaises périodes. La courbe de forme de RadarPépites les montre pour chaque joueur, et on peut chercher seulement ceux qui sont en forme.",
      ];
    case "remplacants":
      return [
        `${d.nom} vaut ${euros(d.valeur)}. Trop cher ? Voici ${d.remplacants.length > 1 ? `${d.remplacants.length} profils proches` : "un profil proche"}, pour bien moins.`,
        (d.contrat ? `Son contrat se termine en ${moisAnnee(d.contrat, "fr")}. Les profils les plus proches :\n` : "") +
          liste(d.remplacants.map((r) => `${r.joueur}, ${r.age} ans, ${r.equipe} : ${euros(r.valeur_marchande)}, ${Math.round(r.ressemblance)} % de ressemblance`)),
        "RadarPépites compare les statistiques utiles au poste, puis filtre par budget, par âge ou par championnat.",
      ];
    case "ressemble":
      return [
        `À qui ressemble ${d.nom} ? Les chiffres ont une réponse.`,
        `${qui}. Les joueurs confirmés dont les statistiques sont les plus proches :\n${liste(d.confirmes.map((r) => `${r.joueur}, ${r.equipe} : ${Math.round(r.ressemblance)} % de ressemblance`))}`,
        "Cette comparaison est sur la fiche de chaque joueur de 23 ans et moins dans RadarPépites. Elle ne prédit pas une carrière, elle décrit un style de jeu.",
      ];
    case "affaire":
      return [
        `${euros(d.valeur)} pour ${d.nom} : et si le marché passait à côté ?`,
        `${qui}. Les jeunes du même secteur de jeu et du même niveau valent autour de ${euros(d.reference)}.${classement}` + (forts ? `\n\n${forts}` : ""),
        "La page Bonnes affaires de RadarPépites repère les jeunes estimés au moins deux fois moins cher que ceux de leur niveau.",
      ];
    case "recherche":
      return [
        `« ${d.recherche.phrase}. » J'ai écrit cette phrase, et ${d.nom} est apparu.`,
        `Les premiers résultats :\n${liste(d.recherche.joueurs.map((j) => `${j.joueur}, ${j.age} ans, ${j.equipes}, ${euros(j.valeur_marchande)}`))}`,
        "Pas de formulaire à remplir : on décrit le joueur que l'on cherche, et RadarPépites trouve ceux qui correspondent.",
      ];
    case "match": {
      const [m] = d.matchs;
      return [
        `${d.nom}, à suivre ${jourLong(m.debut)}.`,
        `${d.equipe} ${m.a_domicile ? "reçoit" : "se déplace à"} ${m.adversaire}.${classement}` + (forts ? `\n\nCe qu'il faut regarder :\n${forts}` : ""),
        "RadarPépites affiche les prochains matchs de chaque joueur : pratique pour savoir qui regarder ce week-end.",
      ];
    }
  }
}

/** Publication prête à relire. Le lien va en commentaire. */
export function brouillon(d: Dossier, sujet: Sujet): string {
  const [accroche, corps, appli] = texteSujet(d, sujet);
  return [
    accroche,
    corps,
    appli,
    "L'appli est gratuite et sans inscription, le lien est en commentaire.\n\nQuel joueur veux-tu voir passer au radar ?",
    "#football #data #scouting",
  ].join("\n\n");
}
