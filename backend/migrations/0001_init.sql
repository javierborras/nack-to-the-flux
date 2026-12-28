-- Portable SQLite / Cloudflare D1 schema for cross-platform player identity and scores.

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_norm TEXT NOT NULL UNIQUE,
  avatar_kind TEXT NOT NULL CHECK (avatar_kind IN ('preset', 'oauth')),
  avatar_preset_id TEXT NOT NULL,
  avatar_url TEXT,
  needs_profile_setup INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_identities (
  provider TEXT NOT NULL CHECK (provider IN ('google', 'steam', 'roblox')),
  provider_subject TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  email TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, provider_subject)
);

CREATE INDEX IF NOT EXISTS idx_player_identities_player
  ON player_identities(player_id);

CREATE TABLE IF NOT EXISTS score_runs (
  id TEXT PRIMARY KEY,
  client_run_id TEXT NOT NULL UNIQUE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('flux_chase', 'wild_gunman')),
  score INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('web', 'roblox', 'steam')),
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_score_runs_player_mode
  ON score_runs(player_id, game_mode, created_at DESC);

CREATE TABLE IF NOT EXISTS player_high_scores (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('flux_chase', 'wild_gunman')),
  best_score INTEGER NOT NULL,
  best_run_id TEXT NOT NULL REFERENCES score_runs(id),
  platform TEXT NOT NULL CHECK (platform IN ('web', 'roblox', 'steam')),
  meta_json TEXT NOT NULL DEFAULT '{}',
  achieved_at TEXT NOT NULL,
  PRIMARY KEY (player_id, game_mode)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_mode_score
  ON player_high_scores(game_mode, best_score DESC, achieved_at ASC);
