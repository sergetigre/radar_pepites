"""
etl/extract/datafc_stats_avancees.py
RadarPépites — Statistiques Sofascore en plus de celles du Score (10 ligues)

Duels, centres, dernier tiers, erreurs, sorties de gardien... Sofascore ne
documente pas ses champs : chaque passage commence par garder ceux qui répondent.

La saison en cours est relue à chaque passage. Les saisons passées ne le sont
qu'une fois : le premier passage est donc plus long (une demi-heure environ).

Sorties : data/bronze/YYYYMMDD_HHMMSS_{league_id}_{saison}_sofascore_avancees.csv,
chargé aussitôt dans public.stats_avancees, sans passer par silver, et
data/essais/nouvelles_stats.csv, tout réuni, pour étudier le Score.

Usage : python etl/extract/datafc_stats_avancees.py
"""

import logging
import re
import sys
import time
from pathlib import Path

import pandas as pd
from datafc.exceptions import APIError
from datafc.sofascore._parsers import parse_league_player_stats_records
from datafc.utils._client import SofascoreClient
from datafc.utils._config import WWW_URLS

from _sofascore_uc_client import close_driver
from datafc_scraper_all import (
    BRONZE_DIR,
    LEAGUES,
    RATE_LIMIT,
    ROOT,
    SEASON_IDS,
    _build_lps_url_offset,
    build_output_path,
    load_config,
    saison_to_sofascore_key,
)

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "load"))
from load_stats_avancees import charger, en_base  # noqa: E402

TYPE = "sofascore_avancees"
REUNI = ROOT / "data" / "essais" / "nouvelles_stats.csv"
TAILLE = 100  # joueurs par page, le maximum accepté
PAGES_MAX = 10
ECHECS_MAX = 3
PAUSE_ECHEC_SEC = 30

REPERES = ["rating", "goals", "minutesPlayed", "appearances"]  # toujours acceptés
NOUVELLES = {
    "buts": ["penaltyGoals", "penaltiesTaken", "goalConversionPercentage", "shotsFromInsideTheBox"],
    "duels": ["totalDuelsWon", "totalDuelsWonPercentage", "groundDuelsWon", "groundDuelsWonPercentage",
              "aerialDuelsWon", "aerialDuelsWonPercentage"],
    "ballon": ["possessionLost", "dispossessed", "wasFouled", "successfulDribblesPercentage", "touches"],
    "passes": ["accurateFinalThirdPasses", "accurateCrosses", "accurateCrossesPercentage", "bigChancesCreated",
               "accurateOppositionHalfPasses"],
    "defense": ["dribbledPast", "errorLeadToGoal", "errorLeadToShot", "blockedShots", "fouls", "ballRecovery",
                "possessionWonAttThird"],
    "gardien": ["cleanSheets", "goalsConceded", "goalsPrevented", "savedShotsFromInsideTheBox", "highClaims",
                "runsOut", "successfulRunsOut", "punches"],
}

logger = logging.getLogger("stats_avancees")


def cause(e: APIError) -> str:
    """Le message sans l'adresse, longue de toutes les statistiques."""
    return re.sub(r"https?://\S+", "Sofascore", str(e))


def lire_page(client, tournoi: int, saison_id: int, champs: list[str], page: int) -> tuple[list[dict], bool]:
    """Les joueurs d'une page, et s'il en reste d'autres."""
    url = _build_lps_url_offset(WWW_URLS["sofascore"], tournoi, saison_id, TAILLE, "-rating", "total",
                                ",".join(champs), page * TAILLE, None)
    data = client.get(url)
    lignes = parse_league_player_stats_records(data, tournoi, saison_id, champs)
    return lignes, data.get("page", 1) < data.get("pages", 1)


def champs_acceptes(client, tournoi: int, saison_id: int) -> list[str]:
    acceptes = list(REPERES)
    for groupe, champs in NOUVELLES.items():
        # Le groupe entier d'abord, puis un par un s'il est refusé.
        for essai in [champs, *[[c] for c in champs]]:
            try:
                lignes, _ = lire_page(client, tournoi, saison_id, REPERES + essai, 0)
            except APIError as e:
                logger.warning(f"  {', '.join(essai)} : {cause(e)}")
                lignes = []
            valides = [c for c in essai if any(x[c] is not None for x in lignes)]
            acceptes += [c for c in valides if c not in acceptes]
            if lignes and essai == champs:
                break
        logger.info(f"  {groupe} : {sum(c in acceptes for c in champs)}/{len(champs)} statistiques")
    return acceptes


def dernier_fichier(ligue: str, saison: str) -> Path | None:
    return max(BRONZE_DIR.glob(f"*_{ligue}_{saison.replace('-', '')}_{TYPE}.csv"), default=None)


def collecter(client, tournoi: int, saison_id: int, champs: list[str]) -> pd.DataFrame:
    lignes, reste, page = [], True, 0
    while reste and page < PAGES_MAX:
        nouvelles, reste = lire_page(client, tournoi, saison_id, champs, page)
        lignes += nouvelles
        page += 1
    return pd.DataFrame(lignes)


def reunir(blocs: list[tuple]) -> None:
    fichiers = [(ligue, saison, f) for ligue, saison, *_ in blocs if (f := dernier_fichier(ligue, saison))]
    if fichiers:
        REUNI.parent.mkdir(parents=True, exist_ok=True)
        pd.concat([pd.read_csv(f).assign(ligue=l, saison=s) for l, s, f in fichiers]).to_csv(REUNI, index=False)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s [%(levelname)s] %(message)s")
    saisons, ligues = load_config()
    blocs = [(ligue, saison, LEAGUES[ligue]["tournament_id"], saison_id)
             for saison in reversed(saisons) for ligue in ligues  # la saison en cours d'abord
             if (saison_id := SEASON_IDS.get(LEAGUES[ligue]["tournament_id"], {}).get(saison_to_sofascore_key(saison)))]
    charges = en_base()

    reussis = echecs = 0
    champs = None
    try:
        with SofascoreClient(rate_limit=RATE_LIMIT) as client:
            for i, (ligue, saison, tournoi, saison_id) in enumerate(blocs, 1):
                fichier = dernier_fichier(ligue, saison)
                if saison != saisons[-1] and fichier:
                    if (ligue, saison) not in charges:
                        charger(fichier, ligue, saison, logger)
                    continue
                if champs is None:
                    logger.info("Statistiques disponibles, sur un premier championnat :")
                    champs = champs_acceptes(client, tournoi, saison_id)
                    if len(champs) == len(REPERES):
                        logger.error("Sofascore ne donne aucune des statistiques avancées.")
                        return 1
                logger.info(f"[{i}/{len(blocs)}] {LEAGUES[ligue]['nom']} ({ligue}) | {saison}")
                try:
                    df = collecter(client, tournoi, saison_id, champs)
                except APIError as e:
                    logger.warning(f"  {cause(e)}")
                    echecs += 1
                    if echecs == ECHECS_MAX:
                        logger.error("Sofascore ne répond plus. Le prochain passage reprendra ici.")
                        break
                    time.sleep(PAUSE_ECHEC_SEC)
                    continue
                if df.empty:
                    logger.warning("  Aucun joueur")
                    continue
                fichier = build_output_path(ligue, saison, TYPE)
                df.to_csv(fichier, index=False, encoding="utf-8")
                charger(fichier, ligue, saison, logger)
                reussis += 1
    finally:
        close_driver()
        reunir(blocs)
    logger.info(f"BILAN : {reussis} championnats et saisons collectés")
    return 0 if reussis else 1


if __name__ == "__main__":
    sys.exit(main())
