import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut } from 'lucide-react';
import TwoPlayer from './TwoPlayer';
import './game.css';
import './local.css';

type Props = { twoPlayers: boolean; position: string; turn: string; result: string; toast: string; level: string; onLevel: (v: string) => void; onQuit: () => void; onNote: (s: string) => void; children: ReactNode };

export default function LocalScreen(p: Props) {
  // A chess position is a FEN string, which contains slashes.
  if (p.twoPlayers) return <TwoPlayer type={p.position.includes('/') ? 'chess' : 'checkers'} onQuit={p.onQuit} />;

  // Solo vs AI: only the board and Quit Match.
  return createPortal(
    <div className="kg duo-play">
      <div className="kg-area">{p.children}</div>
      <nav className="kg-ctl"><button className="quit" onClick={p.onQuit}><LogOut />Quit Match</button></nav>
      {p.toast && <p className="kg-toast">{p.toast}</p>}
      {p.result && <div className="kg-sheet"><b>{p.result}</b><button onClick={p.onQuit}>Back to menu</button></div>}
    </div>,
    document.body,
  );
}
