"""
tools/controle_donnees.py — Vérifie public.fact_saison après une mise à jour :
joueurs disparus d'un championnat, stats vides, valeurs impossibles.

Ne corrige rien et ne bloque rien : liste ce qui mérite d'être regardé.
Appelé à la fin de tools/maj_quotidienne.py, ou à la main :

  python tools/controle_donnees.py            (saison en cours)
  python tools/controle_donnees.py 2025-2026
"""

import sys

import psycopg2.extras
from pipeline_shared import get_connection, insert_run_start, update_run_finish

# Un championnat perd parfois quelques joueurs (transferts), jamais autant.
BAISSE_MAX = 0.10
# En dessous de ce nombre de joueurs notables, la saison commence à peine.
MIN_JOUEURS = 30
REMPLISSAGE_MIN = 0.5

# Stats fournies par Sofascore, donc attendues dans les 10 championnats.
STATS_JOUEURS = ["rating", "buts_p90", "passes_dec_p90", "xg_p90", "tirs_p90", "tirs_cadres_p90",
                 "key_passes_p90", "dribbles_p90", "tackles_p90", "interceptions_p90",
                 "degagements_p90", "passes_pct", "score_pepite"]
STATS_GARDIENS = ["saves_p90", "goals_prevented", "score_pepite"]

IMPOSSIBLE = {
    "minutes négatives ou au-delà de 130 par match": "minutes < 0 OR minutes > 130 * matchs_joues",
    "plus de tirs cadrés que de tirs": "tirs_cadres > tirs",
    "plus de buts que de tirs": "buts > tirs",
    "passes réussies hors de 0 à 100 %": "passes_pct NOT BETWEEN 0 AND 100",
    "Score hors de 0 à 100": "score_pepite_corrige NOT BETWEEN 0 AND 100",
    "âge hors de 14 à 50 ans": "age NOT BETWEEN 14 AND 50",
}


def lire_etat(saison: str) -> dict:
    """{'ligues': {'ENG': {'joueurs': 480, 'champ': 300, 'gardiens': 20, 'vides': {...}}}, 'impossibles': {...}}"""
    champ = "poste_id <> 'GK' AND minutes >= 450"
    gardien = "poste_id = 'GK' AND minutes >= 270"
    remplis = [f"COUNT({c}) FILTER (WHERE {champ}) AS champ_{c}" for c in STATS_JOUEURS]
    remplis += [f"COUNT({c}) FILTER (WHERE {gardien}) AS gardien_{c}" for c in STATS_GARDIENS]
    impossibles = [f"COUNT(*) FILTER (WHERE {regle}) AS i{n}" for n, regle in enumerate(IMPOSSIBLE.values())]

    with get_connection() as conn, conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(f"""
            SELECT ligue_id, COUNT(*) AS joueurs,
                   COUNT(*) FILTER (WHERE {champ}) AS champ,
                   COUNT(*) FILTER (WHERE {gardien}) AS gardiens,
                   {', '.join(remplis)}
            FROM public.fact_saison WHERE saison_id = %s GROUP BY ligue_id
        """, (saison,))
        ligues = {ligne["ligue_id"]: dict(ligne) for ligne in cur.fetchall()}
        cur.execute(f"SELECT {', '.join(impossibles)} FROM public.fact_saison WHERE saison_id = %s", (saison,))
        comptes = cur.fetchone()
    return {"ligues": ligues, "impossibles": {nom: comptes[f"i{n}"] for n, nom in enumerate(IMPOSSIBLE)}}


def controler(avant: dict | None, apres: dict) -> list[str]:
    """Une phrase par anomalie. `avant` : état lu avant la mise à jour, s'il existe."""
    alertes = []
    if not apres["ligues"]:
        return ["Aucun joueur pour cette saison"]

    for ligue, ancien in sorted((avant or {"ligues": {}})["ligues"].items()):
        n = apres["ligues"].get(ligue, {"joueurs": 0})["joueurs"]
        if n < (1 - BAISSE_MAX) * ancien["joueurs"]:
            alertes.append(f"{ligue} : {n} joueurs, contre {ancien['joueurs']} avant la mise à jour")

    for ligue, etat in sorted(apres["ligues"].items()):
        for groupe, total, stats, minimum in (
            ("champ", etat["champ"], STATS_JOUEURS, MIN_JOUEURS),
            ("gardien", etat["gardiens"], STATS_GARDIENS, 5),
        ):
            if total < minimum:
                continue
            for stat in stats:
                part = etat[f"{groupe}_{stat}"] / total
                if part < REMPLISSAGE_MIN:
                    qui = "gardiens" if groupe == "gardien" else "joueurs de champ"
                    alertes.append(f"{ligue} : {stat} renseigné pour {part:.0%} des {qui} seulement")

    alertes += [f"{n} joueur(s) : {nom}" for nom, n in apres["impossibles"].items() if n]
    return alertes


def executer(saison: str, avant: dict | None = None) -> list[str]:
    """Contrôle la saison, affiche le résultat et le garde dans public.pipeline_runs."""
    run_id = insert_run_start("modelisation", "controle")
    try:
        apres = lire_etat(saison)
        alertes = controler(avant, apres)
    except Exception as e:
        update_run_finish(run_id, "failed", "", f"{type(e).__name__} : {e}")
        raise
    bilan = [f"{ligue} : {etat['joueurs']} joueurs" for ligue, etat in sorted(apres["ligues"].items())]
    update_run_finish(run_id, "failed" if alertes else "success", "\n".join(bilan + alertes), "\n".join(alertes) or None)

    print(f"\nContrôle des données, saison {saison}")
    for ligne in bilan:
        print(f"  {ligne}")
    for alerte in alertes:
        print(f"[ATTENTION] {alerte}")
    if not alertes:
        print("[OK] Aucune anomalie")
    return alertes


if __name__ == "__main__":
    from maj_quotidienne import saison_en_cours

    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(1 if executer(sys.argv[1] if len(sys.argv) > 1 else saison_en_cours()) else 0)
