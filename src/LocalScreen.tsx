import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, Mic, Gift, Timer, User, Video, VideoOff, SwitchCamera } from 'lucide-react';
import './game.css';
import './local.css';

type Props = { twoPlayers: boolean; position: string; turn: string; result: string; toast: string; level: string; onLevel: (v: string) => void; onQuit: () => void; onNote: (s: string) => void; children: ReactNode };

function Feed({ stream, videoRef }: { stream: MediaStream; videoRef?: React.RefObject<HTMLVideoElement | null> }) {
  const own = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? own;
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref as React.RefObject<HTMLVideoElement>} autoPlay playsInline muted />;
}

export default function LocalScreen(p: Props) {
  const [live, setLive] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [shots, setShots] = useState(['', '']);
  const [handover, setHandover] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef(p.position);
  const active = p.turn.includes('Player 2') ? 1 : 0;
  const previous = useRef(active);
  const camera = camOn && (p.twoPlayers || live);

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

  // Pause the camera panel briefly when the turn changes, so the phone can be passed over.
  useEffect(() => {
    if (!p.twoPlayers || previous.current === active) return;
    previous.current = active;
    setHandover(true);
    const t = setTimeout(() => setHandover(false), 3000);
    return () => clearTimeout(t);
  }, [active]);

  // Keep the latest picture of whoever is playing now, to show while the other player has the phone.
  useEffect(() => {
    if (!p.twoPlayers || !stream || handover) return;
    const t = setInterval(() => {
      const v = video.current;
      if (!v?.videoWidth) return;
      const canvas = document.createElement('canvas');
      canvas.width = 320; canvas.height = Math.round(320 * v.videoHeight / v.videoWidth);
      canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
      const picture = canvas.toDataURL('image/jpeg', 0.7);
      setShots((s) => s.map((old, i) => (i === active ? picture : old)));
    }, 1000);
    return () => clearInterval(t);
  }, [stream, active, handover]);

  const wait = (text: string) => <div className="kg-wait">{camOn ? <Video size={26} /> : <VideoOff size={26} />}<small>{camOn ? text : 'Camera off'}</small></div>;
  const player = (i: number) => {
    const playing = i === active && !handover;
    return <div className="kg-cam">
      {camOn && playing && stream ? <><Feed stream={stream} videoRef={video} /><span className="kg-live">● LIVE</span></>
        : camOn && shots[i] ? <img src={shots[i]} alt={`Player ${i + 1}`} />
        : wait(i === active ? 'Pass the phone…' : 'Face shows on their turn')}
      <span className="kg-name">● Player {i + 1}</span>
    </div>;
  };
  const toggleCamera = () => {
    if (!p.twoPlayers && !live) { setLive(true); setCamOn(true); } else setCamOn(!camOn);
  };
  const showing = camOn && (p.twoPlayers || live);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return createPortal(
    <div className="kg">
      <div className={'kg-cams' + (p.twoPlayers || live ? ' dual' : '')}>
        {p.twoPlayers ? <>{player(0)}{player(1)}</> : <>
          <div className="kg-cam"><div className="kg-wait"><span className="kg-ai">♚</span><select value={p.level} onChange={(e) => p.onLevel(e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></div><span className="kg-name">● AI Opponent</span></div>
          {live && <div className="kg-cam">{camOn && stream ? <><Feed stream={stream} /><span className="kg-live">● LIVE</span></> : wait('Starting camera…')}<span className="kg-name">● You</span></div>}
        </>}
        {!p.twoPlayers && <button className="kg-golive" onClick={() => { setLive(!live); setCamOn(true); }}>{live ? 'Stop Live' : 'Go Live'}</button>}
      </div>
      <div className="kg-status">
        <span className="kg-turn"><User size={18} />{p.turn}</span>
        <span><Timer size={18} />{clock}</span>
        <span>Moves: {moves} / 30</span>
      </div>
      <div className="kg-area">{p.children}</div>
      <nav className="kg-ctl">
        <button onClick={() => (showing ? setFacing(facing === 'user' ? 'environment' : 'user') : p.onNote('Turn your camera on first.'))}><em><SwitchCamera /></em>Switch Camera</button>
        <button onClick={() => p.onNote('There is no call to mute in this mode.')}><em><Mic /></em>Mute</button>
        <button onClick={toggleCamera}><em>{showing ? <Video /> : <VideoOff />}</em>{showing ? 'Camera Off' : 'Camera On'}</button>
        <button onClick={() => p.onNote('Gifts are not available yet.')}><em className="gift"><Gift /></em>Send Gift</button>
        <button className="quit" onClick={p.onQuit}><LogOut />Quit Match</button>
      </nav>
      {p.toast && <p className="kg-toast">{p.toast}</p>}
      {p.result && <div className="kg-sheet"><b>{p.result}</b><button onClick={p.onQuit}>Back to menu</button></div>}
    </div>,
    document.body,
  );
}
