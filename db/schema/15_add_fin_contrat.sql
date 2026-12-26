-- RadarPépites — Fin de contrat (Sofascore, data/bronze/*_effectifs.csv).
-- Dernière date connue du joueur, comme la valeur marchande.

ALTER TABLE silver.players_info  ADD COLUMN IF NOT EXISTS fin_contrat DATE;
ALTER TABLE public.dim_joueurs   ADD COLUMN IF NOT EXISTS fin_contrat DATE;
