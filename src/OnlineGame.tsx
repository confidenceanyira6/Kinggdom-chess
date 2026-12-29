import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Crown, Gift, LogOut, Mic, MicOff, Timer, User, Video, VideoOff, SwitchCamera, Wifi } from 'lucide-react';
import { Chess, type Square } from 'chess.js';
import { supabase } from './lib/supabase';
import { START, legalMoves } from './draughts10';
import './game.css';
import './draughts.css';
import { applyGameCosmetics } from './gameCosmetics';

type Row = any;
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
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [theirCamOn, setTheirCamOn] = useState(true);
  const channel = useRef<any>(null), local = useRef<MediaStream | null>(null), pc = useRef<RTCPeerConnection | null>(null), facing = useRef('user'), cam = useRef(true);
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
        send({ cam: cam.current });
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
      } else if (typeof m.cam === 'boolean') setTheirCamOn(m.cam);
      else if (m.live === 'ask') setLive('incoming');
      else if (m.live === 'accept') setLive('on');
      else if (m.live === 'decline') { setLive('off'); note('Your opponent said not now.'); }
      else if (m.live === 'stop') setLive('off');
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
    mine, theirs, live, micOn, camOn, theirCamOn,
    goLive() { if (live === 'on' || live === 'asking') { send({ live: 'stop' }); setLive('off'); } else { send({ live: 'ask' }); setLive('asking'); } },
    answer(yes: boolean) { send({ live: yes ? 'accept' : 'decline' }); setLive(yes ? 'on' : 'off'); },
    mute() { local.current?.getAudioTracks().forEach((t) => { t.enabled = !micOn; }); setMicOn(!micOn); },
    camera() {
      cam.current = !cam.current;
      local.current?.getVideoTracks().forEach((t) => { t.enabled = cam.current; });
      send({ cam: cam.current }); setCamOn(cam.current);
    },
    async flip() {
      try {
        const next = facing.current === 'user' ? 'environment' : 'user';
        const track = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } })).getVideoTracks()[0];
        track.enabled = cam.current;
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
  useEffect(() => { applyGameCosmetics(); }, []);
  const [game, setGame] = useState<Row>(null);
  const [path, setPath] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [moves, setMoves] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState('');
  const [sheet, setSheet] = useState<'' | 'quit'>('');
  const [left, setLeft] = useState(30);
  const [noPlayer, setNoPlayer] = useState(false);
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

  // Online match only: friend and tournament rooms keep waiting as before.
  const searching = game?.status === 'waiting' && game.mode === 'casual' && game.time_control !== 'invite';
  useEffect(() => {
    if (!searching) return;
    const end = Date.now() + 30000;
    let ticks = 0;
    const beat = () => { void supabase.rpc('keep_searching', { p_game_id: id }).then(() => {}); };
    beat(); setLeft(30);
    const timer = setInterval(async () => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds > 0) { if (++ticks % 3 === 0) beat(); return; }
      clearInterval(timer);
      const { data } = await supabase.rpc('stop_searching', { p_game_id: id });
      if (data) setNoPlayer(true);
      load();
    }, 1000);
    return () => clearInterval(timer);
  }, [searching, id, load]);
  async function cancelSearch() {
    await supabase.rpc('stop_searching', { p_game_id: id });
    onLeave();
  }

  const white = game?.white_player_id === me;
  const call = useCall(id, white, !!game?.black_player_id, note);
  if (!game) return createPortal(<div className="kg"><p>Loading game…</p><button className="kg-pill" onClick={onLeave}>Back</button></div>, document.body);

  const isChess = game.game_type === 'chess';
  const size = isChess ? 8 : 10;
  const myTurn = game.status === 'active' && (game.turn === 'w') === white;
  const chess = isChess ? new Chess(game.fen === 'start' ? undefined : game.fen) : null;
  const board: string = isChess ? '' : game.fen === 'start' ? START : game.fen;
  // During a multiple capture, show the piece on the last square tapped.
  const shown = board.split('');
  if (!isChess && path.length > 1) { shown[path[path.length - 1]] = shown[path[0]]; shown[path[0]] = '.'; }
  const order = Array.from({ length: size * size }, (_, i) => (white ? i : size * size - 1 - i));
  const square = (i: number) => ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square;
  const dual = game.mode === 'tournament' || call.live === 'on';
  // In online checkers the first player has the red pieces.
  const colour = (first: boolean) => (first ? (isChess ? 'White' : 'Red') : 'Black');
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
    setPath([]); setBusy(false);
  }
  function tap(i: number) {
    if (!myTurn || busy) return;
    if (chess) {
      const piece = chess.get(square(i));
      if (piece && piece.color === game.turn) return setPath([i]);
      if (path.length) submit({ from: square(path[0]), to: square(i) });
      return;
    }
    const side = white ? 'r' : 'b';
    const legal = legalMoves(board, side);
    const next = [...path, i];
    const fits = legal.filter((m) => next.every((v, k) => m.path[k] === v));
    if (path.length && fits.length) {
      setPath(next);
      if (fits.some((m) => m.path.length === next.length)) submit({ path: next });
    } else if (path.length < 2 && board[i].toLowerCase() === side) {
      if (legal.some((m) => m.path[0] === i)) setPath([i]);
      else note(legal[0]?.taken ? 'You must take the most pieces possible.' : 'That piece cannot move.');
    }
  }
  async function resign() {
    const { error } = await supabase.rpc('resign_game', { p_game_id: id });
    if (error) note(error.message); else onLeave();
  }

  const panel = (stream: MediaStream | null, label: string, own: boolean) => {
    const off = own ? !call.camOn : !call.theirCamOn;
    return <div className="kg-cam">
      {stream ? <><Feed stream={stream} muted={own} />{off ? <div className="kg-off"><VideoOff size={26} /><small>Camera off</small></div> : null}</> : <div className="kg-wait"><Video size={26} /><small>{game.status === 'waiting' ? 'Waiting for opponent' : own ? 'Camera off' : 'Connecting camera…'}</small></div>}
      {!own && <Wifi className="kg-wifi" size={22} />}
      <span className="kg-name">● {label}</span>
    </div>;
  };

  return createPortal(
    <div className="kg">
      {game.mode !== 'tournament' && <header className="kg-head"><button aria-label="Back" onClick={() => setSheet('quit')}><ChevronLeft /></button><b>{game.time_control === 'invite' ? 'Friend Match' : 'Quick Match'}</b><Crown /></header>}
      <div className={'kg-cams' + (dual ? ' dual' : '')}>
        {panel(call.theirs, dual ? `Opponent (${colour(!white)})` : `Opponent • Player ${white ? 2 : 1}`, false)}
        {dual && panel(call.mine, `You (${colour(white)})`, true)}
        {game.mode !== 'tournament' && game.status === 'active' && <button className="kg-golive" onClick={call.goLive}>{call.live === 'on' ? '● Online · Stop' : call.live === 'asking' ? 'Asking… cancel' : 'Go Live'}</button>}
      </div>
      <div className="kg-status">
        <span className="kg-turn"><User size={18} />{game.status === 'waiting' ? 'Waiting' : game.status !== 'active' ? 'Game over' : `Player ${game.turn === 'w' ? 1 : 2}`}</span>
        <span><Timer size={18} />{clock}</span>
        <span>Moves: {moves}</span>
      </div>
      {game.status === 'active' && <p style={{ margin: 0, textAlign: 'center', fontSize: 13, opacity: 0.7 }}>Turn: {colour(game.turn === 'w')}{myTurn ? ' (you)' : ''}</p>}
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
      <nav className="kg-ctl">
        <button onClick={call.flip}><em><SwitchCamera /></em>Switch Camera</button>
        <button onClick={call.mute}><em>{call.micOn ? <Mic /> : <MicOff />}</em>{call.micOn ? 'Mute' : 'Unmute'}</button>
        <button onClick={call.camera}><em>{call.camOn ? <Video /> : <VideoOff />}</em>{call.camOn ? 'Camera Off' : 'Camera On'}</button>
        <button onClick={() => note('Send gifts from Profile \u2192 Gifts & Rewards.')}><em className="gift"><Gift /></em>Send Gift</button>
        <button className="quit" onClick={() => setSheet('quit')}><LogOut />Quit Match</button>
      </nav>
      {toast && <p className="kg-toast">{toast}</p>}
      {path.length > 1 && !busy && <button className="kg-toast" onClick={() => setPath([])}>Undo capture</button>}
      {call.live === 'incoming' && <div className="kg-sheet"><b>Your opponent wants to go live</b><button onClick={() => call.answer(true)}>Accept</button><button onClick={() => call.answer(false)}>Not now</button></div>}
      {searching && <div className="kg-sheet"><b>Searching for a player… {left}s</b><button onClick={cancelSearch}>Cancel search</button></div>}
      {noPlayer && <div className="kg-sheet"><b>No player online now. Try again after some time.</b><button onClick={onLeave}>OK</button></div>}
      {sheet === 'quit' && <div className="kg-sheet"><b>Quit this match?</b>{(game.status === 'waiting' || game.status === 'active') && <button onClick={resign}>{game.status === 'waiting' ? 'Cancel room' : 'Resign and quit'}</button>}<button onClick={onLeave}>Leave screen</button><button onClick={() => setSheet('')}>Keep playing</button></div>}
      {game.status === 'completed' && <div className="kg-sheet"><b>{game.result === 'draw' ? 'Draw' : game.winner_id === me ? 'You won' : 'You lost'}</b><button onClick={onLeave}>Return to Kinggdom</button></div>}
    </div>,
    document.body,
  );
}
