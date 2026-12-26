"""
tools/maj_quotidienne.py — Mise à jour complète de la saison en cours, prévue
pour être lancée chaque jour par le Planificateur de tâches Windows
(voir tools/programmer_maj.ps1).

Même traçabilité que les autres lancements (public.pipeline_runs), et un
journal par passage : logs/maj_quotidienne_YYYYMMDD_HHMMSS.log

Usage : python tools/maj_quotidienne.py
"""

import json
import re
import sys
from datetime import datetime
from pathlib import Path

import controle_donnees
from pipeline_shared import ROOT, STEPS_BY_KEY
from run_step_cli import run_one

sys.path.insert(0, str(ROOT / "etl" / "extract"))
from clean_bronze_duplicates import clean_bronze_duplicates  # noqa: E402

BRONZE = ROOT / "data" / "bronze"
ARCHIVES = BRONZE / "_ARCHIVES_DOUBLONS"
PATTERN = re.compile(r"^(\d{8}_\d{6})_([A-Z]{3})_(\d{8})_(.+)\.csv$")

# Les stats sont cumulées sur la saison : une collecte complète a toujours au
# moins autant de joueurs que la précédente. En dessous, elle est tronquée.
SEUIL_COMPLET = 0.9

# Une collecte dure moins de 30 min. Au-delà de cette limite, elle est bloquée.
MINUTES_MAX = 90


class Journal:
    """Écrit à la fois à l'écran et dans le fichier."""

    def __init__(self, ecran, fichier):
        self.sorties = (ecran, fichier)

    def write(self, texte):
        for s in self.sorties:
            s.write(texte)

    def flush(self):
        for s in self.sorties:
            s.flush()


def saison_en_cours() -> str:
    config = json.loads((ROOT / "config" / "scraping_config.json").read_text(encoding="utf-8"))
    return config["saisons"][-1]


def collecte(cle: str, label: str, script: str, option: str) -> dict:
    return {"stage": "collecte", "key": cle, "label": label, "minutes_max": MINUTES_MAX,
            "cmd": [sys.executable, f"etl/extract/{script}", option]}


def nb_joueurs(fichier: Path) -> int:
    with open(fichier, encoding="utf-8-sig") as f:
        return sum(1 for _ in f) - 1


def ecarter_collectes_tronquees(bronze: Path, archives: Path, saison: str) -> list[str]:
    """Met de côté le dernier fichier d'un groupe s'il a nettement moins de
    joueurs que le précédent, qui reste alors la référence."""
    groupes: dict[tuple, list[Path]] = {}
    for f in sorted(bronze.glob(f"*_{saison.replace('-', '')}_*.csv")):
        m = PATTERN.match(f.name)
        if m and m[4] != "players_info":
            groupes.setdefault((m[2], m[4]), []).append(f)

    ecartes = []
    for fichiers in groupes.values():
        if len(fichiers) < 2:
            continue
        precedent, dernier = fichiers[-2:]
        if nb_joueurs(dernier) < SEUIL_COMPLET * nb_joueurs(precedent):
            archives.mkdir(exist_ok=True)
            dernier.rename(archives / f"TRONQUE_{dernier.name}")
            ecartes.append(dernier.name)
    return ecartes


def fichiers_du_jour(bronze: Path, saison: str, depuis: str) -> int:
    """Fichiers de stats Sofascore datés d'après le début du passage."""
    return sum(1 for f in bronze.glob(f"*_{saison.replace('-', '')}_sofascore_players.csv") if f.name[:15] >= depuis)


def main() -> int:
    debut = datetime.now().strftime("%Y%m%d_%H%M%S")
    (ROOT / "logs").mkdir(exist_ok=True)
    with open(ROOT / "logs" / f"maj_quotidienne_{debut}.log", "w", encoding="utf-8") as fichier:
        ecran, sys.stdout = sys.stdout, Journal(sys.stdout, fichier)
        try:
            return mettre_a_jour(debut)
        except Exception as e:
            print(f"\n[FAIL] {type(e).__name__} : {e}")
            return 1
        finally:
            sys.stdout = ecran


def mettre_a_jour(debut: str) -> int:
    saison = saison_en_cours()
    print(f"Mise à jour de la saison {saison}")

    run_one(collecte("sofascore", "Sofascore, saison en cours", "datafc_scraper_all.py", "--saison-en-cours"))
    for nom in ecarter_collectes_tronquees(BRONZE, ARCHIVES, saison):
        print(f"[ATTENTION] Collecte tronquée mise de côté : {nom}")
    nouveaux = fichiers_du_jour(BRONZE, saison, debut)
    if nouveaux == 0:
        print("\n[FAIL] Sofascore n'a rien donné : la base n'est pas modifiée.")
        return 1
    print(f"{nouveaux} championnats collectés")

    # Ces trois collectes complètent la première : leur échec n'empêche pas la suite.
    run_one(collecte("fbref", "FBref, saison en cours", "fbref_scraper_all.py", "--saison-en-cours"))
    run_one(collecte("effectifs", "Fins de contrat et valeurs", "datafc_effectifs.py", "--saison-en-cours"))
    for nom in ecarter_collectes_tronquees(BRONZE, ARCHIVES, saison):
        print(f"[ATTENTION] Collecte tronquée mise de côté : {nom}")
    run_one(collecte("profils", "Profils et valeurs marchandes", "datafc_players_info_gap.py", "--renouveler"))

    # Un seul fichier par championnat et par saison, sinon chaque passage
    # rechargerait toutes les collectes précédentes.
    clean_bronze_duplicates()

    try:
        avant = controle_donnees.lire_etat(saison)
    except Exception as e:
        print(f"[ATTENTION] État précédent illisible, pas de comparaison : {e}")
        avant = None

    for cle in ("silver", "public", "score"):
        if not run_one(STEPS_BY_KEY[cle]):
            print("\n[FAIL] Mise à jour interrompue.")
            return 1

    try:
        alertes = controle_donnees.executer(saison, avant)
    except Exception as e:
        alertes = [f"Contrôle impossible : {e}"]
        print(f"[ATTENTION] {alertes[0]}")

    run_one(STEPS_BY_KEY["images"])
    print(f"\n[OK] Mise à jour terminée, {len(alertes)} point(s) à vérifier" if alertes
          else "\n[OK] Mise à jour terminée, données contrôlées")
    return 0


if __name__ == "__main__":
    sys.exit(main())
