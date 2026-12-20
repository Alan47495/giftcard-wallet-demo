-- 同一個帳戶下的多位使用者（共用密碼與資料）。舊資料的 member_id 為 NULL（未指定）。
CREATE TABLE members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
ALTER TABLE cards ADD COLUMN member_id INTEGER REFERENCES members(id);
ALTER TABLE entries ADD COLUMN member_id INTEGER REFERENCES members(id);
CREATE INDEX idx_entries_member ON entries(member_id, date);
