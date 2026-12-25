import { useCallback, useEffect, useState } from 'react';
import { Crown, Flag, Trophy, Video } from 'lucide-react';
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
  const [names, setNames] = useState<Record<string,string>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('games').select('*').eq('id', id).maybeSingle();
    if (data) {
      setGame(data);
      const ids = [data.white_player_id, data.black_player_id].filter(Boolean);
      if (ids.length) {
        const { data: people } = await supabase.from('profiles').select('id,display_name,username').in('id', ids);
        setNames(Object.fromEntries((people ?? []).map((p:any) => [p.id, p.display_name || p.username || 'Player'])));
      }
    }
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

  const opponentId = white ? game.black_player_id : game.white_player_id;
  const opponentName = names[opponentId] || 'Opponent';
  const winnerName = game.result === 'draw' ? 'Draw' : game.winner_id === me ? 'You' : (names[game.winner_id] || 'Opponent');
  const status = game.status === 'waiting' ? 'Waiting for opponent'
    : game.status === 'completed' ? (game.result === 'draw' ? 'Game drawn' : game.winner_id === me ? 'Victory' : 'Defeat')
    : game.status === 'abandoned' ? 'Game closed'
    : myTurn ? 'Your turn' : "Opponent's turn";

  return (
    <section className="king-live-game">
      <header className="king-live-head">
        <div><span className="king-live-kicker">KINGGDOM ARENA</span><b>{game.game_type?.toUpperCase()} MATCH</b><small>{status} · You play {chessGame ? (white ? 'White' : 'Black') : (white ? 'Red' : 'Black')}</small></div>
        <button className="king-live-quit" onClick={onLeave}>Quit match</button>
      </header>
      {game.black_player_id ? <VideoCall room={id} opponentName={opponentName}/> : <div className="king-live-opponent"><Video size={20}/><span><b>{game.status==='waiting'?'Waiting for a real opponent':'Opponent camera unavailable'}</b><small>{game.status==='waiting'?'The match will begin when another player joins.':'Camera appears when your opponent joins the call.'}</small></span></div>}
      {game.status === 'waiting' && <div className="king-room-code"><span>ROOM CODE · {id.slice(0,8).toUpperCase()}</span><button onClick={() => navigator.clipboard?.writeText(id)}>Copy invite code</button></div>}
      <div className="king-live-board-wrap">
        <div className="king-live-board-title"><span>{myTurn ? 'YOUR MOVE' : game.status==='completed' ? 'FINAL POSITION' : "OPPONENT'S MOVE"}</span><b>{game.status==='completed'?'Match complete':myTurn?'Your turn':'Opponent thinking'}</b></div>
        <div className="cx-board">
          {order.map((i) => {
            const piece = chess?.get(square(i));
            const man = chessGame ? '.' : board[i];
            const dark = (Math.floor(i / 8) + (i % 8)) % 2;
            return <button key={i} aria-label={square(i)} disabled={game.status!=='active'||!myTurn||busy} className={`${dark ? 'dark' : 'light'}${path.includes(i) ? ' sel' : ''}`} onClick={() => tap(i)}>
              {piece && <span className={piece.color === 'w' ? 'wp' : 'bp'}>{GLYPH[piece.type]}</span>}
              {man !== '.' && <i className={man.toLowerCase() === 'r' ? 'red' : 'black'}>{man === man.toUpperCase() ? '\u265B' : ''}</i>}
            </button>;
          })}
        </div>
      </div>
      {error && <p className="cx-note king-live-error">{error}</p>}
      {preview && <button className="king-live-secondary" onClick={() => { setPreview(''); setPath([]); }}>Undo capture</button>}
      {game.status === 'completed' && <div className="king-match-result"><Trophy/><span>MATCH RESULT</span><h2>{game.result==='draw'?'DRAW':game.winner_id===me?'VICTORY':'MATCH COMPLETE'}</h2><b>{winnerName==='You'?'You won the match':winnerName==='Draw'?'Both players drew':winnerName+' won the match'}</b><small>{chessGame?'Chess':'Checkers'} · {game.result || 'Completed'}</small><button onClick={onLeave}>Return to Kinggdom</button></div>}
      {(game.status === 'waiting' || game.status === 'active') && <div className="king-live-actions"><button onClick={resign}><Flag size={16}/>{game.status === 'waiting' ? 'Cancel room' : 'Resign'}</button><button onClick={onLeave}>Quit match</button></div>}
    </section>
  );
}
