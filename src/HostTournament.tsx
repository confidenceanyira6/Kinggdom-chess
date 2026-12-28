import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronDown, Crown, Disc, Video, Trophy, Calendar, Clock, Info } from 'lucide-react';
import { supabase } from './lib/supabase';

const OPENERS = ['Host a tournament', 'Create event', 'Create tournament'];
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

// Shows our own label with the phone's date or time picker on top of it.
function Picker({ type, value, onChange, children }: { type: 'date' | 'time'; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return <span className="ht-pick">{children}<input type={type} aria-label={type === 'date' ? 'Start date' : 'Start time'} value={value} min={type === 'date' ? today() : undefined}
    onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* native tap still works */ } }} onChange={(e) => e.target.value && onChange(e.target.value)} /></span>;
}

// Opens the hosting page from any "host tournament" button in the app shell.
export default function HostTournament() {
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<'chess' | 'checkers'>('chess');
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('arena');
  const [minutes, setMinutes] = useState(5);
  const [increment, setIncrement] = useState(2);
  const [date, setDate] = useState(today);
  const [clock, setClock] = useState('20:00');
  const [gap, setGap] = useState(5);
  const [fee, setFee] = useState('5');
  const [players, setPlayers] = useState(16);
  const [pool, setPool] = useState('100');
  const [video, setVideo] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const user = useRef('');

  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((_e, s) => { user.current = s?.user.id ?? ''; }).data.subscription;
    const measure = () => {
      const top = document.querySelector('.top-head')?.getBoundingClientRect().height;
      const bottom = document.querySelector('.mobile-nav')?.getBoundingClientRect().height;
      if (top) document.documentElement.style.setProperty('--kg-top', `${top}px`);
      document.documentElement.style.setProperty('--kg-bottom', `${bottom ?? 0}px`);
    };
    const frame = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    const click = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.mobile-nav')) return setOpen(false);
      const button = target.closest('.king-shell button');
      if (!button || !user.current || !OPENERS.includes(button.textContent?.trim() ?? '')) return;
      e.preventDefault();
      e.stopPropagation();
      measure(); setError(''); setOpen(true);
    };
    document.addEventListener('click', click, true);
    return () => { sub?.unsubscribe(); cancelAnimationFrame(frame); window.removeEventListener('resize', measure); document.removeEventListener('click', click, true); };
  }, []);

  async function create() {
    const name = title.trim(), entry = Number(fee || 0), prize = Number(pool || 0), starts = new Date(`${date}T${clock}`);
    if (name.length < 3) return setError('Enter a tournament name.');
    if (!(starts.getTime() > Date.now())) return setError('Choose a start date and time in the future.');
    if (!(entry >= 0) || !(prize >= 0)) return setError('Fee and prize pool must be 0 or more.');
    setBusy(true); setError('');
    const { error } = await supabase!.from('tournaments').insert({
      host_id: user.current, title: name, description: 'Game: ' + (game === 'chess' ? 'Chess' : 'Checkers'), game_type: game,
      format: format === 'knockout' ? 'single_elimination' : format, time_control: `${minutes}+${increment}`, max_players: players,
      registration_fee: entry, prize_pool: prize, currency: 'USD', video_enabled: video,
      starts_at: starts.toISOString(), round_break_minutes: gap,
    });
    setBusy(false);
    if (error) return setError(error.message);
    setOpen(false); setTitle('');
    const nav = document.querySelectorAll<HTMLButtonElement>('.mobile-nav button');
    nav[0]?.click();
    setTimeout(() => nav[3]?.click(), 50);
  }

  if (!open) return null;
  // The 5% hosting fee comes out of the prize pool; the winners share the other 95%.
  const share = (p: number) => `$${((Number(pool) || 0) * 0.95 * p / 100).toFixed(2).replace('.00', '')}`;
  const on = (v: boolean) => (v ? 'on' : '');
  const dateText = new Date(`${date}T00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timeText = new Date(`${date}T${clock}`).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const chips = (list: number[], value: number, set: (n: number) => void) => list.map((n) => <button key={n} className={'ht-chip ' + on(value === n)} onClick={() => set(n)}>{n} min</button>);

  return createPortal(
    <div className="ht">
      <div className="ht-scroll">
        <div className="ht-head"><button aria-label="Back" onClick={() => setOpen(false)}><ChevronLeft /></button><div><h2>Create Tournament</h2><p>Set up your tournament event</p></div></div>
        <section><h4>CHOOSE GAME</h4><div className="ht-row">
          <button className={'ht-chip ht-game ' + on(game === 'chess')} onClick={() => setGame('chess')}><Crown size={16} /> Chess</button>
          <button className={'ht-chip ht-game ' + on(game === 'checkers')} onClick={() => setGame('checkers')}><Disc size={16} /> Checkers</button>
        </div></section>
        <section><h4>TOURNAMENT DETAILS</h4>
          <label>Tournament Name<input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Kinggdom Blitz Cup 🏆" /></label>
          <label>Game Mode</label>
          <div className="ht-three">{['arena', 'swiss', 'knockout'].map((f) => <button key={f} className={'ht-chip ' + on(format === f)} onClick={() => setFormat(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          <div className="ht-two">
            <label>Entry Fee<span className="ht-box">$<input type="number" inputMode="decimal" min="0" value={fee} onChange={(e) => setFee(e.target.value)} /><span className="ht-fee">Host Fee<b>5%</b></span></span></label>
            <label>Max Players<span className="ht-box"><b>{players}</b><button onClick={() => setPlayers(Math.max(2, players - 2))}>−</button><button onClick={() => setPlayers(Math.min(512, players + 2))}>+</button></span></label>
          </div>
        </section>
        <section><h4>SCHEDULE</h4><div className="ht-two">
          <label>Start Date<Picker type="date" value={date} onChange={setDate}><Calendar size={15} /><span>{dateText}</span><ChevronDown size={15} /></Picker></label>
          <label>Start Time<Picker type="time" value={clock} onChange={setClock}><Clock size={15} /><span>{timeText}</span><ChevronDown size={15} /></Picker></label>
        </div></section>
        <section><h4>MATCH TIMING & SCHEDULE</h4>
          <div className="ht-line"><span>Time per Match</span>{chips([3, 5, 10, 15], minutes, setMinutes)}<span>+ Increment:</span>
            <select aria-label="Increment" value={increment} onChange={(e) => setIncrement(Number(e.target.value))}>{[0, 1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}s</option>)}</select></div>
          <span className="ht-sub">Round Schedule</span>
          <div className="ht-line ht-between">
            <span>Start Date: <Picker type="date" value={date} onChange={setDate}><span>{dateText}</span><Calendar size={14} /></Picker></span>
            <span>Start Time: <Picker type="time" value={clock} onChange={setClock}><span>{timeText}</span><Clock size={14} /></Picker></span>
          </div>
          <div className="ht-line"><span>Time Between Rounds</span>{chips([2, 5, 10], gap, setGap)}</div>
          <div className="ht-note"><Info size={16} /><small>All matches in each round start simultaneously. Host can switch stream view between live boards.</small></div>
        </section>
        <section><h4>PRIZE POOL</h4><div className="ht-pool">
          <label>Total Prize Pool (USD)<span className="ht-box">$<input type="number" inputMode="decimal" min="0" value={pool} onChange={(e) => setPool(e.target.value)} /></span></label>
          {([['1st Place', 60, '#e8bd5a'], ['2nd Place', 25, '#c9ced6'], ['3rd Place', 15, '#cd8a52']] as const).map(([n, p, c]) => <div key={n}><small><Trophy size={12} color={c} /> {n}</small><span style={{ color: c }}>{p}%</span><b style={{ color: c }}>{share(p)}</b></div>)}
        </div>
          <div className="ht-note"><Info size={16} /><small>The host must deposit the prize pool before the tournament can start. It is held from the start time. When the tournament ends, the 5% hosting fee is deducted and the rest is shared among the winners. Deposits are not open yet, so no money is taken.</small></div>
        </section>
        <section><h4>FACE-TO-FACE VIDEO</h4>
          <div className="ht-video"><Video size={18} /><span>Enable voice & video lobby</span><button role="switch" aria-checked={video} aria-label="Video lobby" className={'ht-switch ' + on(video)} onClick={() => setVideo(!video)} /></div>
        </section>
      </div>
      <div className="ht-foot">{error && <p>{error}</p>}<button disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create Tournament'}</button></div>
    </div>,
    document.body,
  );
}
