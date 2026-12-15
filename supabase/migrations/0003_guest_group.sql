-- Family or friend group for each guest (shown under the name and used for seating).
alter table public.guests add column if not exists group_name text not null default '';
