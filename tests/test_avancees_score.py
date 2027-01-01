import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "load"))
import pandas as pd  # noqa: E402
from avancees_score import ajouter_avancees  # noqa: E402


def saison(joueur):
    return {"joueur_id": joueur, "saison_id": "2026-2027", "buts_p90": 0.5, "xg_p90": 0.6, "duels_aeriens_pct": None}


class Avancees(unittest.TestCase):
    def test_deux_championnats_et_joueur_sans_donnee(self):
        df = pd.DataFrame([saison("1"), saison("2")])
        avancees = pd.DataFrame([
            {"joueur_id": "1", "saison_id": "2026-2027", "minutes": 900,
             "stats": {"goals": 5, "penaltyGoals": 2, "penaltiesTaken": 2, "accurateCrosses": 10, "dribbledPast": 3, "aerialDuelsWonPercentage": 60}},
            {"joueur_id": "1", "saison_id": "2026-2027", "minutes": 300,
             "stats": {"goals": 1, "penaltyGoals": 0, "penaltiesTaken": 0, "accurateCrosses": 2, "dribbledPast": 1, "aerialDuelsWonPercentage": 20}},
        ])
        un, deux = ajouter_avancees(df, avancees).to_dict("records")
        self.assertAlmostEqual(un["npgoals_p90"], 4 / 1200 * 90)
        self.assertAlmostEqual(un["npxg_p90"], 0.6 - 0.79 * 2 / 1200 * 90)
        self.assertAlmostEqual(un["centres_p90"], 12 / 1200 * 90)
        self.assertAlmostEqual(un["dribbles_subis_p90"], 4 / 1200 * 90)
        self.assertAlmostEqual(un["duels_aeriens_pct"], 50)
        self.assertEqual((deux["npgoals_p90"], deux["npxg_p90"]), (0.5, 0.6))
        self.assertTrue(pd.isna(deux["centres_p90"]))

    def test_sans_aucune_donnee(self):
        vide = pd.DataFrame(columns=["joueur_id", "saison_id", "minutes", "stats"])
        self.assertEqual(ajouter_avancees(pd.DataFrame([saison("1")]), vide)["npgoals_p90"].tolist(), [0.5])


if __name__ == "__main__":
    unittest.main()
