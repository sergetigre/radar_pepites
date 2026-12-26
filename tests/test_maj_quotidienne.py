import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import maj_quotidienne as maj  # noqa: E402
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



class Enchainement(unittest.TestCase):
    def lancer(self, depuis, echecs=(), fichiers=1):
        faites = []

        def run_one(etape):
            faites.append(etape["key"])
            return etape["key"] not in echecs

        with patch.object(maj, "run_one", run_one), patch.object(maj, "clean_bronze_duplicates"), \
             patch.object(maj, "ecarter"), patch.object(maj, "fichiers_du_jour", return_value=fichiers), \
             patch.object(maj, "controle_donnees") as c, patch("builtins.print"):
            c.executer.side_effect = lambda *_: faites.append("controle") or []
            return maj.mettre_a_jour("20261226_000000", depuis), faites

    def test_toute_la_chaine_dans_l_ordre(self):
        self.assertEqual(self.lancer("sofascore"), (0, list(maj.CHAINE)))

    def test_a_partir_d_une_etape(self):
        self.assertEqual(self.lancer("score"), (0, ["score", "controle", "images", "gold_views"]))

    def test_seules_les_etapes_essentielles_arretent_la_suite(self):
        self.assertEqual(self.lancer("fbref", ["fbref", "matchs"]), (0, list(maj.CHAINE[1:])))
        self.assertEqual(self.lancer("silver", ["public"]), (1, ["silver", "public"]))
        self.assertEqual(self.lancer("sofascore", fichiers=0), (1, ["sofascore"]))


if __name__ == "__main__":
    unittest.main()
