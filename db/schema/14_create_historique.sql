-- RadarPépites — Historique des collectes.
-- Bronze garde déjà un fichier daté par collecte ; silver et gold ne portent
-- que le dernier état. Ces tables gardent les états successifs côté gold.
-- Alimentées par etl/load/historique.py, à la fin du calcul du Score Pépite.
-- Aucune clé étrangère : un joueur retiré de dim_joueurs garde son passé.

-- Une ligne par joueur, par saison et par collecte (stats cumulées à cette date).
CREATE TABLE IF NOT EXISTS public.fact_saison_historique (
    joueur_id              TEXT  NOT NULL,
    saison_id              TEXT  NOT NULL,
    collecte_le            DATE  NOT NULL,       -- date du dernier fichier bronze de la saison
    equipe_id              TEXT,
    ligue_id               TEXT,
    poste_id               TEXT,
    age                    INT,
    matchs_joues           INT,
    matchs_titulaire       INT,
    minutes                INT,
    buts                   FLOAT,
    passes_dec             FLOAT,
    xg                     FLOAT,
    xag                    FLOAT,
    goals_prevented        FLOAT,
    buts_p90               FLOAT,
    passes_dec_p90         FLOAT,
    xg_p90                 FLOAT,
    xag_p90                FLOAT,
    key_passes_p90         FLOAT,
    dribbles_p90           FLOAT,
    tackles_p90            FLOAT,
    interceptions_p90      FLOAT,
    saves_p90              FLOAT,
    passes_pct             FLOAT,
    rating                 FLOAT,
    score_pepite           FLOAT,
    score_pepite_corrige   FLOAT,
    score_rang_ligue       INT,
    score_rang_global      INT,

    PRIMARY KEY (joueur_id, saison_id, collecte_le)
);

-- Version du calcul du Score : deux notes de versions différentes ne se comparent pas.
ALTER TABLE public.fact_saison_historique ADD COLUMN IF NOT EXISTS methode INT NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_historique_collecte
    ON public.fact_saison_historique (saison_id, collecte_le);

-- Une ligne par relevé de valeur marchande.
CREATE TABLE IF NOT EXISTS public.valeur_marchande_historique (
    joueur_id              TEXT    NOT NULL,
    releve_le              DATE    NOT NULL,
    valeur_marchande       BIGINT  NOT NULL,     -- euros

    PRIMARY KEY (joueur_id, releve_le)
);

-- Évolution d'une collecte à la suivante.
CREATE OR REPLACE VIEW gold.vue_evolution_joueur AS
SELECT
    h.joueur_id,
    j.nom_complet                                              AS joueur,
    h.saison_id,
    h.collecte_le,
    LAG(h.collecte_le) OVER w                                  AS collecte_precedente,
    h.equipe_id,
    h.equipe_id IS DISTINCT FROM LAG(h.equipe_id) OVER w
        AND LAG(h.collecte_le) OVER w IS NOT NULL              AS a_change_de_club,
    h.minutes,
    h.minutes - LAG(h.minutes) OVER w                          AS minutes_gagnees,
    h.buts,
    h.buts - LAG(h.buts) OVER w                                AS buts_gagnes,
    h.passes_dec,
    h.passes_dec - LAG(h.passes_dec) OVER w                    AS passes_dec_gagnees,
    h.score_pepite,
    ROUND((h.score_pepite - LAG(h.score_pepite) OVER w)::numeric, 2) AS evolution_score,
    h.score_rang_global,
    LAG(h.score_rang_global) OVER w - h.score_rang_global      AS places_gagnees
FROM public.fact_saison_historique h
LEFT JOIN public.dim_joueurs j ON j.joueur_id = h.joueur_id
WINDOW w AS (PARTITION BY h.joueur_id, h.saison_id ORDER BY h.collecte_le);
