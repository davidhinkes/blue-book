CREATE TABLE essays (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  text TEXT,
  created_at TEXT NOT NULL,
  started_at TEXT,
  submitted_at TEXT,
  expires_at TEXT NOT NULL
);

CREATE INDEX essays_expires_at ON essays (expires_at);
