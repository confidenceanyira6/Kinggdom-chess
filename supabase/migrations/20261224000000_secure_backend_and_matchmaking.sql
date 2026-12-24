-- Applied to project slvsnhvvyxenabdfvkkg. Runs on top of kinggdom_chess_core_schema.
do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies where schemaname='public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;

create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant insert (id, username, display_name, avatar_url, bio) on public.profiles to authenticated;
grant update (id, username, display_name, avatar_url, bio) on public.profiles to authenticated;

create policy games_read on public.games for select to authenticated using (auth.uid() in (white_player_id, black_player_id));
create policy games_insert on public.games for insert to authenticated with check (white_player_id = auth.uid() and black_player_id is null and status = 'waiting' and mode = 'casual');
grant insert (white_player_id, game_type, mode, status, time_control) on public.games to authenticated;
create policy moves_read on public.game_moves for select to authenticated using (exists (select 1 from public.games g where g.id = game_id and auth.uid() in (g.white_player_id, g.black_player_id)));
create unique index if not exists game_moves_game_ply on public.game_moves (game_id, ply);

create unique index if not exists friendships_pair on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
alter table public.friendships add constraint friendships_not_self check (requester_id <> addressee_id);
create policy friends_read on public.friendships for select to authenticated using (auth.uid() in (requester_id, addressee_id));
create policy friends_insert on public.friendships for insert to authenticated with check (requester_id = auth.uid() and status = 'pending');
create policy friends_update on public.friendships for update to authenticated using (addressee_id = auth.uid()) with check (addressee_id = auth.uid());
create policy friends_delete on public.friendships for delete to authenticated using (auth.uid() in (requester_id, addressee_id));
grant insert (requester_id, addressee_id) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
grant delete on public.friendships to authenticated;

create policy messages_read on public.messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy messages_insert on public.messages for insert to authenticated with check (sender_id = auth.uid());
create policy messages_update on public.messages for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
grant insert (sender_id, recipient_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
create policy notes_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notes_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (read_at) on public.notifications to authenticated;
create policy ledger_read on public.wallet_ledger for select to authenticated using (user_id = auth.uid());

create policy t_read on public.tournaments for select to anon, authenticated using (true);
create policy t_insert on public.tournaments for insert to authenticated with check (host_id = auth.uid() and status = 'registration');
create policy t_update on public.tournaments for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());
grant insert (host_id, title, description, format, starts_at, max_players) on public.tournaments to authenticated;
grant update (title, description, starts_at, status) on public.tournaments to authenticated;
create policy tp_read on public.tournament_players for select to authenticated using (true);
create policy tp_insert on public.tournament_players for insert to authenticated with check (player_id = auth.uid());
create policy tp_delete on public.tournament_players for delete to authenticated using (player_id = auth.uid());
grant insert (tournament_id, player_id) on public.tournament_players to authenticated;
grant delete on public.tournament_players to authenticated;

create function public.check_tournament_join() returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = new.tournament_id for update;
  if t.status <> 'registration' then raise exception 'Registration is closed'; end if;
  if (select count(*) from public.tournament_players where tournament_id = t.id) >= t.max_players then raise exception 'Tournament is full'; end if;
  return new;
end $$;
create trigger tournament_join_check before insert on public.tournament_players for each row execute function public.check_tournament_join();

create function public.notify_event() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'messages' then
    insert into public.notifications (user_id, kind, title, payload) values (new.recipient_id, 'message', 'New message', jsonb_build_object('message_id', new.id));
  else
    insert into public.notifications (user_id, kind, title, payload) values (new.addressee_id, 'friend_request', 'New friend request', jsonb_build_object('friendship_id', new.id));
  end if;
  return new;
end $$;
create trigger messages_notify after insert on public.messages for each row execute function public.notify_event();
create trigger friendships_notify after insert on public.friendships for each row execute function public.notify_event();

create function public.find_match(p_game_type text) returns public.games language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into g from public.games where status = 'waiting' and mode = 'casual' and game_type = p_game_type and white_player_id <> me and black_player_id is null
    and created_at > now() - interval '10 minutes' order by created_at limit 1 for update skip locked;
  if found then
    update public.games set black_player_id = me, status = 'active', started_at = now(), updated_at = now() where id = g.id returning * into g;
    return g;
  end if;
  select * into g from public.games where status = 'waiting' and game_type = p_game_type and white_player_id = me and created_at > now() - interval '10 minutes' limit 1;
  if found then return g; end if;
  insert into public.games (white_player_id, game_type) values (me, p_game_type) returning * into g;
  return g;
end $$;

create function public.join_game(p_game_id uuid) returns public.games language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.games set black_player_id = auth.uid(), status = 'active', started_at = now(), updated_at = now()
    where id = p_game_id and status = 'waiting' and black_player_id is null and white_player_id <> auth.uid() returning * into g;
  if not found then raise exception 'Room is not available'; end if;
  return g;
end $$;

create function public.finish_game(p_game_id uuid, p_result text) returns void language plpgsql security definer set search_path = '' as $$
declare g public.games; rw int; rb int; sw numeric; delta int;
begin
  select * into g from public.games where id = p_game_id and status = 'active' for update;
  if not found then return; end if;
  select rating into rw from public.profiles where id = g.white_player_id;
  select rating into rb from public.profiles where id = g.black_player_id;
  sw := case p_result when 'white' then 1 when 'black' then 0 else 0.5 end;
  delta := round(32 * (sw - 1 / (1 + power(10::numeric, (rb - rw) / 400.0))));
  update public.games set status = 'completed', result = p_result, completed_at = now(), updated_at = now(),
    winner_id = case p_result when 'white' then g.white_player_id when 'black' then g.black_player_id end where id = g.id;
  update public.profiles set rating = rating + delta, wins = wins + (p_result = 'white')::int, losses = losses + (p_result = 'black')::int, draws = draws + (p_result = 'draw')::int where id = g.white_player_id;
  update public.profiles set rating = rating - delta, wins = wins + (p_result = 'black')::int, losses = losses + (p_result = 'white')::int, draws = draws + (p_result = 'draw')::int where id = g.black_player_id;
end $$;

create function public.resign_game(p_game_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game_id and auth.uid() in (white_player_id, black_player_id);
  if not found then raise exception 'Game not found'; end if;
  if g.status = 'waiting' then update public.games set status = 'abandoned', updated_at = now() where id = g.id;
  else perform public.finish_game(g.id, case when auth.uid() = g.white_player_id then 'black' else 'white' end);
  end if;
end $$;

create function public.apply_move(p_game_id uuid, p_player uuid, p_prev_updated timestamptz, p_fen text, p_pgn text, p_turn text, p_san text, p_result text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.games set fen = p_fen, pgn = p_pgn, turn = p_turn, updated_at = clock_timestamp() where id = p_game_id and status = 'active' and updated_at = p_prev_updated;
  if not found then raise exception 'Board changed, try again'; end if;
  insert into public.game_moves (game_id, ply, player_id, san, fen_after)
    values (p_game_id, (select coalesce(max(ply), 0) + 1 from public.game_moves where game_id = p_game_id), p_player, p_san, p_fen);
  if p_result is not null then perform public.finish_game(p_game_id, p_result); end if;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.find_match(text), public.join_game(uuid), public.resign_game(uuid) to authenticated;
grant execute on function public.finish_game(uuid, text), public.apply_move(uuid, uuid, timestamptz, text, text, text, text, text) to service_role;

alter publication supabase_realtime add table public.games, public.game_moves, public.messages, public.notifications;
