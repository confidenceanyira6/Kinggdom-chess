import { useCallback, useEffect, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { supabase } from './lib/supabase';
import VideoCall from './VideoCall';

type Row = any;
const START = Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8), c = i % 8; return (r + c) % 2 && r < 3 ? 'b' : (r + c) % 2 && r > 4 ? 'r' : '.'; }).join('');
const GLYPH: Record<string, string> = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F\uFE0E' };

export default function OnlineGame({ id, me, onLeave }: { id: string; me: string; onLeave: () => void }) {
  const [game, setGame] = useState<Row>(null);
  const [path, setPath] = useState<number[]>([]);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('games').select('*').eq('id', id).maybeSingle();
    if (data) setGame(data);
  }, [id]);

  useEffect(() => {
    load();
    const channel = supabase.channel(`db-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, () => load())
      .subscribe();
    const timer = setInterval(load, 3000);
    return () => { clearInterval(timer); supabase.removeChannel(channel); };
  }, [id, load]);

  if (!game) return <p>Loading game...</p>;

  const chessGame = game.game_type === 'chess';
  const white = game.white_player_id === me;
  const myTurn = game.status === 'active' && (game.turn === 'w') === white;
  const chess = chessGame ? new Chess(game.fen === 'start' ? undefined : game.fen) : null;
  const board: string = chessGame ? '' : preview || (game.fen === 'start' ? START : game.fen);
  const order = Array.from({ length: 64 }, (_, i) => (white ? i : 63 - i));
  const square = (i: number) => ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square;

  async function submit(move: object) {
    setBusy(true); setError('');
    const res = await supabase.functions.invoke('game-move', { body: { game_id: id, ...move } });
    if (res.error) {
      const body = await (res.error as Row).context?.json?.().catch(() => null);
      setError(body?.error ?? res.error.message);
    }
    await load();
    setPath([]); setPreview(''); setBusy(false);
  }

  function canJump(b: string[], i: number) {
    const p = b[i], r = Math.floor(i / 8), c = i % 8;
    const dirs = p === 'r' ? [-1] : p === 'b' ? [1] : [-1, 1];
    return dirs.some((dr) => [-1, 1].some((dc) => {
      const tr = r + dr * 2, tc = c + dc * 2;
      if (tr < 0 || tr > 7 || tc < 0 || tc > 7 || b[tr * 8 + tc] !== '.') return false;
      const mid = b[(r + dr) * 8 + c + dc];
      return mid !== '.' && mid.toLowerCase() !== p.toLowerCase();
    }));
  }

  function tap(i: number) {
    if (!myTurn || busy) return;
    setError('');
    if (chess) {
      const piece = chess.get(square(i));
      if (piece && piece.color === game.turn) return setPath([i]);
      if (path.length) submit({ from: square(path[0]), to: square(i) });
      return;
    }
    if (!preview && board[i].toLowerCase() === (white ? 'r' : 'b')) return setPath([i]);
    if (!path.length || board[i] !== '.') return;
    const from = path[path.length - 1];
    const next = [...path, i];
    const dr = Math.abs(Math.floor(i / 8) - Math.floor(from / 8));
    if (dr === 2 && Math.abs((i % 8) - (from % 8)) === 2) {
      const b = board.split('');
      const crowned = (b[from] === 'r' && i < 8) || (b[from] === 'b' && i > 55);
      b[i] = b[from]; b[from] = '.'; b[(from + i) / 2] = '.';
      if (!crowned && canJump(b, i)) { setPreview(b.join('')); return setPath(next); }
    }
    submit({ path: next });
  }

  async function resign() {
    const { error: e } = await supabase.rpc('resign_game', { p_game_id: id });
    if (e) setError(e.message); else load();
  }

  const status = game.status === 'waiting' ? 'Waiting for the other player...'
    : game.status === 'completed' ? (game.result === 'draw' ? 'Draw' : game.winner_id === me ? 'You won!' : 'You lost')
    : game.status === 'abandoned' ? 'Room closed'
    : myTurn ? 'Your turn' : "Opponent's turn";

  return (
    <section>
      <p><b>{status}</b> You play {chessGame ? (white ? 'White' : 'Black') : (white ? 'Red' : 'Black')}.</p>
      {game.status === 'waiting' && <button onClick={() => navigator.clipboard?.writeText(id)}>Copy room code</button>}
      {game.status === 'waiting' && <code>{id}</code>}
      <div className="cx-board">
        {order.map((i) => {
          const piece = chess?.get(square(i));
          const man = chessGame ? '.' : board[i];
          const dark = (Math.floor(i / 8) + (i % 8)) % 2;
          return <button key={i} aria-label={square(i)} className={`${dark ? 'dark' : 'light'}${path.includes(i) ? ' sel' : ''}`} onClick={() => tap(i)}>
            {piece && <span className={piece.color === 'w' ? 'wp' : 'bp'}>{GLYPH[piece.type]}</span>}
            {man !== '.' && <i className={man.toLowerCase() === 'r' ? 'red' : 'black'}>{man === man.toUpperCase() ? '\u265B' : ''}</i>}
          </button>;
        })}
      </div>
      {error && <p className="cx-note">{error}</p>}
      {preview && <button onClick={() => { setPreview(''); setPath([]); }}>Undo capture</button>}
      {game.black_player_id && <VideoCall room={id} />}
      {(game.status === 'waiting' || game.status === 'active') && <button onClick={resign}>{game.status === 'waiting' ? 'Cancel room' : 'Resign'}</button>}
      <button onClick={onLeave}>Back</button>
    </section>
  );
}
