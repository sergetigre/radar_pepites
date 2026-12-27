-- RadarPépites — joueurs en vedette, publiés depuis le studio (/suivi/studio).
-- Un numéro = un joueur et une fonction de l'appli à montrer. Les chiffres ne
-- sont pas copiés : la page du numéro lit toujours les données du jour.

CREATE TABLE IF NOT EXISTS public.vedettes (
    numero     INTEGER     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    joueur_id  TEXT        NOT NULL,
    sujet      TEXT        NOT NULL,  -- fonction montrée ; liste dans web-next/lib/vedette.ts
    publiee_le TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Compte limité du site (tools/role_site.py), s'il existe : il publie un numéro
-- ou le retire, sans pouvoir modifier autre chose.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'site_radarpepites') THEN
        GRANT SELECT, DELETE ON public.vedettes TO site_radarpepites;
        GRANT INSERT (joueur_id, sujet) ON public.vedettes TO site_radarpepites;
    END IF;
END $$;
