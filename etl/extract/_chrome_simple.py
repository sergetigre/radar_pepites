"""
etl/extract/_chrome_simple.py — Lit une page avec le Chrome installé, sans pilote.

Le contrôle intelligent des applications de Windows peut refuser le pilote
téléchargé par seleniumbase (WinError 4551). Chrome, lui, est signé et autorisé :
on l'ouvre normalement, avec un profil vide, et on lui parle par son port de
débogage. Une fenêtre Chrome est donc visible pendant la collecte.

Rien n'est déguisé et aucune vérification n'est contournée : si un site en
affiche une, la lecture échoue.
"""

import json
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import websocket  # installé avec selenium

logger = logging.getLogger(__name__)

DEMARRAGE_MAX_SEC = 30
PAGE_MAX_SEC = 30
BLOQUE_PAR_WINDOWS = 4551  # « Une stratégie de contrôle d'application a bloqué ce fichier »


def ouvrir_navigateur(ouvrir_pilote):
    """Le pilote habituel, ou le Chrome installé si Windows refuse ce pilote."""
    try:
        return ouvrir_pilote()
    except OSError as e:
        if getattr(e, "winerror", None) != BLOQUE_PAR_WINDOWS:
            raise
        logger.info("Windows refuse ce pilote : lecture avec le Chrome installé, dans une fenêtre.")
        return ChromeSimple()


def chemin_chrome() -> str:
    if sys.platform == "win32":
        dossiers = [os.environ.get(v) for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
        for dossier in filter(None, dossiers):
            exe = Path(dossier) / "Google" / "Chrome" / "Application" / "chrome.exe"
            if exe.exists():
                return str(exe)
    trouve = shutil.which("google-chrome") or shutil.which("chrome")
    if not trouve:
        raise RuntimeError("Google Chrome est introuvable sur cet ordinateur")
    return trouve


class ChromeSimple:
    """Les seules méthodes du pilote dont les collectes se servent."""

    def __init__(self, options: tuple[str, ...] = ()) -> None:
        self._profil = tempfile.mkdtemp(prefix="radarpepites-chrome-")
        self._ws = None
        self._numero = 0
        self._processus = subprocess.Popen(
            [chemin_chrome(), "--remote-debugging-port=0", f"--user-data-dir={self._profil}",
             "--no-first-run", "--no-default-browser-check", "--window-size=900,600", *options, "about:blank"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        try:
            self._ws = websocket.create_connection(self._adresse(), timeout=PAGE_MAX_SEC, suppress_origin=True)
            self._commande("Page.enable")
        except Exception:
            self.quit()
            raise

    def _adresse(self) -> str:
        """Chrome choisit un port libre et l'écrit dans son profil."""
        fichier = Path(self._profil) / "DevToolsActivePort"
        fin = time.monotonic() + DEMARRAGE_MAX_SEC
        while time.monotonic() < fin:
            try:
                port = int(fichier.read_text().split()[0])
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
                    f"http://127.0.0.1:{port}/json/list", timeout=5
                ) as reponse:
                    for onglet in json.load(reponse):
                        if onglet["type"] == "page":
                            return onglet["webSocketDebuggerUrl"]
            except (OSError, IndexError, ValueError):
                pass  # pas encore prêt
            time.sleep(0.2)
        raise RuntimeError("Chrome n'a pas démarré")

    def _commande(self, methode: str, **parametres) -> dict:
        self._numero += 1
        self._ws.send(json.dumps({"id": self._numero, "method": methode, "params": parametres}))
        while True:
            message = json.loads(self._ws.recv())
            if message.get("id") == self._numero:
                if "error" in message:
                    raise RuntimeError(f"{methode} : {message['error'].get('message')}")
                return message["result"]

    def _evaluer(self, js: str):
        return self._commande("Runtime.evaluate", expression=js, returnByValue=True)["result"].get("value")

    def get(self, url: str) -> None:
        # Une marque sur la page quittée : elle disparaît quand la nouvelle arrive.
        self._evaluer("window.__ancienne = true")
        erreur = self._commande("Page.navigate", url=url).get("errorText")
        if erreur:
            raise RuntimeError(f"Page non chargée : {erreur}")
        fin = time.monotonic() + PAGE_MAX_SEC
        while time.monotonic() < fin:
            if self._evaluer("!window.__ancienne && document.readyState === 'complete'"):
                return
            time.sleep(0.1)
        raise RuntimeError("Page trop longue à charger")

    def get_text(self, selecteur: str) -> str:
        texte = self._evaluer(f"document.querySelector({json.dumps(selecteur)})?.innerText ?? null")
        if texte is None:
            raise RuntimeError(f"{selecteur} absent de la page")
        return texte

    @property
    def page_source(self) -> str:
        return self._evaluer("document.documentElement.outerHTML") or ""

    def set_script_timeout(self, secondes: float) -> None:
        self._ws.settimeout(secondes)

    def execute_async_script(self, script: str, *arguments):
        """Comme Selenium : le script reçoit une fonction en dernier argument et l'appelle avec le résultat."""
        appel = ", ".join([*map(json.dumps, arguments), "fin"])
        resultat = self._commande(
            "Runtime.evaluate", expression=f"new Promise((fin) => (function () {{ {script} }})({appel}))",
            awaitPromise=True, returnByValue=True)
        if "exceptionDetails" in resultat:
            raise RuntimeError(resultat["exceptionDetails"].get("text"))
        return resultat["result"].get("value")

    def quit(self) -> None:
        if self._ws is not None:
            try:
                self._commande("Browser.close")
            except Exception:
                pass
            self._ws.close()
        try:
            self._processus.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self._processus.kill()
            self._processus.wait()
        shutil.rmtree(self._profil, ignore_errors=True)
