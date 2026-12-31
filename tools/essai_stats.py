"""
tools/essai_stats.py — Essaie de nouvelles statistiques Sofascore.

Sert à décider si elles améliorent le Score Pépite. Le script n'écrit que dans
data/essais : ni la base, ni le site, ni la mise à jour quotidienne ne changent.
Il reprend où il s'était arrêté si on le relance.

Usage : python tools/essai_stats.py
"""

import logging
import re
import sys
import time

import pandas as pd
from pipeline_shared import ROOT

sys.path.insert(0, str(ROOT / "etl" / "extract"))
from _sofascore_uc_client import close_driver  # noqa: E402
from datafc.exceptions import APIError  # noqa: E402
from datafc.sofascore._parsers import parse_league_player_stats_records  # noqa: E402
from datafc.utils._client import SofascoreClient  # noqa: E402
from datafc.utils._config import WWW_URLS  # noqa: E402
from datafc_scraper_all import (  # noqa: E402
    LEAGUES, RATE_LIMIT, SEASON_IDS, _build_lps_url_offset, load_config, saison_to_sofascore_key,
)

SORTIE = ROOT / "data" / "essais"
TAILLE = 100  # joueurs par page, le maximum accepté
PAGES_MAX = 10

# Déjà collectées : elles relient les lignes aux données actuelles.
REPERES = ["rating", "goals", "minutesPlayed", "appearances"]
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
    """Sofascore ne documente pas ses champs : on garde ceux qui répondent."""
    acceptes = list(REPERES)
    for groupe, champs in NOUVELLES.items():
        # Le groupe entier d'abord, puis un par un s'il est refusé.
        for essai in [champs, *[[c] for c in champs]]:
            try:
                lignes, _ = lire_page(client, tournoi, saison_id, REPERES + essai, 0)
            except APIError as e:
                logging.warning(f"  {', '.join(essai)} : {cause(e)}")
                lignes = []
            valides = [c for c in essai if any(x[c] is not None for x in lignes)]
            acceptes += [c for c in valides if c not in acceptes]
            if lignes and essai == champs:
                break
        logging.info(f"  {groupe} : {sum(c in acceptes for c in champs)}/{len(champs)} statistiques")
    return acceptes


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    SORTIE.mkdir(parents=True, exist_ok=True)
    saisons, ligues = load_config()
    blocs = []
    for saison in reversed(saisons):  # la plus récente d'abord
        for ligue in ligues:
            tournoi = LEAGUES[ligue]["tournament_id"]
            saison_id = SEASON_IDS.get(tournoi, {}).get(saison_to_sofascore_key(saison))
            if saison_id is not None:
                blocs.append((ligue, saison, tournoi, saison_id))

    rates = 0
    try:
        with SofascoreClient(rate_limit=RATE_LIMIT) as client:
            champs = None
            for i, (ligue, saison, tournoi, saison_id) in enumerate(blocs, 1):
                fichier = SORTIE / f"{ligue}_{saison}.csv"
                if fichier.exists():
                    continue
                if champs is None:
                    logging.info("Statistiques disponibles, sur un premier championnat :")
                    champs = champs_acceptes(client, tournoi, saison_id)
                    if len(champs) == len(REPERES):
                        logging.error("Sofascore ne donne aucune des nouvelles statistiques.")
                        return 1
                try:
                    lignes, reste, page = [], True, 0
                    while reste and page < PAGES_MAX:
                        nouvelles, reste = lire_page(client, tournoi, saison_id, champs, page)
                        lignes += nouvelles
                        page += 1
                except APIError as e:
                    logging.warning(f"[{i}/{len(blocs)}] {ligue} {saison} : {cause(e)}")
                    rates += 1
                    if rates == 3:
                        logging.error("Trois échecs : Sofascore ne répond plus. Relancez plus tard, le script reprendra ici.")
                        break
                    time.sleep(30)
                    continue
                if not lignes:
                    logging.warning(f"[{i}/{len(blocs)}] {ligue} {saison} : aucun joueur")
                    continue
                df = pd.DataFrame(lignes).drop_duplicates(["player_id", "team_id"])
                df.insert(0, "saison", saison)
                df.insert(0, "ligue", ligue)
                df.to_csv(fichier, index=False, encoding="utf-8")
                logging.info(f"[{i}/{len(blocs)}] {ligue} {saison} : {len(df)} joueurs")
    finally:
        close_driver()

    fichiers = sorted(SORTIE.glob("???_????-????.csv"))
    if not fichiers:
        return 1
    tout = pd.concat([pd.read_csv(f) for f in fichiers])
    tout.to_csv(SORTIE / "nouvelles_stats.csv", index=False, encoding="utf-8")
    print(f"\n{len(fichiers)}/{len(blocs)} championnats et saisons, {len(tout)} lignes.")
    print(f"Fichier à envoyer : {SORTIE / 'nouvelles_stats.csv'}")
    return 0 if len(fichiers) == len(blocs) else 1


if __name__ == "__main__":
    sys.exit(main())
