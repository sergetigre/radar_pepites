-- RadarPépites — mises à jour demandées depuis la page /suivi du site.
-- Le site écrit une demande, le PC (tools/ecouter_site.py) l'exécute.

CREATE TABLE IF NOT EXISTS public.demandes_alimentation (
    demande_id   SERIAL      PRIMARY KEY,
    operation    TEXT        NOT NULL,   -- 'maj', 'charger' ou une étape ; le PC refuse le reste
    statut       TEXT        NOT NULL DEFAULT 'attente'
                 CHECK (statut IN ('attente', 'encours', 'reussie', 'echec', 'arretee', 'expiree')),
    arret        BOOLEAN     NOT NULL DEFAULT FALSE,  -- arrêt demandé depuis le site
    demandee_le  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    commencee_le TIMESTAMPTZ,
    finie_le     TIMESTAMPTZ
);

-- Une seule demande à la fois, même avec deux clics simultanés.
CREATE UNIQUE INDEX IF NOT EXISTS demandes_alimentation_active
    ON public.demandes_alimentation ((TRUE)) WHERE statut IN ('attente', 'encours');
