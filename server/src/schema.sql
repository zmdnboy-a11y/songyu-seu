PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL,
  major TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT '不方便透露',
  campus TEXT NOT NULL DEFAULT '九龙湖',
  campus_pref TEXT NOT NULL DEFAULT 'any',
  avatar_url TEXT NOT NULL DEFAULT '',
  photos_json TEXT NOT NULL DEFAULT '[]',
  bio TEXT NOT NULL DEFAULT '',
  ideal_type TEXT NOT NULL DEFAULT '',
  mbti TEXT NOT NULL DEFAULT '',
  height_cm INTEGER,
  hometown TEXT NOT NULL DEFAULT '',
  contact_type TEXT NOT NULL DEFAULT 'wechat',
  contact_value TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'organizer')),
  is_banned INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_codes_email_purpose ON verification_codes (email, purpose, created_at);

CREATE TABLE IF NOT EXISTS survey_answers (
  user_id INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  value_json TEXT NOT NULL,
  is_important INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  signup_opens_at TEXT NOT NULL,
  signup_closes_at TEXT NOT NULL,
  reveal_starts_at TEXT NOT NULL,
  reveal_ends_at TEXT,
  max_participants INTEGER,
  campus_filter TEXT,
  grade_filter TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_by INTEGER,
  matched_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS session_signups (
  session_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  avoid_note TEXT NOT NULL DEFAULT '',
  joined_at TEXT NOT NULL,
  left_at TEXT,
  PRIMARY KEY (session_id, user_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS match_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  partner_id INTEGER,
  pair_key TEXT,
  score INTEGER,
  reason_text TEXT NOT NULL DEFAULT '',
  topics_json TEXT NOT NULL DEFAULT '[]',
  cautions_json TEXT NOT NULL DEFAULT '[]',
  my_decision TEXT NOT NULL DEFAULT 'accepted',
  pair_status TEXT NOT NULL DEFAULT 'confirmed',
  decided_at TEXT,
  published_at TEXT NOT NULL,
  UNIQUE (session_id, user_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (partner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS pool_entries (
  session_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'unmatched',
  entered_at TEXT NOT NULL,
  matched_partner_id INTEGER,
  matched_at TEXT,
  PRIMARY KEY (session_id, user_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_pool_entries_session ON pool_entries (session_id);

CREATE TABLE IF NOT EXISTS pool_choices (
  session_id INTEGER NOT NULL,
  from_user_id INTEGER NOT NULL,
  to_user_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  greeting TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (session_id, from_user_id, to_user_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (from_user_id) REFERENCES users(id),
  FOREIGN KEY (to_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_pool_choices_to ON pool_choices (session_id, to_user_id, action);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER NOT NULL,
  target_user_id INTEGER,
  session_id INTEGER,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  handled_by INTEGER,
  handled_at TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (reporter_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dev_inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  session_id INTEGER,
  actor_id INTEGER,
  purpose TEXT NOT NULL DEFAULT 'match',
  provider TEXT NOT NULL DEFAULT 'openai',
  model TEXT NOT NULL DEFAULT '',
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd REAL NOT NULL DEFAULT 0,
  success INTEGER NOT NULL DEFAULT 0,
  error_message TEXT NOT NULL DEFAULT '',
  request_id TEXT,
  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage (created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_session ON ai_usage (session_id);
