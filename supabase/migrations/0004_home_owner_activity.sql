-- Home page: who looks after each task, and a short log of recent changes.
-- Additive only: a new column with a default and a new table. Older app versions ignore both.

alter table public.tasks add column if not exists owner text not null default ''
  check (owner in ('', 'Bride', 'Groom', 'Both'));

create table if not exists public.activity (
  id text primary key default gen_random_uuid()::text,
  who text not null default '' check (who in ('', 'Bride', 'Groom')),
  text text not null default '' check (char_length(text) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists activity_created_at_idx on public.activity (created_at desc);

-- Same rule as every other table: only the app's server (secret key) can read or write.
alter table public.activity enable row level security;
revoke all on public.activity from anon, authenticated;
grant all on public.activity to service_role;
