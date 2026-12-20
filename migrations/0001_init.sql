CREATE TABLE cards (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  barcode1 TEXT NOT NULL,
  barcode1_format TEXT NOT NULL,
  barcode2 TEXT NOT NULL,
  barcode2_format TEXT NOT NULL,
  face_value INTEGER NOT NULL CHECK (face_value > 0),
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (barcode1, barcode2)
);

CREATE TABLE entries (
  id INTEGER PRIMARY KEY,
  card_id INTEGER NOT NULL REFERENCES cards(id),
  kind TEXT NOT NULL CHECK (kind IN ('spend','adjust')),
  amount INTEGER NOT NULL,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  client_id TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_entries_card ON entries(card_id, date);

CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);
INSERT INTO login_attempts (id, failures) VALUES (1, 0);
