"""
tools/run_step_cli.py — Lance une ou plusieurs étapes du pipeline sans
passer par le dashboard Streamlit (utile pour un run long en arrière-plan).
Même config (tools/pipeline_shared.py), même traçabilité dans
public.pipeline_runs que les boutons du dashboard.

Usage :
  python tools/run_step_cli.py fbref sofascore images
  python tools/run_step_cli.py --all-collecte
  python tools/run_step_cli.py --saison-en-cours sofascore effectifs
"""

import argparse
import subprocess
import sys
import threading

# Sans ça, sur Windows, un print() avec un caractère non-ASCII (ex: "→")
# plante avec UnicodeEncodeError dès que stdout n'est pas un vrai terminal
# (cas d'un subprocess lancé par Node, comme depuis la vue visuelle) : la
# console par défaut encode en cp1252, qui ne connaît pas "→".
sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")

from pipeline_shared import QUOTIDIEN, ROOT, STEPS_BY_KEY, insert_run_start, update_run_finish


def arreter(proc: subprocess.Popen) -> None:
    """Arrête l'étape et, sous Windows, les navigateurs qu'elle a ouverts."""
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)
    proc.kill()
    proc.wait()


def run_one(step_conf: dict) -> bool:
    stage, key, label, cmd = step_conf["stage"], step_conf["key"], step_conf["label"], step_conf["cmd"]
    print(f"\n{'='*70}\n  {label}  ({key})\n{'='*70}\n", flush=True)

    run_id = insert_run_start(stage, key)
    lines: list[str] = []
    proc = subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )

    def lire_sortie() -> None:
        for raw_line in proc.stdout:  # type: ignore[union-attr]
            print(raw_line, end="", flush=True)
            lines.append(raw_line.rstrip())

    # Lecture à part : un navigateur laissé ouvert par une collecte garde la
    # sortie ouverte, et on attendrait sans fin alors que l'étape est finie.
    lecture = threading.Thread(target=lire_sortie, daemon=True)
    lecture.start()
    minutes_max = step_conf.get("minutes_max")
    trop_long = False
    try:
        proc.wait(timeout=minutes_max * 60 if minutes_max else None)
    except subprocess.TimeoutExpired:
        trop_long = True
        arreter(proc)
    lecture.join(timeout=10)
    if trop_long:
        lines.append(f"Étape arrêtée : plus de {minutes_max} min")
        print(lines[-1], flush=True)

    full_log = "\n".join(lines)
    if proc.returncode == 0 and not trop_long:
        update_run_finish(run_id, "success", full_log, None)
        print(f"\n[OK] {label} terminé (run_id={run_id})")
        return True
    else:
        error_tail = "\n".join(lines[-20:])
        update_run_finish(run_id, "failed", full_log, error_tail)
        print(f"\n[FAIL] {label} a échoué, code {proc.returncode} (run_id={run_id})")
        return False


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("steps", nargs="*", help="Clés d'étapes à lancer dans l'ordre (ex: fbref sofascore images)")
    parser.add_argument("--all-collecte", action="store_true", help="fbref + sofascore + images")
    parser.add_argument("--saison-en-cours", action="store_true",
                        help="Collectes limitées à la saison en cours, comme la mise à jour quotidienne")
    args = parser.parse_args()
    # « effectifs », « profils » et « matchs » n'existent que pour la saison en cours.
    etapes = {**STEPS_BY_KEY, **QUOTIDIEN} if args.saison_en_cours else {**QUOTIDIEN, **STEPS_BY_KEY}

    if args.all_collecte:
        keys = ["fbref", "sofascore", "images"]
    else:
        keys = args.steps

    unknown = [k for k in keys if k not in etapes]
    if unknown:
        print(f"Étapes inconnues : {unknown}. Disponibles : {list(etapes)}")
        return 1
    if not keys:
        print(f"Aucune étape fournie. Disponibles : {list(etapes)}")
        return 1

    all_ok = True
    for key in keys:
        all_ok = run_one(etapes[key]) and all_ok

    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
