-- Each player gets a seat in join order; seats 1-2, 3-4, ... play each other.
with s as (select tournament_id, player_id, row_number() over (partition by tournament_id order by joined_at, player_id) as n from public.tournament_players)
update public.tournament_players p set seed = s.n from s where p.tournament_id = s.tournament_id and p.player_id = s.player_id;

create or replace function public.check_tournament_join()
returns trigger language plpgsql security definer set search_path to '' as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = new.tournament_id for update;
  if t.status <> 'registration' then raise exception 'Registration is closed'; end if;
  if (select count(*) from public.tournament_players where tournament_id = t.id) >= t.max_players then raise exception 'Tournament is full'; end if;
  select min(g.n) into new.seed from generate_series(1, t.max_players) g(n)
    where not exists (select 1 from public.tournament_players p where p.tournament_id = t.id and p.seed = g.n);
  return new;
end $$;

create or replace function public.find_tournament_match(p_tournament_id uuid, p_game_type text)
returns public.games language plpgsql security definer set search_path to '' as $$
declare g public.games; me uuid := auth.uid(); k text := 'tournament:' || p_tournament_id::text; seat int; rival uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select seed into seat from public.tournament_players where tournament_id = p_tournament_id and player_id = me;
  if not found then raise exception 'Join this tournament first'; end if;
  select player_id into rival from public.tournament_players
    where tournament_id = p_tournament_id and seed = case when seat % 2 = 1 then seat + 1 else seat - 1 end;
  if rival is null then raise exception 'Waiting for your opponent to join. Tap Play my match again shortly.'; end if;
  perform pg_advisory_xact_lock(hashtext(k));
  select * into g from public.games where time_control = k and status = 'active'
    and ((white_player_id = me and black_player_id = rival) or (white_player_id = rival and black_player_id = me))
    order by created_at desc limit 1;
  if found then return g; end if;
  select * into g from public.games where time_control = k and status = 'waiting' and black_player_id is null
    and white_player_id in (me, rival) and created_at > now() - interval '30 minutes' order by created_at desc limit 1 for update;
  if found then
    if g.white_player_id = me then return g; end if;
    update public.games set black_player_id = me, status = 'active', started_at = now(), updated_at = now() where id = g.id returning * into g;
    return g;
  end if;
  insert into public.games (white_player_id, game_type, mode, time_control) values (me, p_game_type, 'tournament', k) returning * into g;
  return g;
end $$;
