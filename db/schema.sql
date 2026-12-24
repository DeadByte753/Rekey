-- Applied on every start, so every statement must be safe to repeat.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists users_username_key on users (lower(username));

-- Only the sha256 of the cookie token is stored.
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_expires_at_idx on sessions (expires_at);

-- week is the Monday (UTC) of the week the challenge was solved in.
create table if not exists solves (
  user_id uuid not null references users (id) on delete cascade,
  challenge text not null,
  week date not null,
  points int not null,
  solved_at timestamptz not null default now(),
  primary key (user_id, challenge, week)
);
create index if not exists solves_week_idx on solves (week, user_id);

-- Rate limiting. Old rows are pruned by takeAttempt() in lib/db.ts.
create table if not exists attempts (
  id bigint generated always as identity primary key,
  kind text not null,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists attempts_kind_key_at_idx on attempts (kind, key, at);
create index if not exists attempts_at_idx on attempts (at);
