"""python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "etl" / "load"))
from agregation_saison import COLS_DRAPEAU, COLS_MOYENNE, COLS_SOMME, agreger_par_saison  # noqa: E402

COEFF = {"ENG": 1.0, "FRA": 0.9}


def ligne(**valeurs):
    base = {c: None for c in COLS_SOMME + COLS_MOYENNE}
    base.update({c: False for c in COLS_DRAPEAU})
    base.update(joueur_id="1", saison_id="2025-2026", equipe_id="10", equipe="Arsenal",
                ligue_id="ENG", poste_id="AM", age=18, minutes=0)
    base.update(valeurs)
    return base


class AgregationSaison(unittest.TestCase):
    def setUp(self):
        self.transfere = pd.DataFrame([
            ligne(minutes=100, buts=1, buts_p90=0.9, matchs_joues=4),
            ligne(equipe_id="20", equipe="Marseille", ligue_id="FRA", minutes=300,
                  buts=2, buts_p90=0.6, matchs_joues=5, duels_aeriens_pct=40, has_fbref_data=True),
        ])

    def test_une_ligne_par_saison_avec_totaux(self):
        r = agreger_par_saison(self.transfere, COEFF)
        self.assertEqual(len(r), 1)
        self.assertEqual((r.minutes[0], r.buts[0], r.matchs_joues[0]), (400, 3, 9))

    def test_p90_egal_au_recalcul_sur_le_total(self):
        r = agreger_par_saison(self.transfere, COEFF)
        self.assertAlmostEqual(r.buts_p90[0], 3 / 400 * 90)

    def test_club_principal_et_liste_des_clubs(self):
        r = agreger_par_saison(self.transfere, COEFF)
        self.assertEqual((r.equipe_id[0], r.ligue_id[0]), ("20", "FRA"))
        self.assertEqual((r.equipes[0], r.nb_clubs[0]), ("Marseille / Arsenal", 2))

    def test_coefficient_pondere_par_les_minutes(self):
        r = agreger_par_saison(self.transfere, COEFF)
        self.assertAlmostEqual(r.coeff_ligue[0], (1.0 * 100 + 0.9 * 300) / 400)

    def test_stat_absente_dans_un_club_ou_partout(self):
        r = agreger_par_saison(self.transfere, COEFF)
        self.assertAlmostEqual(r.duels_aeriens_pct[0], 40)
        self.assertTrue(pd.isna(r.tirs[0]))
        self.assertTrue(r.has_fbref_data[0])

    def test_joueur_sans_transfert_inchange(self):
        r = agreger_par_saison(pd.DataFrame([ligne(minutes=900, buts_p90=0.5, xg_p90=0.4)]), COEFF)
        self.assertAlmostEqual(r.buts_p90[0], 0.5)
        self.assertEqual((r.equipes[0], r.nb_clubs[0], r.coeff_ligue[0]), ("Arsenal", 1, 1.0))

    def test_saisons_separees(self):
        df = pd.DataFrame([ligne(minutes=500), ligne(minutes=600, saison_id="2024-2025")])
        self.assertEqual(sorted(agreger_par_saison(df, COEFF).minutes), [500, 600])


if __name__ == "__main__":
    unittest.main()
