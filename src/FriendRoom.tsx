import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Copy, Share2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import './game.css';
import './two.css';

export default function FriendRoom({ type, onGame, onClose }: { type: string; onGame: (id: string) => void; onClose: () => void }) {
  const [room, setRoom] = useState<any>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Open the match as soon as the friend joins.
  useEffect(() => {
    if (!room) return;
    const t = setInterval(async () => {
      const { data } = await supabase!.from('games').select('status').eq('id', room.id).maybeSingle();
      if (data?.status === 'active') onGame(room.id);
    }, 1500);
    return () => clearInterval(t);
  }, [room]);

  async function open(fn: 'create_room' | 'join_room', args: object) {
    setBusy(true); setMsg('');
    const { data, error } = await supabase!.rpc(fn, { ...args, p_friend: true });
    setBusy(false);
    if (error) setMsg(error.message); else if (fn === 'join_room') onGame(data.id); else setRoom(data);
  }
  async function leave() {
    if (room) await supabase!.rpc('stop_searching', { p_game_id: room.id });
    onClose();
  }
  // Uses the Play menu's own Solo vs AI button.
  async function solo() {
    await leave();
    Array.from(document.querySelectorAll<HTMLButtonElement>('.play-aside button')).find((b) => b.textContent?.includes('Solo vs AI'))?.click();
  }
  const copy = () => { void navigator.clipboard?.writeText(room.room_code); setMsg('Room code copied'); };
  const share = () => {
    const text = `Play ${room.game_type} with me on Kinggdom. Tap Play a friend and enter ${room.room_code}. ${location.origin}`;
    if (navigator.share) void navigator.share({ text }).catch(() => {}); else { void navigator.clipboard?.writeText(text); setMsg('Invite copied'); }
  };

  return createPortal(
    <div className="kg duo">
      <header><button aria-label="Back" onClick={leave}><ChevronLeft /></button><div><h2>Play a friend</h2><p>Play Kinggdom {room?.game_type ?? type} with friends &amp; AI</p></div></header>
      <section>
        <h3>Play solo match</h3><p>Challenge the AI in practice mode</p>
        <button className="gold" onClick={solo}>Play now</button>
      </section>
      <section>
        <h3>Create room &amp; invite</h3><p>Generate a code for your friend</p>
        <button className="gold" disabled={busy} onClick={() => open('create_room', { p_game_type: type })}>Generate room code</button>
        {room && <><div className="row"><b>{room.room_code}</b><button onClick={copy}><Copy size={16} />Copy</button><button onClick={share}><Share2 size={16} />Share</button></div><p>Waiting for your friend to join…</p></>}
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
}
