"""python -m unittest discover tests"""
import sys
import unittest
from datetime import date
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "transform"))
from silver_transformer import lire_effectifs  # noqa: E402


class Effectifs(unittest.TestCase):
    def test_fin_de_contrat_et_valeur(self):
        lu = lire_effectifs(pd.DataFrame({
            "player_id": [1, 2], "contract_until": [1846022400, None],
            "market_value": [5_000_000, 0], "market_currency": ["EUR", "EUR"],
            "_scraped_at": ["2026-12-26 07:00:00"] * 2,
        }))
        self.assertEqual(lu["fin_contrat"].iloc[0], date(2028, 7, 1))
        self.assertTrue(pd.isna(lu["fin_contrat"].iloc[1]))
        self.assertEqual(lu["valeur_marchande"].tolist(), [5_000_000, None])
        self.assertEqual(lu["releve_le"].iloc[0], date(2026, 12, 26))


if __name__ == "__main__":
    unittest.main()
