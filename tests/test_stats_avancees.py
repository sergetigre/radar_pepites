import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "etl" / "load"))

import pandas as pd  # noqa: E402

with patch.dict(sys.modules, {"silver_transformer": MagicMock()}):
    import load_stats_avancees as avancees


class Chargement(unittest.TestCase):
    def test_un_joueur_par_ligne_sans_les_statistiques_absentes(self):
        df = pd.DataFrame([
            {"player_id": 7, "player_name": "A", "team_id": 1, "minutesPlayed": 900, "goals": 0, "highClaims": None},
            {"player_id": 7, "player_name": "A", "team_id": 1, "minutesPlayed": 900, "goals": 0, "highClaims": None},
            {"player_id": 8, "player_name": "B", "team_id": 1, "minutesPlayed": 0, "goals": 0, "highClaims": 2},
        ])
        self.assertEqual(avancees.lignes_a_charger(df),
                         [{"joueur_id": "7", "minutes": 900.0, "stats": {"goals": 0.0}}])


class MemeChaine(unittest.TestCase):
    def test_le_site_et_l_outil_local_ont_les_memes_etapes(self):
        sys.path.insert(0, str(ROOT / "tools"))
        from pipeline_shared import CHAINE
        for fichier in ("web-next/lib/suivi.ts", "tools/pipeline-ui/lib/pipelineConfig.ts"):
            texte = (ROOT / fichier).read_text(encoding="utf-8")
            for etape in CHAINE:
                self.assertIn(f'"{etape}"', texte, fichier)


if __name__ == "__main__":
    unittest.main()
