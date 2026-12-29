import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Copy, LogOut, Share2 } from 'lucide-react';
import { Chess, type Square } from 'chess.js';
import { supabase } from './lib/supabase';
import { START, legalMoves } from './draughts10';
import './game.css';
import './draughts.css';
import './two.css';
import { applyGameCosmetics } from './gameCosmetics';

const GLYPH: Record<string, string> = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F\uFE0E' };

export default function TwoPlayer({ type, onQuit }: { type: 'chess' | 'checkers'; onQuit: () => void }) {
  useEffect(() => { applyGameCosmetics(); }, []);
  const [me, setMe] = useState('');
  const [game, setGame] = useState<any>(null);
  const [code, setCode] = useState('');
  const [path, setPath] = useState<number[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const id: string | undefined = game?.id;

  useEffect(() => { supabase!.auth.getSession().then(({ data }) => setMe(data.session?.user.id ?? '')); }, []);
  async function load() {
    const { data } = await supabase!.from('games').select('*').eq('id', id).maybeSingle();
    if (data) setGame(data);
  }
  useEffect(() => {
    if (!id) return;
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [id]);

  async function open(fn: string, args: object) {
    setBusy(true); setMsg('');
    const { data, error } = await supabase!.rpc(fn, args);
    setBusy(false);
    if (error) setMsg(error.message); else setGame(data);
  }
  async function leaveLobby() {
    if (id) await supabase!.rpc('stop_searching', { p_game_id: id });
    onQuit();
  }
  const copy = () => { void navigator.clipboard?.writeText(game.room_code); setMsg('Room code copied'); };
  const share = () => {
    const text = `Play ${game.game_type} with me on Kinggdom. Tap Two players and enter ${game.room_code}. ${location.origin}`;
    if (navigator.share) void navigator.share({ text }).catch(() => {}); else { void navigator.clipboard?.writeText(text); setMsg('Invite copied'); }
  };

  if (!game || game.status === 'waiting') return createPortal(
    <div className="kg duo">
      <header><button aria-label="Back" onClick={leaveLobby}><ChevronLeft /></button><div><h2>Two Player</h2><p>Play {game?.game_type ?? type} with a friend</p></div></header>
      <section>
        <h3>Create room &amp; invite</h3><p>Generate a code for your friend</p>
        <button className="gold" disabled={busy} onClick={() => open('create_room', { p_game_type: type })}>Generate room code</button>
        {game && <><div className="row"><b>{game.room_code}</b><button onClick={copy}><Copy size={16} />Copy</button><button onClick={share}><Share2 size={16} />Share</button></div><p>Waiting for your friend to join…</p></>}
      </section>
      <section>
        <h3>Join room</h3><p>Enter your friend’s room code to connect</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); open('join_room', { p_code: code }); }}>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. KG-1234" />
          <button className="gold" disabled={busy || !code.trim()}>Join room</button>
        </form>
      </section>
      {msg && <p role="status">{msg}</p>}
    </div>, document.body);

  const isChess = game.game_type === 'chess';
  const size = isChess ? 8 : 10;
  const white = game.white_player_id === me;
  const myTurn = game.status === 'active' && (game.turn === 'w') === white;
  const chess = isChess ? new Chess(game.fen === 'start' ? undefined : game.fen) : null;
  const board: string = isChess ? '' : game.fen === 'start' ? START : game.fen;
  const shown = board.split('');
  if (!isChess && path.length > 1) { shown[path[path.length - 1]] = shown[path[0]]; shown[path[0]] = '.'; }
  const order = Array.from({ length: size * size }, (_, i) => (white ? i : size * size - 1 - i));
  const square = (i: number) => ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square;

  async function submit(move: object) {
    setBusy(true); setMsg('');
    const res = await supabase!.functions.invoke('game-move', { body: { game_id: id, ...move } });
    if (res.error) {
      const body = await (res.error as any).context?.json?.().catch(() => null);
      setMsg(body?.error ?? res.error.message);
    }
    await load();
    setPath([]); setBusy(false);
  }
  function tap(i: number) {
    if (!myTurn) return setMsg('Wait for your friend to move.');
    if (busy) return;
    setMsg('');
    if (chess) {
      if (chess.get(square(i))?.color === game.turn) return setPath([i]);
      if (path.length) void submit({ from: square(path[0]), to: square(i) });
      return;
    }
    const colour = white ? 'r' : 'b';
    const legal = legalMoves(board, colour);
    const next = [...path, i];
    const fits = legal.filter((m) => next.every((v, k) => m.path[k] === v));
    if (path.length && fits.length) {
      setPath(next);
      if (fits.some((m) => m.path.length === next.length)) void submit({ path: next });
    } else if (board[i].toLowerCase() === colour) {
      if (legal.some((m) => m.path[0] === i)) setPath([i]);
      else setMsg(legal[0]?.taken ? 'You must take the most pieces possible.' : 'That piece cannot move.');
    }
  }
  async function quit() {
    if (game.status === 'active') {
      const { error } = await supabase!.rpc('resign_game', { p_game_id: id });
      if (error) return setMsg(error.message);
    }
    onQuit();
  }

  return createPortal(
    <div className="kg duo-play">
      <div className="kg-area"><div className={'kg-board' + (isChess ? '' : ' ten')}>
        {order.map((i) => {
          const piece = chess?.get(square(i));
          const man = isChess ? '.' : shown[i];
          return <button key={i} aria-label={isChess ? square(i) : `square ${i + 1}`} className={((Math.floor(i / size) + (i % size)) % 2 ? 'dark' : 'light') + (path.includes(i) ? ' sel' : '')} onClick={() => tap(i)}>
            {piece && <span className={piece.color === 'w' ? 'wp' : 'bp'}>{GLYPH[piece.type]}</span>}
            {man !== '.' && <i className={man.toLowerCase() === 'r' ? 'red' : 'black'}>{man === man.toUpperCase() ? '\u265B' : ''}</i>}
          </button>;
        })}
      </div></div>
      <nav className="kg-ctl"><button className="quit" onClick={() => setAsking(true)}><LogOut />Quit Match</button></nav>
      {msg && <p className="kg-toast">{msg}</p>}
      {asking && game.status === 'active' && <div className="kg-sheet"><b>Quit this match?</b><button onClick={quit}>Yes, quit</button><button onClick={() => setAsking(false)}>Keep playing</button></div>}
      {game.status !== 'active' && <div className="kg-sheet"><b>{game.result === 'draw' ? 'Draw' : game.winner_id === me ? 'You won' : 'You lost'}</b><button onClick={onQuit}>Back to menu</button></div>}
    </div>, document.body);
}
