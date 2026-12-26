import sys
import unittest
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "load"))
from historique import dates_de_collecte  # noqa: E402


class DatesDeCollecte(unittest.TestCase):
    def test_garde_le_fichier_le_plus_recent_de_chaque_saison(self):
        self.assertEqual(
            dates_de_collecte([
                "20261006_101500_ENG_20262027_standard.csv",
                "20261013_101500_FRA_20262027_sofascore_players.csv",
                "20260812_090000_ENG_20252026_sofascore_keepers.csv",
            ]),
            {"2026-2027": date(2026, 10, 13), "2025-2026": date(2026, 8, 12)},
        )

    def test_ignore_une_collecte_pas_encore_chargee(self):
        self.assertEqual(
            dates_de_collecte([
                "20261107_083435_ENG_20262027_sofascore_players.csv",
                "20261226_005239_ENG_20262027_sofascore_players.csv",
            ], datetime(2026, 12, 25, 23, 54)),
            {"2026-2027": date(2026, 11, 7)},
        )

    def test_ignore_les_profils_et_les_autres_fichiers(self):
        self.assertEqual(
            dates_de_collecte([
                "20261020_101500_ENG_20262027_players_info.csv",
                "20260812_090000_GAP_players_info.csv",
                "README.md",
            ]),
            {},
        )


if __name__ == "__main__":
    unittest.main()
