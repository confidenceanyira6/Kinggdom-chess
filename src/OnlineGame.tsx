import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Crown, Gift, LogOut, MessageCircle, Mic, MicOff, Timer, User, Video, Wifi } from 'lucide-react';
import { Chess, type Square } from 'chess.js';
import { supabase } from './lib/supabase';
import './game.css';

type Row = any;
const START = Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8), c = i % 8; return (r + c) % 2 && r < 3 ? 'b' : (r + c) % 2 && r > 4 ? 'r' : '.'; }).join('');
const GLYPH: Record<string, string> = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F\uFE0E' };

function Feed({ stream, muted }: { stream: MediaStream | null; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) { ref.current.srcObject = stream; void ref.current.play().catch(() => {}); } }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} onClick={(e) => void e.currentTarget.play()} />;
}

function useCall(room: string, offerer: boolean, ready: boolean, note: (s: string) => void) {
  const [mine, setMine] = useState<MediaStream | null>(null);
  const [theirs, setTheirs] = useState<MediaStream | null>(null);
  const [live, setLive] = useState<'off' | 'asking' | 'incoming' | 'on'>('off');
  const [chat, setChat] = useState<{ own: boolean; text: string }[]>([]);
  const [micOn, setMicOn] = useState(true);
  const channel = useRef<any>(null), local = useRef<MediaStream | null>(null), pc = useRef<RTCPeerConnection | null>(null), facing = useRef('user');
  const send = (payload: object) => channel.current?.send({ type: 'broadcast', event: 'rtc', payload });

  useEffect(() => {
    if (!ready) return;
    let closed = false, offer = 0, queue = Promise.resolve();
    let waiting: RTCIceCandidateInit[] = [];
    async function connect() {
      pc.current?.close(); waiting = [];
      const { data } = await supabase.functions.invoke('rtc-config');
      const conn = new RTCPeerConnection({ iceServers: data?.iceServers ?? [{ urls: 'stun:stun.l.google.com:19302' }] });
      local.current?.getTracks().forEach((t) => conn.addTrack(t, local.current!));
      conn.onicecandidate = (e) => { if (e.candidate) send({ ice: e.candidate.toJSON(), n: offer }); };
      conn.ontrack = (e) => setTheirs(e.streams[0] ?? new MediaStream([e.track]));
      pc.current = conn;
      return conn;
    }
    async function handle(m: any) {
      if (m.ready) {
        if (!offerer) { if (!m.reply) send({ ready: true, reply: true }); return; }
        offer = Date.now();
        const conn = await connect();
        for (const kind of ['audio', 'video']) if (!local.current?.getTracks().some((t) => t.kind === kind)) conn.addTransceiver(kind, { direction: 'recvonly' });
        await conn.setLocalDescription(await conn.createOffer());
        send({ sdp: conn.localDescription, n: offer });
      } else if (m.sdp) {
        if (m.sdp.type === 'offer') { offer = m.n; await connect(); }
        else if (m.n !== offer) return;
        const conn = pc.current!;
        await conn.setRemoteDescription(m.sdp);
        for (const c of waiting.splice(0)) await conn.addIceCandidate(c);
        if (m.sdp.type === 'offer') { await conn.setLocalDescription(await conn.createAnswer()); send({ sdp: conn.localDescription, n: offer }); }
      } else if (m.ice && m.n === offer) {
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(m.ice); else waiting.push(m.ice);
      } else if (m.live === 'ask') setLive('incoming');
      else if (m.live === 'accept') setLive('on');
      else if (m.live === 'decline') { setLive('off'); note('Your opponent said not now.'); }
      else if (m.live === 'stop') setLive('off');
      else if (m.chat) { setChat((c) => [...c.slice(-49), { own: false, text: String(m.chat) }]); note('Opponent: ' + String(m.chat).slice(0, 60)); }
      else if (m.bye) { setTheirs(null); setLive('off'); }
    }
    const ch = supabase.channel(`call-${room}`);
    ch.on('broadcast', { event: 'rtc' }, ({ payload }) => { queue = queue.then(() => handle(payload)).catch(() => note('Video connection failed.')); });
    channel.current = ch;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
        if (closed) return s.getTracks().forEach((t) => t.stop());
        local.current = s; setMine(s);
      } catch { note('Allow camera and microphone so your opponent can see you.'); }
      if (!closed) ch.subscribe((status) => { if (status === 'SUBSCRIBED') send({ ready: true }); });
    })();
    return () => {
      closed = true; send({ bye: true });
      local.current?.getTracks().forEach((t) => t.stop()); local.current = null;
      pc.current?.close(); supabase.removeChannel(ch);
    };
  }, [room, ready]);

  return {
    mine, theirs, live, chat, micOn,
    goLive() { if (live === 'on' || live === 'asking') { send({ live: 'stop' }); setLive('off'); } else { send({ live: 'ask' }); setLive('asking'); } },
    answer(yes: boolean) { send({ live: yes ? 'accept' : 'decline' }); setLive(yes ? 'on' : 'off'); },
    mute() { local.current?.getAudioTracks().forEach((t) => { t.enabled = !micOn; }); setMicOn(!micOn); },
    say(text: string) { send({ chat: text }); setChat((c) => [...c.slice(-49), { own: true, text }]); },
    async flip() {
      try {
        const next = facing.current === 'user' ? 'environment' : 'user';
        const track = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } })).getVideoTracks()[0];
        const old = local.current?.getVideoTracks()[0];
        await pc.current?.getSenders().find((s) => s.track?.kind === 'video')?.replaceTrack(track);
        old?.stop(); facing.current = next;
        local.current = new MediaStream([...(local.current?.getAudioTracks() ?? []), track]);
        setMine(local.current);
      } catch { note('Could not switch camera.'); }
    },
  };
}

export default function OnlineGame({ id, me, onLeave }: { id: string; me: string; onLeave: () => void }) {
  const [game, setGame] = useState<Row>(null);
  const [path, setPath] = useState<number[]>([]);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [moves, setMoves] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState('');
  const [sheet, setSheet] = useState<'' | 'chat' | 'quit'>('');
  const [text, setText] = useState('');
  const note = (s: string) => { setToast(s); window.setTimeout(() => setToast(''), 3500); };

  const load = useCallback(async () => {
    const { data } = await supabase.from('games').select('*').eq('id', id).maybeSingle();
    if (data) setGame(data);
    const { count } = await supabase.from('game_moves').select('*', { count: 'exact', head: true }).eq('game_id', id);
    setMoves(count ?? 0);
  }, [id]);

  useEffect(() => {
    load();
    const channel = supabase.channel(`db-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, () => load())
      .subscribe();
    const poll = setInterval(load, 3000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); supabase.removeChannel(channel); };
  }, [id, load]);

  const white = game?.white_player_id === me;
  const call = useCall(id, white, !!game?.black_player_id, note);
  if (!game) return createPortal(<div className="kg"><p>Loading game…</p><button className="kg-pill" onClick={onLeave}>Back</button></div>, document.body);

  const isChess = game.game_type === 'chess';
  const myTurn = game.status === 'active' && (game.turn === 'w') === white;
  const chess = isChess ? new Chess(game.fen === 'start' ? undefined : game.fen) : null;
  const board: string = isChess ? '' : preview || (game.fen === 'start' ? START : game.fen);
  const order = Array.from({ length: 64 }, (_, i) => (white ? i : 63 - i));
  const square = (i: number) => ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square;
  const dual = game.mode === 'tournament' || call.live === 'on';
  const since = game.status === 'active' ? Math.max(0, Math.floor((now - Date.parse(game.updated_at || game.started_at)) / 1000)) : 0;
  const clock = `${String(Math.floor(since / 60)).padStart(2, '0')}:${String(since % 60).padStart(2, '0')}`;

  async function submit(move: object) {
    setBusy(true);
    const res = await supabase.functions.invoke('game-move', { body: { game_id: id, ...move } });
    if (res.error) {
      const body = await (res.error as Row).context?.json?.().catch(() => null);
      note(body?.error ?? res.error.message);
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
    if (Math.abs(Math.floor(i / 8) - Math.floor(from / 8)) === 2 && Math.abs((i % 8) - (from % 8)) === 2) {
      const b = board.split('');
      const crowned = (b[from] === 'r' && i < 8) || (b[from] === 'b' && i > 55);
      b[i] = b[from]; b[from] = '.'; b[(from + i) / 2] = '.';
      if (!crowned && canJump(b, i)) { setPreview(b.join('')); return setPath(next); }
    }
    submit({ path: next });
  }
  async function resign() {
    const { error } = await supabase.rpc('resign_game', { p_game_id: id });
    if (error) note(error.message); else onLeave();
  }
  const copy = () => { void navigator.clipboard?.writeText(id); note('Room code copied'); };

  const panel = (stream: MediaStream | null, label: string, own: boolean) => (
    <div className="kg-cam">
      {stream ? <><Feed stream={stream} muted={own} /><span className="kg-live">● LIVE</span></> : <div className="kg-wait"><Video size={26} /><small>{game.status === 'waiting' ? 'Waiting for opponent' : own ? 'Camera off' : 'Connecting camera…'}</small>{game.status === 'waiting' && <button className="kg-pill" onClick={copy}>Copy invite code</button>}</div>}
      <Wifi className="kg-wifi" size={22} />
      <span className="kg-name">● {label}</span>
    </div>
  );

  return createPortal(
    <div className="kg">
      {!dual && <header className="kg-head"><button aria-label="Back" onClick={() => setSheet('quit')}><ChevronLeft /></button><b>{game.time_control === 'invite' ? 'Friend Match' : 'Quick Match'}</b><Crown /></header>}
      <div className={'kg-cams' + (dual ? ' dual' : '')}>
        {panel(call.theirs, dual ? 'Player 2' : 'Opponent', false)}
        {dual && panel(call.mine, 'Player 1', true)}
        {game.mode !== 'tournament' && call.theirs && <button className="kg-golive" onClick={call.goLive}>{call.live === 'on' ? 'Stop Live' : call.live === 'asking' ? 'Asking… cancel' : 'Go Live'}</button>}
      </div>
      <div className="kg-status">
        <span className="kg-turn"><User size={18} />{game.status === 'waiting' ? 'Waiting' : game.status !== 'active' ? 'Game over' : myTurn ? 'Your Turn' : 'Their Turn'}</span>
        <span><Timer size={18} />{clock}</span>
        <span>Moves: {moves} / 30</span>
      </div>
      <button className="kg-code" onClick={copy}>Room Code: {id}</button>
      <div className="kg-area"><div className="kg-board">
        {order.map((i) => {
          const piece = chess?.get(square(i));
          const man = isChess ? '.' : board[i];
          return <button key={i} aria-label={square(i)} className={((Math.floor(i / 8) + (i % 8)) % 2 ? 'dark' : 'light') + (path.includes(i) ? ' sel' : '')} onClick={() => tap(i)}>
            {piece && <span className={piece.color === 'w' ? 'wp' : 'bp'}>{GLYPH[piece.type]}</span>}
            {man !== '.' && <i className={man.toLowerCase() === 'r' ? 'red' : 'black'}>{man === man.toUpperCase() ? '\u265B' : ''}</i>}
          </button>;
        })}
      </div></div>
      <nav className="kg-ctl">
        <button onClick={call.flip}><em><Video /></em>Switch Camera</button>
        <button onClick={call.mute}><em>{call.micOn ? <Mic /> : <MicOff />}</em>{call.micOn ? 'Mute' : 'Unmute'}</button>
        <button onClick={() => setSheet('chat')}><em><MessageCircle /></em>Chat</button>
        <button onClick={() => note('Gifts are not available yet: payments are not connected.')}><em className="gift"><Gift /></em>Send Gift</button>
        <button className="quit" onClick={() => setSheet('quit')}><LogOut />Quit Match</button>
      </nav>
      {toast && <p className="kg-toast">{toast}</p>}
      {preview && <button className="kg-toast" onClick={() => { setPreview(''); setPath([]); }}>Undo capture</button>}
      {call.live === 'incoming' && <div className="kg-sheet"><b>Your opponent wants to go live</b><button onClick={() => call.answer(true)}>Accept</button><button onClick={() => call.answer(false)}>Not now</button></div>}
      {sheet === 'chat' && <div className="kg-sheet"><div className="kg-msgs">{call.chat.map((m, k) => <p key={k}>{m.own ? 'You' : 'Opponent'}: {m.text}</p>)}</div><form onSubmit={(e) => { e.preventDefault(); if (text.trim()) call.say(text.trim()); setText(''); }}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" /><button>Send</button></form><button onClick={() => setSheet('')}>Close</button></div>}
      {sheet === 'quit' && <div className="kg-sheet"><b>Quit this match?</b>{(game.status === 'waiting' || game.status === 'active') && <button onClick={resign}>{game.status === 'waiting' ? 'Cancel room' : 'Resign and quit'}</button>}<button onClick={onLeave}>Leave screen</button><button onClick={() => setSheet('')}>Keep playing</button></div>}
      {game.status === 'completed' && <div className="kg-sheet"><b>{game.result === 'draw' ? 'Draw' : game.winner_id === me ? 'You won' : 'You lost'}</b><button onClick={onLeave}>Return to Kinggdom</button></div>}
    </div>,
    document.body,
  );
}
