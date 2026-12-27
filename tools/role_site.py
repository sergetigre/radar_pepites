"""
tools/role_site.py — Donne au site un accès limité à la base.

Le site se connecte aujourd'hui avec le compte propriétaire : une faille
permettrait de tout effacer. Ce script crée le compte `site_radarpepites`, qui
lit les données affichées et ne peut écrire que les demandes de /suivi et les
joueurs en vedette. Le PC garde le compte propriétaire pour les mises à jour.

L'adresse de connexion du nouveau compte n'est ni affichée ni enregistrée : elle
est mise dans le presse-papiers, à coller dans DATABASE_URL sur Vercel. Relancer
le script donne un nouveau mot de passe (le précédent ne marche plus).

Usage : python tools/role_site.py
"""

import secrets
import subprocess
import sys

from pipeline_shared import ROOT
from sqlalchemy import create_engine, text
from sqlalchemy.exc import ProgrammingError

sys.path.insert(0, str(ROOT / "etl" / "transform"))
from silver_transformer import get_engine  # noqa: E402

ROLE = "site_radarpepites"

DROITS = f"""
GRANT USAGE ON SCHEMA public, gold TO {ROLE};
GRANT SELECT ON ALL TABLES IN SCHEMA public, gold TO {ROLE};
-- Tables et vues créées plus tard par les mises à jour.
ALTER DEFAULT PRIVILEGES IN SCHEMA public, gold GRANT SELECT ON TABLES TO {ROLE};

-- Les journaux et les erreurs des mises à jour restent sur le PC.
REVOKE SELECT ON public.pipeline_runs FROM {ROLE};
GRANT SELECT (run_id, step, status, started_at, finished_at) ON public.pipeline_runs TO {ROLE};

-- Boutons de /suivi.
GRANT INSERT (operation), UPDATE (statut, arret, finie_le) ON public.demandes_alimentation TO {ROLE};
GRANT USAGE ON SEQUENCE public.demandes_alimentation_demande_id_seq TO {ROLE};

ALTER ROLE {ROLE} SET statement_timeout = '20s';
"""

# (requête, doit réussir)
CONTROLES = [
    ("SELECT 1 FROM public.fact_saison LIMIT 1", True),
    ("SELECT 1 FROM gold.vue_score_pepite_ranking LIMIT 1", True),
    ("INSERT INTO public.demandes_alimentation (operation) SELECT 'maj' WHERE FALSE", True),
    ("INSERT INTO public.vedettes (joueur_id, sujet) SELECT '1', 'profil' WHERE FALSE", True),
    ("DELETE FROM public.fact_saison WHERE FALSE", False),
    ("UPDATE public.dim_joueurs SET nom_complet = '' WHERE FALSE", False),
    ("DELETE FROM public.demandes_alimentation WHERE FALSE", False),
    ("CREATE TABLE public.essai_droits (a INT)", False),
]


def copier(texte: str) -> None:
    subprocess.run("clip", input=texte, text=True, check=True, shell=True)


def creer_role(engine) -> str:
    """Crée le compte, ou change son mot de passe, puis renvoie son adresse."""
    mot_de_passe = f"Rp1_{secrets.token_urlsafe(32)}"  # rien à échapper, assez varié pour Neon
    with engine.begin() as conn:
        existe = conn.execute(text("SELECT 1 FROM pg_roles WHERE rolname = :r"), {"r": ROLE}).first()
        conn.exec_driver_sql(f"{'ALTER' if existe else 'CREATE'} ROLE {ROLE} LOGIN PASSWORD '{mot_de_passe}'")
        for schema in ("16_create_demandes.sql", "19_create_vedettes.sql"):  # la 19 donne ses propres droits
            conn.exec_driver_sql((ROOT / "db" / "schema" / schema).read_text(encoding="utf-8"))
        conn.exec_driver_sql(DROITS)
    adresse = engine.url.set(drivername="postgresql", username=ROLE, password=mot_de_passe)
    return adresse.render_as_string(hide_password=False)


def verifier(adresse: str) -> bool:
    engine = create_engine(adresse)
    conforme = True
    for requete, attendu in CONTROLES:
        with engine.connect() as conn:  # jamais validé : aucune écriture ne reste
            try:
                conn.execute(text(requete))
                obtenu = True
            except ProgrammingError:  # droit refusé
                obtenu = False
        conforme &= obtenu == attendu
        print(f"  [{'OK' if obtenu == attendu else 'PROBLEME'}] {'permis ' if obtenu else 'refusé '} : {requete}")
    engine.dispose()
    return conforme


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if sys.platform != "win32":
        print("À lancer sous Windows : l'adresse passe par le presse-papiers.")
        return 1
    print(f"Création du compte {ROLE}...")
    adresse = creer_role(get_engine())
    if not verifier(adresse):
        print("Les droits ne sont pas ceux attendus : ne changez rien sur Vercel.")
        return 1
    copier(adresse)
    print("\nL'adresse est dans le presse-papiers. Ne la collez que dans Vercel :")
    print("  Settings > Environment Variables > DATABASE_URL > Edit > coller > Save, puis Redeploy.")
    input("\nAppuyez sur Entrée une fois enregistrée, pour vider le presse-papiers. ")
    copier("")
    return 0


if __name__ == "__main__":
    sys.exit(main())
