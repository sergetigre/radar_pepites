-- RadarPépites — Valeur marchande Sofascore (en euros).
-- Déjà collectée dans data/bronze/*_players_info.csv, jamais chargée jusqu'ici.
-- C'est la DERNIÈRE valeur connue du joueur, pas celle de chaque saison :
-- valeur_maj donne la date du relevé.

ALTER TABLE silver.players_info
    ADD COLUMN IF NOT EXISTS valeur_marchande BIGINT,
    ADD COLUMN IF NOT EXISTS valeur_maj       DATE;

ALTER TABLE public.dim_joueurs
    ADD COLUMN IF NOT EXISTS valeur_marchande BIGINT,
    ADD COLUMN IF NOT EXISTS valeur_maj       DATE;
