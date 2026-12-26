-- RadarPépites — matchs récents et performances de chaque joueur.
-- Rempli par etl/extract/datafc_matchs.py, à partir des lignes Sofascore.
-- Pas de clé étrangère : un match peut arriver avant la fiche d'un joueur.

CREATE TABLE IF NOT EXISTS public.matchs (
    match_id       BIGINT      PRIMARY KEY,
    ligue_id       TEXT        NOT NULL,
    saison_id      TEXT        NOT NULL,
    journee        INTEGER,
    debut          TIMESTAMPTZ NOT NULL,
    domicile_id    TEXT        NOT NULL,
    domicile       TEXT        NOT NULL,
    exterieur_id   TEXT        NOT NULL,
    exterieur      TEXT        NOT NULL,
    buts_domicile  INTEGER     NOT NULL,
    buts_exterieur INTEGER     NOT NULL
);
CREATE INDEX IF NOT EXISTS matchs_ligue_debut ON public.matchs (ligue_id, debut DESC);

CREATE TABLE IF NOT EXISTS public.matchs_joueurs (
    match_id      BIGINT           NOT NULL REFERENCES public.matchs ON DELETE CASCADE,
    joueur_id     TEXT             NOT NULL,
    nom           TEXT             NOT NULL,
    a_domicile    BOOLEAN          NOT NULL,
    titulaire     BOOLEAN          NOT NULL,
    minutes       INTEGER          NOT NULL,
    note          DOUBLE PRECISION,
    buts          INTEGER          NOT NULL,
    passes_dec    INTEGER          NOT NULL,
    tirs          INTEGER          NOT NULL,
    tirs_cadres   INTEGER          NOT NULL,
    xg            DOUBLE PRECISION,
    xa            DOUBLE PRECISION,
    passes_cles   INTEGER          NOT NULL,
    dribbles      INTEGER          NOT NULL,
    tacles        INTEGER          NOT NULL,
    interceptions INTEGER          NOT NULL,
    arrets        INTEGER          NOT NULL,
    buts_evites   DOUBLE PRECISION,
    PRIMARY KEY (match_id, joueur_id)
);
CREATE INDEX IF NOT EXISTS matchs_joueurs_joueur ON public.matchs_joueurs (joueur_id);
