CREATE TABLE IF NOT EXISTS shifts (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  revenue DOUBLE PRECISION NOT NULL CHECK (revenue >= 0),
  km DOUBLE PRECISION NOT NULL CHECK (km >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shifts_date ON shifts (date DESC, start_time ASC);

CREATE TABLE IF NOT EXISTS app_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  my_name TEXT NOT NULL DEFAULT 'Você',
  partner_name TEXT NOT NULL DEFAULT 'Amigo',
  my_split_percent INTEGER NOT NULL DEFAULT 50 CHECK (my_split_percent >= 0 AND my_split_percent <= 100),
  daily_goal DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (daily_goal >= 0),
  pin_hash TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_config (id, my_name, partner_name, my_split_percent, daily_goal)
VALUES (1, 'Você', 'Amigo', 50, 0)
ON CONFLICT (id) DO NOTHING;
