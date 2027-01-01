"""
etl/load/historique.py
RadarPépites — Garde l'état de fact_saison à chaque collecte.

L'état est daté par le dernier fichier bronze de la saison, pas par l'heure
d'exécution : relancer le calcul sans nouvelle collecte remplace le dernier
état au lieu d'en créer un faux. Une saison terminée n'est donc plus copiée
tant que ses fichiers ne changent pas.

Un seul état est gardé par semaine, le plus récent : avec une collecte par
jour, tout garder remplirait la base gratuite.
"""

import re
from datetime import date, datetime
from pathlib import Path

from sqlalchemy import text

DIR_ROOT = Path(__file__).resolve().parents[2]
DIR_BRONZE = DIR_ROOT / "data" / "bronze"
DDL = DIR_ROOT / "db" / "schema" / "14_create_historique.sql"

# Fichiers de stats uniquement : une collecte de profils ne change pas les stats.
PATTERN = re.compile(
    r"^(\d{8})_\d{6}_[A-Z]{3}_(\d{4})(\d{4})_"
    r"(?:standard|shooting|playing_time|misc|keeper|sofascore_players|sofascore_keepers)\.csv$"
)

COLONNES = [
    "joueur_id", "saison_id", "equipe_id", "ligue_id", "poste_id", "age",
    "matchs_joues", "matchs_titulaire", "minutes", "buts", "passes_dec",
    "xg", "xag", "goals_prevented", "buts_p90", "passes_dec_p90", "xg_p90",
    "xag_p90", "key_passes_p90", "dribbles_p90", "tackles_p90",
    "interceptions_p90", "saves_p90", "passes_pct", "rating",
    "score_pepite", "score_pepite_corrige", "score_rang_ligue",
    "score_rang_global",
]


# À augmenter quand les poids du Score changent, pour ne pas prendre le changement
# pour une hausse ou une baisse des joueurs.
METHODE = 3


def dates_de_collecte(noms_fichiers, charge_le: datetime | None = None) -> dict[str, date]:
    """{'2026-2027': date du fichier de stats le plus récent de la saison}

    `charge_le` : dernier chargement en silver, à l'heure du PC comme les noms
    de fichiers. Un fichier collecté après n'est pas encore en base."""
    dates: dict[str, date] = {}
    for nom in noms_fichiers:
        m = PATTERN.match(nom)
        if not m:
            continue
        if charge_le and nom[:15] > charge_le.strftime("%Y%m%d_%H%M%S"):
            continue
        jour = datetime.strptime(m[1], "%Y%m%d").date()
        saison = f"{m[2]}-{m[3]}"
        dates[saison] = max(jour, dates.get(saison, jour))
    return dates


def enregistrer_historique(conn, log, dir_bronze: Path = DIR_BRONZE):
    """À appeler dans la transaction qui vient d'écrire fact_saison."""
    conn.exec_driver_sql(DDL.read_text(encoding="utf-8"))

    charge_le = conn.execute(text(
        "SELECT MAX(date_maj) AT TIME ZONE current_setting('TimeZone') FROM silver.players_sofascore"
    )).scalar()
    dates = dates_de_collecte(
        (f.name for f in dir_bronze.glob("*.csv")), charge_le and charge_le.astimezone()
    )
    cols = ", ".join(COLONNES)
    saisons = conn.execute(text("SELECT DISTINCT saison_id FROM public.fact_saison ORDER BY 1"))
    for saison in saisons.scalars().all():
        if saison not in dates:
            log.warning(f"  Historique : aucun fichier bronze date pour {saison}, saison ignoree")
            continue
        p = {"saison": saison, "jour": dates[saison]}
        conn.execute(text("""
            DELETE FROM public.fact_saison_historique
            WHERE saison_id = :saison
              AND date_trunc('week', collecte_le) = date_trunc('week', CAST(:jour AS date))
        """), p)
        n = conn.execute(text(f"""
            INSERT INTO public.fact_saison_historique (collecte_le, methode, {cols})
            SELECT :jour, {METHODE}, {cols} FROM public.fact_saison WHERE saison_id = :saison
        """), p).rowcount
        log.info(f"  Historique : {saison} au {dates[saison]}, {n} joueurs")

    n = conn.execute(text("""
        INSERT INTO public.valeur_marchande_historique (joueur_id, releve_le, valeur_marchande)
        SELECT joueur_id, valeur_maj, valeur_marchande FROM public.dim_joueurs
        WHERE valeur_marchande IS NOT NULL AND valeur_maj IS NOT NULL
        ON CONFLICT (joueur_id, releve_le) DO UPDATE
            SET valeur_marchande = EXCLUDED.valeur_marchande
            WHERE valeur_marchande_historique.valeur_marchande <> EXCLUDED.valeur_marchande
    """)).rowcount
    log.info(f"  Historique : {n} valeurs marchandes ajoutees ou corrigees")
