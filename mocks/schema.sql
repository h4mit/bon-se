PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
   id TEXT PRIMARY KEY NOT NULL,
   phone TEXT UNIQUE NOT NULL,
   name TEXT NOT NULL,
   salt BLOB NOT NULL,
   digest BLOB NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS sessions (
   token_hash TEXT PRIMARY KEY NOT NULL,
   user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
   csrf TEXT NOT NULL,
   expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS accounts (
   id TEXT PRIMARY KEY NOT NULL,
   user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
   title TEXT NOT NULL,
   last4 TEXT NOT NULL CHECK(length(last4) = 4)
) STRICT;
CREATE INDEX IF NOT EXISTS accounts_owner ON accounts(user_id);
CREATE TABLE IF NOT EXISTS cards (
   id TEXT PRIMARY KEY NOT NULL,
   account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   title TEXT NOT NULL,
   last4 TEXT NOT NULL CHECK(length(last4) = 4),
   frozen INTEGER NOT NULL DEFAULT 0 CHECK(frozen IN (0, 1))
) STRICT;
CREATE TABLE IF NOT EXISTS transactions (
   id TEXT PRIMARY KEY NOT NULL,
   account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   title TEXT NOT NULL,
   category TEXT NOT NULL,
   amount INTEGER NOT NULL,
   occurred_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS transactions_account_time ON transactions(account_id, occurred_at);
