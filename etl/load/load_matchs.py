"""
etl/load/load_matchs.py
RadarPépites — Matchs récents : bronze (*_matchs.csv) -> public.matchs et
public.matchs_joueurs

Appelé par etl/extract/datafc_matchs.py après chaque championnat. Seul, il
recharge les fichiers déjà collectés, par exemple dans une base neuve :
  python etl/load/load_matchs.py
"""

import logging
import re
import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "etl" / "transform"))
from silver_transformer import get_engine, to_records  # noqa: E402

SCHEMAS = [ROOT / "db" / "schema" / f for f in (
    "17_create_matchs.sql", "18_create_prochains_matchs.sql", "19_create_vedettes.sql")]
MATCH = ["match_id", "ligue_id", "saison_id", "journee", "debut", "domicile_id", "domicile",
         "exterieur_id", "exterieur", "buts_domicile", "buts_exterieur"]
JOUEUR = ["match_id", "joueur_id", "nom", "a_domicile", "titulaire", "minutes", "note", "buts",
          "passes_dec", "tirs", "tirs_cadres", "xg", "xa", "passes_cles", "dribbles", "tacles",
          "interceptions", "arrets", "buts_evites"]
CALENDRIER = ["match_id", "ligue_id", "journee", "debut", "domicile_id", "domicile", "exterieur_id", "exterieur"]
_engine = None


def engine():
    """Connexion partagée ; les tables sont créées au premier appel."""
    global _engine
    if _engine is None:
        _engine = get_engine()
        with _engine.begin() as conn:
            for schema in SCHEMAS:
                conn.exec_driver_sql(schema.read_text(encoding="utf-8"))
    return _engine


def dernier_fichier(bronze: Path, league_id: str, saison: str) -> Path | None:
    """Le plus récent contient aussi les matchs des précédents."""
    return max(bronze.glob(f"*_{league_id}_{saison.replace('-', '')}_matchs.csv"), default=None)


def insertion(table: str, colonnes: list[str]) -> str:
    valeurs = ", ".join("to_timestamp(:debut)" if c == "debut" else f":{c}" for c in colonnes)
    return f"INSERT INTO public.{table} ({', '.join(colonnes)}) VALUES ({valeurs}) ON CONFLICT DO NOTHING"


def charger(bronze: Path, league_id: str, saison: str, logger: logging.Logger) -> None:
    """Ajoute les matchs que la base n'a pas encore."""
    fichier = dernier_fichier(bronze, league_id, saison)
    if fichier is None:
        return
    with engine().connect() as conn:
        en_base = {r[0] for r in conn.execute(
            text("SELECT match_id FROM public.matchs WHERE ligue_id = :l AND saison_id = :s"),
            {"l": league_id, "s": saison})}

    df = pd.read_csv(fichier, dtype={"joueur_id": str, "domicile_id": str, "exterieur_id": str})
    df = df[~df["match_id"].isin(en_base)].drop_duplicates(["match_id", "joueur_id"])
    # Un match par transaction : jamais de match sans ses joueurs.
    for _, lignes in df.groupby("match_id", sort=False):
        with engine().begin() as conn:
            conn.execute(text(insertion("matchs", MATCH)), to_records(lignes[MATCH].head(1)))
            conn.execute(text(insertion("matchs_joueurs", JOUEUR)), to_records(lignes[JOUEUR]))
    logger.info(f"  {df['match_id'].nunique()} matchs ajoutés à la base")


def remplacer_calendrier(league_id: str, prochains: list[dict]) -> None:
    lignes = [{"ligue_id": league_id, **m, "domicile_id": str(m["domicile_id"]), "exterieur_id": str(m["exterieur_id"])}
              for m in prochains]
    with engine().begin() as conn:
        conn.execute(text("DELETE FROM public.prochains_matchs WHERE ligue_id = :l"), {"l": league_id})
        if lignes:
            conn.execute(text(insertion("prochains_matchs", CALENDRIER)), lignes)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s [%(levelname)s] %(message)s")
    bronze = ROOT / "data" / "bronze"
    groupes = {m.groups() for f in bronze.glob("*_matchs.csv")
               if (m := re.search(r"_([A-Z]{3})_(\d{4})(\d{4})_matchs\.csv$", f.name))}
    for league_id, debut, fin in sorted(groupes):
        charger(bronze, league_id, f"{debut}-{fin}", logging.getLogger("matchs"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
