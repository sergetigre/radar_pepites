-- RadarPépites — statistiques Sofascore en plus de celles du Score (duels,
-- centres, erreurs...), collectées par etl/extract/datafc_stats_avancees.py.
-- `stats` garde les noms et les totaux de la saison donnés par Sofascore, qui ne
-- documente pas ses champs : en ajouter ou en perdre un ne change pas la table.

CREATE TABLE IF NOT EXISTS public.stats_avancees (
    joueur_id TEXT        NOT NULL,
    ligue_id  VARCHAR(10) NOT NULL,
    saison_id VARCHAR(9)  NOT NULL,
    minutes   FLOAT       NOT NULL,
    stats     JSONB       NOT NULL,
    date_maj  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (joueur_id, saison_id, ligue_id)
);

-- Compte limité du site (tools/role_site.py), s'il existe : lecture seule.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'site_radarpepites') THEN
        GRANT SELECT ON public.stats_avancees TO site_radarpepites;
    END IF;
END $$;
