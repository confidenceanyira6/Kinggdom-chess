alter table public.tournaments add column if not exists round_break_minutes int not null default 5;
