import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "etl" / "extract"), str(ROOT / "etl" / "load")]

import pandas as pd  # noqa: E402


class APIError(Exception):
    pass


def charger_module():
    """Le collecteur sans datafc ni navigateur, absents des machines de test."""
    faux = {n: MagicMock() for n in (
        "datafc", "datafc.utils", "datafc.utils._client", "datafc.utils._config",
        "_sofascore_uc_client", "datafc_players_info_all",
    )}
    faux["datafc.exceptions"] = types.SimpleNamespace(APIError=APIError)
    faux["datafc.utils._config"].API_URLS = {"sofascore": "https://api"}
    scraper = MagicMock(LEAGUES={"ENG": {"tournament_id": 17}}, SEASON_IDS={17: {"26/27": 1}})
    scraper.saison_to_sofascore_key.return_value = "26/27"
    scraper.call_with_retry = lambda fn, *_: fn()
    faux["datafc_scraper_all"] = scraper
    with patch.dict(sys.modules, faux):
        import datafc_matchs
    return datafc_matchs


matchs = charger_module()


def event(i, statut="finished", buts=1):
    return {"id": i, "status": {"type": statut}, "roundInfo": {"round": i}, "startTimestamp": 1_790_000_000 + i,
            "homeTeam": {"id": 1, "name": "A"}, "awayTeam": {"id": 2, "name": "B"},
            "homeScore": {"current": buts}, "awayScore": {"current": 0}}


FEUILLE = {"home": {"players": [
    {"player": {"id": 7, "name": "Titulaire"}, "substitute": False, "statistics": {
        "minutesPlayed": 90, "goals": 2, "goalAssist": 1, "rating": 8.4, "onTargetScoringAttempt": 3,
        "shotOffTarget": 1, "keyPass": 2, "expectedGoals": 0.9}},
    {"player": {"id": 8, "name": "Resté sur le banc"}, "substitute": True, "statistics": {}},
]}, "away": {"players": [
    {"player": {"id": 9, "name": "Remplaçant"}, "substitute": True, "statistics": {"minutesPlayed": 12, "totalShots": 4}},
]}}


class Client(MagicMock):
    pages: dict = {}

    def get(self, url):
        if "lineups" in url:
            return FEUILLE
        if "events/next" in url:
            return {"events": [event(20, "notstarted", None), event(21, "postponed", None)]}
        return self.pages[int(url.rsplit("/", 1)[1])]


class Lecture(unittest.TestCase):
    def test_seulement_les_matchs_termines_avec_un_score(self):
        self.assertEqual(matchs.lire_match(event(3))["buts_domicile"], 1)
        self.assertIsNone(matchs.lire_match(event(3, "postponed")))
        self.assertIsNone(matchs.lire_match(event(3, buts=None)))

    def test_joueurs_entres_en_jeu(self):
        titulaire, remplacant = matchs.lire_joueurs(FEUILLE)
        self.assertEqual((titulaire["buts"], titulaire["passes_dec"], titulaire["tirs"], titulaire["titulaire"]), (2, 1, 4, True))
        self.assertEqual((remplacant["buts"], remplacant["tirs"], remplacant["titulaire"], remplacant["a_domicile"]), (0, 4, False, False))
        self.assertIsNone(remplacant["xg"])


class Choix(unittest.TestCase):
    def ids(self, pages, connus=()):
        client = Client()
        client.pages = pages
        with patch.object(matchs, "REQUEST_DELAY_SEC", 0):
            return [m["match_id"] for m in matchs.matchs_a_collecter(client, 17, 1, set(connus))]

    def test_cinq_journees_au_premier_passage(self):
        pages = {0: {"events": [event(i) for i in (6, 7, 8)], "hasNextPage": True},
                 1: {"events": [event(i) for i in (3, 4, 5)], "hasNextPage": True}}
        self.assertEqual(self.ids(pages), [8, 7, 6, 5, 4])

    def test_ensuite_seulement_les_nouveaux(self):
        self.assertEqual(self.ids({0: {"events": [event(i) for i in (6, 7, 8)], "hasNextPage": True}}, [6, 7]), [8])


class Fichier(unittest.TestCase):
    def test_chaque_fichier_reprend_le_precedent(self):
        with tempfile.TemporaryDirectory() as d, patch.object(matchs, "BRONZE_DIR", Path(d)), \
             patch.object(matchs, "remplacer_calendrier") as calendrier, \
             patch.object(matchs, "REQUEST_DELAY_SEC", 0), patch.object(matchs, "SofascoreClient") as c:
            pd.DataFrame([{"match_id": 6, "joueur_id": 7}]).to_csv(Path(d) / "20260101_000000_ENG_20262027_matchs.csv", index=False)
            client = Client()
            client.pages = {0: {"events": [event(6), event(7)]}}
            c.return_value.__enter__.return_value = client
            self.assertTrue(matchs.collecter("ENG", "2026-2027", MagicMock()))
            ligue, prochains = calendrier.call_args.args
            self.assertEqual((ligue, [m["match_id"] for m in prochains]), ("ENG", [20]))
            lu = pd.read_csv(matchs.dernier_fichier(Path(d), "ENG", "2026-2027"))
            self.assertEqual(lu["match_id"].tolist(), [6, 7, 7])


if __name__ == "__main__":
    unittest.main()
