CREATE TABLE IF NOT EXISTS user_preferences (
  firebase_uid text PRIMARY KEY,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS transfers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  firebase_uid text NOT NULL REFERENCES user_preferences(firebase_uid) ON DELETE CASCADE,
  info_hash text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (firebase_uid, info_hash)
);
CREATE INDEX IF NOT EXISTS transfers_owner_created ON transfers(firebase_uid, created_at DESC);
