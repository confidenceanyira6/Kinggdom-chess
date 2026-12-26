import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import './game.css';
import './local.css';

type Props = { kind: 'friend' | 'tournament'; game: string; me: string; onGame: (id: string) => void; onClose: () => void; onEvents: () => void };

export default function Lobby({ kind, game, me, onGame, onClose, onEvents }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    if (kind !== 'tournament') return;
    (async () => {
      const { data } = await supabase.from('tournament_players').select('tournament_id').eq('player_id', me);
      const ids = (data ?? []).map((r: any) => r.tournament_id);
      if (!ids.length) return;
      const found = await supabase.from('tournaments').select('*').in('id', ids);
      setEvents(found.data ?? []);
    })();
  }, [kind, me]);

  async function create() {
    const { data, error } = await supabase.from('games').insert({ white_player_id: me, game_type: game, mode: 'casual', status: 'waiting', time_control: 'invite' }).select().single();
    if (error) setError(error.message); else onGame(data.id);
  }
  async function join() {
    const id = code.trim();
    const { error } = await supabase.rpc('join_game', { p_game_id: id });
    if (error) {
      const mine = await supabase.from('games').select('id').eq('id', id).maybeSingle();
      if (!mine.data) return setError(error.message);
    }
    onGame(id);
  }
  async function play(t: any) {
    const type = String(t.description ?? '').toLowerCase().includes('checkers') ? 'checkers' : 'chess';
    const { data, error } = await supabase.rpc('find_tournament_match', { p_tournament_id: t.id, p_game_type: type });
    if (error) setError(error.message); else onGame(data.id);
  }

  return createPortal(
    <div className="kg kg-lobby">
      <div className="kg-sheet">
        {kind === 'friend' ? <>
          <b>Play a friend ({game})</b>
          <button onClick={create}>Create a room</button>
          <form onSubmit={(e) => { e.preventDefault(); join(); }}><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste room code" /><button>Join</button></form>
        </> : <>
          <b>Your tournaments</b>
          {events.map((t) => <button key={t.id} onClick={() => play(t)}>Play match: {t.title}</button>)}
          {!events.length && <small>You have not joined a tournament yet.</small>}
          <button onClick={onEvents}>See all tournaments</button>
        </>}
        {error && <small>{error}</small>}
        <button onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body,
  );
}
