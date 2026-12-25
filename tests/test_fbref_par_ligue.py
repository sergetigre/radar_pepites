"""python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "transform"))
from silver_transformer import regrouper_fbref_par_ligue  # noqa: E402


class FbrefParLigue(unittest.TestCase):
    def test_deux_clubs_de_la_meme_ligue(self):
        cle = dict(name_norm="kevin behrens", born=1991, ligue_id="GER", saison_id="2023-2024")
        df = pd.DataFrame([
            dict(cle, minutes_fb=1200, goals_fb=4, aerial_won_pct_fb=60.0),
            dict(cle, minutes_fb=600, goals_fb=1, aerial_won_pct_fb=30.0),
            dict(cle, saison_id="2024-2025", minutes_fb=90, goals_fb=0, aerial_won_pct_fb=None),
        ])
        r = regrouper_fbref_par_ligue(df, ["minutes_fb", "goals_fb"], ["aerial_won_pct_fb"])
        self.assertEqual(len(r), 2)
        total = r[r.saison_id == "2023-2024"].iloc[0]
        self.assertEqual((total.minutes_fb, total.goals_fb), (1800, 5))
        self.assertAlmostEqual(total.aerial_won_pct_fb, 50.0)
        self.assertTrue(pd.isna(r[r.saison_id == "2024-2025"].iloc[0].aerial_won_pct_fb))


if __name__ == "__main__":
    unittest.main()
