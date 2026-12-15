-- Wedding planner schema.
-- (The access model below was replaced in 0002: the server now uses Supabase's secret key.)
-- Original access model: the browser never talks to Supabase. The Next.js server calls the
-- Data API with the project's publishable key plus a private "x-app-key" header.
-- Row level security only lets a request through when that header's SHA-256
-- matches the hash stored in private.app_keys, so the publishable key alone
-- can read or change nothing.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_keys (
  key_hash text primary key,
  label text not null default 'server',
  created_at timestamptz not null default now()
);
revoke all on private.app_keys from public, anon, authenticated;

create or replace function private.request_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.app_keys k
    where k.key_hash = encode(
      extensions.digest(
        coalesce(current_setting('request.headers', true)::json ->> 'x-app-key', ''),
        'sha256'),
      'hex')
  );
$$;
revoke all on function private.request_allowed() from public;
grant usage on schema private to anon;
grant execute on function private.request_allowed() to anon;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create table public.settings (
  id smallint primary key default 1 check (id = 1),
  title text not null default 'Malithi & Timal',
  bride text not null default '',
  groom text not null default '',
  wedding_date date,
  venue text not null default '',
  currency text not null default 'A$',
  budget numeric(12,2) not null default 0,
  categories text[] not null default array['Planner/Coordinator','Entertainment','Beauty and Health','Cake','Catering','Ceremony Music','Dress and Attire - Bride','Suit - Groom','Favors and Gifts','Flowers & Decoration','Invitations','Jewelry','Officiant','Photography','Videography','Transportation','Host','Hair and Makeup','Venue','Food and Beverage','Others'],
  meals text[] not null default array['Fish','Chicken','Beef','Pork','Vegetarian'],
  diets text[] not null default array['None','Gluten Free','Nuts Free','Vegetarian','No Dairy'],
  updated_at timestamptz not null default now()
);

create table public.seating_tables (
  id text primary key default gen_random_uuid()::text,
  name text not null default '',
  capacity integer check (capacity is null or capacity >= 0),
  sort_order integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guests (
  id text primary key default gen_random_uuid()::text,
  name text not null default '',
  side text not null default '' check (side in ('', 'Bride', 'Groom', 'Both')),
  children integer not null default 0 check (children >= 0),
  table_id text references public.seating_tables(id) on delete set null,
  rsvp text not null default '' check (rsvp in ('', 'Yes', 'No')),
  meal text not null default '',
  diet text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  state text not null default '',
  country text not null default 'Australia',
  zip text not null default '',
  save_the_date boolean not null default false,
  invite_sent boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guests_table_id_idx on public.guests(table_id);

create table public.expenses (
  id text primary key default gen_random_uuid()::text,
  description text not null default '',
  category text not null default '',
  due date,
  planned numeric(12,2),
  actual numeric(12,2),
  paid numeric(12,2),
  vendor text not null default '',
  phone text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id text primary key default gen_random_uuid()::text,
  text text not null default '',
  phase text not null default 'p24' check (phase in ('p24','p10','p8','p6','p3','p1','w3','w1')),
  due date,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id text primary key default gen_random_uuid()::text,
  section text not null default 'pre' check (section in ('pre','cer','rec')),
  time text not null default '',
  event text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['settings','seating_tables','guests','expenses','tasks','events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    execute format('create policy %I on public.%I for all to anon using ((select private.request_allowed())) with check ((select private.request_allowed()))', t || '_server_only', t);
  end loop;
end $$;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;

insert into public.settings (id) values (1) on conflict do nothing;
