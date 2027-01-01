"""
etl/load/avancees_score.py
RadarPépites — Les statistiques avancées qui comptent dans le Score Pépite.

Fonction pure, comme agregation_saison.py : voir tests/test_avancees_score.py.
"""

import pandas as pd

CLES = ["joueur_id", "saison_id"]
XG_PENALTY = 0.79  # chances de marquer un penalty, comprises dans les xG

# Colonne du Score -> statistique Sofascore (total de la saison).
PAR_90 = {
    "passes_tiers_p90": "accurateFinalThirdPasses",
    "centres_p90": "accurateCrosses",
    "recuperations_p90": "ballRecovery",
    "gagnes_haut_p90": "possessionWonAttThird",
    "dribbles_subis_p90": "dribbledPast",
    "ballons_captes_p90": "highClaims",
    "sorties_p90": "successfulRunsOut",
}
POURCENTAGES = {
    "duels_aeriens_pct": "aerialDuelsWonPercentage",
    "duels_sol_pct": "groundDuelsWonPercentage",
}


def ajouter_avancees(df: pd.DataFrame, avancees: pd.DataFrame) -> pd.DataFrame:
    """Complète fact_saison. `avancees` : joueur_id, saison_id, minutes et
    `stats` (dict), une ligne par championnat. Sans elles, les buts et les xG
    gardent les penaltys, et les autres colonnes restent vides."""
    a = pd.concat([avancees[CLES + ["minutes"]].reset_index(drop=True),
                   pd.json_normalize(avancees["stats"].tolist())], axis=1)
    for champ in ("goals", "penaltyGoals", "penaltiesTaken", *PAR_90.values(), *POURCENTAGES.values()):
        if champ not in a:
            a[champ] = float("nan")
    # Deux championnats dans la saison : totaux ajoutés, pourcentages pondérés par les minutes.
    for champ in POURCENTAGES.values():
        a[champ] *= a["minutes"]
    s = a.groupby(CLES).sum(min_count=1)

    par90 = 90 / s["minutes"]
    out = pd.DataFrame({
        "npgoals_p90": (s["goals"] - s["penaltyGoals"]) * par90,
        "penaltys_p90": s["penaltiesTaken"] * par90,
        **{col: s[champ] * par90 for col, champ in PAR_90.items()},
        **{col: s[champ] / s["minutes"] for col, champ in POURCENTAGES.items()},
    })
    df = df.drop(columns="duels_aeriens_pct").merge(out, left_on=CLES, right_index=True, how="left")
    df["npgoals_p90"] = df["npgoals_p90"].fillna(df["buts_p90"])
    df["npxg_p90"] = (df["xg_p90"] - XG_PENALTY * df.pop("penaltys_p90").fillna(0)).clip(lower=0)
    return df
