"""
etl/extract/datafc_matchs.py
RadarPépites — Matchs récents et performances de chaque joueur

Une requête par match donne les statistiques des deux équipes. Premier passage :
les 5 dernières journées de chaque championnat (environ 450 requêtes). Ensuite,
seulement les matchs terminés depuis. Une requête de plus par championnat donne
les prochains matchs, remplacés à chaque passage dans public.prochains_matchs.

Sortie : data/bronze/YYYYMMDD_HHMMSS_{league_id}_{saison}_matchs.csv, une ligne
par joueur et par match. Chaque fichier reprend le précédent et le complète : le
dernier contient toute la saison collectée. Il est chargé dans public.matchs
aussitôt, sans passer par silver.

Usage  : python etl/extract/datafc_matchs.py
"""

import logging
import sys
import time
from datetime import datetime
from pathlib import Path

import pandas as pd
from datafc.exceptions import APIError
from datafc.utils._client import SofascoreClient
from datafc.utils._config import API_URLS

from _sofascore_uc_client import close_driver
from datafc_players_info_all import RATE_LIMIT, REQUEST_DELAY_SEC
from datafc_scraper_all import (
    BRONZE_DIR,
    LEAGUES,
    SEASON_IDS,
    call_with_retry,
    load_config,
    saison_to_sofascore_key,
)

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "load"))
from load_matchs import charger, dernier_fichier, remplacer_calendrier  # noqa: E402

BASE = API_URLS["sofascore"]
JOURNEES = 5
PAGES_MAX = 4  # une page = une trentaine de matchs
PANNES_MAX = 5  # de suite : Sofascore ne répond plus

# Nom Sofascore -> colonne. Une statistique absente vaut zéro, sauf celles qui
# n'existent pas dans tous les championnats.
COMPTEURS = {
    "minutesPlayed": "minutes", "goals": "buts", "goalAssist": "passes_dec",
    "onTargetScoringAttempt": "tirs_cadres", "keyPass": "passes_cles", "wonContest": "dribbles",
    "totalTackle": "tacles", "interceptionWon": "interceptions", "saves": "arrets",
}
MESURES = {"rating": "note", "expectedGoals": "xg", "expectedAssists": "xa", "goalsPrevented": "buts_evites"}
TIRS = ("onTargetScoringAttempt", "shotOffTarget", "blockedScoringAttempt")


def statut(event: dict) -> str | None:
    return (event.get("status") or {}).get("type")


def lire_affiche(event: dict) -> dict:
    return {
        "match_id": event["id"], "journee": (event.get("roundInfo") or {}).get("round"),
        "debut": event["startTimestamp"],
        "domicile_id": event["homeTeam"]["id"], "domicile": event["homeTeam"]["name"],
        "exterieur_id": event["awayTeam"]["id"], "exterieur": event["awayTeam"]["name"],
    }


def lire_match(event: dict) -> dict | None:
    """Un match terminé, ou None (reporté, en cours, score absent)."""
    buts = [(event.get(cote) or {}).get("current") for cote in ("homeScore", "awayScore")]
    if statut(event) != "finished" or None in buts:
        return None
    return {**lire_affiche(event), "buts_domicile": buts[0], "buts_exterieur": buts[1]}


def lire_joueurs(feuille: dict) -> list[dict]:
    """Les joueurs entrés en jeu, des deux équipes."""
    lignes = []
    for cote in ("home", "away"):
        for j in (feuille.get(cote) or {}).get("players", []):
            s = j.get("statistics") or {}
            if not s.get("minutesPlayed"):
                continue
            lignes.append({
                "joueur_id": j["player"]["id"], "nom": j["player"]["name"],
                "a_domicile": cote == "home", "titulaire": not j.get("substitute", False),
                **{colonne: s.get(nom, 0) for nom, colonne in COMPTEURS.items()},
                "tirs": s.get("totalShots", sum(s.get(t, 0) for t in TIRS)),
                **{colonne: s.get(nom) for nom, colonne in MESURES.items()},
            })
    return lignes


def matchs_a_collecter(client, tid: int, season_id: int, connus: set[int]) -> list[dict]:
    """Du plus récent au plus ancien, sans remonter au-delà d'un match connu ni
    des 5 dernières journées."""
    trouves: dict[int, dict] = {}
    deja = False
    for page in range(PAGES_MAX):
        if page:
            time.sleep(REQUEST_DELAY_SEC)
        try:
            data = client.get(f"{BASE}/api/v1/unique-tournament/{tid}/season/{season_id}/events/last/{page}")
        except APIError:
            if page == 0:
                raise
            break
        lus = [m for m in map(lire_match, data.get("events") or []) if m]
        deja = deja or any(m["match_id"] in connus for m in lus)
        trouves |= {m["match_id"]: m for m in lus}
        clubs = {m[c] for m in trouves.values() for c in ("domicile_id", "exterieur_id")}
        if deja or not data.get("hasNextPage") or len(trouves) >= JOURNEES * len(clubs) / 2:
            break
    recents = sorted(trouves.values(), key=lambda m: m["debut"], reverse=True)
    clubs = {m[c] for m in recents for c in ("domicile_id", "exterieur_id")}
    return [m for m in recents[:JOURNEES * len(clubs) // 2] if m["match_id"] not in connus]


def prochains_matchs(client, tid: int, season_id: int) -> list[dict]:
    """La première page : une trentaine de matchs, soit environ trois journées."""
    data = client.get(f"{BASE}/api/v1/unique-tournament/{tid}/season/{season_id}/events/next/0")
    return [lire_affiche(e) for e in data.get("events") or [] if statut(e) == "notstarted"]


def collecter(league_id: str, saison: str, logger: logging.Logger) -> bool:
    tid = LEAGUES[league_id]["tournament_id"]
    season_id = SEASON_IDS.get(tid, {}).get(saison_to_sofascore_key(saison))
    if season_id is None:
        logger.warning(f"  Season ID introuvable — {league_id} | {saison}")
        return False

    precedent = dernier_fichier(BRONZE_DIR, league_id, saison)
    ancien = pd.read_csv(precedent) if precedent else pd.DataFrame()
    connus = set(ancien["match_id"]) if precedent else set()
    lignes: list[dict] = []
    with SofascoreClient(rate_limit=RATE_LIMIT) as client:
        nouveaux = call_with_retry(lambda: matchs_a_collecter(client, tid, season_id, connus),
                                   logger, f"{league_id}|{saison}|matchs")
        if nouveaux is None:
            return False
        try:
            time.sleep(REQUEST_DELAY_SEC)
            calendrier = prochains_matchs(client, tid, season_id)
            remplacer_calendrier(league_id, calendrier)
            logger.info(f"  {len(calendrier)} prochains matchs")
        except APIError as e:  # l'ancien calendrier reste, les résultats comptent davantage
            logger.warning(f"  Prochains matchs : {e}")
        pannes = 0
        for m in nouveaux:
            try:
                joueurs = lire_joueurs(client.get(f"{BASE}/api/v1/event/{m['match_id']}/lineups"))
                pannes = 0
            except APIError as e:
                logger.warning(f"  {m['domicile']} - {m['exterieur']} : {e}")
                joueurs = []
                pannes += 1
                if pannes == PANNES_MAX:
                    break
            # Sans statistiques, le match reste à collecter : on réessaiera demain.
            lignes += [{"ligue_id": league_id, "saison_id": saison, **m, **j} for j in joueurs]

    if lignes:
        sortie = BRONZE_DIR / f"{datetime.now():%Y%m%d_%H%M%S}_{league_id}_{saison.replace('-', '')}_matchs.csv"
        pd.concat([ancien, pd.DataFrame(lignes)]).to_csv(sortie, index=False, encoding="utf-8-sig")
    logger.info(f"  [OK] {len({x['match_id'] for x in lignes})}/{len(nouveaux)} nouveaux matchs")
    return pannes < PANNES_MAX


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(asctime)s [%(levelname)s] %(message)s")
    logger = logging.getLogger("matchs")
    saisons, league_ids = load_config()
    saison = saisons[-1]

    reussis = 0
    try:
        for league_id in league_ids:
            logger.info(f"{LEAGUES[league_id]['nom']} ({league_id}) | {saison}")
            reussis += collecter(league_id, saison, logger)
            # Après chaque championnat : une coupure ne fait pas perdre les précédents.
            charger(BRONZE_DIR, league_id, saison, logger)
            time.sleep(REQUEST_DELAY_SEC)
    finally:
        close_driver()
    logger.info(f"BILAN : {reussis}/{len(league_ids)} championnats")
    return 0 if reussis else 1


if __name__ == "__main__":
    sys.exit(main())
