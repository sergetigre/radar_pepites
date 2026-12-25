"""python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "transform"))
from silver_transformer import valeur_en_euros  # noqa: E402


class ValeurMarchande(unittest.TestCase):
    def test_valeur_en_euros(self):
        self.assertEqual(valeur_en_euros("59000000.0", "EUR"), 59_000_000)

    def test_valeur_inconnue_ou_autre_devise(self):
        for valeur, devise in [(None, "EUR"), (float("nan"), "EUR"), (0, "EUR"), (1000, "GBP"), (1000, None)]:
            self.assertIsNone(valeur_en_euros(valeur, devise))


if __name__ == "__main__":
    unittest.main()
