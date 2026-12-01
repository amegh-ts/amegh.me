-- One row per device: what the lobby remembers (look, name, coins). The key is a salted SHA-256 of the browser's random
-- device id, so the table holds nothing that identifies a person.
CREATE TABLE IF NOT EXISTS profiles (
  device TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
