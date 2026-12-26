-- Applied to project slvsnhvvyxenabdfvkkg.
create or replace function public.find_tournament_match(p_tournament_id uuid, p_game_type text) returns public.games language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid(); k text := 'tournament:' || p_tournament_id::text;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from public.tournament_players where tournament_id = p_tournament_id and player_id = me) then raise exception 'Join this tournament first'; end if;
  perform pg_advisory_xact_lock(hashtext(k));
  select * into g from public.games where time_control = k and status in ('waiting','active') and (white_player_id = me or black_player_id = me) order by created_at desc limit 1;
  if found then return g; end if;
  select * into g from public.games where time_control = k and status = 'waiting' and black_player_id is null and created_at > now() - interval '30 minutes' order by created_at limit 1 for update;
  if found then
    update public.games set black_player_id = me, status = 'active', started_at = now(), updated_at = now() where id = g.id returning * into g;
    return g;
  end if;
  insert into public.games (white_player_id, game_type, mode, time_control) values (me, p_game_type, 'tournament', k) returning * into g;
  return g;
end $$;
revoke execute on function public.find_tournament_match(uuid, text) from public, anon;
grant execute on function public.find_tournament_match(uuid, text) to authenticated;
