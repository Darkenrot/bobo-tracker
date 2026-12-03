PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('feeding', 'sleep', 'diaper', 'pumping', 'freezing', 'thawing', 'tummy_time')),
  occurred_at TEXT NOT NULL,
  ended_at TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (ended_at IS NULL OR ended_at > occurred_at)
);

CREATE INDEX IF NOT EXISTS idx_activities_occurred_at ON activities(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_kind_time ON activities(kind, occurred_at DESC);

CREATE TABLE IF NOT EXISTS feeding_details (
  activity_id TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  amount_ml INTEGER NOT NULL CHECK (amount_ml > 0)
);

CREATE TABLE IF NOT EXISTS diaper_details (
  activity_id TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  diaper_type TEXT NOT NULL CHECK (diaper_type IN ('pee', 'poop', 'mixed'))
);

CREATE TABLE IF NOT EXISTS pumping_details (
  activity_id TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('left', 'right', 'both')),
  left_ml INTEGER CHECK (left_ml IS NULL OR left_ml > 0),
  right_ml INTEGER CHECK (right_ml IS NULL OR right_ml > 0),
  CHECK (
    (side = 'left' AND left_ml IS NOT NULL AND right_ml IS NULL) OR
    (side = 'right' AND left_ml IS NULL AND right_ml IS NOT NULL) OR
    (side = 'both' AND left_ml IS NOT NULL AND right_ml IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS tummy_time_details (
  activity_id TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0)
);

CREATE TABLE IF NOT EXISTS freezer_bags (
  frozen_on TEXT NOT NULL,
  amount_ml INTEGER NOT NULL CHECK (amount_ml > 0),
  frozen_activity_id TEXT NOT NULL UNIQUE REFERENCES activities(id) ON DELETE CASCADE,
  thawed_on TEXT,
  thaw_activity_id TEXT UNIQUE REFERENCES activities(id) ON DELETE SET NULL,
  PRIMARY KEY (frozen_on, amount_ml),
  CHECK ((thawed_on IS NULL AND thaw_activity_id IS NULL) OR (thawed_on IS NOT NULL AND thaw_activity_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS thaw_details (
  activity_id TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  frozen_on TEXT NOT NULL,
  amount_ml INTEGER NOT NULL,
  FOREIGN KEY (frozen_on, amount_ml) REFERENCES freezer_bags(frozen_on, amount_ml) ON DELETE RESTRICT
);

CREATE TRIGGER IF NOT EXISTS ensure_bag_available_before_thaw
BEFORE INSERT ON thaw_details
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM freezer_bags b
    WHERE b.frozen_on = NEW.frozen_on AND b.amount_ml = NEW.amount_ml
      AND b.thawed_on IS NOT NULL AND b.thaw_activity_id = NEW.activity_id
  ) THEN RAISE(ABORT, 'freezer bag unavailable') END;
END;

CREATE INDEX IF NOT EXISTS idx_freezer_bags_active ON freezer_bags(thawed_on, frozen_on);

