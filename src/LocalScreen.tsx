import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, MessageCircle, Mic, Gift, Timer, User, Video } from 'lucide-react';
import './game.css';
import './local.css';

type Props = { twoPlayers: boolean; position: string; turn: string; result: string; toast: string; level: string; onLevel: (v: string) => void; onQuit: () => void; onNote: (s: string) => void; children: ReactNode };

function Feed({ stream, side }: { stream: MediaStream; side?: 'left' | 'right' }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} className={side ? 'half ' + side : ''} autoPlay playsInline muted />;
}

export default function LocalScreen(p: Props) {
  const [live, setLive] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const last = useRef(p.position);
  const camera = p.twoPlayers || live;

  useEffect(() => {
    if (last.current !== p.position) { last.current = p.position; setMoves((n) => n + 1); setSeconds(0); }
  }, [p.position]);
  useEffect(() => { const t = setInterval(() => setSeconds((s) => s + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!camera) return;
    let closed = false, mine: MediaStream | null = null;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } })
      .then((s) => { if (closed) s.getTracks().forEach((t) => t.stop()); else { mine = s; setStream(s); } })
      .catch(() => p.onNote('Allow camera access to show your face.'));
    return () => { closed = true; mine?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [camera, facing]);

  const panel = (label: string, side?: 'left' | 'right') => (
    <div className="kg-cam">
      {stream ? <><Feed stream={stream} side={side} /><span className="kg-live">● LIVE</span></> : <div className="kg-wait"><Video size={26} /><small>Camera off</small></div>}
      <span className="kg-name">● {label}</span>
    </div>
  );
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return createPortal(
    <div className="kg">
      <div className={'kg-cams' + (camera ? ' dual' : '')}>
        {p.twoPlayers ? <>{panel('Player 1', 'left')}{panel('Player 2', 'right')}</> : <>
          <div className="kg-cam"><div className="kg-wait"><span className="kg-ai">♚</span><select value={p.level} onChange={(e) => p.onLevel(e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></div><span className="kg-name">● AI Opponent</span></div>
          {live && panel('You')}
        </>}
        {!p.twoPlayers && <button className="kg-golive" onClick={() => setLive(!live)}>{live ? 'Stop Live' : 'Go Live'}</button>}
      </div>
      <div className="kg-status">
        <span className="kg-turn"><User size={18} />{p.turn}</span>
        <span><Timer size={18} />{clock}</span>
        <span>Moves: {moves} / 30</span>
      </div>
      <div className="kg-area">{p.children}</div>
      <nav className="kg-ctl">
        <button onClick={() => (camera ? setFacing(facing === 'user' ? 'environment' : 'user') : p.onNote('Tap Go Live to turn on your camera.'))}><em><Video /></em>Switch Camera</button>
        <button onClick={() => p.onNote('There is no call to mute in this mode.')}><em><Mic /></em>Mute</button>
        <button onClick={() => p.onNote('Chat is for online matches.')}><em><MessageCircle /></em>Chat</button>
        <button onClick={() => p.onNote('Gifts are not available yet.')}><em className="gift"><Gift /></em>Send Gift</button>
        <button className="quit" onClick={p.onQuit}><LogOut />Quit Match</button>
      </nav>
      {p.toast && <p className="kg-toast">{p.toast}</p>}
      {p.result && <div className="kg-sheet"><b>{p.result}</b><button onClick={p.onQuit}>Back to menu</button></div>}
    </div>,
    document.body,
  );
}
