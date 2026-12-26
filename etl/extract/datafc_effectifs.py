"""
etl/extract/datafc_effectifs.py
RadarPépites — Fin de contrat et valeur marchande, par effectif de club

Une requête par club (standings → squad) donne les deux pour tous ses joueurs :
environ 200 requêtes pour les 10 ligues, au lieu d'une par joueur.

Sortie : data/bronze/YYYYMMDD_HHMMSS_{league_id}_{saison}_effectifs.csv
Usage  : python etl/extract/datafc_effectifs.py --saison-en-cours
"""

import logging
import sys
import time
from datetime import datetime

import datafc

from datafc_players_info_all import RATE_LIMIT, REQUEST_DELAY_SEC, add_metadata
from datafc_scraper_all import (
    BRONZE_DIR,
    LEAGUES,
    SEASON_IDS,
    call_with_retry,
    load_config,
    saison_to_sofascore_key,
)

COLONNES = ["player_id", "player_name", "team_id", "team_name",
            "contract_until", "market_value", "market_currency"]


def collecter(league_id: str, saison: str, logger: logging.Logger) -> bool:
    tid = LEAGUES[league_id]["tournament_id"]
    season_id = SEASON_IDS.get(tid, {}).get(saison_to_sofascore_key(saison))
    if season_id is None:
        logger.warning(f"  Season ID introuvable — {league_id} | {saison}")
        return False

    classement = call_with_retry(
        lambda: datafc.standings_data(tournament_id=tid, season_id=season_id, rate_limit=RATE_LIMIT),
        logger, f"{league_id}|{saison}|standings",
    )
    if classement is None or classement.empty:
        return False
    # Le classement a trois lignes par club (total, domicile, extérieur).
    clubs = classement.drop_duplicates("team_id")
    effectifs = call_with_retry(
        lambda: datafc.squad_data(standings_df=clubs, rate_limit=RATE_LIMIT),
        logger, f"{league_id}|{saison}|squad",
    )
    if effectifs is None or effectifs.empty:
        return False

    sortie = BRONZE_DIR / f"{datetime.now():%Y%m%d_%H%M%S}_{league_id}_{saison.replace('-', '')}_effectifs.csv"
    add_metadata(effectifs[COLONNES], league_id, saison).to_csv(sortie, index=False, encoding="utf-8-sig")
    logger.info(f"  [OK] {sortie.name} — {len(effectifs)} joueurs, "
                f"{effectifs['contract_until'].notna().sum()} fins de contrat")
    return True


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s [%(levelname)s] %(message)s")
    logger = logging.getLogger("effectifs")
    saisons, league_ids = load_config()
    if "--saison-en-cours" in sys.argv:
        saisons = saisons[-1:]

    reussis = 0
    for saison in saisons:
        for league_id in league_ids:
            logger.info(f"{LEAGUES[league_id]['nom']} ({league_id}) | {saison}")
            reussis += collecter(league_id, saison, logger)
            time.sleep(REQUEST_DELAY_SEC)
    logger.info(f"BILAN : {reussis}/{len(saisons) * len(league_ids)} championnats")
    return 0 if reussis else 1


if __name__ == "__main__":
    sys.exit(main())
