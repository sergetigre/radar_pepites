// Recherche en une phrase : « ailier gauche de moins de 21 ans à moins de
// 10 M€ » -> critères de Recruter. Des règles, pas d'IA : gratuit, immédiat, et
// les critères compris s'affichent, donc une erreur se voit et se corrige.
// Français, anglais et espagnol à la fois : la phrase n'a pas à suivre la
// langue du site.

export type Lieu = { id: string; noms: string[] };

const net = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/\s+/g, " ").trim();
const nombre = (s: string) => Number(s.replace(",", "."));

const MOINS = String.raw`(?:moins de|en dessous de|sous|under|below|less than|younger than|cheaper than|menos de|menor de|menores de|por debajo de)`;
const PLUS = String.raw`(?:plus de|au dessus de|over|above|more than|older than|taller than|mas de|mayor de|mayores de)`;
const MINI = String.raw`(?:au moins|minimum|min|a partir de|at least|from|al menos|minimo|desde)`;
const MAXI = String.raw`(?:au plus|maximum|max|jusqu a|a|up to|at most|como maximo|hasta)`;
const APRES_MAXI = String.raw`(?:maximum|maxi|max|ou moins|et moins|or less|or under|and under|o menos|como maximo)`;
const APRES_MINI = String.raw`(?:minimum|mini|min|ou plus|et plus|or more|and over|o mas|como minimo)`;
const N = String.raw`(\d+(?:[.,]\d+)?)`;

// Du plus précis au plus général : « milieu offensif » avant « milieu ».
const POSTES: [RegExp, string[]][] = [
  [/gardiens?(?: de but)?|goal ?keepers?|keepers?|porteros?/, ["GK"]],
  [/milieux? (?:de terrain )?offensifs?|attacking midfielders?|mediapuntas?|meneurs? de jeu|playmakers?/, ["AM"]],
  [/milieux? (?:de terrain )?(?:defensifs?|centr\w+)|(?:defensive|central) midfielders?|mediocentros?|pivotes?|sentinelles?/, ["CM"]],
  [/(?:ailiers?|extremos?) (?:gauches?|izquierd\w+)|left wingers?/, ["LW"]],
  [/(?:ailiers?|extremos?) (?:droite?s?|derech\w+)|right wingers?/, ["RW"]],
  [/(?:arrieres?|lateral\w*|lateraux) (?:gauches?|izquierd\w+)|left[ -]backs?/, ["LB"]],
  [/(?:arrieres?|lateral\w*|lateraux) (?:droite?s?|derech\w+)|right[ -]backs?/, ["RB"]],
  [/(?:defenseurs?|arrieres?) centr\w+|centrals?|centraux|cent(?:re|er)[ -]?backs?|defensas? central\w*/, ["CB"]],
  [/avants?[ -]centres?|buteurs?|numero 9|strikers?|cent(?:re|er)[ -]forwards?|goal ?scorers?|delanteros? centro|goleador\w*/, ["FW"]],
  [/ailiers?|wingers?|extremos?/, ["LW", "RW"]],
  [/lateral\w*|lateraux|full[ -]?backs?/, ["LB", "RB"]],
  [/defenseurs?|defenders?|defensas?/, ["CB", "LB", "RB", "DF"]],
  [/milieux?|midfielders?|centrocampistas?/, ["CM", "AM", "MF"]],
  [/attaquants?|forwards?|attackers?|delanteros?|atacantes?/, ["FW", "LW", "RW"]],
];

// « Un bon dribbleur » : les meilleurs d'abord.
const QUALITES: [RegExp, string][] = [
  [/dribbleurs?|qui dribblent?|dribblers?|regateador\w*/, "dribbles_p90"],
  [/passeurs? decisifs?|passeurs?|assist\w*|asistent\w*/, "passes_dec_p90"],
  [/createurs?|creatifs?|creators?|creative|creador\w*|creativ\w+/, "key_passes_p90"],
  [/(?:bons? |forts? )?(?:de la tete|dans les airs)|jeu aerien|aerien\w*|(?:good |strong )?in the air|juego aereo/, "duels_aeriens_pct"],
  [/relanceurs?|ball[ -]playing|salida de balon/, "passes_tiers_p90"],
  [/centreurs?|crossers?|centradores?/, "centres_p90"],
  [/recuperateurs?|ball[ -]winn\w+|recuperador\w*/, "recuperations_p90"],
  [/tacleurs?|tacklers?/, "tackles_p90"],
  [/qui marquent?|who scores?|que marcan?/, "buts_p90"],
];

// Nationalités dites par un adjectif : début du mot en fr, en, es.
const GENTILES: Record<string, string> = {
  FRA: "francais|french|frances", ENG: "anglais|english|ingles", ESP: "espagnol|spanish|spaniard|espanol", GER: "allemand|german|aleman",
  ITA: "italien|italian", POR: "portugais|portuguese|portugues", NED: "neerlandais|hollandais|dutch|holandes|neerlandes", BEL: "belge|belgian|belga",
  TUR: "turc|turque|turkish|turco|turca", AUT: "autrichien|austrian|austriac", BRA: "bresilien|brazilian|brasilen", ARG: "argentin|argentine",
  COL: "colombien|colombian", URU: "uruguay", CIV: "ivoirien|ivorian|marfilen", SEN: "senegalais|senegalese|senegales",
  MAR: "marocain|moroccan|marroqui", DZA: "algerien|algerian|argelin", TUN: "tunisien|tunisian|tunecin", CMR: "camerounais|cameroonian|camerunes",
  NGA: "nigerian|nigeriano", GHA: "ghaneen|ghanaian|ghanes", MLI: "malien|malian|maliense", COD: "congolais|congolese|congolen",
  DEN: "danois|danish|danes", SWE: "suedois|swedish|sueco|sueca", NOR: "norvegien|norwegian|noruego|norueg", SUI: "suisse|swiss|suizo|suiza",
  CRO: "croate|croatian|croata", SRB: "serbe|serbian|serbi", POL: "polonais|polish|polac", UKR: "ukrainien|ukrainian|ucranian",
  SCO: "ecossais|scottish|escoces", WAL: "gallois|welsh|gales", IRL: "irlandais|irish|irlandes", USA: "americain|american|estadounidense",
  MEX: "mexicain|mexican", JPN: "japonais|japanese|japones", KOR: "coreen|korean|corean", ECU: "equatorien|ecuadorian|ecuatorian",
};

const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Paramètres de /recherche compris dans la phrase. Vide si rien n'est compris.
 *  Les pays des championnats donnent un championnat après « en » (« en
 *  Espagne »), une nationalité sinon (« espagnol »). */
export function lirePhrase(phrase: string, ligues: Lieu[], pays: Lieu[], saisons: string[]): URLSearchParams {
  const p = new URLSearchParams();
  let reste = ` ${net(phrase.slice(0, 300))} `
    .replace(/(\d)[ ,](?=\d{3}(?!\d))/g, "$1") // 1 000 et 1,000
    .replace(/€ ?(\d)/g, "$1"); // €10m
  // Ce qui est compris est retiré, pour ne pas être lu deux fois.
  const prendre = (motif: string | RegExp): RegExpMatchArray | null => {
    const source = typeof motif === "string" ? motif : motif.source;
    const m = reste.match(new RegExp(String.raw`(?<![\p{L}\d])(?:${source})(?![\p{L}\d])`, "u"));
    if (m) reste = reste.replace(m[0], " | ");
    return m;
  };
  const entier = (cle: string, v: number) => p.set(cle, String(Math.round(v)));

  // Bornes d'une grandeur, dans l'ordre : intervalle, maximum, minimum, valeur seule.
  const bornes = (unite: string, lire: (m: RegExpMatchArray, i: number) => number) => {
    let m = prendre(String.raw`(?:entre|between|de|from) ${N} ?(?:${unite})?(?: ans)? (?:et|a|and|to|y) ${N} ?(?:${unite})`);
    if (m) return { min: lire(m, 1), max: lire(m, 2) };
    let min: number | null = null;
    let max: number | null = null;
    if ((m = prendre(String.raw`${MOINS} ${N} ?(?:${unite})`))) max = -lire(m, 1);
    else if ((m = prendre(String.raw`${N} ?(?:${unite}) ${APRES_MAXI}`) ?? prendre(String.raw`${MAXI} ${N} ?(?:${unite})`))) max = lire(m, 1);
    if ((m = prendre(String.raw`${PLUS} ${N} ?(?:${unite})`))) min = -lire(m, 1);
    else if ((m = prendre(String.raw`${N} ?(?:${unite}) ${APRES_MINI}`) ?? prendre(String.raw`${MINI} ${N} ?(?:${unite})`))) min = lire(m, 1);
    if (min !== null || max !== null) return { min, max };
    m = prendre(String.raw`${N} ?(?:${unite})`);
    return m ? { min: null, max: null, seul: lire(m, 1) } : null;
  };

  const saison = saisons.find((s) => prendre(`${s}|${s.replace("-", "/")}|${s.slice(0, 5)}${s.slice(7)}|${s.slice(0, 4)}/${s.slice(7)}`));
  if (saison) p.set("saison", saison);

  // Contrat avant l'âge et les minutes : « fin de contrat dans 6 mois ».
  const mois = prendre(String.raw`(?:fin de |sous )?(?:contrats?|contracts?|contratos?)[^|]{0,30}? (6|12|18|24) (?:mois|months|meses)`);
  if (mois) p.set("contrat", mois[1]);
  else if (prendre(/(?:en )?fin de contrat|contrat (?:bientot )?(?:fini|termine)|(?:expiring|ending) contract|contract (?:expiring|ending)|(?:fin|final) de contrato/)) p.set("contrat", "12");

  // Un négatif marque une borne stricte : « moins de 21 ans » exclut 21 ans.
  const age = bornes("ans?|years?(?: old)?|yo|y/o|anos?", (m, i) => nombre(m[i]));
  if (age) {
    if (age.seul !== undefined) { entier("age_min", age.seul); entier("age_max", age.seul); }
    if (age.max !== null) entier("age_max", age.max < 0 ? -age.max - 1 : age.max);
    if (age.min !== null) entier("age_min", age.min < 0 ? -age.min + 1 : age.min);
  } else {
    const u = prendre(/(?:u|sub)[ -]?(\d{2})/);
    if (u) entier("age_max", nombre(u[1]));
    // « under 21 » : sans unité, un nombre de cet ordre est un âge.
    const seul = u ? null : prendre(String.raw`${MOINS} (1[6-9]|2\d)(?! ?(?:m|k|€|mill?ion|min))`);
    if (seul) entier("age_max", nombre(seul[1]) - 1);
  }

  const taille = prendre(/1 ?[m.,] ?(\d{2})(?: ?m)?/) ?? prendre(/1(\d{2}) ?cm/);
  if (taille) {
    entier("taille_min", 100 + nombre(taille[1]));
    prendre(String.raw`(?:${PLUS}|${MINI})(?= \|)`);
  } else if (prendre(/grands?(?: gabarits?)?|tall|altos?/)) p.set("taille_min", "185");

  const minutes = bornes("minutes?|mins?|minutos?", (m, i) => nombre(m[i]));
  const jouees = minutes && (minutes.min ?? minutes.seul);
  if (jouees) entier("min_min", Math.abs(jouees));

  const score = prendre(String.raw`(?:score|note|nota)(?: pepite)? (?:de |of )?(?:${PLUS} |${MINI} )?${N}`);
  if (score) p.set("score_min", String(nombre(score[1])));

  const valeur = bornes(String.raw`m ?€|m ?eur\w*|m|millions?(?: d euros?| euros?)?|mill?ones?(?: de euros?)?|k ?€|k|mille euros?|mil euros?`,
    (m, i) => nombre(m[i]) * (/\d ?(?:k|mille? euro)/.test(m[0]) ? 1e3 : 1e6));
  if (valeur) {
    const max = valeur.max ?? valeur.seul ?? null;
    if (max !== null) entier("valeur_max", Math.abs(max));
    if (valeur.min !== null) entier("valeur_min", Math.abs(valeur.min));
  } else if (prendre(/pas chers?|bon marche|petits? prix|cheap|baratos?/)) p.set("valeur_max", "5000000");

  if (prendre(/en (?:grande |pleine )?forme|in (?:good |great )?form|en (?:buena )?forma/)) p.set("forme_min", "7");

  const postes = new Set<string>();
  for (const [motif, codes] of POSTES) {
    const m = prendre(motif);
    if (!m) continue;
    codes.forEach((c) => postes.add(c));
    if (/^(?:buteur|goal ?scorer|goleador)/.test(m[0])) p.set("tri", "buts_p90");
  }
  if (postes.has("GK")) p.set("postes", "GK"); // Recruter cherche l'un ou l'autre
  else if (postes.size) p.set("postes", [...postes].join());
  const qualite = QUALITES.find(([motif]) => prendre(motif));
  if (qualite) p.set("tri", qualite[1]);

  if (prendre(/gauchers?|pied gauche|left[ -]foot(?:ed)?|zurdos?/)) p.set("pied", "Left");
  else if (prendre(/droitiers?|pied droit|right[ -]foot(?:ed)?|diestros?/)) p.set("pied", "Right");
  else if (prendre(/ambidextres?|deux pieds|two[ -]footed|both feet|ambidiestros?/)) p.set("pied", "Both");

  // Noms de championnat les plus longs d'abord : « Bundesliga AUT » avant « Bundesliga ».
  const noms = (lieux: Lieu[]) =>
    lieux.flatMap((l) => l.noms.map((n) => ({ id: l.id, nom: net(n) }))).filter((l) => l.nom.length > 2).sort((a, b) => b.nom.length - a.nom.length);
  const choisies = new Set<string>();
  for (const { id, nom } of noms(ligues)) if (prendre(echapper(nom))) choisies.add(id);
  const nats = new Set<string>();
  for (const { id, nom } of noms(pays)) {
    const m = prendre(String.raw`((?:en|au|aux|in|joue en|playing in) (?:las? |el |los )?)?(?:the )?${echapper(nom)}`);
    if (m) (m[1] && ligues.some((l) => l.id === id) ? choisies : nats).add(id);
  }
  for (const [id, debut] of Object.entries(GENTILES)) if (prendre(String.raw`(?:${debut})(?:e|es|s|a|as|o|os|ne|nes)?`)) nats.add(id);
  if (choisies.size) p.set("ligues", [...choisies].join());
  if (nats.size) p.set("nat", [...nats].join());
  return p;
}
