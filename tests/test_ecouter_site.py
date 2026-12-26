import re
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import ecouter_site as ecoute  # noqa: E402
from pipeline_shared import CHAINE  # noqa: E402


class Commande(unittest.TestCase):
    def test_toutes_les_etapes_de_la_page_existent(self):
        texte = (ROOT / "web-next" / "lib" / "suivi.ts").read_text(encoding="utf-8")
        etapes = re.findall(r'"(\w+)"', re.search(r"ETAPES = \[(.*?)\]", texte, re.S)[1])
        self.assertIn("sofascore", etapes)
        self.assertEqual(tuple(etapes), CHAINE)
        for operation in ("maj", "charger", *etapes, *(f"depuis:{e}" for e in etapes)):
            with self.subTest(operation):
                self.assertTrue((ROOT / ecoute.commande(operation)[0]).exists())

    def test_refuse_toute_autre_operation(self):
        for operation in ("", "maj & calc", "../x", "--all-collecte", "depuis:", "depuis:x"):
            self.assertIsNone(ecoute.commande(operation))


class Executer(unittest.TestCase):
    def lancer(self, script, signaux, arret):
        with patch.object(ecoute, "commande", return_value=["-c", script]), patch.object(ecoute, "PAUSE", 0.2), \
             patch.object(ecoute, "lire_signal", side_effect=signaux), patch.object(ecoute, "dire"), \
             patch.object(ecoute, "arret_demande", return_value=arret), \
             patch.object(ecoute, "executer_sql") as sql, patch.object(ecoute, "finir") as fin:
            ecoute.executer(1, "maj", "a")
        return fin.call_args.args[1], sql.call_count

    def test_resultat_du_programme(self):
        self.assertEqual(self.lancer("pass", iter("a" * 99), False), ("reussie", 0))
        self.assertEqual(self.lancer("raise SystemExit(1)", iter("a" * 99), False), ("echec", 0))

    def test_arret_demande_depuis_le_site(self):
        self.assertEqual(self.lancer("import time; time.sleep(30)", iter(["a", None, "b"]), True), ("arretee", 1))


if __name__ == "__main__":
    unittest.main()
