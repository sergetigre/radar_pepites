"""
etl/load/agregation_saison.py
RadarPépites — Regroupe fact_stats (un joueur PAR CLUB et par saison) en une
seule ligne par joueur et par saison.

Pourquoi : un joueur transféré en cours de saison a une ligne par club. Noté
club par club, il pouvait n'avoir aucun score (ex. 175 min + 322 min : sous le
seuil de 450 min dans chaque club, au-dessus au total) ou en avoir deux.

Fonction pure (DataFrame -> DataFrame, aucune connexion base) pour rester
testable : voir tests/test_agregation_saison.py.
"""

import pandas as pd

CLES = ["joueur_id", "saison_id"]

# Totaux : additionnés d'un club à l'autre.
COLS_SOMME = [
    "matchs_joues", "matchs_titulaire", "minutes",
    "buts", "passes_dec", "tirs", "tirs_cadres", "xg", "xag",
    "goals_prevented",
]

# Moyennes /90 et pourcentages : pondérés par les minutes jouées dans chaque
# club. Exact pour les /90 ; approché pour les pourcentages, dont le nombre de
# tentatives n'est pas disponible.
COLS_MOYENNE = [
    "buts_p90", "passes_dec_p90", "xg_p90", "xag_p90", "tirs_p90",
    "tirs_cadres_p90", "dribbles_p90", "key_passes_p90", "tackles_p90",
    "interceptions_p90", "degagements_p90", "saves_p90",
    "duels_aeriens_pct", "passes_pct", "save_pct", "clean_sheets_pct",
    "long_balls_pct", "rating",
]

COLS_DRAPEAU = ["has_fbref_data", "has_sofascore_data"]


def agreger_par_saison(df: pd.DataFrame, coeff_ligue: dict) -> pd.DataFrame:
    """Une ligne par (joueur_id, saison_id).

    Le club, la ligue et le poste affichés sont ceux du club où le joueur a le
    plus joué. `equipes` liste tous ses clubs, le principal en premier.
    `coeff_ligue` est la moyenne des coefficients pondérée par les minutes.
    """
    d = df.copy()
    d["minutes"] = pd.to_numeric(d["minutes"], errors="coerce").fillna(0)
    # equipe_id départage une égalité de minutes : résultat stable d'un run à l'autre
    d = d.sort_values(CLES + ["minutes", "equipe_id"], ascending=[True, True, False, True])
    d["_coeff"] = d["ligue_id"].map(coeff_ligue).fillna(1.0).astype(float)

    groupes = d.groupby(CLES, sort=False)
    out = groupes[["equipe_id", "ligue_id", "poste_id"]].first()
    out["age"] = groupes["age"].max()
    out["equipes"] = groupes["equipe"].agg(lambda s: " / ".join(dict.fromkeys(s.dropna())))
    out["nb_clubs"] = groupes["equipe_id"].nunique()

    for col in COLS_SOMME:
        d[col] = pd.to_numeric(d[col], errors="coerce")
        # min_count=1 : une stat absente partout reste absente, elle ne devient pas 0
        out[col] = groupes_somme(d, d[col])

    for col in COLS_MOYENNE:
        out[col] = moyenne_ponderee(d, pd.to_numeric(d[col], errors="coerce"))

    out["coeff_ligue"] = moyenne_ponderee(d, d["_coeff"]).fillna(groupes["_coeff"].first())

    for col in COLS_DRAPEAU:
        out[col] = d[col].fillna(False).astype(bool).groupby([d[c] for c in CLES], sort=False).any()

    return out.reset_index()


def groupes_somme(d: pd.DataFrame, valeurs: pd.Series) -> pd.Series:
    return valeurs.groupby([d[c] for c in CLES], sort=False).sum(min_count=1)


def moyenne_ponderee(d: pd.DataFrame, valeurs: pd.Series) -> pd.Series:
    """Moyenne pondérée par les minutes, en ignorant les clubs sans la stat."""
    poids = d["minutes"].where(valeurs.notna() & (d["minutes"] > 0))
    return groupes_somme(d, valeurs * poids) / groupes_somme(d, poids)
