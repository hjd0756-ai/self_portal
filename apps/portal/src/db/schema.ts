export const schema = `
CREATE TABLE IF NOT EXISTS scenes (
  slug TEXT PRIMARY KEY,
  space TEXT NOT NULL CHECK(space IN ('work','life')),
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  accent TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
  path TEXT NOT NULL,
  built_in INTEGER NOT NULL CHECK(built_in IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS portal_state (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  focus_scene_slug TEXT,
  focus_next_step TEXT,
  FOREIGN KEY(focus_scene_slug) REFERENCES scenes(slug)
) STRICT;
CREATE TABLE IF NOT EXISTS recent_visits (
  scene_slug TEXT PRIMARY KEY,
  visited_at TEXT NOT NULL,
  FOREIGN KEY(scene_slug) REFERENCES scenes(slug) ON DELETE CASCADE
) STRICT;
`
