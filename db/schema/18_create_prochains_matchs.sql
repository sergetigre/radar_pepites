-- RadarPépites — prochains matchs de chaque championnat.
-- Remplacé à chaque collecte par etl/extract/datafc_matchs.py : les matchs
-- reportés ou déplacés sont ainsi toujours à la bonne date.

CREATE TABLE IF NOT EXISTS public.prochains_matchs (
    match_id     BIGINT      PRIMARY KEY,
    ligue_id     TEXT        NOT NULL,
    journee      INTEGER,
    debut        TIMESTAMPTZ NOT NULL,
    domicile_id  TEXT        NOT NULL,
    domicile     TEXT        NOT NULL,
    exterieur_id TEXT        NOT NULL,
    exterieur    TEXT        NOT NULL
);
