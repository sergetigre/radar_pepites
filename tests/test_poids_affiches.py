"""python -m unittest discover tests"""
import ast
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PoidsAffiches(unittest.TestCase):
    def test_le_site_affiche_les_poids_du_calcul(self):
        """Lu dans le texte : importer gold_builder ouvrirait la base."""
        source = (ROOT / "etl" / "load" / "gold_builder.py").read_text(encoding="utf-8")
        calcul = {
            n.targets[0].id: ast.literal_eval(n.value)
            for n in ast.parse(source).body
            if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") in ("POIDS_PAR_POSTE", "COEFF_LIGUE")
        }
        site = json.loads((ROOT / "web-next" / "lib" / "score-poids.json").read_text(encoding="utf-8"))
        self.assertEqual(site, {"postes": calcul["POIDS_PAR_POSTE"], "ligues": calcul["COEFF_LIGUE"]})


if __name__ == "__main__":
    unittest.main()
