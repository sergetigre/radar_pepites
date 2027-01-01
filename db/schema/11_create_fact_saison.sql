-- RadarPépites — Une ligne par joueur et par saison, tous clubs confondus.
-- Alimentée par etl/load/gold_builder.py à partir de fact_stats, qui garde
-- une ligne par club. C'est cette table qui porte le Score Pépite et que le
-- site doit lire pour les fiches, classements et recherches.

CREATE TABLE IF NOT EXISTS public.fact_saison (
    joueur_id              TEXT  NOT NULL REFERENCES public.dim_joueurs(joueur_id) ON DELETE CASCADE,
    saison_id              TEXT  NOT NULL REFERENCES public.dim_saisons(saison_id),
    equipe_id              TEXT  NOT NULL REFERENCES public.dim_equipes(equipe_id),  -- club où il a le plus joué
    ligue_id               TEXT  NOT NULL REFERENCES public.dim_ligues(ligue_id),    -- ligue de ce club
    poste_id               TEXT  REFERENCES public.dim_postes(poste_id),
    equipes                TEXT,                 -- tous les clubs de la saison, principal en premier
    nb_clubs               INT   NOT NULL DEFAULT 1,
    coeff_ligue            FLOAT,                -- pondéré par les minutes si plusieurs ligues
    age                    INT,
    est_u23                BOOLEAN GENERATED ALWAYS AS (age <= 23) STORED,

    matchs_joues           INT,
    matchs_titulaire       INT,
    minutes                INT,
    buts                   FLOAT,
    passes_dec             FLOAT,
    tirs                   FLOAT,
    tirs_cadres            FLOAT,
    xg                     FLOAT,
    xag                    FLOAT,
    goals_prevented        FLOAT,

    buts_p90               FLOAT,
    passes_dec_p90         FLOAT,
    xg_p90                 FLOAT,
    xag_p90                FLOAT,
    tirs_p90               FLOAT,
    tirs_cadres_p90        FLOAT,
    dribbles_p90           FLOAT,
    key_passes_p90         FLOAT,
    tackles_p90            FLOAT,
    interceptions_p90      FLOAT,
    degagements_p90        FLOAT,
    saves_p90              FLOAT,
    duels_aeriens_pct      FLOAT,
    passes_pct             FLOAT,
    save_pct               FLOAT,
    clean_sheets_pct       FLOAT,
    long_balls_pct         FLOAT,
    rating                 FLOAT,

    pct_goals_p90          FLOAT,
    pct_xg_p90             FLOAT,
    pct_assists_p90        FLOAT,
    pct_xag_p90            FLOAT,
    pct_shots_p90          FLOAT,
    pct_tirs_cadres_p90    FLOAT,
    pct_key_passes_p90     FLOAT,
    pct_dribbles_p90       FLOAT,
    pct_tackles_p90        FLOAT,
    pct_interceptions_p90  FLOAT,
    pct_degagements_p90    FLOAT,
    pct_duels_aeriens_pct  FLOAT,
    pct_passes_pct         FLOAT,
    pct_goals_prevented    FLOAT,
    pct_save_pct           FLOAT,
    pct_saves_p90          FLOAT,
    pct_clean_sheets_pct   FLOAT,
    pct_long_balls_pct     FLOAT,
    score_pepite           FLOAT,
    score_pepite_corrige   FLOAT,
    score_rang_ligue       INT,
    score_rang_global      INT,

    has_fbref_data         BOOLEAN NOT NULL DEFAULT FALSE,
    has_sofascore_data     BOOLEAN NOT NULL DEFAULT FALSE,
    date_maj               TIMESTAMP DEFAULT NOW(),

    PRIMARY KEY (joueur_id, saison_id)
);

CREATE INDEX IF NOT EXISTS idx_saison_filtres ON public.fact_saison(saison_id, ligue_id, poste_id);
CREATE INDEX IF NOT EXISTS idx_saison_u23     ON public.fact_saison(saison_id) WHERE est_u23;

-- Statistiques avancées qui comptent dans le Score (etl/load/avancees_score.py).
ALTER TABLE public.fact_saison
    ADD COLUMN IF NOT EXISTS npgoals_p90           FLOAT,  -- np : sans les penaltys
    ADD COLUMN IF NOT EXISTS npxg_p90              FLOAT,
    ADD COLUMN IF NOT EXISTS passes_tiers_p90      FLOAT,
    ADD COLUMN IF NOT EXISTS centres_p90           FLOAT,
    ADD COLUMN IF NOT EXISTS recuperations_p90     FLOAT,
    ADD COLUMN IF NOT EXISTS gagnes_haut_p90       FLOAT,
    ADD COLUMN IF NOT EXISTS duels_sol_pct         FLOAT,
    ADD COLUMN IF NOT EXISTS pct_npgoals_p90       FLOAT,
    ADD COLUMN IF NOT EXISTS pct_npxg_p90          FLOAT,
    ADD COLUMN IF NOT EXISTS pct_passes_tiers_p90  FLOAT,
    ADD COLUMN IF NOT EXISTS pct_centres_p90       FLOAT,
    ADD COLUMN IF NOT EXISTS pct_recuperations_p90 FLOAT,
    ADD COLUMN IF NOT EXISTS pct_gagnes_haut_p90   FLOAT,
    ADD COLUMN IF NOT EXISTS pct_duels_sol_pct     FLOAT;
ALTER TABLE public.fact_saison
    ADD COLUMN IF NOT EXISTS dribbles_subis_p90     FLOAT,
    ADD COLUMN IF NOT EXISTS pct_dribbles_subis_p90 FLOAT,  -- 100 = le moins dribblé
    ADD COLUMN IF NOT EXISTS ballons_captes_p90     FLOAT,
    ADD COLUMN IF NOT EXISTS pct_ballons_captes_p90 FLOAT,
    ADD COLUMN IF NOT EXISTS sorties_p90            FLOAT,
    ADD COLUMN IF NOT EXISTS pct_sorties_p90        FLOAT;
