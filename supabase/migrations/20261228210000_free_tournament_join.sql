-- Joining a tournament no longer needs Premium.
create or replace function public.tournament_by_code(p_code text, p_join boolean default false)
returns public.tournaments language plpgsql security definer set search_path to '' as $$
declare t public.tournaments; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select x.* into t from public.tournaments x join public.tournament_codes c on c.tournament_id = x.id where c.code = upper(trim(p_code));
  if not found then raise exception 'No tournament has that code'; end if;
  if not p_join then return t; end if;
  perform pg_advisory_xact_lock(hashtext(t.id::text));
  if exists (select 1 from public.tournament_players where tournament_id = t.id and player_id = me) then return t; end if;
  if t.status::text in ('completed','cancelled') then raise exception 'This tournament has closed'; end if;
  if (select count(*) from public.tournament_players where tournament_id = t.id) >= t.max_players then raise exception 'This tournament is full'; end if;
  insert into public.tournament_players (tournament_id, player_id) values (t.id, me);
  return t;
end $$;
