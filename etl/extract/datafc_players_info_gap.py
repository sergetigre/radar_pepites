"""
etl/extract/datafc_players_info_gap.py
RadarPépites — Comble le trou de players_info

datafc_players_info_all.py utilise standings -> squad -> player, mais
squad_data() renvoie l'effectif ACTUEL d'une équipe, pas l'effectif
historique d'une saison passée. Résultat : les joueurs partis depuis
sont invisibles, même s'ils ont bien des stats pour cette saison-là
dans silver.players_sofascore.

Ce script cible directement les player_id_ss connus de
silver.players_sofascore mais absents de silver.players_info, et
appelle datafc.player_data() sur cette liste précise (bypass complet
de standings/squad).

Avec --renouveler, il rafraîchit aussi un joueur U23 de la saison en cours sur
28, différents chaque jour : la valeur marchande de chacun a donc un mois au
plus. À environ 6 s par joueur, tout reprendre d'un coup prend des heures.

Sortie : data/bronze/YYYYMMDD_HHMMSS_GAP_players_info.csv
Logs   : logs/players_info_gap_YYYYMMDD_HHMMSS.log
"""

import argparse
import logging
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import datafc
import pandas as pd
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

import _sofascore_uc_client  # noqa: F401 — active le patch navigateur réel (voir ce module)

ROOT       = Path(__file__).resolve().parents[2]
BRONZE_DIR = ROOT / "data" / "bronze"
LOGS_DIR   = ROOT / "logs"

load_dotenv(ROOT / "config" / ".env")

RATE_LIMIT = 2.0


def setup_logger() -> logging.Logger:
    run_ts   = datetime.now().strftime("%Y%m%d_%H%M%S")
    log_file = LOGS_DIR / f"players_info_gap_{run_ts}.log"

    fmt = "%(asctime)s [%(levelname)s] %(message)s"
    stream_handler = logging.StreamHandler()
    stream_handler.setStream(sys.stdout)
    stream_handler.stream.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(
        level=logging.INFO,
        format=fmt,
        handlers=[stream_handler, logging.FileHandler(log_file, encoding="utf-8")],
    )
    logger = logging.getLogger("players_info_gap")
    logger.info(f"Log : {log_file}")
    return logger


def get_engine():
    database_url = os.environ.get("DATABASE_URL")
    if database_url:
        return create_engine(database_url, pool_pre_ping=True, pool_recycle=280)
    url = URL.create(
        drivername="postgresql+psycopg2",
        username=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        database=os.environ["DB_NAME"],
    )
    return create_engine(url, pool_pre_ping=True, pool_recycle=280)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--renouveler", action="store_true", help="Rafraîchir aussi les profils U23 du jour")
    args = parser.parse_args()

    logger = setup_logger()
    engine = get_engine()

    logger.info("=" * 65)
    logger.info("  datafc — Comble le trou players_info (bio manquantes)")
    logger.info("=" * 65)

    with engine.connect() as conn:
        # players_sofascore ET keepers_sofascore : ce sont deux tables
        # distinctes (2 appels séparés côté scraping), un gardien peut donc
        # être absent de players_info sans jamais passer par players_sofascore.
        df_gap = pd.read_sql(text("""
            SELECT DISTINCT ON (src.player_id_ss)
                src.player_id_ss AS player_id,
                src.player_name,
                src.ligue_id,
                src.saison_id
            FROM (
                SELECT player_id_ss, player_name, ligue_id, saison_id FROM silver.players_sofascore
                UNION ALL
                SELECT player_id_ss, player_name, ligue_id, saison_id FROM silver.keepers_sofascore
            ) src
            LEFT JOIN silver.players_info pi ON pi.player_id_ss = src.player_id_ss
            WHERE pi.player_id_ss IS NULL
            ORDER BY src.player_id_ss, src.saison_id DESC
        """), conn)
        logger.info(f"  Joueurs manquants à combler : {len(df_gap)}")

        if args.renouveler:
            df_du_jour = pd.read_sql(text("""
                SELECT pi.player_id_ss AS player_id, pi.player_name
                FROM silver.players_info pi
                WHERE pi.is_u23
                  AND pi.player_id_ss IN (
                      SELECT player_id_ss FROM silver.players_sofascore
                      WHERE saison_id = (SELECT MAX(saison_id) FROM silver.players_sofascore)
                      UNION
                      SELECT player_id_ss FROM silver.keepers_sofascore
                      WHERE saison_id = (SELECT MAX(saison_id) FROM silver.keepers_sofascore)
                  )
                  AND pi.player_id_ss % 28 = :jour
            """), conn, params={"jour": datetime.now().toordinal() % 28})
            logger.info(f"  Profils U23 à rafraîchir : {len(df_du_jour)}")
            df_gap = pd.concat([df_gap, df_du_jour], ignore_index=True)

    total = len(df_gap)

    if total == 0:
        logger.info("  Rien à faire — players_info est déjà complet.")
        return

    logger.info("  Appel datafc.player_data() (1 requête/joueur, bypass squad)...")
    try:
        df_players = datafc.player_data(
            squad_df=df_gap[["player_id", "player_name"]],
            rate_limit=RATE_LIMIT,
        )
    except Exception as e:
        logger.error(f"  Échec : {type(e).__name__}: {e}")
        raise

    if df_players is None or df_players.empty:
        logger.warning("  Aucune donnée récupérée.")
        return

    logger.info(f"  {len(df_players)}/{total} bios récupérées")

    df_players = df_players.copy()
    df_players["_league_id"]  = "GAP"
    df_players["_season"]     = "GAP"
    df_players["_source"]     = "datafc_sofascore"
    df_players["_scraped_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    ts  = datetime.now().strftime("%Y%m%d_%H%M%S")
    out = BRONZE_DIR / f"{ts}_GAP_players_info.csv"
    df_players.to_csv(out, index=False, encoding="utf-8-sig")
    logger.info(f"  [OK] {out.name}")
    logger.info("=" * 65)
    logger.info("  Terminé.")
    logger.info("=" * 65)


if __name__ == "__main__":
    main()
