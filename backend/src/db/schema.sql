-- Pusoy Dos database schema (idempotent).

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
  total_points    INT NOT NULL DEFAULT 0,
  avatar_path     TEXT
);

-- Backfill for existing deployments.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_path TEXT;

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
  game_type       TEXT NOT NULL DEFAULT 'pusoy-dos',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE matches ADD COLUMN IF NOT EXISTS game_type TEXT NOT NULL DEFAULT 'pusoy-dos';
CREATE INDEX IF NOT EXISTS matches_user_idx ON matches(user_id, finished_at DESC);

CREATE TABLE IF NOT EXISTS round_results (
  id                SERIAL PRIMARY KEY,
  match_id          UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  round_num         INT NOT NULL,
  finishers         INT[] NOT NULL,
  points_this_round INT[] NOT NULL
);
CREATE INDEX IF NOT EXISTS round_results_match_idx ON round_results(match_id, round_num);

CREATE TABLE IF NOT EXISTS cpu_profiles (
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot        INT  NOT NULL CHECK (slot BETWEEN 1 AND 16),
  name        TEXT,
  avatar_path TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, slot)
);

-- Widen the slot range for existing deployments created when the limit was 1..3.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'cpu_profiles'
      AND constraint_name = 'cpu_profiles_slot_check'
  ) THEN
    ALTER TABLE cpu_profiles DROP CONSTRAINT cpu_profiles_slot_check;
    ALTER TABLE cpu_profiles ADD CONSTRAINT cpu_profiles_slot_check CHECK (slot BETWEEN 1 AND 16);
  END IF;
END $$;

-- Persist in-progress Ascend matches so a browser refresh doesn't wipe them.
-- One row per user; JSONB stores the full AscendMatch object including hands,
-- round history, placements, and seat mapping. Rows are deleted when a match
-- reaches its champion (or is explicitly discarded).
CREATE TABLE IF NOT EXISTS active_ascend_matches (
  user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  match_id   UUID NOT NULL UNIQUE,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS active_ascend_matches_match_id_idx ON active_ascend_matches(match_id);
