import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import run_step_cli  # noqa: E402

# L'étape se termine, mais un programme qu'elle a lancé garde la sortie ouverte.
SCRIPT = (
    "import subprocess, sys; print('fini', flush=True); "
    "subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(40)'])"
)


class RunOne(unittest.TestCase):
    def test_n_attend_pas_un_programme_laisse_ouvert(self):
        etape = {"stage": "collecte", "key": "essai", "label": "Essai", "cmd": [sys.executable, "-c", SCRIPT]}
        with patch.object(run_step_cli, "insert_run_start", return_value=1), patch.object(
            run_step_cli, "update_run_finish"
        ) as fin:
            debut = time.monotonic()
            self.assertTrue(run_step_cli.run_one(etape))
        self.assertLess(time.monotonic() - debut, 25)
        self.assertEqual(fin.call_args.args[1:3], ("success", "fini"))

    def test_arrete_une_etape_trop_longue(self):
        etape = {"stage": "collecte", "key": "essai", "label": "Essai", "minutes_max": 0.02,
                 "cmd": [sys.executable, "-c", "import time; time.sleep(60)"]}
        with patch.object(run_step_cli, "insert_run_start", return_value=1), patch.object(
            run_step_cli, "update_run_finish"
        ) as fin:
            debut = time.monotonic()
            self.assertFalse(run_step_cli.run_one(etape))
        self.assertLess(time.monotonic() - debut, 15)
        self.assertEqual(fin.call_args.args[1], "failed")
        self.assertIn("Étape arrêtée", fin.call_args.args[3])


if __name__ == "__main__":
    unittest.main()
