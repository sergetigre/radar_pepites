import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from controle_donnees import IMPOSSIBLE, STATS_GARDIENS, STATS_JOUEURS, controler  # noqa: E402


def etat(joueurs=400, champ=200, gardiens=20, impossibles=None, **vides):
    ligue = {"joueurs": joueurs, "champ": champ, "gardiens": gardiens}
    ligue |= {f"champ_{s}": champ for s in STATS_JOUEURS}
    ligue |= {f"gardien_{s}": gardiens for s in STATS_GARDIENS}
    return {"ligues": {"ENG": ligue | vides}, "impossibles": dict.fromkeys(IMPOSSIBLE, 0) | (impossibles or {})}


class Controler(unittest.TestCase):
    def test_rien_a_signaler(self):
        self.assertEqual(controler(etat(), etat(joueurs=395)), [])
        self.assertEqual(controler(None, etat()), [])

    def test_joueurs_disparus(self):
        self.assertEqual(controler(etat(), etat(joueurs=300)), ["ENG : 300 joueurs, contre 400 avant la mise à jour"])

    def test_championnat_disparu(self):
        avant = etat()
        avant["ligues"]["FRA"] = avant["ligues"]["ENG"]
        self.assertEqual(controler(avant, etat()), ["FRA : 0 joueurs, contre 400 avant la mise à jour"])

    def test_stat_vide(self):
        self.assertEqual(controler(None, etat(champ_tirs_p90=4)),
                         ["ENG : tirs_p90 renseigné pour 2% des joueurs de champ seulement"])
        self.assertEqual(len(controler(None, etat(gardien_saves_p90=0))), 1)

    def test_debut_de_saison(self):
        self.assertEqual(controler(None, etat(champ=3, gardiens=1, champ_tirs_p90=0, gardien_saves_p90=0)), [])

    def test_valeur_impossible(self):
        self.assertEqual(controler(None, etat(impossibles={"plus de buts que de tirs": 2})),
                         ["2 joueur(s) : plus de buts que de tirs"])

    def test_saison_vide(self):
        self.assertEqual(controler(etat(), {"ligues": {}, "impossibles": {}}), ["Aucun joueur pour cette saison"])


if __name__ == "__main__":
    unittest.main()
