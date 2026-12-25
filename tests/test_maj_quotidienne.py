import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from maj_quotidienne import ecarter_collectes_tronquees, fichiers_du_jour  # noqa: E402

SAISON = "2026-2027"


class MajQuotidienne(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.bronze = Path(tmp.name)

    def creer(self, nom, joueurs):
        (self.bronze / nom).write_text("player\n" + "x\n" * joueurs, encoding="utf-8")

    def ecarter(self):
        return ecarter_collectes_tronquees(self.bronze, self.bronze / "archives", SAISON)

    def test_met_de_cote_une_collecte_tronquee(self):
        self.creer("20261226_070000_ENG_20262027_sofascore_players.csv", 500)
        self.creer("20261227_070000_ENG_20262027_sofascore_players.csv", 100)
        self.assertEqual(self.ecarter(), ["20261227_070000_ENG_20262027_sofascore_players.csv"])
        self.assertEqual(fichiers_du_jour(self.bronze, SAISON, "20261227_000000"), 0)
        self.assertTrue((self.bronze / "20261226_070000_ENG_20262027_sofascore_players.csv").exists())

    def test_garde_une_collecte_complete_et_ne_melange_pas_les_ligues(self):
        self.creer("20261226_070000_ENG_20262027_sofascore_players.csv", 500)
        self.creer("20261227_070000_ENG_20262027_sofascore_players.csv", 502)
        self.creer("20261227_070100_AUT_20262027_sofascore_players.csv", 300)
        self.assertEqual(self.ecarter(), [])
        self.assertEqual(fichiers_du_jour(self.bronze, SAISON, "20261227_000000"), 2)


if __name__ == "__main__":
    unittest.main()
