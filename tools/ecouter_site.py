"""
tools/ecouter_site.py — Exécute sur ce PC les mises à jour demandées depuis la
page /suivi du site (table public.demandes_alimentation).

Lancé en arrière-plan par le Planificateur de tâches (tools/ecouter_site.ps1).
Le programme ne lit pas la base en boucle, ce qui empêcherait Neon de
s'endormir : il surveille /api/signal, un simple nombre qui change à chaque
demande, et ne lit la base que lorsqu'il a changé.

Journaux : logs/ecouter_site.log, et logs/depuis_site_*.log par demande.
"""

import subprocess
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOGS = ROOT / "logs"

if __name__ == "__main__" and sys.stdout is None:  # pythonw n'a pas d'écran
    LOGS.mkdir(exist_ok=True)
    sys.stdout = sys.stderr = open(LOGS / "ecouter_site.log", "a", encoding="utf-8", buffering=1)

from pipeline_shared import CHAINE, QUOTIDIEN, STEPS_BY_KEY, get_connection  # noqa: E402
from run_step_cli import arreter  # noqa: E402

SIGNAL = "https://radarpepites.vercel.app/api/signal"
PAUSE = 20  # secondes entre deux lectures du signal
SCHEMA = ROOT / "db" / "schema" / "16_create_demandes.sql"


def commande(operation: str) -> list[str] | None:
    """Seules ces opérations sont possibles, quoi que contienne la base."""
    if operation == "maj":
        return ["tools/maj_quotidienne.py"]
    if operation.startswith("depuis:"):  # l'étape et toutes les suivantes
        etape = operation.removeprefix("depuis:")
        return ["tools/maj_quotidienne.py", "--depuis", etape] if etape in CHAINE else None
    if operation == "controle":
        return ["tools/controle_donnees.py"]
    if operation == "charger":
        return ["tools/run_step_cli.py", "silver", "public", "score"]
    if operation in STEPS_BY_KEY or operation in QUOTIDIEN:
        return ["tools/run_step_cli.py", "--saison-en-cours", operation]
    return None


def dire(texte: str) -> None:
    print(f"{datetime.now():%Y-%m-%d %H:%M:%S}  {texte}", flush=True)


def lire_signal() -> str | None:
    try:
        requete = urllib.request.Request(SIGNAL, headers={"User-Agent": "radarpepites"})
        with urllib.request.urlopen(requete, timeout=15) as r:
            return r.read(40).decode()
    except OSError:
        return None  # pas d'Internet, ou PC qui sort de veille : on réessaiera


def executer_sql(sql: str, valeurs: tuple = ()) -> list[tuple]:
    conn = get_connection()
    try:
        with conn, conn.cursor() as cur:
            cur.execute(sql, valeurs or None)
            return cur.fetchall() if cur.description else []
    finally:
        conn.close()


def preparer() -> None:
    executer_sql(SCHEMA.read_text(encoding="utf-8"))
    # Restée « en cours » : le PC s'est éteint pendant la mise à jour.
    executer_sql("UPDATE public.demandes_alimentation SET statut = 'arretee', finie_le = NOW() WHERE statut = 'encours'")


def autre_en_cours() -> bool:
    """Une mise à jour lancée ailleurs, par exemple le passage automatique."""
    return bool(executer_sql(
        "SELECT 1 FROM public.pipeline_runs WHERE status = 'running' AND started_at > NOW() - INTERVAL '4 hours' LIMIT 1"
    ))


def prendre_demande() -> tuple[int, str] | None:
    """La demande en attente, sauf si elle date de plus d'un jour."""
    executer_sql("""
        UPDATE public.demandes_alimentation SET statut = 'expiree', finie_le = NOW()
        WHERE statut = 'attente' AND demandee_le < NOW() - INTERVAL '24 hours'
    """)
    lignes = executer_sql("""
        UPDATE public.demandes_alimentation SET statut = 'encours', commencee_le = NOW()
        WHERE statut = 'attente' RETURNING demande_id, operation
    """)
    return lignes[0] if lignes else None


def arret_demande(demande: int) -> bool:
    lignes = executer_sql("SELECT arret FROM public.demandes_alimentation WHERE demande_id = %s", (demande,))
    return bool(lignes and lignes[0][0])


def finir(demande: int, statut: str) -> None:
    """Réessaie : sans cette écriture, le site resterait bloqué sur « en cours »."""
    for _ in range(10):
        try:
            executer_sql("UPDATE public.demandes_alimentation SET statut = %s, finie_le = NOW() WHERE demande_id = %s",
                         (statut, demande))
            return
        except Exception as e:
            dire(f"Base injoignable : {e}")
            time.sleep(PAUSE)


def executer(demande: int, operation: str, signal: str | None) -> None:
    args = commande(operation)
    if args is None:
        dire(f"Demande {demande} refusée : opération inconnue")
        return finir(demande, "echec")

    dire(f"Demande {demande} : {operation}")
    LOGS.mkdir(exist_ok=True)
    # pythonw ouvrirait une fenêtre pour chaque programme lancé.
    python = sys.executable.replace("pythonw.exe", "python.exe")
    with open(LOGS / f"depuis_site_{datetime.now():%Y%m%d_%H%M%S}.log", "w", encoding="utf-8") as journal:
        proc = subprocess.Popen([python, *args], cwd=str(ROOT), stdin=subprocess.DEVNULL,
                                stdout=journal, stderr=subprocess.STDOUT,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        while True:
            try:
                proc.wait(timeout=PAUSE)
                statut = "reussie" if proc.returncode == 0 else "echec"
                break
            except subprocess.TimeoutExpired:
                nouveau = lire_signal()
            if nouveau in (None, signal):
                continue
            try:
                stop = arret_demande(demande)
            except Exception as e:
                dire(f"Base injoignable : {e}")
                continue
            signal = nouveau
            if stop:
                arreter(proc)
                executer_sql("UPDATE public.pipeline_runs SET status = 'stopped', finished_at = NOW() WHERE status = 'running'")
                statut = "arretee"
                break
    finir(demande, statut)
    dire(f"Demande {demande} : {statut}")


def main() -> int:
    version = Path(__file__).stat().st_mtime
    pret, vu = False, None
    dire("À l'écoute du site")
    # Après un git pull, le programme s'arrête et le Planificateur relance le nouveau.
    while Path(__file__).stat().st_mtime == version:
        signal = lire_signal()
        if signal is not None and signal != vu:
            try:
                if not pret:
                    preparer()
                    pret = True
                if not autre_en_cours():
                    demande = prendre_demande()
                    if demande:
                        try:
                            executer(*demande, signal)
                        except Exception:
                            finir(demande[0], "echec")
                            raise
                    vu = signal
            except Exception as e:
                dire(f"{type(e).__name__} : {e}")
        time.sleep(PAUSE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
