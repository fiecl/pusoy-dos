-- Pusoy Dos database schema.
-- Safe to run repeatedly — everything uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY,
  username        TEXT UNIQUE NOT NULL,
  username_lower  TEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  matches_played  INT NOT NULL DEFAULT 0,
  matches_won     INT NOT NULL DEFAULT 0,
  rounds_played   INT NOT NULL DEFAULT 0,
  rounds_won      INT NOT NULL DEFAULT 0,
  total_points    INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS users_username_lower_idx ON users(username_lower);

CREATE TABLE IF NOT EXISTS matches (
  id              UUID PRIMARY KEY,
  user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  difficulty      TEXT NOT NULL,
  end_mode        TEXT NOT NULL,
  rounds          INT NOT NULL,
  final_scores    INT[] NOT NULL,
  overall_winner  INT,
  player_names    TEXT[] NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS matches_user_idx ON matches(user_id, finished_at DESC);

CREATE TABLE IF NOT EXISTS round_results (
  id                SERIAL PRIMARY KEY,
  match_id          UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  round_num         INT NOT NULL,
  finishers         INT[] NOT NULL,
  points_this_round INT[] NOT NULL
);

CREATE INDEX IF NOT EXISTS round_results_match_idx ON round_results(match_id, round_num);
