"""
etl/load/load_stats_avancees.py
RadarPépites — Statistiques avancées -> public.stats_avancees

Appelé par etl/extract/datafc_stats_avancees.py après chaque championnat.
"""

import json
import logging
import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "etl" / "transform"))
from silver_transformer import get_engine  # noqa: E402

SCHEMA = ROOT / "db" / "schema" / "20_create_stats_avancees.sql"
IDENTITE = ("tournament_id", "season_id", "player_id", "player_name", "team_id", "team_name", "minutesPlayed")
SEUIL_COMPLET = 0.9  # comme tools/maj_quotidienne.py : en dessous, collecte tronquée
_engine = None


def engine():
    """Connexion partagée ; la table est créée au premier appel."""
    global _engine
    if _engine is None:
        _engine = get_engine()
        with _engine.begin() as conn:
            conn.exec_driver_sql(SCHEMA.read_text(encoding="utf-8"))
    return _engine


def en_base() -> set[tuple[str, str]]:
    """Les (championnat, saison) déjà chargés."""
    with engine().connect() as conn:
        return {tuple(r) for r in conn.execute(text("SELECT DISTINCT ligue_id, saison_id FROM public.stats_avancees"))}


def lignes_a_charger(df: pd.DataFrame) -> list[dict]:
    """Une ligne par joueur ayant joué ; une statistique absente n'est pas écrite."""
    df = df[df["minutesPlayed"] > 0].drop_duplicates("player_id")
    champs = [c for c in df.columns if c not in IDENTITE and not c.startswith("_")]
    return [{"joueur_id": str(int(r["player_id"])), "minutes": float(r["minutesPlayed"]),
             "stats": {c: float(r[c]) for c in champs if pd.notna(r[c])}}
            for r in df.to_dict("records")]


def charger(fichier: Path, ligue: str, saison: str, logger: logging.Logger) -> None:
    """Remplace les joueurs d'un championnat, en une transaction."""
    lignes = lignes_a_charger(pd.read_csv(fichier))
    p = {"l": ligue, "s": saison}
    with engine().begin() as conn:
        avant = conn.execute(text(
            "SELECT COUNT(*) FROM public.stats_avancees WHERE ligue_id = :l AND saison_id = :s"), p).scalar()
        if len(lignes) < SEUIL_COMPLET * avant:
            logger.warning(f"  [ATTENTION] {len(lignes)} joueurs au lieu de {avant} : la base n'est pas modifiée")
            return
        conn.execute(text("DELETE FROM public.stats_avancees WHERE ligue_id = :l AND saison_id = :s"), p)
        # Un seul aller-retour : Neon est loin, une insertion par joueur serait longue.
        conn.execute(text("""
            INSERT INTO public.stats_avancees (joueur_id, ligue_id, saison_id, minutes, stats)
            SELECT joueur_id, :l, :s, minutes, stats
            FROM jsonb_to_recordset(CAST(:lignes AS jsonb)) AS x(joueur_id TEXT, minutes FLOAT, stats JSONB)
        """), {**p, "lignes": json.dumps(lignes)})
    logger.info(f"  {len(lignes)} joueurs chargés dans la base")
