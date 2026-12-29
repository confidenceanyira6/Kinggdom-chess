import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import FriendRoom from './FriendRoom';
import './game.css';
import './local.css';

type Props = { kind: 'friend' | 'tournament'; game: string; me: string; onGame: (id: string) => void; onClose: () => void; onEvents: () => void };

export default function Lobby({ kind, game, me, onGame, onClose, onEvents }: Props) {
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

  async function play(t: any) {
    const type = String(t.description ?? '').toLowerCase().includes('checkers') ? 'checkers' : 'chess';
    const { data, error } = await supabase.rpc('find_tournament_match', { p_tournament_id: t.id, p_game_type: type });
    if (error) setError(error.message); else onGame(data.id);
  }

  if (kind === 'friend') return <FriendRoom type={game} onGame={onGame} onClose={onClose} />;

  return createPortal(
    <div className="kg kg-lobby">
      <div className="kg-sheet">
        <b>Your tournaments</b>
        {events.map((t) => <button key={t.id} onClick={() => play(t)}>Play match: {t.title}</button>)}
        {!events.length && <small>You have not joined a tournament yet.</small>}
        <button onClick={onEvents}>See all tournaments</button>
        {error && <small>{error}</small>}
        <button onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body,
  );
}
